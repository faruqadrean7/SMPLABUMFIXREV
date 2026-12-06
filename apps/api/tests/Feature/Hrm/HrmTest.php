<?php

namespace Tests\Feature\Hrm;

use App\Models\EmployeeProfile;
use App\Models\Permission;
use App\Models\Role;
use App\Models\School;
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
}
