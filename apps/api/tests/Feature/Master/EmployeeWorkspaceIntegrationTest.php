<?php

namespace Tests\Feature\Master;

use App\Models\AuditLog;
use App\Models\EmployeeCareerHistory;
use App\Models\EmployeeCertification;
use App\Models\EmployeeEducation;
use App\Models\EmployeeFamilyMember;
use App\Models\EmployeeProfile;
use App\Models\Permission;
use App\Models\Role;
use App\Models\School;
use App\Models\Staff;
use App\Models\Teacher;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Tests\TestCase;

class EmployeeWorkspaceIntegrationTest extends TestCase
{
    use RefreshDatabase;

    protected School $school;

    protected School $otherSchool;

    protected User $adminUser;

    protected User $otherSchoolAdmin;

    protected User $teacherPlainUser;

    protected User $studentUser;

    protected EmployeeProfile $seniorTeacherProfile;

    protected EmployeeProfile $staffWithoutSkProfile;

    protected function setUp(): void
    {
        parent::setUp();

        $this->school = School::create([
            'name' => 'SMP Lab Uji Pegawai',
            'npsn' => '20500099',
            'address' => 'Jl. Pengujian Pegawai No. 1',
            'timezone' => 'Asia/Jakarta',
            'is_active' => true,
        ]);

        $this->otherSchool = School::create([
            'name' => 'SMP Pembanding',
            'npsn' => '20500098',
            'address' => 'Jl. Pembanding No. 2',
            'timezone' => 'Asia/Jakarta',
            'is_active' => true,
        ]);

        $permManage = Permission::create([
            'code' => 'master.teacher.manage',
            'description' => 'Kelola master guru dan pegawai',
        ]);
        $permReports = Permission::create([
            'code' => 'reports.view',
            'description' => 'Lihat laporan',
        ]);

        $adminRole = Role::create(['code' => 'admin_tu', 'name' => 'Admin TU', 'is_system' => true]);
        $adminRole->permissions()->attach([$permManage->id, $permReports->id]);

        $teacherRole = Role::create(['code' => 'teacher', 'name' => 'Guru', 'is_system' => true]);
        $studentRole = Role::create(['code' => 'student', 'name' => 'Siswa', 'is_system' => true]);

        $this->adminUser = User::create([
            'school_id' => $this->school->id,
            'email' => 'admin.pegawai@example.test',
            'username' => 'admin_pegawai',
            'password_hash' => Hash::make('Secret123!'),
            'status' => 'active',
        ]);
        $this->adminUser->roles()->attach($adminRole->id);

        $this->otherSchoolAdmin = User::create([
            'school_id' => $this->otherSchool->id,
            'email' => 'admin.luar@example.test',
            'username' => 'admin_luar',
            'password_hash' => Hash::make('Secret123!'),
            'status' => 'active',
        ]);
        $this->otherSchoolAdmin->roles()->attach($adminRole->id);

        $this->teacherPlainUser = User::create([
            'school_id' => $this->school->id,
            'email' => 'guru.biasa@example.test',
            'username' => 'guru_biasa',
            'password_hash' => Hash::make('Secret123!'),
            'status' => 'active',
        ]);
        $this->teacherPlainUser->roles()->attach($teacherRole->id);

        $this->studentUser = User::create([
            'school_id' => $this->school->id,
            'email' => 'siswa.uji@example.test',
            'username' => 'siswa_uji_emp',
            'password_hash' => Hash::make('Secret123!'),
            'status' => 'active',
        ]);
        $this->studentUser->roles()->attach($studentRole->id);

        $teacherModel = Teacher::create([
            'school_id' => $this->school->id,
            'nip' => '196501011990011001',
            'nuptk' => '1122334455667788',
            'full_name' => 'Drs. Budi Penguji',
            'position' => 'Guru IPA',
            'status' => 'GT/PT',
        ]);

        // Usia >= 58 tahun agar memicu status Memasuki Masa Pensiun, memiliki SK GT/PT
        $this->seniorTeacherProfile = EmployeeProfile::create([
            'school_id' => $this->school->id,
            'teacher_id' => $teacherModel->id,
            'employee_category' => 'guru_kepsek',
            'full_name' => 'Drs. Budi Penguji',
            'ktp_name' => 'Budi Penguji',
            'nik_enc' => '3573000000000001',
            'kk_number_enc' => '3573000000009999',
            'gender' => 'L',
            'birth_place' => 'Malang',
            'birth_date' => now()->subYears(60)->format('Y-m-d'),
            'religion' => 'Islam',
            'marital_status' => 'Menikah',
            'children_count' => 2,
            'latest_education' => 'S1 / Sarjana',
            'status_dapodik' => 'GTY/PTY',
            'status_upt' => 'GT/PT',
            'nip' => '196501011990011001',
            'nuptk' => '1122334455667788',
            'job_title' => 'Guru IPA',
            'tmt_entry' => now()->subYears(12)->format('Y-m-d'),
            'is_certified' => true,
            'bank_name' => 'BRI',
            'bank_account_no_enc' => '005101000000123',
            'npwp_enc' => '123456789012345',
            'is_active' => true,
        ]);

        EmployeeEducation::create([
            'employee_profile_id' => $this->seniorTeacherProfile->id,
            'level' => 'S1',
            'institution_name' => 'Universitas Negeri Simulasi',
            'entry_year' => '1985',
            'graduation_year' => '1989',
            'front_title' => 'Drs.',
        ]);

        EmployeeCareerHistory::create([
            'employee_profile_id' => $this->seniorTeacherProfile->id,
            'tier_order' => 5,
            'tier_name' => '5. Guru / Pegawai GT / PT (Tetap)',
            'sk_number' => 'SK/GTPT/001/2016',
            'sk_date' => now()->subYears(10)->format('Y-m-d'),
            'issuing_institution' => 'Yayasan Simulasi',
            'approving_official' => 'Ketua Yayasan',
            'is_active_tier' => true,
        ]);

        EmployeeCertification::create([
            'employee_profile_id' => $this->seniorTeacherProfile->id,
            'certification_type' => 'Sertifikasi Pendidik (Serdik)',
            'study_field' => 'Ilmu Pengetahuan Alam',
            'certificate_number' => 'SERDIK-001',
            'nrg' => '998877665544',
            'issuing_institution' => 'LPTK Simulasi',
            'valid_from' => '2015-08-01',
        ]);

        // Anak 1: usia <= 21 th -> Layak Tunjangan
        EmployeeFamilyMember::create([
            'employee_profile_id' => $this->seniorTeacherProfile->id,
            'child_order' => 1,
            'full_name' => 'Ananda Muda Uji',
            'relationship' => 'Anak Kandung',
            'gender' => 'P',
            'birth_date' => now()->subYears(15)->format('Y-m-d'),
            'nik_enc' => '3573000000000002',
        ]);

        // Anak 2: usia > 21 th -> Tidak Layak
        EmployeeFamilyMember::create([
            'employee_profile_id' => $this->seniorTeacherProfile->id,
            'child_order' => 2,
            'full_name' => 'Ananda Dewasa Uji',
            'relationship' => 'Anak Kandung',
            'gender' => 'L',
            'birth_date' => now()->subYears(24)->format('Y-m-d'),
            'nik_enc' => '3573000000000003',
        ]);

        $staffModel = Staff::create([
            'school_id' => $this->school->id,
            'full_name' => 'Siti Tendik Uji',
            'position' => 'Staf Administrasi',
            'unit' => 'GT/PT',
        ]);

        // Pegawai GT/PT kedua tanpa SK Tier 5 (untuk uji anomaly tanpa SK pada Rekap SK)
        $this->staffWithoutSkProfile = EmployeeProfile::create([
            'school_id' => $this->school->id,
            'staff_id' => $staffModel->id,
            'employee_category' => 'tendik',
            'full_name' => 'Siti Tendik Uji',
            'nik_enc' => '3573000000000004',
            'gender' => 'P',
            'birth_date' => now()->subYears(32)->format('Y-m-d'),
            'latest_education' => 'SMA / Sederajat',
            'status_upt' => 'GT/PT',
            'job_title' => 'Staf Administrasi',
            'tmt_entry' => now()->subYears(4)->format('Y-m-d'),
            'is_certified' => false,
            'is_active' => true,
        ]);
    }

    public function test_b_e_ms_t_03_unauthenticated_requests_return_401(): void
    {
        $id = $this->seniorTeacherProfile->id;

        $this->getJson('/api/v1/employees')->assertStatus(401);
        $this->getJson('/api/v1/employees/statistics')->assertStatus(401);
        $this->getJson('/api/v1/employees/rekap-sk')->assertStatus(401);
        $this->getJson("/api/v1/employees/{$id}/buku-induk")->assertStatus(401);
        $this->getJson("/api/v1/employees/{$id}/buku-induk/pdf")->assertStatus(401);
    }

    public function test_b_e_ms_t_03_unauthorized_roles_return_403(): void
    {
        $id = $this->seniorTeacherProfile->id;

        $this->actingAs($this->studentUser)
            ->getJson('/api/v1/employees')
            ->assertStatus(403);

        $this->actingAs($this->teacherPlainUser)
            ->getJson("/api/v1/employees/{$id}/buku-induk")
            ->assertStatus(403);
    }

    public function test_b_e_ms_t_03_cross_school_access_returns_403(): void
    {
        $id = $this->seniorTeacherProfile->id;

        $this->actingAs($this->otherSchoolAdmin)
            ->getJson("/api/v1/employees/{$id}/buku-induk")
            ->assertStatus(403);
    }

    public function test_b_e_ms_t_03_list_employees_returns_kpi_and_filters(): void
    {
        $res = $this->actingAs($this->adminUser)
            ->getJson('/api/v1/employees?category=guru_kepsek&q=Budi')
            ->assertStatus(200)
            ->assertJsonPath('data.summary.total', 2)
            ->assertJsonPath('data.summary.male', 1)
            ->assertJsonPath('data.summary.female', 1)
            ->assertJsonPath('data.summary.gt_pt_count', 2)
            ->assertJsonPath('data.summary.certified_count', 1);

        $items = $res->json('data.data');
        $this->assertCount(1, $items);
        $this->assertSame('Drs. Budi Penguji', $items[0]['full_name']);
    }

    public function test_b_e_ms_t_03_statistics_returns_age_tenure_and_education_matrices(): void
    {
        $res = $this->actingAs($this->adminUser)
            ->getJson('/api/v1/employees/statistics')
            ->assertStatus(200)
            ->assertJsonPath('data.kpi.total_employees', 2)
            ->assertJsonPath('data.kpi.male_count', 1)
            ->assertJsonPath('data.kpi.female_count', 1)
            ->assertJsonPath('data.kpi.certified_count', 1);

        $this->assertNotEmpty($res->json('data.age_brackets'));
        $this->assertNotEmpty($res->json('data.tenure_brackets'));
        $this->assertNotEmpty($res->json('data.education_brackets'));
        $eduSummary = $res->json('data.education_summary');
        $this->assertEquals(1, $eduSummary['S1 / Sarjana']['total'] ?? null);
        $this->assertEquals(1, $eduSummary['SMA / Sederajat']['total'] ?? null);
    }

    public function test_b_e_ms_t_03_rekap_sk_reports_with_and_without_sk(): void
    {
        $this->actingAs($this->adminUser)
            ->getJson('/api/v1/employees/rekap-sk')
            ->assertStatus(200)
            ->assertJsonPath('data.summary.total_employees', 2)
            ->assertJsonPath('data.summary.gt_pt_count', 2)
            ->assertJsonPath('data.summary.with_sk_count', 1)
            ->assertJsonPath('data.summary.without_sk_count', 1);
    }

    public function test_b_e_ms_t_03_buku_induk_computes_retirement_allowance_and_records_safe_audit_log(): void
    {
        $id = $this->seniorTeacherProfile->id;

        $res = $this->actingAs($this->adminUser)
            ->getJson("/api/v1/employees/{$id}/buku-induk")
            ->assertStatus(200)
            ->assertJsonPath('data.retirement_note', 'Memasuki Masa Pensiun')
            ->assertJsonPath('data.demographics.nik', '3573000000000001')
            ->assertJsonCount(5, 'data.career_histories')
            ->assertJsonCount(2, 'data.family_members');

        $family = $res->json('data.family_members');
        $this->assertSame('Layak Tunjangan (<= 21 Th)', $family[0]['allowance_status']);
        $this->assertSame('Tidak Layak (> 21 Th)', $family[1]['allowance_status']);

        $audit = AuditLog::where('entity', 'EmployeeBukuInduk')
            ->where('entity_id', $id)
            ->where('action', 'employee.buku_induk.viewed')
            ->first();

        $this->assertNotNull($audit);
        $this->assertStringNotContainsString('3573000000000001', json_encode($audit->new_value));
    }

    public function test_b_e_ms_t_03_buku_induk_pdf_exports_pdf_and_records_audit_log(): void
    {
        $id = $this->seniorTeacherProfile->id;

        $res = $this->actingAs($this->adminUser)
            ->get("/api/v1/employees/{$id}/buku-induk/pdf")
            ->assertStatus(200);

        $this->assertStringContainsString('application/pdf', (string) $res->headers->get('content-type'));
        $this->assertTrue(str_starts_with($res->getContent(), '%PDF'));

        $this->assertDatabaseHas('audit_logs', [
            'entity' => 'EmployeeBukuInduk',
            'entity_id' => $id,
            'action' => 'employee.buku_induk.exported',
        ]);
    }

    public function test_b_e_ms_t_03_crud_spreadsheet_employee_auth_validation_and_persistence(): void
    {
        $id = $this->seniorTeacherProfile->id;

        // 401 Unauthenticated & 403 Unauthorized / Cross-school
        $this->postJson('/api/v1/employees', [])->assertStatus(401);
        $this->actingAs($this->teacherPlainUser)
            ->postJson('/api/v1/employees', ['full_name' => 'Test', 'employee_category' => 'guru_kepsek'])
            ->assertStatus(403);
        $this->actingAs($this->otherSchoolAdmin)
            ->getJson("/api/v1/employees/{$id}")
            ->assertStatus(403);
        $this->actingAs($this->otherSchoolAdmin)
            ->putJson("/api/v1/employees/{$id}", ['full_name' => 'Cross School'])
            ->assertStatus(403);
        $this->actingAs($this->otherSchoolAdmin)
            ->deleteJson("/api/v1/employees/{$id}")
            ->assertStatus(403);

        // 400 VALIDATION_FAILED dari BaseApiRequest: input kosong & NIK tidak valid
        $this->actingAs($this->adminUser)
            ->postJson('/api/v1/employees', [
                'employee_category' => 'guru_kepsek',
                'nik' => '12345',
            ])
            ->assertStatus(400)
            ->assertJsonPath('error.code', 'VALIDATION_FAILED');

        // 409 Duplikat NIK (memakai NIK seniorTeacherProfile)
        $this->actingAs($this->adminUser)
            ->postJson('/api/v1/employees', [
                'employee_category' => 'guru_kepsek',
                'full_name' => 'Pegawai NIK Kembar',
                'nik' => '3573000000000001',
            ])
            ->assertStatus(409);

        // Happy Path: Create lengkap adopsi seluruh spreadsheet + relasi
        $createRes = $this->actingAs($this->adminUser)
            ->postJson('/api/v1/employees', [
                'employee_category' => 'guru_kepsek',
                'full_name' => 'Fiktif Dwi Lestari, M.Pd.',
                'ktp_name' => 'Dwi Lestari',
                'gender' => 'P',
                'birth_place' => 'Malang',
                'birth_date' => '1988-04-12',
                'religion' => 'Islam',
                'mother_name' => 'Fiktif Mulyani',
                'nik' => '3573099988887777',
                'kk_number' => '3573011122223333',
                'marital_status' => 'Menikah',
                'children_count' => 1,
                'spouse_name' => 'Fiktif Hendra',
                'spouse_occupation' => 'Pegawai Swasta',
                'spouse_phone' => '081233334444',
                'ktp_address' => 'Jl. Bandung No. 7',
                'ktp_rt_rw' => '001/002',
                'ktp_dusun' => 'Oro-oro Dowo',
                'ktp_village' => 'Penanggungan',
                'ktp_district' => 'Klojen',
                'ktp_city' => 'Kota Malang',
                'ktp_province' => 'Jawa Timur',
                'ktp_postal_code' => '65113',
                'domicile_address' => 'Jl. Bogor No. 11',
                'domicile_city' => 'Kota Malang',
                'phone' => '081277778888',
                'home_phone' => '0341555123',
                'email' => 'dwi.fiktif@example.test',
                'bank_name' => 'Bank Jatim',
                'bank_account_no' => '004123456789',
                'tax_name' => 'Dwi Lestari',
                'npwp' => '098765432112345',
                'bpjs_kesehatan' => '0001234567890',
                'bpjs_ketenagakerjaan' => '19001234567',
                'height_cm' => 162,
                'weight_kg' => 54,
                'nip' => '198804122015012001',
                'niy_nigk' => '2015041201',
                'nuptk' => '4455667788990011',
                'nrg' => '150123456789',
                'rank_grade' => 'III/b',
                'rank_sk_number' => 'SK/PANGKAT/09/2023',
                'rank_sk_date' => '2023-09-01',
                'status_dapodik' => 'GTY/PTY',
                'status_upt' => 'GT/PT',
                'latest_education' => 'S2',
                'job_title' => 'Guru Bahasa Indonesia',
                'tmt_entry' => '2015-07-01',
                'is_certified' => true,
                'lab_skill' => 'Lab Bahasa',
                'abk_skill' => 'Pendampingan Dasar',
                'braille_skill' => 'Tidak',
                'sign_language_skill' => 'Dasar',
                'additional_duties' => ['Wali Kelas VII B'],
                'educations' => [
                    [
                        'level' => 'Sarjana (S1)',
                        'institution_name' => 'Universitas Negeri Malang',
                        'entry_year' => '2006',
                        'graduation_year' => '2010',
                        'back_title' => 'S.Pd.',
                    ],
                    [
                        'level' => 'Magister (S2)',
                        'institution_name' => 'Universitas Brawijaya',
                        'entry_year' => '2012',
                        'graduation_year' => '2014',
                        'back_title' => 'M.Pd.',
                    ],
                ],
                'career_histories' => [
                    [
                        'tier_order' => 5,
                        'sk_number' => 'SK/GTPT/2020/088',
                        'sk_date' => '2020-07-01',
                        'issuing_institution' => 'BPH Lab UM',
                        'approving_official' => 'Ketua BPH',
                        'is_active_tier' => true,
                    ],
                ],
                'certifications' => [
                    [
                        'certification_type' => 'Sertifikasi Pendidik',
                        'study_field' => 'Bahasa Indonesia',
                        'certificate_number' => 'SERDIK-2019-777',
                        'nrg' => '150123456789',
                        'valid_from' => '2019-09-01',
                    ],
                ],
                'family_members' => [
                    [
                        'child_order' => 1,
                        'full_name' => 'Ananda Fiktif',
                        'relationship' => 'Anak Kandung',
                        'education_level' => 'SD',
                        'gender' => 'P',
                        'birth_date' => '2017-03-10',
                    ],
                ],
            ]);

        $createRes->assertStatus(201)
            ->assertJsonPath('data.full_name', 'Fiktif Dwi Lestari, M.Pd.')
            ->assertJsonPath('data.nik', '3573099988887777')
            ->assertJsonPath('data.bank_name', 'Bank Jatim')
            ->assertJsonCount(2, 'data.educations')
            ->assertJsonCount(1, 'data.certifications')
            ->assertJsonCount(1, 'data.family_members');

        $newId = $createRes->json('data.id');
        $teacherId = $createRes->json('data.teacher_id');
        $this->assertNotNull($teacherId);
        $this->assertDatabaseHas('teachers', [
            'id' => $teacherId,
            'full_name' => 'Fiktif Dwi Lestari, M.Pd.',
            'status' => 'tetap',
        ]);

        // Update endpoint memperbarui profil & child tables
        $updateRes = $this->actingAs($this->adminUser)
            ->putJson("/api/v1/employees/{$newId}", [
                'job_title' => 'Waka Kurikulum & Guru Bahasa Indonesia',
                'height_cm' => 163,
                'educations' => [
                    [
                        'level' => 'Magister (S2)',
                        'institution_name' => 'Universitas Brawijaya Malang',
                        'entry_year' => '2012',
                        'graduation_year' => '2014',
                        'back_title' => 'M.Pd.',
                    ],
                ],
            ]);

        $updateRes->assertOk()
            ->assertJsonPath('data.job_title', 'Waka Kurikulum & Guru Bahasa Indonesia')
            ->assertJsonPath('data.height_cm', 163)
            ->assertJsonCount(1, 'data.educations');

        $this->assertDatabaseHas('teachers', [
            'id' => $teacherId,
            'position' => 'Waka Kurikulum & Guru Bahasa Indonesia',
        ]);

        // Audit log tidak boleh membocorkan NIK / NPWP / Nomor Rekening
        $audit = AuditLog::where('entity', 'EmployeeBukuInduk')
            ->where('entity_id', $newId)
            ->where('action', 'employee.created')
            ->firstOrFail();
        $auditJson = json_encode($audit->new_value);
        $this->assertStringNotContainsString('3573099988887777', $auditJson);
        $this->assertStringNotContainsString('004123456789', $auditJson);
        $this->assertStringNotContainsString('098765432112345', $auditJson);

        // Delete soft-deletes & marks inactive
        $this->actingAs($this->adminUser)
            ->deleteJson("/api/v1/employees/{$newId}")
            ->assertOk();
        $this->assertSoftDeleted('employee_profiles', ['id' => $newId]);
    }
}
