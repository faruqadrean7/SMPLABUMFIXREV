<?php

namespace Tests\Feature\Academic;

use App\Models\AcademicYear;
use App\Models\GradeLevel;
use App\Models\Permission;
use App\Models\Role;
use App\Models\School;
use App\Models\SchoolClass;
use App\Models\Semester;
use App\Models\Subject;
use App\Models\Teacher;
use App\Models\TeachingAssignment;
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

    public function test_akademik_cross_school_idor_foreign_key_and_mutation_403(): void
    {
        $schoolA = School::create(['name' => 'SMP LAB A', 'npsn' => '20533011']);
        $schoolB = School::create(['name' => 'SMP LAB B', 'npsn' => '20533012']);
        $adminA = $this->createAcademicAdmin($schoolA);

        $subjectB = Subject::create([
            'school_id' => $schoolB->id,
            'code' => 'IPA-B',
            'name' => 'IPA Sekolah B',
            'subject_group' => 'umum',
        ]);
        $teacherB = Teacher::create([
            'school_id' => $schoolB->id,
            'full_name' => 'Guru Sekolah B',
            'status' => 'tetap',
        ]);
        $yearB = AcademicYear::create([
            'school_id' => $schoolB->id,
            'name' => '2026/2027-B',
            'start_date' => '2026-07-01',
            'end_date' => '2027-06-30',
            'is_active' => true,
        ]);
        $gradeB = GradeLevel::create(['school_id' => $schoolB->id, 'name' => 'Kelas 7 B', 'sort_order' => 7]);
        $classB = SchoolClass::create([
            'school_id' => $schoolB->id,
            'academic_year_id' => $yearB->id,
            'grade_level_id' => $gradeB->id,
            'name' => '7B-LUAR',
            'capacity' => 30,
        ]);

        // Cross-school foreign keys rejected with 403
        $this->actingAs($adminA)->postJson('/api/v1/akademik/learning-outcomes', [
            'subject_id' => $subjectB->id,
            'code' => 'CP-ILLEGAL',
            'description' => 'Lintas sekolah',
        ])->assertStatus(403);

        $this->actingAs($adminA)->postJson('/api/v1/akademik/lesson-modules', [
            'teacher_id' => $teacherB->id,
            'title' => 'Modul Ilegal',
        ])->assertStatus(403);

        $this->actingAs($adminA)->postJson('/api/v1/akademik/assessments', [
            'class_id' => $classB->id,
            'title' => 'UTS Ilegal',
            'assessment_type' => 'uts',
            'assessment_date' => '2026-10-06',
        ])->assertStatus(403);

        $this->actingAs($adminA)->patchJson("/api/v1/akademik/homerooms/{$classB->id}", [
            'homeroom_teacher_id' => null,
        ])->assertStatus(403);
    }

    public function test_akademik_full_crud_summary_and_homeroom_assignment(): void
    {
        $school = School::create(['name' => 'SMP LAB Malang', 'npsn' => '20533001']);
        $admin = $this->createAcademicAdmin($school);

        $year = AcademicYear::create([
            'school_id' => $school->id,
            'name' => '2026/2027',
            'start_date' => '2026-07-01',
            'end_date' => '2027-06-30',
            'is_active' => true,
        ]);
        $semester = Semester::create([
            'academic_year_id' => $year->id,
            'name' => 'Ganjil',
            'start_date' => '2026-07-01',
            'end_date' => '2026-12-31',
            'is_active' => true,
        ]);
        $grade = GradeLevel::create(['school_id' => $school->id, 'name' => 'Kelas 7', 'sort_order' => 7]);
        $class = SchoolClass::create([
            'school_id' => $school->id,
            'academic_year_id' => $year->id,
            'grade_level_id' => $grade->id,
            'name' => '7A',
            'capacity' => 32,
        ]);
        $subject = Subject::create([
            'school_id' => $school->id,
            'code' => 'BIN',
            'name' => 'Bahasa Indonesia',
            'subject_group' => 'umum',
        ]);
        $teacher = Teacher::create([
            'school_id' => $school->id,
            'full_name' => 'Ibu Ratna Dewi, M.Pd.',
            'status' => 'tetap',
        ]);
        TeachingAssignment::create([
            'semester_id' => $semester->id,
            'class_id' => $class->id,
            'subject_id' => $subject->id,
            'teacher_id' => $teacher->id,
            'hours_per_week' => 6,
        ]);

        // Homeroom assignment & teaching assignments lookup
        $this->actingAs($admin)->patchJson("/api/v1/akademik/homerooms/{$class->id}", [
            'homeroom_teacher_id' => $teacher->id,
        ])->assertStatus(200)
            ->assertJsonPath('data.homeroom_teacher.full_name', 'Ibu Ratna Dewi, M.Pd.');

        $this->actingAs($admin)->getJson('/api/v1/akademik/teaching-assignments')
            ->assertStatus(200)
            ->assertJsonPath('data.0.hours_per_week', 6);

        // Update & delete Curriculum
        $cur = $this->actingAs($admin)->postJson('/api/v1/akademik/curriculums', [
            'code' => 'KM-26',
            'name' => 'Kurikulum Merdeka',
        ])->assertStatus(201);
        $curId = $cur->json('data.id');
        $this->actingAs($admin)->patchJson("/api/v1/akademik/curriculums/{$curId}", [
            'is_active' => false,
        ])->assertStatus(200)->assertJsonPath('data.is_active', false);

        // Update Lesson Module verification status draft -> disetujui & Assessment status
        $mod = $this->actingAs($admin)->postJson('/api/v1/akademik/lesson-modules', [
            'subject_id' => $subject->id,
            'teacher_id' => $teacher->id,
            'title' => 'Modul Teks Deskripsi',
            'status' => 'draft',
        ])->assertStatus(201);
        $modId = $mod->json('data.id');
        $this->actingAs($admin)->patchJson("/api/v1/akademik/lesson-modules/{$modId}", [
            'status' => 'disetujui',
        ])->assertStatus(200)->assertJsonPath('data.status', 'disetujui');

        $asmt = $this->actingAs($admin)->postJson('/api/v1/akademik/assessments', [
            'subject_id' => $subject->id,
            'class_id' => $class->id,
            'title' => 'PAS Bahasa Indonesia',
            'assessment_type' => 'uas',
            'assessment_date' => '2026-12-10',
            'weight_percent' => 40,
        ])->assertStatus(201);
        $asmtId = $asmt->json('data.id');
        $this->actingAs($admin)->patchJson("/api/v1/akademik/assessments/{$asmtId}", [
            'status' => 'selesai',
        ])->assertStatus(200)->assertJsonPath('data.status', 'selesai');

        $this->actingAs($admin)->getJson('/api/v1/akademik/summary')
            ->assertStatus(200)
            ->assertJsonPath('data.approved_modules_count', 1)
            ->assertJsonPath('data.assigned_homerooms', 1);

        $this->actingAs($admin)->deleteJson("/api/v1/akademik/lesson-modules/{$modId}")->assertStatus(200);
        $this->actingAs($admin)->deleteJson("/api/v1/akademik/assessments/{$asmtId}")->assertStatus(200);
        $this->actingAs($admin)->deleteJson("/api/v1/akademik/curriculums/{$curId}")->assertStatus(200);
    }
}
