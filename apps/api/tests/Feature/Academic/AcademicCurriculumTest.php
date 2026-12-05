<?php

namespace Tests\Feature\Academic;

use App\Models\Permission;
use App\Models\Role;
use App\Models\School;
use App\Models\Subject;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Tests\TestCase;

class AcademicCurriculumTest extends TestCase
{
    use RefreshDatabase;

    private function createAcademicAdmin(School $school): User
    {
        $role = Role::ensureSystemRole('admin_kurikulum', 'Admin Akademik');
        foreach (['academic.schedule.read', 'academic.schedule.manage', 'academic.grade.read', 'academic.grade.write', 'master.subject.manage'] as $code) {
            $perm = Permission::firstOrCreate(['code' => $code], ['description' => $code]);
            $role->permissions()->syncWithoutDetaching([$perm->id]);
        }

        $user = User::create([
            'school_id' => $school->id,
            'username' => 'akademik_test_admin',
            'email' => 'akademik_test@smplab.sch.id',
            'password_hash' => Hash::make('Password123!'),
            'status' => 'active',
            'must_change_password' => false,
        ]);
        $user->roles()->attach($role->id);

        return $user;
    }

    public function test_akademik_requires_auth_and_permission(): void
    {
        $this->getJson('/api/v1/akademik/curriculums')->assertStatus(401);

        $school = School::create(['name' => 'SMP LAB Malang', 'npsn' => '20533001']);
        $role = Role::ensureSystemRole('guest', 'Tamu');
        $guest = User::create([
            'school_id' => $school->id,
            'username' => 'guest_akd_403',
            'email' => 'guest_akd_403@smplab.sch.id',
            'password_hash' => Hash::make('Password123!'),
            'status' => 'active',
            'must_change_password' => false,
        ]);
        $guest->roles()->attach($role->id);

        $this->actingAs($guest)->getJson('/api/v1/akademik/curriculums')->assertStatus(403);
    }

    public function test_akademik_curriculum_cp_calendar_module_and_assessment_crud(): void
    {
        $school = School::create(['name' => 'SMP LAB Malang', 'npsn' => '20533001']);
        $admin = $this->createAcademicAdmin($school);

        $subject = Subject::create([
            'school_id' => $school->id,
            'code' => 'MTK',
            'name' => 'Matematika',
            'subject_group' => 'umum',
        ]);

        // Curriculum
        $curRes = $this->actingAs($admin)->postJson('/api/v1/akademik/curriculums', [
            'code' => 'KM-2026',
            'name' => 'Kurikulum Merdeka SMP LAB',
            'effective_year' => '2026/2027',
        ])->assertStatus(201);

        // Learning Outcome (CP/TP)
        $this->actingAs($admin)->postJson('/api/v1/akademik/learning-outcomes', [
            'curriculum_id' => $curRes->json('data.id'),
            'subject_id' => $subject->id,
            'code' => 'CP-MTK-D1',
            'phase' => 'Fase D',
            'description' => 'Memahami bilangan bulat dan aljabar dasar.',
        ])->assertStatus(201);

        // Calendar Event
        $this->actingAs($admin)->postJson('/api/v1/akademik/calendar-events', [
            'title' => 'PTS Ganjil',
            'category' => 'ujian',
            'start_date' => '2026-10-05',
        ])->assertStatus(201);

        // Lesson Module
        $this->actingAs($admin)->postJson('/api/v1/akademik/lesson-modules', [
            'subject_id' => $subject->id,
            'title' => 'Modul Ajar Aljabar Linear',
            'grade_level' => 'Kelas 7',
        ])->assertStatus(201);

        // Assessment
        $this->actingAs($admin)->postJson('/api/v1/akademik/assessments', [
            'subject_id' => $subject->id,
            'title' => 'UTS Matematika Ganjil',
            'assessment_type' => 'uts',
            'assessment_date' => '2026-10-06',
            'weight_percent' => 30,
        ])->assertStatus(201);
    }
}
