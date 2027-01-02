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
use Illuminate\Support\Carbon;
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
        Carbon::setTestNow(Carbon::parse('2026-12-30 09:00:00', 'Asia/Jakarta'));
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
        $regRes = $this->post('/api/v1/public/spmb/initial-register', [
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
            ->postJson("/api/v1/spmb/applications/{$applicantId}/issue-account", [
                'action' => 'approve',
            ]);

        $issueRes->assertOk()
            ->assertJsonStructure([
                'data' => ['applicant_id', 'username', 'email', 'password', 'whatsapp_number', 'whatsapp_url', 'wa_status'],
            ]);

        $issuedPassword = (string) $issueRes->json('data.password');
        $decodedIssueWa = urldecode((string) $issueRes->json('data.whatsapp_url'));
        $this->assertStringContainsString('@ppdb.smplab.sch.id', $issuedPassword);
        $this->assertStringContainsString("```{$issuedPassword}```", $decodedIssueWa);
        $this->assertStringContainsString('```'.$issueRes->json('data.email').'```', $decodedIssueWa);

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
            ->patchJson("/api/v1/spmb/applications/{$applicantId}/selection-stage", [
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
            ->getJson('/api/v1/spmb/student/selection-dashboard');
        $dashRes->assertOk()
            ->assertJsonPath('data.selection_status', 'scheduled')
            ->assertJsonPath('data.exam_location', 'Ruang Lab Komputer 1')
            ->assertJsonPath('data.can_re_register', false);

        // Admin tetapkan nilai ujian, wawancara, tes program & LULUS seleksi
        $passRes = $this->actingAs($this->admin, 'sanctum')
            ->patchJson("/api/v1/spmb/applications/{$applicantId}/selection-stage", [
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

        // Dashboard calon siswa TIDAK mengekspos angka nilai (hanya keputusan + program + daftar ulang)
        $dashScored = $this->actingAs($candidateUser, 'sanctum')
            ->getJson('/api/v1/spmb/student/selection-dashboard');
        $dashScored->assertOk()
            ->assertJsonPath('data.selection_status', 'passed')
            ->assertJsonPath('data.program_label', 'Tahfiz')
            ->assertJsonMissingPath('data.exam_score')
            ->assertJsonMissingPath('data.interview_score')
            ->assertJsonMissingPath('data.program_test_score')
            ->assertJsonMissingPath('data.final_selection_score')
            ->assertJsonPath('data.can_re_register', true);

        // ============================================================
        // TAHAP 3: Daftar Ulang & Pengisian Data Lengkap (5 Kategori + Bukti Bayar)
        // ============================================================
        $reRegProof = UploadedFile::fake()->image('bukti-daftar-ulang.png');
        $reRegRes = $this->actingAs($candidateUser, 'sanctum')
            ->post("/api/v1/spmb/applications/{$applicantId}/re-registration-data", [
                'is_draft' => 0,
                'payment_amount' => 2500000,
                'payment_proof' => $reRegProof,
                'personal' => json_encode([
                    'full_name' => 'Fiktif Aisyah Zahra',
                    'nickname' => 'Aisyah',
                    'nik' => '3573011205140001',
                    'kk_number' => '3573010101100001',
                    'akta_reg_no' => 'AKTA-3573-2014-001',
                    'nisn' => '0014567891',
                    'gender' => 'P',
                    'birth_place' => 'Malang',
                    'birth_date' => '2014-05-12',
                    'religion' => 'Islam',
                    'nationality' => 'WNI',
                    'special_needs' => 'Tidak Ada',
                    'whatsapp_number' => '081234567890',
                    'email' => 'aisyah.fiktif@example.test',
                    'child_order' => 1,
                    'siblings_count' => 2,
                    'siblings_step_count' => 0,
                    'siblings_foster_count' => 0,
                    'blood_type' => 'O',
                    'orphan_status' => 'Tidak',
                    'home_language' => 'Bahasa Indonesia',
                    'living_with' => 'Orang Tua',
                    'distance_km' => 2.4,
                    'travel_time_minutes' => 15,
                    'transportation_mode' => 'Antar Jemput',
                    'height_cm' => 152,
                    'weight_kg' => 44,
                    'head_circumference_cm' => 54,
                    'hobby' => 'Membaca & Sains',
                    'aspiration' => 'Dokter',
                    'arts_interest' => 'Kaligrafi',
                    'sports_interest' => 'Bulu Tangkis',
                    'organization_interest' => 'OSIS',
                    'address' => 'Jl. Semarang No. 5',
                    'rt_rw' => '002/005',
                    'dusun' => 'Sumbersari Tengah',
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
                    'ktp_dusun' => 'Ketawanggede Barat',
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
                        'religion' => 'Islam',
                        'nationality' => 'WNI',
                        'special_needs' => 'Tidak Ada',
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
                        'rt_rw' => '002/005',
                        'dusun' => 'Sumbersari Tengah',
                        'village' => 'Sumbersari',
                        'district' => 'Lowokwaru',
                        'city' => 'Kota Malang',
                        'province' => 'Jawa Timur',
                        'postal_code' => '65145',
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
                        'religion' => 'Islam',
                        'nationality' => 'WNI',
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
                    'paud_formal' => true,
                    'paud_nonformal' => false,
                    'school_name' => 'SDN Percobaan 1 Malang',
                    'npsn' => '20533701',
                    'school_address' => 'Jl. Surabaya No. 1 Malang',
                    'sd_district' => 'Lowokwaru',
                    'sd_city' => 'Kota Malang',
                    'sd_province' => 'Jawa Timur',
                    'graduation_year' => 2026,
                    'ijazah_number' => 'DN-05/D-SD/2026/001234',
                    'ijazah_date' => '2026-06-15',
                    'sd_study_duration_years' => 6,
                    'admission_type' => 'Baru',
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
            ->post("/api/v1/spmb/applications/{$applicantId}/documents", [
                'document_type' => 'KTP_AYAH',
                'file' => UploadedFile::fake()->image('ktp-ayah.jpg'),
            ], ['Accept' => 'application/json']);
        $ktpAyahRes->assertCreated();

        // Admin verifikasi daftar ulang -> Diterima Resmi (accepted_final)
        $verifyReRegRes = $this->actingAs($this->admin, 'sanctum')
            ->patchJson("/api/v1/spmb/applications/{$applicantId}/re-registration/verify", [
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
            ->postJson("/api/v1/spmb/applications/{$applicantId}/enroll");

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

        $studentWaText = urldecode((string) $enrollRes->json('data.credentials.student.whatsapp_url'));
        $guardianWaText = urldecode((string) $enrollRes->json('data.credentials.guardian.whatsapp_url'));
        $this->assertStringContainsString('```'.$enrollRes->json('data.credentials.student.password').'```', $studentWaText);
        $this->assertStringContainsString('```'.$enrollRes->json('data.credentials.guardian.password').'```', $guardianWaText);

        $student = Student::with(['guardians.user', 'user.roles', 'documents'])->where('ppdb_applicant_id', $applicantId)->firstOrFail();
        $this->assertEquals('tahfidz', $student->program_type);
        $this->assertEquals('Aisyah', $student->nickname);
        $this->assertEquals('AKTA-3573-2014-001', $student->akta_reg_no);
        $this->assertEquals('O', $student->blood_type);
        $this->assertEquals(152, $student->height_cm);
        $this->assertEquals(44, $student->weight_kg);
        $this->assertEquals(54, $student->head_circumference_cm);
        $this->assertEquals(2.4, (float) $student->distance_km);
        $this->assertEquals(15, $student->travel_time_minutes);
        $this->assertEquals('Antar Jemput', $student->transportation_mode);
        $this->assertEquals('Membaca & Sains', $student->hobby);
        $this->assertEquals('Dokter', $student->aspiration);
        $this->assertEquals('Sumbersari Tengah', $student->dusun);
        $this->assertEquals('Ketawanggede Barat', $student->ktp_dusun);
        $this->assertTrue((bool) $student->paud_formal);
        $this->assertFalse((bool) $student->paud_nonformal);
        $this->assertEquals('Kota Malang', $student->sd_city);
        $this->assertEquals('SDN Percobaan 1 Malang', $student->origin_school_name);
        $this->assertEquals('20533701', $student->origin_school_npsn);
        $this->assertEquals('Kota Malang', $student->city);
        $this->assertEquals('Jl. Veteran No. 10', $student->ktp_address);
        $this->assertEquals('-7.960875', $student->latitude);
        $this->assertEquals('-7.955500', $student->ktp_latitude);
        $this->assertEquals(92, $student->previous_academic_scores['rata_rata']);
        $this->assertTrue($student->user->hasRole('student'));
        $this->assertEquals('0014567891', $student->user->username);
        $this->assertFalse($student->user->must_change_password);
        $this->assertTrue($student->documents->pluck('document_type')->contains('KTP_AYAH'));
        $this->assertTrue($student->documents->pluck('document_type')->contains('BUKTI_BAYAR_FORMULIR'));
        $this->assertTrue($student->documents->pluck('document_type')->contains('BUKTI_BAYAR_DAFTAR_ULANG'));

        // Verifikasi: 2 data orang tua lengkap (Ayah & Ibu) tersimpan di DB, tetapi HANYA 1 akun portal ortu utama!
        $this->assertCount(2, $student->guardians);
        $guardiansWithAccount = $student->guardians->filter(fn (Guardian $g) => $g->user_id !== null);
        $this->assertCount(1, $guardiansWithAccount);
        $primaryGuardian = $guardiansWithAccount->first();
        $this->assertEquals('Fiktif Budi Santoso', $primaryGuardian->full_name);
        $this->assertEquals('Islam', $primaryGuardian->religion);
        $this->assertEquals('Sumbersari Tengah', $primaryGuardian->dusun);
        $this->assertEquals('Kota Malang', $primaryGuardian->city);
        $this->assertEquals('S1', $primaryGuardian->education);
        $this->assertEquals('5.000.000 - 10.000.000', $primaryGuardian->income_range);
        $this->assertEquals('Jl. Veteran No. 10, Ketawanggede', $primaryGuardian->ktp_address);
        $this->assertEquals('-7.955500', $primaryGuardian->ktp_latitude);
        $this->assertEquals('081298765432', $primaryGuardian->user->username);
        $this->assertFalse($primaryGuardian->user->must_change_password);
        $this->assertTrue($primaryGuardian->user->hasRole('guardian'));

        // Admin kirim ulang akun belajar siswa & ortu via WA
        $resendRes = $this->actingAs($this->admin, 'sanctum')
            ->postJson("/api/v1/spmb/applications/{$applicantId}/send-portal-accounts");
        $resendRes->assertOk()
            ->assertJsonPath('data.credentials.student.username', '0014567891')
            ->assertJsonPath('data.credentials.guardian.username', '081298765432');

        // Idempotensi: panggil enroll ke-2 tidak menggandakan siswa/ortu
        $enrollRes2 = $this->actingAs($this->admin, 'sanctum')
            ->postJson("/api/v1/spmb/applications/{$applicantId}/enroll");
        $enrollRes2->assertOk()->assertJsonPath('data.is_idempotent', true);
        $this->assertEquals(1, Student::where('ppdb_applicant_id', $applicantId)->count());
    }

    public function test_ppdb_4stage_validation_and_idor_guards(): void
    {
        // Program di luar daftar tetap ditolak
        $badProgram = $this->post('/api/v1/public/spmb/initial-register', [
            'full_name' => 'Fiktif Test',
            'nis' => '999999',
            'origin_school' => 'SD Test',
            'program_choice' => 'program_tidak_ada',
            'whatsapp_number' => '081200000000',
            'payment_proof' => UploadedFile::fake()->image('proof.jpg'),
        ], ['Accept' => 'application/json']);
        $badProgram->assertStatus(422);

        // Unauthorized tidak bisa issue-account
        $this->postJson('/api/v1/spmb/applications/00000000-0000-0000-0000-000000000000/issue-account')
            ->assertStatus(401);

        // Aturan bisnis: belum verifikasi pembayaran -> tidak bisa atur nilai ujian, & reject wajib alasan
        $regRes = $this->post('/api/v1/public/spmb/initial-register', [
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
            ->patchJson("/api/v1/spmb/applications/{$unverifiedId}/selection-stage", [
                'selection_status' => 'scheduled',
                'exam_score' => 85,
            ])
            ->assertStatus(422);

        // Tolak bukti bayar tanpa alasan -> 422
        $this->actingAs($this->admin, 'sanctum')
            ->postJson("/api/v1/spmb/applications/{$unverifiedId}/issue-account", [
                'action' => 'reject',
            ])
            ->assertStatus(422);

        // Tolak bukti bayar dengan alasan -> 200 & payment_status = rejected
        $this->actingAs($this->admin, 'sanctum')
            ->postJson("/api/v1/spmb/applications/{$unverifiedId}/issue-account", [
                'action' => 'reject',
                'reject_reason' => 'Foto struk buram, nominal tidak terbaca.',
            ])
            ->assertOk()
            ->assertJsonPath('data.payment_status', 'rejected')
            ->assertJsonPath('data.status', 'revision');

        // Verifikasi nilai ujian di luar rentang 0-100 -> 422
        $this->actingAs($this->admin, 'sanctum')
            ->patchJson("/api/v1/spmb/applications/{$unverifiedId}/selection-stage", [
                'selection_status' => 'passed',
                'exam_score' => 150,
            ])
            ->assertStatus(422);
    }

    public function test_spmb_2027_initial_register_fields_and_sequential_registration_number(): void
    {
        $wave2 = PPDBWave::create([
            'name' => 'Gelombang 2 (Maret 2027)',
            'open_at' => now()->addDays(40),
            'close_at' => now()->addDays(90),
            'result_publish_at' => now()->addDays(95),
            'status' => 'draft',
        ]);

        $res1 = $this->post('/api/v1/public/spmb/initial-register', [
            'full_name' => 'fiktif ahmad fauzi',
            'gender' => 'L',
            'nisn' => '0012345678',
            'origin_school' => 'SDN Percobaan 1 Malang',
            'program_choice' => 'reguler',
            'whatsapp_number' => '081234567890',
            'mother_name' => 'fiktif siti aminah',
            'payment_proof' => UploadedFile::fake()->image('bukti1.jpg'),
        ], ['Accept' => 'application/json']);

        $res1->assertCreated()
            ->assertJsonPath('data.registration_no', '3599-27-01-001')
            ->assertJsonPath('data.full_name', 'FIKTIF AHMAD FAUZI')
            ->assertJsonPath('data.gender', 'L')
            ->assertJsonPath('data.nisn', '0012345678')
            ->assertJsonPath('data.mother_name', 'FIKTIF SITI AMINAH');

        $res2 = $this->post('/api/v1/public/spmb/initial-register', [
            'full_name' => 'fiktif zahra',
            'gender' => 'P',
            'nisn' => '0012345679',
            'origin_school' => 'SDN Percobaan 2 Malang',
            'program_choice' => 'icp',
            'whatsapp_number' => '081234567891',
            'mother_name' => 'fiktif dewi',
            'payment_proof' => UploadedFile::fake()->image('bukti2.jpg'),
        ], ['Accept' => 'application/json']);

        $res2->assertCreated()
            ->assertJsonPath('data.registration_no', '3599-27-01-002');

        $resWave2 = $this->post('/api/v1/public/spmb/initial-register', [
            'wave_id' => $wave2->id,
            'full_name' => 'fiktif gelombang dua',
            'gender' => 'L',
            'nisn' => '0012345680',
            'origin_school' => 'SDN Percobaan 3 Malang',
            'program_choice' => 'tahfidz',
            'whatsapp_number' => '081234567892',
            'mother_name' => 'fiktif fatimah',
            'payment_proof' => UploadedFile::fake()->image('bukti3.jpg'),
        ], ['Accept' => 'application/json']);

        $resWave2->assertCreated()
            ->assertJsonPath('data.registration_no', '3599-27-02-001');

        $firstApplicant = Applicant::with('parents')->findOrFail($res1->json('data.id'));
        $this->assertEquals('3599-27-01-001', $firstApplicant->registration_no);
        $this->assertEquals('FIKTIF SITI AMINAH', $firstApplicant->parents->firstWhere('parent_type', 'ibu')?->name);
    }

    public function test_tahfiz_alias_program_track_matching_selection_reversion_doc_verify_and_activation_listing(): void
    {
        $tahfidzTrack = PPDBTrack::create([
            'wave_id' => $this->wave->id,
            'code' => 'tahfidz',
            'name' => 'Program Tahfiz',
            'quota' => 64,
        ]);

        // 1. Kirim 'tahfiz' (ejaan baru) -> harus tetap ternormalisasi ke 'tahfidz' & cocok ke track tahfidz
        $regRes = $this->post('/api/v1/public/spmb/initial-register', [
            'full_name' => 'Fiktif Hafidz Putra',
            'nisn' => '0099887766',
            'origin_school' => 'SDIT Fiktif Malang',
            'program_choice' => 'tahfiz',
            'whatsapp_number' => '081277788899',
            'payment_proof' => UploadedFile::fake()->image('bukti-tahfiz.jpg'),
        ], ['Accept' => 'application/json']);

        $regRes->assertCreated()
            ->assertJsonPath('data.program_choice', 'tahfidz');

        $applicantId = $regRes->json('data.id');
        $applicant = Applicant::findOrFail($applicantId);
        $this->assertEquals($tahfidzTrack->id, $applicant->track_id);

        // Tahap 1: Setujui pembayaran & terbitkan akun
        $this->actingAs($this->admin, 'sanctum')
            ->postJson("/api/v1/spmb/applications/{$applicantId}/issue-account", [
                'action' => 'approve',
            ])
            ->assertOk();

        // Tahap 2: Tandai passed -> lalu kembalikan ke scheduled (harus revert status & decision)
        $this->actingAs($this->admin, 'sanctum')
            ->patchJson("/api/v1/spmb/applications/{$applicantId}/selection-stage", [
                'selection_status' => 'passed',
                'exam_score' => 85,
                'interview_score' => 90,
            ])
            ->assertOk()
            ->assertJsonPath('data.status', 'selected')
            ->assertJsonPath('data.decision', 'diterima');

        $this->actingAs($this->admin, 'sanctum')
            ->patchJson("/api/v1/spmb/applications/{$applicantId}/selection-stage", [
                'selection_status' => 'scheduled',
                'exam_schedule_at' => now()->addDays(2)->toIso8601String(),
                'exam_location' => 'Lab Bahasa',
            ])
            ->assertOk()
            ->assertJsonPath('data.status', 'verified')
            ->assertJsonPath('data.decision', null);

        // Tandai failed -> tersembunyi di stage=selection default, namun muncul saat include_rejected=1
        $this->actingAs($this->admin, 'sanctum')
            ->patchJson("/api/v1/spmb/applications/{$applicantId}/selection-stage", [
                'selection_status' => 'failed',
            ])
            ->assertOk()
            ->assertJsonPath('data.status', 'rejected');

        $defaultSelIds = collect($this->actingAs($this->admin, 'sanctum')
            ->getJson('/api/v1/spmb/applications?stage=selection')
            ->assertOk()
            ->json('data'))->pluck('id')->all();
        $this->assertNotContains($applicantId, $defaultSelIds);

        $allSelIds = collect($this->actingAs($this->admin, 'sanctum')
            ->getJson('/api/v1/spmb/applications?stage=selection&include_rejected=1')
            ->assertOk()
            ->json('data'))->pluck('id')->all();
        $this->assertContains($applicantId, $allSelIds);

        // Luluskan kembali & cek GET detail (presentDetail) memuat seluruh field Tahap 1-3
        $this->actingAs($this->admin, 'sanctum')
            ->patchJson("/api/v1/spmb/applications/{$applicantId}/selection-stage", [
                'selection_status' => 'passed',
                'exam_score' => 90,
                'interview_score' => 94,
                'program_test_score' => 96,
            ])
            ->assertOk();

        $this->actingAs($this->admin, 'sanctum')
            ->getJson("/api/v1/spmb/applications/{$applicantId}")
            ->assertOk()
            ->assertJsonPath('data.program_label', 'Tahfiz')
            ->assertJsonPath('data.payment_status', 'verified')
            ->assertJsonPath('data.exam_location', 'Lab Bahasa')
            ->assertJsonPath('data.exam_score', 90)
            ->assertJsonPath('data.interview_score', 94)
            ->assertJsonPath('data.program_test_score', 96);

        // Tahap 3: Calon murid unggah bukti bayar daftar ulang + dokumen KTP_AYAH
        $applicant->refresh();
        $candidateUser = User::findOrFail($applicant->user_id);

        $this->actingAs($candidateUser, 'sanctum')
            ->post("/api/v1/spmb/applications/{$applicantId}/re-registration-data", [
                'is_draft' => 0,
                'payment_amount' => 2500000,
                'payment_proof' => UploadedFile::fake()->image('bayar-daftar-ulang.jpg'),
                'personal' => json_encode([
                    'full_name' => 'Fiktif Hafidz Putra',
                    'nik' => '3573011111140009',
                    'nisn' => '0099887766',
                    'gender' => 'L',
                    'birth_place' => 'Malang',
                    'birth_date' => '2014-01-11',
                    'whatsapp_number' => '081277788899',
                ]),
                'parents' => json_encode([
                    [
                        'parent_type' => 'ayah',
                        'name' => 'Fiktif Hendra',
                        'whatsapp_number' => '081288899900',
                        'is_primary_contact' => true,
                    ],
                ]),
            ], ['Accept' => 'application/json'])
            ->assertOk();

        $docRes = $this->actingAs($candidateUser, 'sanctum')
            ->post("/api/v1/spmb/applications/{$applicantId}/documents", [
                'document_type' => 'KTP_AYAH',
                'file' => UploadedFile::fake()->image('ktp-ayah-revisi.jpg'),
            ], ['Accept' => 'application/json'])
            ->assertCreated();
        $docId = $docRes->json('data.id');

        // Admin tolak dokumen KTP_AYAH -> persetujuan daftar ulang wajib terblokir (422)
        $this->actingAs($this->admin, 'sanctum')
            ->patchJson("/api/v1/spmb/documents/{$docId}/verify", [
                'status' => 'ditolak',
                'reject_reason' => 'Foto KTP terpotong.',
            ])
            ->assertOk();

        $this->actingAs($this->admin, 'sanctum')
            ->patchJson("/api/v1/spmb/applications/{$applicantId}/re-registration/verify", [
                'decision' => 'approve',
            ])
            ->assertStatus(422);

        // Perbaiki status dokumen jadi valid -> approve daftar ulang berhasil
        $this->actingAs($this->admin, 'sanctum')
            ->patchJson("/api/v1/spmb/documents/{$docId}/verify", [
                'status' => 'valid',
            ])
            ->assertOk();

        $this->actingAs($this->admin, 'sanctum')
            ->patchJson("/api/v1/spmb/applications/{$applicantId}/re-registration/verify", [
                'decision' => 'approve',
                'notes' => 'Semua berkas valid.',
            ])
            ->assertOk();

        // Guard: status accepted_final tidak boleh diturunkan ke scheduled via selection-stage
        $this->actingAs($this->admin, 'sanctum')
            ->patchJson("/api/v1/spmb/applications/{$applicantId}/selection-stage", [
                'selection_status' => 'scheduled',
            ])
            ->assertStatus(422);

        // Tahap 4: Enroll -> harus tetap muncul di stage=activation (agar bisa Kirim Akun WA)
        $this->actingAs($this->admin, 'sanctum')
            ->postJson("/api/v1/spmb/applications/{$applicantId}/enroll")
            ->assertOk();

        $activationIds = collect($this->actingAs($this->admin, 'sanctum')
            ->getJson('/api/v1/spmb/applications?stage=activation')
            ->assertOk()
            ->json('data'))->pluck('id')->all();
        $this->assertContains($applicantId, $activationIds);
    }

    public function test_be_ppdb_wave_stage_classification_filter_and_export(): void
    {
        $regRes = $this->post('/api/v1/public/ppdb/initial-register', [
            'full_name' => 'Fiktif Tahap Siswa',
            'nisn' => '0099112233',
            'origin_school' => 'SDN Fiktif 02',
            'program_choice' => 'reguler',
            'whatsapp_number' => '081234560001',
            'payment_proof' => UploadedFile::fake()->image('proof.jpg'),
        ], ['Accept' => 'application/json']);

        $regRes->assertCreated();
        $applicantId = (string) $regRes->json('data.id');

        // Validasi gagal bila applicant_ids kosong
        $this->actingAs($this->admin, 'sanctum')
            ->postJson('/api/v1/ppdb/applications/classify-wave-stage', [
                'applicant_ids' => [],
                'wave_stage' => 'Tahap 2',
            ])
            ->assertStatus(422);

        // Klasifikasi ke Gelombang + Tahap 2
        $classifyRes = $this->actingAs($this->admin, 'sanctum')
            ->postJson('/api/v1/ppdb/applications/classify-wave-stage', [
                'applicant_ids' => [$applicantId],
                'wave_id' => $this->wave->id,
                'wave_stage' => 'Tahap 2',
            ]);

        $classifyRes->assertOk()
            ->assertJsonPath('data.updated_count', 1)
            ->assertJsonPath('data.wave_stage', 'Tahap 2');

        // Filter per Gelombang + Tahap 2 mengembalikan pendaftar
        $filteredIds = collect($this->actingAs($this->admin, 'sanctum')
            ->getJson("/api/v1/ppdb/applications?wave_id={$this->wave->id}&wave_stage=Tahap+2")
            ->assertOk()
            ->json('data'))->pluck('id')->all();
        $this->assertContains($applicantId, $filteredIds);

        // Ekspor XLSX per stage=all + wave_stage=Tahap 2 berhasil
        $exportRes = $this->actingAs($this->admin, 'sanctum')
            ->get("/api/v1/ppdb/exports/applications?stage=all&wave_id={$this->wave->id}&wave_stage=Tahap+2&format=xlsx");
        $exportRes->assertOk();
        $this->assertStringContainsString('application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', (string) $exportRes->headers->get('Content-Type'));
    }

    public function test_be_ppdb_operational_hours_and_login_expiry_after_first_login(): void
    {
        // 1. Di luar jam operasional (malam 21:00 WIB) -> ditolak 422
        Carbon::setTestNow(Carbon::parse('2026-12-30 21:00:00', 'Asia/Jakarta'));
        $this->post('/api/v1/public/spmb/initial-register', [
            'full_name' => 'Fiktif Pendaftar Malam',
            'nisn' => '0099112299',
            'origin_school' => 'SDN Fiktif 03',
            'program_choice' => 'reguler',
            'whatsapp_number' => '081234560099',
            'payment_proof' => UploadedFile::fake()->image('proof.jpg'),
        ], ['Accept' => 'application/json'])->assertStatus(422);

        // 2. Hari Minggu -> ditolak 422
        Carbon::setTestNow(Carbon::parse('2027-01-03 09:00:00', 'Asia/Jakarta'));
        $this->post('/api/v1/public/spmb/initial-register', [
            'full_name' => 'Fiktif Pendaftar Minggu',
            'nisn' => '0099112298',
            'origin_school' => 'SDN Fiktif 03',
            'program_choice' => 'reguler',
            'whatsapp_number' => '081234560098',
            'payment_proof' => UploadedFile::fake()->image('proof.jpg'),
        ], ['Accept' => 'application/json'])->assertStatus(422);

        // 3. Kembali ke jam operasional Rabu 09:00 WIB -> berhasil + birth_date tersimpan
        Carbon::setTestNow(Carbon::parse('2026-12-30 09:00:00', 'Asia/Jakarta'));
        $regRes = $this->post('/api/v1/public/spmb/initial-register', [
            'full_name' => 'Fiktif Pendaftar Pagi',
            'birth_date' => '2014-05-12',
            'nisn' => '0099112297',
            'origin_school' => 'SDN Fiktif 03',
            'program_choice' => 'reguler',
            'whatsapp_number' => '081234560097',
            'payment_proof' => UploadedFile::fake()->image('proof.jpg'),
        ], ['Accept' => 'application/json'])->assertCreated();

        $applicantId = (string) $regRes->json('data.id');
        $this->assertEquals('2014-05-12', Applicant::findOrFail($applicantId)->birth_date?->format('Y-m-d'));

        $issueRes = $this->actingAs($this->admin, 'sanctum')
            ->postJson("/api/v1/spmb/applications/{$applicantId}/issue-account", ['action' => 'approve'])
            ->assertOk();

        $this->assertStringContainsString('/spmb/masuk', urldecode((string) $issueRes->json('data.whatsapp_url')));
        $email = (string) $issueRes->json('data.email');
        $password = (string) $issueRes->json('data.password');

        // Login pertama dalam 24 jam -> berhasil & login_expires_at dibersihkan
        $this->postJson('/api/v1/spmb/login', [
            'identifier' => $email,
            'password' => $password,
        ])->assertOk();

        // Setelah > 24 jam, akun yang sudah pernah login TIDAK terkunci
        Carbon::setTestNow(Carbon::parse('2027-01-02 10:00:00', 'Asia/Jakarta'));
        $this->postJson('/api/v1/spmb/login', [
            'identifier' => $email,
            'password' => $password,
        ])->assertOk();
    }

    protected function tearDown(): void
    {
        Carbon::setTestNow();
        parent::tearDown();
    }
}
