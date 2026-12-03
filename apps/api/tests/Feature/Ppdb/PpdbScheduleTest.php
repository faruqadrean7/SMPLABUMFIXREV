<?php

namespace Tests\Feature\Ppdb;

use App\Models\Permission;
use App\Models\Role;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Tests\TestCase;

class PpdbScheduleTest extends TestCase
{
    use RefreshDatabase;

    private User $admin;

    protected function setUp(): void
    {
        parent::setUp();

        $role = Role::ensureSystemRole('super_admin', 'Super Admin');
        $perm = Permission::firstOrCreate(['code' => 'ppdb.wave.manage'], ['description' => 'ppdb.wave.manage']);
        $role->permissions()->syncWithoutDetaching([$perm->id]);

        $this->admin = User::create([
            'username' => 'admin_jadwal_test',
            'email' => 'admin.jadwal@test.local',
            'password_hash' => Hash::make('Secret123!'),
            'status' => 'active',
        ]);
        $this->admin->roles()->attach($role->id);
    }

    public function test_admin_dapat_menyimpan_jadwal_dan_publik_melihat_jadwal_terbit(): void
    {
        $payload = [
            'academic_year' => '2026/2027',
            'registration_start' => '2026-01-05',
            'registration_end' => '2026-02-28',
            'exam_date' => '2026-03-07',
            'exam_time' => '08:00',
            'exam_location' => 'Gedung A SMP Laboratorium UM',
            'interview_date' => '2026-03-09',
            'interview_time' => '09:00',
            'interview_location' => 'Ruang BK',
            'announcement_date' => '2026-03-14',
            're_registration_start' => '2026-03-16',
            're_registration_end' => '2026-03-21',
            'registration_fee_note' => 'Rp 150.000',
            'notes' => 'Hadir 30 menit sebelum ujian.',
            'is_published' => true,
        ];

        $this->actingAs($this->admin, 'sanctum')
            ->putJson('/api/v1/ppdb/schedule', $payload)
            ->assertOk()
            ->assertJsonPath('data.academic_year', '2026/2027')
            ->assertJsonPath('data.exam_time', '08:00')
            ->assertJsonPath('data.is_published', true);

        // Landing page publik membaca jadwal yang sama, tanpa login.
        $this->getJson('/api/v1/public/ppdb/schedule')
            ->assertOk()
            ->assertJsonPath('data.exam_date', '2026-03-07')
            ->assertJsonPath('data.exam_location', 'Gedung A SMP Laboratorium UM')
            ->assertJsonPath('data.has_schedule', true)
            ->assertJsonPath('data.is_published', true);
    }

    public function test_jadwal_default_kosong_dan_belum_terbit(): void
    {
        $this->getJson('/api/v1/public/ppdb/schedule')
            ->assertOk()
            ->assertJsonPath('data.has_schedule', false)
            ->assertJsonPath('data.is_published', false);
    }

    public function test_validasi_urutan_tanggal_ditolak(): void
    {
        $this->actingAs($this->admin, 'sanctum')
            ->putJson('/api/v1/ppdb/schedule', [
                'exam_date' => '2026-03-10',
                'interview_date' => '2026-03-08',
                'is_published' => true,
            ])
            ->assertStatus(422)
            ->assertJsonValidationErrors(['interview_date']);
    }

    public function test_hanya_admin_berizin_yang_boleh_mengubah_jadwal(): void
    {
        $guru = User::create([
            'username' => 'guru_jadwal_test',
            'email' => 'guru.jadwal@test.local',
            'password_hash' => Hash::make('Secret123!'),
            'status' => 'active',
        ]);

        $this->actingAs($guru, 'sanctum')
            ->putJson('/api/v1/ppdb/schedule', ['academic_year' => '2026/2027'])
            ->assertForbidden();
    }

    public function test_admin_dapat_mengatur_kuota_dan_verifikasi_berkas_timeline_spmb(): void
    {
        $school = \App\Models\School::create([
            'name' => 'SMP Lab Test Timeline',
            'npsn' => '99887766',
        ]);

        $wave = \App\Models\PPDBWave::create([
            'school_id' => $school->id,
            'name' => 'Gelombang 1 Timeline',
            'open_at' => now()->subDay(),
            'close_at' => now()->addDays(14),
            'result_publish_at' => now()->addDays(20),
            'status' => 'aktif',
        ]);

        $track = \App\Models\PPDBTrack::create([
            'wave_id' => $wave->id,
            'code' => 'REG',
            'name' => 'Jalur Reguler',
            'quota' => 50,
            'score_formula' => ['rapor_weight' => 100],
        ]);

        \App\Models\Applicant::create([
            'wave_id' => $wave->id,
            'track_id' => $track->id,
            'registration_no' => 'PPDB-2026-TL01',
            'nik_enc' => '3573010101120001',
            'full_name' => 'Pendaftar Aktif Satu',
            'birth_date' => '2013-04-01',
            'status' => 'submitted',
        ]);

        // Ditolak/draft tidak mengurangi kuota tersisa
        \App\Models\Applicant::create([
            'wave_id' => $wave->id,
            'track_id' => $track->id,
            'registration_no' => 'PPDB-2026-TL02',
            'nik_enc' => '3573010101120002',
            'full_name' => 'Pendaftar Draft',
            'birth_date' => '2013-04-02',
            'status' => 'draft',
        ]);

        $this->actingAs($this->admin, 'sanctum')
            ->putJson('/api/v1/ppdb/schedule', [
                'academic_year' => '2026/2027',
                'wave_name' => 'Gelombang 1 - Reguler & Prestasi',
                'registration_start' => '2026-05-01',
                'registration_end' => '2026-05-30',
                'verification_start' => '2026-06-01',
                'verification_end' => '2026-06-02',
                'announcement_date' => '2026-06-05',
                're_registration_start' => '2026-06-08',
                're_registration_end' => '2026-06-12',
                'total_quota' => 100,
                'offline_filled_quota' => 4,
                'is_published' => true,
            ])
            ->assertOk()
            ->assertJsonPath('data.wave_name', 'Gelombang 1 - Reguler & Prestasi')
            ->assertJsonPath('data.verification_start', '2026-06-01')
            ->assertJsonPath('data.verification_end', '2026-06-02')
            ->assertJsonPath('data.quota_summary.total_quota', 100)
            ->assertJsonPath('data.quota_summary.system_filled_quota', 1)
            ->assertJsonPath('data.quota_summary.offline_filled_quota', 4)
            ->assertJsonPath('data.quota_summary.filled_quota', 5)
            ->assertJsonPath('data.quota_summary.remaining_quota', 95)
            ->assertJsonPath('data.quota_summary.source', 'timeline_setting');
    }

    public function test_admin_dapat_mengatur_alur_pendaftaran_dan_jalur_bergambar(): void
    {
        $payload = [
            'is_published' => true,
            'flow_title' => 'Alur Pendaftaran — 3 Langkah Cepat',
            'flow_subtitle' => 'Langkah ringkas mendaftar di SMP Laboratorium UM.',
            'flow_steps' => [
                ['step' => '01', 'icon' => 'FileText', 'title' => 'Isi Formulir', 'desc' => 'Lengkapi formulir online'],
                ['step' => '02', 'icon' => 'Users', 'title' => 'Wawancara', 'desc' => 'Ikuti sesi wawancara'],
                ['step' => '03', 'icon' => 'GraduationCap', 'title' => 'Daftar Ulang', 'desc' => 'Konfirmasi dan aktifkan akun'],
            ],
            'track_cards' => [
                [
                    'code' => 'ICP',
                    'title' => 'Jalur ICP Internasional',
                    'quota_label' => 'Kuota 30 Kursi',
                    'description' => 'Program kelas internasional berbasis Cambridge.',
                    'highlights' => ['Bahasa Inggris intensif', 'Pembinaan olimpiade'],
                    'image_url' => '/images/news-lesson-study.jpg',
                    'accent' => 'teal',
                    'cta_label' => 'Daftar Jalur ICP',
                ],
            ],
        ];

        $this->actingAs($this->admin, 'sanctum')
            ->putJson('/api/v1/ppdb/schedule', $payload)
            ->assertOk()
            ->assertJsonPath('data.flow_title', 'Alur Pendaftaran — 3 Langkah Cepat')
            ->assertJsonCount(3, 'data.flow_steps')
            ->assertJsonCount(1, 'data.track_cards')
            ->assertJsonPath('data.track_cards.0.image_url', '/images/news-lesson-study.jpg');

        $this->getJson('/api/v1/public/ppdb/schedule')
            ->assertOk()
            ->assertJsonCount(3, 'data.flow_steps')
            ->assertJsonPath('data.track_cards.0.title', 'Jalur ICP Internasional');

        // Tolak URL gambar berbahaya
        $this->actingAs($this->admin, 'sanctum')
            ->putJson('/api/v1/ppdb/schedule', [
                'track_cards' => [
                    [
                        'title' => 'Jalur XSS',
                        'image_url' => 'javascript:alert(1)',
                        'accent' => 'navy',
                    ],
                ],
            ])
            ->assertStatus(422)
            ->assertJsonValidationErrors(['track_cards.0.image_url']);
    }

    public function test_admin_dapat_mengatur_kuota_per_program_siswa_dan_rombel(): void
    {
        $school = \App\Models\School::create([
            'name' => 'SMP Lab Test Program Quota',
            'npsn' => '11223344',
        ]);

        $wave = \App\Models\PPDBWave::create([
            'school_id' => $school->id,
            'name' => 'Gelombang 1 Program',
            'open_at' => now()->subDay(),
            'close_at' => now()->addDays(14),
            'result_publish_at' => now()->addDays(20),
            'status' => 'aktif',
        ]);

        $track = \App\Models\PPDBTrack::create([
            'wave_id' => $wave->id,
            'code' => 'REG',
            'name' => 'Jalur Reguler',
            'quota' => 50,
            'score_formula' => ['rapor_weight' => 100],
        ]);

        \App\Models\Applicant::create([
            'wave_id' => $wave->id,
            'track_id' => $track->id,
            'registration_no' => 'PPDB-2026-PQ01',
            'nik_enc' => '3573010101120091',
            'full_name' => 'Siswa Reguler 1',
            'birth_date' => '2013-04-01',
            'program_choice' => 'reguler',
            'status' => 'submitted',
        ]);

        \App\Models\Applicant::create([
            'wave_id' => $wave->id,
            'track_id' => $track->id,
            'registration_no' => 'PPDB-2026-PQ02',
            'nik_enc' => '3573010101120092',
            'full_name' => 'Siswa ICP 1',
            'birth_date' => '2013-04-02',
            'program_choice' => 'icp',
            'status' => 'verified',
        ]);

        $this->actingAs($this->admin, 'sanctum')
            ->putJson('/api/v1/ppdb/schedule', [
                'is_published' => true,
                'payment_bank_name' => 'Bank Jatim Virtual Account',
                'payment_va_number' => '88100020260001',
                'payment_account_name' => 'SMP Laboratorium UM',
                'program_quotas' => [
                    ['code' => 'reguler', 'rombel_count' => 4, 'student_quota' => 120, 'offline_filled_quota' => 0],
                    ['code' => 'tahfidz', 'rombel_count' => 1, 'student_quota' => 28, 'offline_filled_quota' => 0],
                    ['code' => 'icp', 'rombel_count' => 2, 'student_quota' => 48, 'offline_filled_quota' => 0],
                    ['code' => 'inklusi', 'rombel_count' => 1, 'student_quota' => 16, 'offline_filled_quota' => 0],
                ],
            ])
            ->assertOk()
            ->assertJsonPath('data.payment_bank_name', 'Bank Jatim Virtual Account')
            ->assertJsonPath('data.payment_va_number', '88100020260001')
            ->assertJsonPath('data.payment_account_name', 'SMP Laboratorium UM')
            ->assertJsonPath('data.quota_summary.total_quota', 212)
            ->assertJsonPath('data.quota_summary.total_rombel', 8)
            ->assertJsonPath('data.quota_summary.remaining_quota', 210)
            ->assertJsonPath('data.quota_summary.source', 'program_quotas')
            ->assertJsonPath('data.program_quotas_summary.0.code', 'reguler')
            ->assertJsonPath('data.program_quotas_summary.0.rombel_count', 4)
            ->assertJsonPath('data.program_quotas_summary.0.student_quota', 120)
            ->assertJsonPath('data.program_quotas_summary.0.remaining_quota', 119)
            ->assertJsonPath('data.program_quotas_summary.2.code', 'icp')
            ->assertJsonPath('data.program_quotas_summary.2.rombel_count', 2)
            ->assertJsonPath('data.program_quotas_summary.2.remaining_quota', 47);

        $this->getJson('/api/v1/public/ppdb/programs')
            ->assertOk()
            ->assertJsonPath('data.0.code', 'reguler')
            ->assertJsonPath('data.0.rombel_count', 4)
            ->assertJsonPath('data.0.student_quota', 120)
            ->assertJsonPath('data.0.remaining_quota', 119);
    }
}
