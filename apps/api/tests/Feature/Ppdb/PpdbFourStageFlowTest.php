<?php

namespace Tests\Feature\Ppdb;

use App\Models\Applicant;
use App\Models\Guardian;
use App\Models\Permission;
use App\Models\PPDBTrack;
use App\Models\PPDBWave;
use App\Models\Role;
use App\Models\Student;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

class PpdbFourStageFlowTest extends TestCase
{
    use RefreshDatabase;

    private User $admin;

    private PPDBWave $wave;

    private PPDBTrack $track;

    protected function setUp(): void
    {
        parent::setUp();
        Storage::fake('private');

        $roleAdmin = Role::ensureSystemRole('super_admin', 'Super Admin');
        foreach (['ppdb.applicant.verify', 'ppdb.selection.run', 'ppdb.wave.manage', 'master.student.read', 'master.student.write'] as $permCode) {
            $perm = Permission::firstOrCreate(['code' => $permCode], ['description' => $permCode]);
            $roleAdmin->permissions()->syncWithoutDetaching([$perm->id]);
        }

        $this->admin = User::create([
            'username' => 'admin_ppdb_test',
            'email' => 'admin.ppdb@test.local',
            'password_hash' => Hash::make('Secret123!'),
            'status' => 'active',
        ]);
        $this->admin->roles()->attach($roleAdmin->id);

        $this->wave = PPDBWave::create([
            'name' => 'Gelombang 1 2026/2027',
            'open_at' => now()->subDays(5),
            'close_at' => now()->addDays(30),
            'result_publish_at' => now()->addDays(35),
            'status' => 'aktif',
        ]);

        $this->track = PPDBTrack::create([
            'wave_id' => $this->wave->id,
            'code' => 'reguler',
            'name' => 'Jalur Reguler',
            'quota' => 100,
        ]);
    }

    public function test_ppdb_4stage_happy_path_full_student_and_single_primary_parent_account(): void
    {
        // ============================================================
        // TAHAP 1: Pendaftaran Awal (Publik, tanpa login)
        // ============================================================
        $proofInitial = UploadedFile::fake()->image('bukti-formulir.jpg');
        $regRes = $this->post('/api/v1/public/ppdb/initial-register', [
            'full_name' => 'Fiktif Aisyah Zahra',
            'nis' => '1234567890',
            'origin_school' => 'SDN Percobaan 1 Malang',
            'program_choice' => 'tahfidz',
            'whatsapp_number' => '081234567890',
            'payment_proof' => $proofInitial,
        ], ['Accept' => 'application/json']);

        $regRes->assertCreated();
        $applicantId = $regRes->json('data.id');
        $this->assertNotEmpty($applicantId);
        $this->assertEquals('tahfidz', $regRes->json('data.program_choice'));

        // Admin verifikasi pembayaran formulir & terbitkan akun calon siswa (WA Hybrid)
        $issueRes = $this->actingAs($this->admin, 'sanctum')
            ->postJson("/api/v1/ppdb/applications/{$applicantId}/issue-account", [
                'action' => 'approve',
            ]);

        $issueRes->assertOk()
            ->assertJsonStructure([
                'data' => ['applicant_id', 'username', 'email', 'password', 'whatsapp_number', 'whatsapp_url', 'wa_status'],
            ]);

        $applicant = Applicant::findOrFail($applicantId);
        $this->assertEquals('verified', $applicant->status);
        $this->assertEquals('verified', $applicant->payment_status);
        $this->assertNotNull($applicant->user_id);

        $candidateUser = User::findOrFail($applicant->user_id);
        $this->assertTrue($candidateUser->hasRole('applicant'));

        // ============================================================
        // TAHAP 2: Jadwal Ujian & Wawancara + Keputusan Seleksi
        // ============================================================
        $scheduleRes = $this->actingAs($this->admin, 'sanctum')
            ->patchJson("/api/v1/ppdb/applications/{$applicantId}/selection-stage", [
                'exam_schedule_at' => now()->addDays(3)->toIso8601String(),
                'exam_location' => 'Ruang Lab Komputer 1',
                'interview_schedule_at' => now()->addDays(4)->toIso8601String(),
                'interview_location' => 'Ruang Kepala Sekolah',
                'selection_status' => 'scheduled',
                'selection_notes' => 'Bawa alat tulis dan kartu peserta.',
            ]);
        $scheduleRes->assertOk();

        // Calon siswa melihat dashboard seleksi
        $dashRes = $this->actingAs($candidateUser, 'sanctum')
            ->getJson('/api/v1/ppdb/student/selection-dashboard');
        $dashRes->assertOk()
            ->assertJsonPath('data.selection_status', 'scheduled')
            ->assertJsonPath('data.exam_location', 'Ruang Lab Komputer 1')
            ->assertJsonPath('data.can_re_register', false);

        // Admin tetapkan nilai ujian, wawancara, tes program & LULUS seleksi
        $passRes = $this->actingAs($this->admin, 'sanctum')
            ->patchJson("/api/v1/ppdb/applications/{$applicantId}/selection-stage", [
                'selection_status' => 'passed',
                'exam_score' => 88,
                'interview_score' => 92,
                'program_test_score' => 90,
                'selection_notes' => 'Lulus ujian akademik & tahfidz.',
            ]);
        $passRes->assertOk()
            ->assertJsonPath('data.exam_score', '88.00')
            ->assertJsonPath('data.interview_score', '92.00')
            ->assertJsonPath('data.program_test_score', '90.00')
            ->assertJsonPath('data.final_selection_score', '90.00')
            ->assertJsonPath('data.score', '90.00');

        // Dashboard calon siswa menampilkan nilai seleksi yang sudah diatur admin
        $dashScored = $this->actingAs($candidateUser, 'sanctum')
            ->getJson('/api/v1/ppdb/student/selection-dashboard');
        $dashScored->assertOk()
            ->assertJsonPath('data.exam_score', 88)
            ->assertJsonPath('data.interview_score', 92)
            ->assertJsonPath('data.final_selection_score', 90)
            ->assertJsonPath('data.can_re_register', true);

        // ============================================================
        // TAHAP 3: Daftar Ulang & Pengisian Data Lengkap (5 Kategori + Bukti Bayar)
        // ============================================================
        $reRegProof = UploadedFile::fake()->image('bukti-daftar-ulang.png');
        $reRegRes = $this->actingAs($candidateUser, 'sanctum')
            ->post("/api/v1/ppdb/applications/{$applicantId}/re-registration-data", [
                'is_draft' => 0,
                'payment_amount' => 2500000,
                'payment_proof' => $reRegProof,
                'personal' => json_encode([
                    'full_name' => 'Fiktif Aisyah Zahra',
                    'nik' => '3573011205140001',
                    'kk_number' => '3573010101100001',
                    'nisn' => '0014567891',
                    'gender' => 'P',
                    'birth_place' => 'Malang',
                    'birth_date' => '2014-05-12',
                    'religion' => 'Islam',
                    'whatsapp_number' => '081234567890',
                    'email' => 'aisyah.fiktif@example.test',
                    'child_order' => 1,
                    'siblings_count' => 2,
                    'living_with' => 'Orang Tua',
                    'address' => 'Jl. Semarang No. 5',
                    'rt_rw' => '002/005',
                    'village' => 'Sumbersari',
                    'district' => 'Lowokwaru',
                    'city' => 'Kota Malang',
                    'province' => 'Jawa Timur',
                    'postal_code' => '65145',
                    'latitude' => '-7.960875',
                    'longitude' => '112.617388',
                    'domicile_same_as_ktp' => false,
                    'ktp_address' => 'Jl. Veteran No. 10',
                    'ktp_rt_rw' => '001/001',
                    'ktp_village' => 'Ketawanggede',
                    'ktp_district' => 'Lowokwaru',
                    'ktp_city' => 'Kota Malang',
                    'ktp_province' => 'Jawa Timur',
                    'ktp_postal_code' => '65145',
                    'ktp_latitude' => '-7.955500',
                    'ktp_longitude' => '112.613100',
                ]),
                'parents' => json_encode([
                    [
                        'parent_type' => 'ayah',
                        'name' => 'Fiktif Budi Santoso',
                        'nik' => '3573010101800001',
                        'gender' => 'L',
                        'birth_place' => 'Malang',
                        'birth_date' => '1980-01-01',
                        'education' => 'S1',
                        'occupation' => 'Dosen',
                        'income_range' => '5.000.000 - 10.000.000',
                        'phone' => '081298765432',
                        'whatsapp_number' => '081298765432',
                        'email' => 'budi.ortu@example.test',
                        'ktp_address' => 'Jl. Veteran No. 10, Ketawanggede',
                        'ktp_latitude' => '-7.955500',
                        'ktp_longitude' => '112.613100',
                        'domicile_same_as_ktp' => false,
                        'address' => 'Jl. Semarang No. 5',
                        'latitude' => '-7.960875',
                        'longitude' => '112.617388',
                        'is_alive' => true,
                        'is_primary_contact' => true,
                    ],
                    [
                        'parent_type' => 'ibu',
                        'name' => 'Fiktif Siti Aminah',
                        'nik' => '3573010202820002',
                        'gender' => 'P',
                        'birth_place' => 'Blitar',
                        'birth_date' => '1982-02-02',
                        'education' => 'S1',
                        'occupation' => 'Guru',
                        'income_range' => '3.000.000 - 5.000.000',
                        'phone' => '081355556666',
                        'whatsapp_number' => '081355556666',
                        'email' => 'siti.ortu@example.test',
                        'address' => 'Jl. Semarang No. 5',
                        'is_alive' => true,
                        'is_primary_contact' => false,
                    ],
                ]),
                'origin_school' => json_encode([
                    'school_name' => 'SDN Percobaan 1 Malang',
                    'npsn' => '20533701',
                    'school_address' => 'Jl. Surabaya No. 1 Malang',
                    'graduation_year' => 2026,
                    'ijazah_number' => 'DN-05/D-SD/2026/001234',
                ]),
                'grades' => json_encode([
                    'matematika' => 92,
                    'bahasa_indonesia' => 90,
                    'ipa' => 94,
                    'rata_rata' => 92,
                ]),
            ], ['Accept' => 'application/json']);

        $reRegRes->assertOk();
        $applicant->refresh();
        $this->assertEquals('re_registration_submitted', $applicant->status);
        $this->assertCount(2, $applicant->parents);

        // Upload dokumen KTP Ayah pada tahap daftar ulang
        $ktpAyahRes = $this->actingAs($candidateUser, 'sanctum')
            ->post("/api/v1/ppdb/applications/{$applicantId}/documents", [
                'document_type' => 'KTP_AYAH',
                'file' => UploadedFile::fake()->image('ktp-ayah.jpg'),
            ], ['Accept' => 'application/json']);
        $ktpAyahRes->assertCreated();

        // Admin verifikasi daftar ulang -> Diterima Resmi (accepted_final)
        $verifyReRegRes = $this->actingAs($this->admin, 'sanctum')
            ->patchJson("/api/v1/ppdb/applications/{$applicantId}/re-registration/verify", [
                'decision' => 'approve',
                'notes' => 'Berkas lengkap dan pembayaran daftar ulang valid.',
            ]);
        $verifyReRegRes->assertOk();
        $applicant->refresh();
        $this->assertEquals('accepted_final', $applicant->status);

        // ============================================================
        // TAHAP 4: Aktivasi Akun Resmi Siswa & 1 Akun Portal Ortu Utama + Integrasi DB
        // ============================================================
        $enrollRes = $this->actingAs($this->admin, 'sanctum')
            ->postJson("/api/v1/ppdb/applications/{$applicantId}/enroll");

        $enrollRes->assertOk()
            ->assertJsonPath('data.is_idempotent', false)
            ->assertJsonStructure([
                'data' => [
                    'student',
                    'credentials' => [
                        'student' => ['username', 'email', 'password', 'whatsapp_url'],
                        'guardian' => ['full_name', 'username', 'email', 'password', 'whatsapp_url'],
                    ],
                ],
            ]);

        $student = Student::with(['guardians.user', 'user.roles', 'documents'])->where('ppdb_applicant_id', $applicantId)->firstOrFail();
        $this->assertEquals('tahfidz', $student->program_type);
        $this->assertEquals('SDN Percobaan 1 Malang', $student->origin_school_name);
        $this->assertEquals('20533701', $student->origin_school_npsn);
        $this->assertEquals('Kota Malang', $student->city);
        $this->assertEquals('Jl. Veteran No. 10', $student->ktp_address);
        $this->assertEquals('-7.960875', $student->latitude);
        $this->assertEquals('-7.955500', $student->ktp_latitude);
        $this->assertEquals(92, $student->previous_academic_scores['rata_rata']);
        $this->assertTrue($student->user->hasRole('student'));
        $this->assertEquals('0014567891', $student->user->username);
        $this->assertTrue($student->user->must_change_password);
        $this->assertTrue($student->documents->pluck('document_type')->contains('KTP_AYAH'));
        $this->assertTrue($student->documents->pluck('document_type')->contains('BUKTI_BAYAR_FORMULIR'));
        $this->assertTrue($student->documents->pluck('document_type')->contains('BUKTI_BAYAR_DAFTAR_ULANG'));

        // Verifikasi: 2 data orang tua lengkap (Ayah & Ibu) tersimpan di DB, tetapi HANYA 1 akun portal ortu utama!
        $this->assertCount(2, $student->guardians);
        $guardiansWithAccount = $student->guardians->filter(fn (Guardian $g) => $g->user_id !== null);
        $this->assertCount(1, $guardiansWithAccount);
        $primaryGuardian = $guardiansWithAccount->first();
        $this->assertEquals('Fiktif Budi Santoso', $primaryGuardian->full_name);
        $this->assertEquals('S1', $primaryGuardian->education);
        $this->assertEquals('5.000.000 - 10.000.000', $primaryGuardian->income_range);
        $this->assertEquals('Jl. Veteran No. 10, Ketawanggede', $primaryGuardian->ktp_address);
        $this->assertEquals('-7.955500', $primaryGuardian->ktp_latitude);
        $this->assertEquals('081298765432', $primaryGuardian->user->username);
        $this->assertTrue($primaryGuardian->user->must_change_password);
        $this->assertTrue($primaryGuardian->user->hasRole('guardian'));

        // Admin kirim ulang akun belajar siswa & ortu via WA
        $resendRes = $this->actingAs($this->admin, 'sanctum')
            ->postJson("/api/v1/ppdb/applications/{$applicantId}/send-portal-accounts");
        $resendRes->assertOk()
            ->assertJsonPath('data.credentials.student.username', '0014567891')
            ->assertJsonPath('data.credentials.guardian.username', '081298765432');

        // Idempotensi: panggil enroll ke-2 tidak menggandakan siswa/ortu
        $enrollRes2 = $this->actingAs($this->admin, 'sanctum')
            ->postJson("/api/v1/ppdb/applications/{$applicantId}/enroll");
        $enrollRes2->assertOk()->assertJsonPath('data.is_idempotent', true);
        $this->assertEquals(1, Student::where('ppdb_applicant_id', $applicantId)->count());
    }

    public function test_ppdb_4stage_validation_and_idor_guards(): void
    {
        // Program di luar daftar tetap ditolak
        $badProgram = $this->post('/api/v1/public/ppdb/initial-register', [
            'full_name' => 'Fiktif Test',
            'nis' => '999999',
            'origin_school' => 'SD Test',
            'program_choice' => 'program_tidak_ada',
            'whatsapp_number' => '081200000000',
            'payment_proof' => UploadedFile::fake()->image('proof.jpg'),
        ], ['Accept' => 'application/json']);
        $badProgram->assertStatus(422);

        // Unauthorized tidak bisa issue-account
        $this->postJson('/api/v1/ppdb/applications/00000000-0000-0000-0000-000000000000/issue-account')
            ->assertStatus(401);

        // Aturan bisnis: belum verifikasi pembayaran -> tidak bisa atur nilai ujian, & reject wajib alasan
        $regRes = $this->post('/api/v1/public/ppdb/initial-register', [
            'full_name' => 'Fiktif Belum Bayar',
            'nis' => '11223344',
            'origin_school' => 'SDN Uji 2 Malang',
            'program_choice' => 'reguler',
            'whatsapp_number' => '081233334444',
            'payment_proof' => UploadedFile::fake()->image('proof2.jpg'),
        ], ['Accept' => 'application/json']);
        $regRes->assertCreated();
        $unverifiedId = $regRes->json('data.id');

        // Coba input nilai ujian sebelum pembayaran diverifikasi -> 422
        $this->actingAs($this->admin, 'sanctum')
            ->patchJson("/api/v1/ppdb/applications/{$unverifiedId}/selection-stage", [
                'selection_status' => 'scheduled',
                'exam_score' => 85,
            ])
            ->assertStatus(422);

        // Tolak bukti bayar tanpa alasan -> 422
        $this->actingAs($this->admin, 'sanctum')
            ->postJson("/api/v1/ppdb/applications/{$unverifiedId}/issue-account", [
                'action' => 'reject',
            ])
            ->assertStatus(422);

        // Tolak bukti bayar dengan alasan -> 200 & payment_status = rejected
        $this->actingAs($this->admin, 'sanctum')
            ->postJson("/api/v1/ppdb/applications/{$unverifiedId}/issue-account", [
                'action' => 'reject',
                'reject_reason' => 'Foto struk buram, nominal tidak terbaca.',
            ])
            ->assertOk()
            ->assertJsonPath('data.payment_status', 'rejected')
            ->assertJsonPath('data.status', 'revision');

        // Verifikasi nilai ujian di luar rentang 0-100 -> 422
        $this->actingAs($this->admin, 'sanctum')
            ->patchJson("/api/v1/ppdb/applications/{$unverifiedId}/selection-stage", [
                'selection_status' => 'passed',
                'exam_score' => 150,
            ])
            ->assertStatus(422);
    }
}
