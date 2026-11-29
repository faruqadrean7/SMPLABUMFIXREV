<?php

namespace Tests\Feature\Teacher;

use App\Models\AcademicYear;
use App\Models\ClassStudent;
use App\Models\GradeLevel;
use App\Models\Permission;
use App\Models\Question;
use App\Models\QuestionBank;
use App\Models\Role;
use App\Models\School;
use App\Models\SchoolClass;
use App\Models\Semester;
use App\Models\Student;
use App\Models\Subject;
use App\Models\Teacher;
use App\Models\TeachingAssignment;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Tests\TestCase;

/**
 * Batch 2 Remediation (Finding M1):
 * Penutupan jalur tulis alternatif pada TeacherExamController
 * (storeQuestion, storeDirectQuestion, storeExam).
 */
class TeacherExamAuthorizationHardeningTest extends TestCase
{
    use RefreshDatabase;

    protected School $schoolA;

    protected School $schoolB;

    protected User $teacherAUser;

    protected Teacher $teacherA;

    protected User $teacherASameSubjectUser;

    protected Teacher $teacherASameSubject;

    protected User $teacherUnassignedUser;

    protected Teacher $teacherUnassigned;

    protected User $teacherBUser;

    protected Teacher $teacherB;

    protected User $superAdminUser;

    protected Subject $subjectMathA;

    protected Subject $subjectScienceA;

    protected Subject $subjectMathB;

    protected SchoolClass $classA;

    protected SchoolClass $classA2;

    protected QuestionBank $bankOwnerA;

    protected function setUp(): void
    {
        parent::setUp();

        $this->schoolA = School::create([
            'name' => 'SMP Lab Uji M1 A',
            'npsn' => '20599101',
            'level' => 'smp',
            'status' => 'active',
        ]);

        $this->schoolB = School::create([
            'name' => 'SMP Lab Uji M1 B',
            'npsn' => '20599102',
            'level' => 'smp',
            'status' => 'active',
        ]);

        $roleTeacher = Role::firstOrCreate(['code' => 'teacher'], ['name' => 'Guru', 'is_system' => true]);
        $roleSuperAdmin = Role::firstOrCreate(['code' => 'super_admin'], ['name' => 'Super Admin', 'is_system' => true]);

        $permBankWrite = Permission::firstOrCreate(['code' => 'cbt.bank.write'], ['description' => 'Kelola Bank Soal']);
        $permExamManage = Permission::firstOrCreate(['code' => 'cbt.exam.manage'], ['description' => 'Kelola Ujian CBT']);
        $roleTeacher->permissions()->syncWithoutDetaching([$permBankWrite->id, $permExamManage->id]);
        $roleSuperAdmin->permissions()->syncWithoutDetaching([$permBankWrite->id, $permExamManage->id]);

        $this->teacherAUser = $this->createTeacherUser('m1_guru_a', $this->schoolA->id, $roleTeacher);
        $this->teacherA = Teacher::create([
            'school_id' => $this->schoolA->id,
            'user_id' => $this->teacherAUser->id,
            'nip' => '198501012010011101',
            'full_name' => 'Guru A Pemilik Bank',
            'status' => 'aktif',
        ]);

        // Guru B di sekolah yang sama & mengampu mapel yang sama (BUKAN pemilik bankA)
        $this->teacherASameSubjectUser = $this->createTeacherUser('m1_guru_a2', $this->schoolA->id, $roleTeacher);
        $this->teacherASameSubject = Teacher::create([
            'school_id' => $this->schoolA->id,
            'user_id' => $this->teacherASameSubjectUser->id,
            'nip' => '198501012010011102',
            'full_name' => 'Guru B Mapel Sama Sekolah A',
            'status' => 'aktif',
        ]);

        // Guru di sekolah A tanpa TeachingAssignment untuk mapel bankA
        $this->teacherUnassignedUser = $this->createTeacherUser('m1_guru_noassign', $this->schoolA->id, $roleTeacher);
        $this->teacherUnassigned = Teacher::create([
            'school_id' => $this->schoolA->id,
            'user_id' => $this->teacherUnassignedUser->id,
            'nip' => '198501012010011103',
            'full_name' => 'Guru Tanpa Penugasan Mapel',
            'status' => 'aktif',
        ]);

        // Guru di sekolah B
        $this->teacherBUser = $this->createTeacherUser('m1_guru_b', $this->schoolB->id, $roleTeacher);
        $this->teacherB = Teacher::create([
            'school_id' => $this->schoolB->id,
            'user_id' => $this->teacherBUser->id,
            'nip' => '198501012010011104',
            'full_name' => 'Guru Sekolah B',
            'status' => 'aktif',
        ]);

        // Super Admin
        $this->superAdminUser = User::create([
            'username' => 'm1_superadmin',
            'email' => 'm1_superadmin@test.local',
            'password_hash' => Hash::make('Password123!'),
            'status' => 'active',
        ]);
        $this->superAdminUser->roles()->attach($roleSuperAdmin->id);

        $ayA = AcademicYear::create([
            'school_id' => $this->schoolA->id,
            'name' => '2026/2027 M1',
            'start_date' => '2026-07-01',
            'end_date' => '2027-06-30',
            'is_active' => true,
        ]);
        $semA = Semester::create([
            'academic_year_id' => $ayA->id,
            'name' => 'Ganjil M1',
            'semester_type' => 'ganjil',
            'start_date' => '2026-07-01',
            'end_date' => '2026-12-31',
            'is_active' => true,
        ]);
        $glA = GradeLevel::create([
            'school_id' => $this->schoolA->id,
            'name' => 'Kelas 8 M1',
            'sort_order' => 8,
        ]);
        $this->classA = SchoolClass::create([
            'school_id' => $this->schoolA->id,
            'academic_year_id' => $ayA->id,
            'grade_level_id' => $glA->id,
            'name' => 'VIII-A M1',
            'capacity' => 30,
        ]);

        $stuUser = User::create([
            'school_id' => $this->schoolA->id,
            'username' => 'm1_siswa_a',
            'email' => 'm1_siswa_a@test.local',
            'password_hash' => Hash::make('Password123!'),
            'status' => 'active',
        ]);
        $stu = Student::create([
            'school_id' => $this->schoolA->id,
            'user_id' => $stuUser->id,
            'nis' => 'M1001',
            'nisn' => '00991001',
            'nik_enc' => 'enc_m1_1',
            'full_name' => 'Siswa Uji M1',
            'gender' => 'L',
            'birth_place' => 'Malang',
            'birth_date' => '2012-01-01',
            'entry_date' => '2026-07-01',
            'status' => 'aktif',
        ]);
        ClassStudent::create([
            'class_id' => $this->classA->id,
            'student_id' => $stu->id,
            'joined_at' => '2026-07-01',
        ]);

        $this->subjectMathA = Subject::create([
            'school_id' => $this->schoolA->id,
            'code' => 'MTK-M1-A',
            'name' => 'Matematika Sekolah A',
            'subject_group' => 'wajib',
        ]);
        $this->subjectScienceA = Subject::create([
            'school_id' => $this->schoolA->id,
            'code' => 'IPA-M1-A',
            'name' => 'IPA Sekolah A',
            'subject_group' => 'wajib',
        ]);
        $this->subjectMathB = Subject::create([
            'school_id' => $this->schoolB->id,
            'code' => 'MTK-M1-B',
            'name' => 'Matematika Sekolah B',
            'subject_group' => 'wajib',
        ]);

        // Guru A & Guru B-mapel-sama mengampu Matematika A (di kelas paralel VIII-A & VIII-A2)
        $this->classA2 = SchoolClass::create([
            'school_id' => $this->schoolA->id,
            'academic_year_id' => $ayA->id,
            'grade_level_id' => $glA->id,
            'name' => 'VIII-A2 M1',
            'capacity' => 30,
        ]);
        TeachingAssignment::create([
            'teacher_id' => $this->teacherA->id,
            'class_id' => $this->classA->id,
            'subject_id' => $this->subjectMathA->id,
            'semester_id' => $semA->id,
        ]);
        TeachingAssignment::create([
            'teacher_id' => $this->teacherASameSubject->id,
            'class_id' => $this->classA2->id,
            'subject_id' => $this->subjectMathA->id,
            'semester_id' => $semA->id,
        ]);

        // Guru B mengampu Matematika B di Sekolah B
        $ayB = AcademicYear::create([
            'school_id' => $this->schoolB->id,
            'name' => '2026/2027 M1 B',
            'start_date' => '2026-07-01',
            'end_date' => '2027-06-30',
            'is_active' => true,
        ]);
        $semB = Semester::create([
            'academic_year_id' => $ayB->id,
            'name' => 'Ganjil M1 B',
            'semester_type' => 'ganjil',
            'start_date' => '2026-07-01',
            'end_date' => '2026-12-31',
            'is_active' => true,
        ]);
        $glB = GradeLevel::create([
            'school_id' => $this->schoolB->id,
            'name' => 'Kelas 8 M1 B',
            'sort_order' => 8,
        ]);
        $classB = SchoolClass::create([
            'school_id' => $this->schoolB->id,
            'academic_year_id' => $ayB->id,
            'grade_level_id' => $glB->id,
            'name' => 'VIII-B M1',
            'capacity' => 30,
        ]);
        TeachingAssignment::create([
            'teacher_id' => $this->teacherB->id,
            'class_id' => $classB->id,
            'subject_id' => $this->subjectMathB->id,
            'semester_id' => $semB->id,
        ]);

        $this->bankOwnerA = QuestionBank::create([
            'school_id' => $this->schoolA->id,
            'subject_id' => $this->subjectMathA->id,
            'owner_id' => $this->teacherAUser->id,
            'name' => 'Bank Soal Pemilik Guru A',
        ]);

        Question::create([
            'bank_id' => $this->bankOwnerA->id,
            'question_type' => 'pg',
            'body' => ['text' => 'Soal awal bank Guru A'],
            'weight' => 2.0,
        ]);
    }

    private function createTeacherUser(string $username, ?string $schoolId, Role $role): User
    {
        $user = User::create([
            'school_id' => $schoolId,
            'username' => $username,
            'email' => "{$username}@test.local",
            'password_hash' => Hash::make('Password123!'),
            'status' => 'active',
        ]);
        $user->roles()->attach($role->id);

        return $user;
    }

    private function validPgPayload(array $extra = []): array
    {
        return array_merge([
            'question_type' => 'pg',
            'body' => ['text' => 'Berapakah 7 x 8?'],
            'options' => [
                ['label' => 'A', 'body' => ['text' => '54'], 'is_correct' => false],
                ['label' => 'B', 'body' => ['text' => '56'], 'is_correct' => true],
            ],
        ], $extra);
    }

    public function test_m1_owner_teacher_with_valid_assignment_and_school_can_write_and_create_exam(): void
    {
        // 1. storeQuestion ke bank miliknya -> 201
        $this->actingAs($this->teacherAUser, 'sanctum')
            ->postJson("/api/v1/me/teacher/question-banks/{$this->bankOwnerA->id}/questions", $this->validPgPayload())
            ->assertStatus(201);

        // 2. storeDirectQuestion dengan bank_id miliknya -> 201
        $this->actingAs($this->teacherAUser, 'sanctum')
            ->postJson('/api/v1/me/teacher/questions', $this->validPgPayload([
                'bank_id' => $this->bankOwnerA->id,
                'subject_id' => $this->subjectMathA->id,
            ]))
            ->assertStatus(201);

        // 3. storeExam memakai bank miliknya untuk kelas & mapel yang diampu -> 201
        $this->actingAs($this->teacherAUser, 'sanctum')
            ->postJson('/api/v1/me/teacher/exams', [
                'title' => 'Ujian Matematika Sah Guru A',
                'subject_id' => $this->subjectMathA->id,
                'class_ids' => [$this->classA->id],
                'bank_id' => $this->bankOwnerA->id,
                'duration_min' => 45,
                'start_at' => now()->addDay()->toDateTimeString(),
                'end_at' => now()->addDay()->addHour()->toDateTimeString(),
            ])
            ->assertStatus(201);
    }

    public function test_m1_same_school_and_same_subject_non_owner_teacher_cannot_write_or_select_foreign_bank(): void
    {
        // Guru B mengajar mapel sama di sekolah yang sama, tetapi BUKAN pemilik bankOwnerA
        $this->actingAs($this->teacherASameSubjectUser, 'sanctum')
            ->postJson("/api/v1/me/teacher/question-banks/{$this->bankOwnerA->id}/questions", $this->validPgPayload())
            ->assertStatus(403);

        $this->actingAs($this->teacherASameSubjectUser, 'sanctum')
            ->postJson('/api/v1/me/teacher/questions', $this->validPgPayload([
                'bank_id' => $this->bankOwnerA->id,
            ]))
            ->assertStatus(403);

        // Parameter bypass: kirim subject_id lain bersama bank_id milik Guru A
        $this->actingAs($this->teacherASameSubjectUser, 'sanctum')
            ->postJson('/api/v1/me/teacher/questions', $this->validPgPayload([
                'bank_id' => $this->bankOwnerA->id,
                'subject_id' => $this->subjectMathA->id,
            ]))
            ->assertStatus(403);

        // storeExam: Guru B tidak boleh memilih bank_id milik Guru A meskipun mengajar mapel & kelas (classA2) secara sah
        $this->actingAs($this->teacherASameSubjectUser, 'sanctum')
            ->postJson('/api/v1/me/teacher/exams', [
                'title' => 'Percobaan Gunakan Bank Guru A di Kelas Sendiri',
                'subject_id' => $this->subjectMathA->id,
                'class_ids' => [$this->classA2->id],
                'bank_id' => $this->bankOwnerA->id,
                'duration_min' => 45,
                'start_at' => now()->addDay()->toDateTimeString(),
                'end_at' => now()->addDay()->addHour()->toDateTimeString(),
            ])
            ->assertStatus(403);
    }

    public function test_m1_cross_school_teacher_cannot_write_or_select_school_a_bank(): void
    {
        $this->actingAs($this->teacherBUser, 'sanctum')
            ->postJson("/api/v1/me/teacher/question-banks/{$this->bankOwnerA->id}/questions", $this->validPgPayload())
            ->assertStatus(403);

        $this->actingAs($this->teacherBUser, 'sanctum')
            ->postJson('/api/v1/me/teacher/questions', $this->validPgPayload([
                'bank_id' => $this->bankOwnerA->id,
            ]))
            ->assertStatus(403);

        $this->actingAs($this->teacherBUser, 'sanctum')
            ->postJson('/api/v1/me/teacher/exams', [
                'title' => 'Percobaan Ujian Lintas Sekolah',
                'subject_id' => $this->subjectMathA->id,
                'class_ids' => [$this->classA->id],
                'bank_id' => $this->bankOwnerA->id,
                'duration_min' => 45,
                'start_at' => now()->addDay()->toDateTimeString(),
                'end_at' => now()->addDay()->addHour()->toDateTimeString(),
            ])
            ->assertStatus(403);
    }

    public function test_m1_teacher_without_relevant_subject_assignment_and_parameter_mismatch_are_rejected(): void
    {
        // Guru tanpa penugasan mapel ditolak walau punya profil guru di sekolah A
        $this->actingAs($this->teacherUnassignedUser, 'sanctum')
            ->postJson("/api/v1/me/teacher/question-banks/{$this->bankOwnerA->id}/questions", $this->validPgPayload())
            ->assertStatus(403);

        $this->actingAs($this->teacherUnassignedUser, 'sanctum')
            ->postJson('/api/v1/me/teacher/questions', $this->validPgPayload([
                'subject_id' => $this->subjectMathA->id,
            ]))
            ->assertStatus(403);

        // Pemilik bank yang penugasan mapelnya dicabut tidak bisa bypass memakai parameter subject_id mapel lain
        $ownerWithoutAssignBank = QuestionBank::create([
            'school_id' => $this->schoolA->id,
            'subject_id' => $this->subjectScienceA->id,
            'owner_id' => $this->teacherAUser->id,
            'name' => 'Bank IPA Tanpa Penugasan',
        ]);

        $this->actingAs($this->teacherAUser, 'sanctum')
            ->postJson("/api/v1/me/teacher/question-banks/{$ownerWithoutAssignBank->id}/questions", $this->validPgPayload())
            ->assertStatus(403);

        $this->actingAs($this->teacherAUser, 'sanctum')
            ->postJson('/api/v1/me/teacher/questions', $this->validPgPayload([
                'bank_id' => $ownerWithoutAssignBank->id,
                'subject_id' => $this->subjectMathA->id,
            ]))
            ->assertStatus(403);

        // storeExam: Guru A mencoba menukar bank_id dari mapel berbeda dengan subject_id ujian
        $this->actingAs($this->teacherAUser, 'sanctum')
            ->postJson('/api/v1/me/teacher/exams', [
                'title' => 'Ujian Matematika dengan Bank IPA',
                'subject_id' => $this->subjectMathA->id,
                'class_ids' => [$this->classA->id],
                'bank_id' => $ownerWithoutAssignBank->id,
                'duration_min' => 45,
                'start_at' => now()->addDay()->toDateTimeString(),
                'end_at' => now()->addDay()->addHour()->toDateTimeString(),
            ])
            ->assertStatus(403);
    }

    public function test_m1_super_admin_policy_is_preserved(): void
    {
        // Melalui API CBT standar (/api/v1/questions), super_admin memiliki akses global
        $this->actingAs($this->superAdminUser, 'sanctum')
            ->postJson('/api/v1/questions', [
                'bank_id' => $this->bankOwnerA->id,
                'question_type' => 'pg',
                'body' => ['content' => 'Soal oleh Super Admin'],
                'options' => [
                    ['label' => 'A', 'body' => ['text' => 'Benar'], 'is_correct' => true],
                    ['label' => 'B', 'body' => ['text' => 'Salah'], 'is_correct' => false],
                ],
            ])
            ->assertStatus(201);

        // Portal /me/teacher/* mewajibkan profil Teacher sesuai kebijakan yang berlaku
        $this->app['auth']->forgetGuards();
        $this->actingAs($this->superAdminUser, 'sanctum')
            ->postJson("/api/v1/me/teacher/question-banks/{$this->bankOwnerA->id}/questions", $this->validPgPayload())
            ->assertStatus(403);

        // Jika super_admin memiliki profil Teacher, akses write di portal tetap dipertahankan
        Teacher::create([
            'school_id' => $this->schoolB->id,
            'user_id' => $this->superAdminUser->id,
            'nip' => '197901012000011001',
            'full_name' => 'Super Admin Akademik',
            'status' => 'aktif',
        ]);
        $this->superAdminUser->refresh();

        $this->app['auth']->forgetGuards();
        $this->actingAs($this->superAdminUser, 'sanctum')
            ->postJson("/api/v1/me/teacher/question-banks/{$this->bankOwnerA->id}/questions", $this->validPgPayload())
            ->assertStatus(201);
    }
}
