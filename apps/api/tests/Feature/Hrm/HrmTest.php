<?php

namespace Tests\Feature\Hrm;

use App\Models\EmployeeProfile;
use App\Models\LeaveRequest;
use App\Models\Permission;
use App\Models\Role;
use App\Models\School;
use App\Models\Teacher;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Tests\TestCase;

class HrmTest extends TestCase
{
    use RefreshDatabase;

    private function createHrmAdmin(School $school): User
    {
        $role = Role::ensureSystemRole('kepegawaian', 'Staf Kepegawaian');
        $perm = Permission::firstOrCreate(['code' => 'kepegawaian.manage'], ['description' => 'Manage HRM']);
        $role->permissions()->syncWithoutDetaching([$perm->id]);
        $this->grantPermissionsToRoles([$role], ['academic.leave.read', 'academic.leave.decide']);

        $user = User::create([
            'school_id' => $school->id,
            'username' => 'hrm_test_admin',
            'email' => 'hrm_test@smplab.sch.id',
            'password_hash' => Hash::make('Password123!'),
            'status' => 'active',
            'must_change_password' => false,
        ]);
        $user->roles()->attach($role->id);

        return $user;
    }

    public function test_hrm_requires_authentication_and_permission(): void
    {
        $this->getJson('/api/v1/hrm/employees-lookup')->assertStatus(401);

        $school = School::create(['name' => 'SMP LAB Malang', 'npsn' => '20533001']);
        $studentRole = Role::ensureSystemRole('student', 'Siswa');
        $student = User::create([
            'school_id' => $school->id,
            'username' => 'siswa_hrm_403',
            'email' => 'siswa_hrm_403@smplab.sch.id',
            'password_hash' => Hash::make('Password123!'),
            'status' => 'active',
            'must_change_password' => false,
        ]);
        $student->roles()->attach($studentRole->id);

        $this->actingAs($student)->getJson('/api/v1/hrm/employees-lookup')->assertStatus(403);
    }

    public function test_hrm_operational_crud_and_employee_lookup(): void
    {
        $school = School::create(['name' => 'SMP LAB Malang', 'npsn' => '20533001']);
        $hrmAdmin = $this->createHrmAdmin($school);

        $emp = EmployeeProfile::create([
            'school_id' => $school->id,
            'employee_category' => 'guru_kepsek',
            'full_name' => 'Drs. Budi Santoso, M.Pd.',
            'gender' => 'L',
            'job_title' => 'Guru Matematika',
            'status_upt' => 'GT/PT',
            'is_active' => true,
        ]);

        // Lookup
        $this->actingAs($hrmAdmin)
            ->getJson('/api/v1/hrm/employees-lookup')
            ->assertStatus(200)
            ->assertJsonFragment(['full_name' => 'Drs. Budi Santoso, M.Pd.']);

        // Contract / SK
        $this->actingAs($hrmAdmin)->postJson('/api/v1/hrm/contracts', [
            'employee_profile_id' => $emp->id,
            'record_type' => 'sk_pengangkatan',
            'number' => '001/SK-YYS/2026',
            'title' => 'SK Pengangkatan Guru Tetap',
            'start_date' => '2026-07-01',
        ])->assertStatus(201);

        // Assignment & workload
        $this->actingAs($hrmAdmin)->postJson('/api/v1/hrm/assignments', [
            'employee_profile_id' => $emp->id,
            'role_or_subject' => 'Matematika Kelas 8',
            'weekly_hours' => 24,
            'equivalence_hours' => 2,
        ])->assertStatus(201);

        // Performance review
        $this->actingAs($hrmAdmin)->postJson('/api/v1/hrm/performance-reviews', [
            'employee_profile_id' => $emp->id,
            'period_label' => '2026 Semester 1',
            'score' => 92.5,
            'predicate' => 'Amat Baik',
        ])->assertStatus(201);

        // Payroll
        $this->actingAs($hrmAdmin)->postJson('/api/v1/hrm/payrolls', [
            'employee_profile_id' => $emp->id,
            'period_month' => '2026-12',
            'base_salary' => 4500000,
            'allowances' => 750000,
            'deductions' => 150000,
        ])->assertStatus(201)
            ->assertJsonPath('data.net_salary', '5100000.00');

        // Offboarding
        $this->actingAs($hrmAdmin)->postJson('/api/v1/hrm/offboardings', [
            'employee_profile_id' => $emp->id,
            'offboarding_type' => 'pensiun',
            'effective_date' => '2030-01-01',
            'sk_number' => '099/SK-PENSIUN/2030',
        ])->assertStatus(201);
    }

    public function test_hrm_family_crud(): void
    {
        $school = School::create(['name' => 'SMP LAB Malang', 'npsn' => '20533001']);
        $hrmAdmin = $this->createHrmAdmin($school);

        $emp = EmployeeProfile::create([
            'school_id' => $school->id,
            'employee_category' => 'guru_kepsek',
            'full_name' => 'Ibu Ratna Dewi, S.Pd.',
            'gender' => 'P',
            'job_title' => 'Guru Bahasa Indonesia',
            'is_active' => true,
        ]);

        $res = $this->actingAs($hrmAdmin)->postJson('/api/v1/hrm/families', [
            'employee_profile_id' => $emp->id,
            'full_name' => 'Raka Pratama',
            'relationship' => 'anak',
            'gender' => 'L',
            'occupation' => 'Pelajar SMP',
        ])->assertStatus(201);

        $memberId = $res->json('data.id');
        $this->assertDatabaseHas('employee_family_members', [
            'id' => $memberId,
            'employee_profile_id' => $emp->id,
            'full_name' => 'Raka Pratama',
        ]);
        $this->assertDatabaseHas('employee_profiles', [
            'id' => $emp->id,
            'children_count' => 1,
        ]);

        $this->actingAs($hrmAdmin)
            ->getJson('/api/v1/hrm/families')
            ->assertStatus(200)
            ->assertJsonFragment(['full_name' => 'Raka Pratama']);

        $this->actingAs($hrmAdmin)
            ->deleteJson("/api/v1/hrm/families/{$memberId}")
            ->assertStatus(200);

        $this->assertDatabaseMissing('employee_family_members', ['id' => $memberId]);
        $this->assertDatabaseHas('employee_profiles', [
            'id' => $emp->id,
            'children_count' => 0,
        ]);
    }

    public function test_hrm_education_career_certification_and_status_crud(): void
    {
        $school = School::create(['name' => 'SMP LAB Malang', 'npsn' => '20533001']);
        $hrmAdmin = $this->createHrmAdmin($school);

        $emp = EmployeeProfile::create([
            'school_id' => $school->id,
            'employee_category' => 'guru_kepsek',
            'full_name' => 'Ahmad Fauzi, S.Pd.',
            'job_title' => 'Guru IPA',
            'is_active' => true,
        ]);

        // Update employee position & status
        $this->actingAs($hrmAdmin)
            ->patchJson("/api/v1/hrm/employees/{$emp->id}/status", [
                'job_title' => 'Waka Kurikulum',
                'status_upt' => 'GT/PT',
                'status_dapodik' => 'GTY/PTY',
            ])
            ->assertStatus(200)
            ->assertJsonPath('data.job_title', 'Waka Kurikulum')
            ->assertJsonPath('data.status_upt', 'GT/PT');

        // Education CRUD
        $eduRes = $this->actingAs($hrmAdmin)->postJson('/api/v1/hrm/educations', [
            'employee_profile_id' => $emp->id,
            'level' => 'S1',
            'institution_name' => 'Universitas Negeri Malang',
            'entry_year' => 2012,
            'graduation_year' => 2016,
            'back_title' => 'S.Pd.',
        ])->assertStatus(201);
        $eduId = $eduRes->json('data.id');

        $this->actingAs($hrmAdmin)->patchJson("/api/v1/hrm/educations/{$eduId}", [
            'level' => 'S2',
            'back_title' => 'M.Pd.',
        ])->assertStatus(200)->assertJsonPath('data.level', 'S2');

        // Career CRUD + auto rank_grade sync
        $careerRes = $this->actingAs($hrmAdmin)->postJson('/api/v1/hrm/careers', [
            'employee_profile_id' => $emp->id,
            'tier_order' => 2,
            'tier_name' => 'Penata Muda Tk. I / III-b',
            'sk_number' => 'SK-PKT/2026/02',
            'sk_date' => '2026-04-01',
            'issuing_institution' => 'P2LP UM',
            'is_active_tier' => true,
        ])->assertStatus(201);
        $careerId = $careerRes->json('data.id');

        $this->assertDatabaseHas('employee_profiles', [
            'id' => $emp->id,
            'rank_grade' => 'Penata Muda Tk. I / III-b',
        ]);

        // Certification CRUD + auto is_certified sync
        $certRes = $this->actingAs($hrmAdmin)->postJson('/api/v1/hrm/certifications', [
            'employee_profile_id' => $emp->id,
            'certification_type' => 'Sertifikat Pendidik (PPG)',
            'study_field' => 'Ilmu Pengetahuan Alam',
            'certificate_number' => 'SERDIK-2026-889',
            'nrg' => '192000112233',
            'issuing_institution' => 'Universitas Negeri Malang',
        ])->assertStatus(201);
        $certId = $certRes->json('data.id');

        $this->assertDatabaseHas('employee_profiles', [
            'id' => $emp->id,
            'is_certified' => true,
        ]);

        $this->actingAs($hrmAdmin)->deleteJson("/api/v1/hrm/certifications/{$certId}")->assertStatus(200);
        $this->assertDatabaseHas('employee_profiles', [
            'id' => $emp->id,
            'is_certified' => false,
        ]);

        $this->actingAs($hrmAdmin)->deleteJson("/api/v1/hrm/careers/{$careerId}")->assertStatus(200);
        $this->actingAs($hrmAdmin)->deleteJson("/api/v1/hrm/educations/{$eduId}")->assertStatus(200);
    }

    public function test_hrm_workload_24jp_compliance_and_summary(): void
    {
        $school = School::create(['name' => 'SMP LAB Malang', 'npsn' => '20533001']);
        $hrmAdmin = $this->createHrmAdmin($school);

        $emp = EmployeeProfile::create([
            'school_id' => $school->id,
            'employee_category' => 'guru_kepsek',
            'full_name' => 'Siti Aminah, M.Pd.',
            'job_title' => 'Guru Bahasa Inggris',
            'is_active' => true,
        ]);

        // 18 JP -> kurang_jp (< 24 JP)
        $a1 = $this->actingAs($hrmAdmin)->postJson('/api/v1/hrm/assignments', [
            'employee_profile_id' => $emp->id,
            'role_or_subject' => 'Bahasa Inggris Kelas 7 & 8',
            'weekly_hours' => 18,
            'equivalence_hours' => 0,
        ])->assertStatus(201);

        $this->actingAs($hrmAdmin)
            ->getJson('/api/v1/hrm/workload-recap')
            ->assertStatus(200)
            ->assertJsonPath('data.items.0.total_jp', 18)
            ->assertJsonPath('data.items.0.jtm_status', 'kurang_jp')
            ->assertJsonPath('data.items.0.is_jtm_compliant', false);

        // +6 JP equivalence (Waka/Wali kelas + Pembina) => 24 JP -> memenuhi
        $this->actingAs($hrmAdmin)->patchJson('/api/v1/hrm/assignments/'.$a1->json('data.id'), [
            'equivalence_hours' => 6,
        ])->assertStatus(200);

        $this->actingAs($hrmAdmin)
            ->getJson('/api/v1/hrm/summary')
            ->assertStatus(200)
            ->assertJsonPath('data.jtm_compliant_teachers', 1)
            ->assertJsonPath('data.min_jtm_hours', 24);
    }

    public function test_hrm_performance_auto_predicate_payroll_pdf_and_offboarding_deactivation(): void
    {
        $school = School::create(['name' => 'SMP LAB Malang', 'npsn' => '20533001']);
        $hrmAdmin = $this->createHrmAdmin($school);

        $teacherUser = User::create([
            'school_id' => $school->id,
            'username' => 'guru_offboard_01',
            'email' => 'guru_offboard_01@smplab.sch.id',
            'password_hash' => Hash::make('Password123!'),
            'status' => 'active',
            'must_change_password' => false,
        ]);
        $teacher = Teacher::create([
            'school_id' => $school->id,
            'user_id' => $teacherUser->id,
            'full_name' => 'H. Bambang Sutrisno',
            'nip' => '196601011990031005',
            'status' => 'tetap',
        ]);
        $emp = EmployeeProfile::create([
            'school_id' => $school->id,
            'teacher_id' => $teacher->id,
            'employee_category' => 'guru_kepsek',
            'full_name' => $teacher->full_name,
            'nip' => $teacher->nip,
            'job_title' => 'Guru IPS',
            'is_active' => true,
        ]);

        // Performance review auto-predicate (score 93.5 => Amat Baik)
        $revRes = $this->actingAs($hrmAdmin)->postJson('/api/v1/hrm/performance-reviews', [
            'employee_profile_id' => $emp->id,
            'period_label' => 'PKG 2026',
            'score' => 93.5,
        ])->assertStatus(201)->assertJsonPath('data.predicate', 'Amat Baik');
        $revId = $revRes->json('data.id');

        $this->actingAs($hrmAdmin)->patchJson("/api/v1/hrm/performance-reviews/{$revId}", [
            'score' => 65,
        ])->assertStatus(200)->assertJsonPath('data.predicate', 'Cukup');

        // Payroll update + Slip Gaji PDF
        $payRes = $this->actingAs($hrmAdmin)->postJson('/api/v1/hrm/payrolls', [
            'employee_profile_id' => $emp->id,
            'period_month' => '2026-12',
            'base_salary' => 5000000,
            'allowances' => 1000000,
            'deductions' => 200000,
        ])->assertStatus(201);
        $payId = $payRes->json('data.id');

        $this->actingAs($hrmAdmin)->patchJson("/api/v1/hrm/payrolls/{$payId}", [
            'deductions' => 500000,
            'status' => 'dibayar',
        ])->assertStatus(200)
            ->assertJsonPath('data.status', 'dibayar')
            ->assertJsonPath('data.net_salary', '5500000.00');

        $pdfRes = $this->actingAs($hrmAdmin)->get("/api/v1/hrm/payrolls/{$payId}/pdf");
        $pdfRes->assertStatus(200);
        $this->assertStringContainsString('application/pdf', (string) $pdfRes->headers->get('Content-Type'));
        $this->assertStringStartsWith('%PDF', $pdfRes->getContent());

        // Offboarding status=selesai automatically deactivates profile, teacher, and user
        $this->actingAs($hrmAdmin)->postJson('/api/v1/hrm/offboardings', [
            'employee_profile_id' => $emp->id,
            'offboarding_type' => 'pensiun',
            'effective_date' => '2026-12-31',
            'sk_number' => 'SK-PENSIUN/2026/99',
            'status' => 'selesai',
        ])->assertStatus(201);

        $this->assertDatabaseHas('employee_profiles', ['id' => $emp->id, 'is_active' => false]);
        $this->assertDatabaseHas('teachers', ['id' => $teacher->id, 'status' => 'nonaktif']);
        $this->assertDatabaseHas('users', ['id' => $teacherUser->id, 'status' => 'inactive']);
    }

    public function test_hrm_multi_school_sync_isolation_and_idor_403(): void
    {
        $schoolA = School::create(['name' => 'SMP LAB A', 'npsn' => '20533011']);
        $schoolB = School::create(['name' => 'SMP LAB B', 'npsn' => '20533012']);
        $hrmAdminA = $this->createHrmAdmin($schoolA);

        Teacher::create([
            'school_id' => $schoolA->id,
            'full_name' => 'Budi Santoso',
            'status' => 'tetap',
        ]);
        Teacher::create([
            'school_id' => $schoolB->id,
            'full_name' => 'Budi Santoso',
            'status' => 'tetap',
        ]);

        // Lookup as School A triggers sync safely scoped to School A
        $this->actingAs($hrmAdminA)
            ->getJson('/api/v1/hrm/employees-lookup')
            ->assertStatus(200)
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.employee_category', 'guru_kepsek');

        $empB = EmployeeProfile::create([
            'school_id' => $schoolB->id,
            'employee_category' => 'guru_kepsek',
            'full_name' => 'Pegawai Sekolah B',
            'is_active' => true,
        ]);

        // School A admin must receive 403 attempting to modify School B employee
        $this->actingAs($hrmAdminA)
            ->patchJson("/api/v1/hrm/employees/{$empB->id}/status", ['job_title' => 'Retas'])
            ->assertStatus(403);

        $this->actingAs($hrmAdminA)
            ->postJson('/api/v1/hrm/contracts', [
                'employee_profile_id' => $empB->id,
                'record_type' => 'kontrak',
                'number' => 'KTR-X',
                'title' => 'Ilegal Cross School',
                'start_date' => '2026-07-01',
            ])
            ->assertStatus(403);
    }

    public function test_kepegawaian_role_access_employees_and_staff_leave_requests(): void
    {
        $school = School::create(['name' => 'SMP LAB Malang', 'npsn' => '20533001']);
        $hrmAdmin = $this->createHrmAdmin($school);

        $staffUser = User::create([
            'school_id' => $school->id,
            'username' => 'staf_cuti_01',
            'email' => 'staf_cuti_01@smplab.sch.id',
            'password_hash' => Hash::make('Password123!'),
            'status' => 'active',
            'must_change_password' => false,
        ]);

        // Kepegawaian can access master /employees lookup
        $this->actingAs($hrmAdmin)
            ->getJson('/api/v1/employees')
            ->assertStatus(200);

        // Staff leave request (student_id = null)
        $staffLeave = LeaveRequest::create([
            'student_id' => null,
            'requested_by' => $staffUser->id,
            'leave_type' => 'izin',
            'start_date' => '2026-12-20',
            'end_date' => '2026-12-21',
            'reason' => 'Keperluan keluarga mendesak',
            'status' => 'menunggu',
        ]);

        $this->actingAs($hrmAdmin)
            ->getJson('/api/v1/leave-requests')
            ->assertStatus(200)
            ->assertJsonFragment(['id' => $staffLeave->id]);

        $this->actingAs($hrmAdmin)
            ->patchJson("/api/v1/leave-requests/{$staffLeave->id}/decision", [
                'status' => 'disetujui',
                'decision_notes' => 'Disetujui oleh kepegawaian',
            ])
            ->assertStatus(200)
            ->assertJsonPath('data.status', 'disetujui');
    }
}
