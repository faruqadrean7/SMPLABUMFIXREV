<?php

namespace Tests\Feature\Security;

use App\Models\AcademicYear;
use App\Models\Assignment;
use App\Models\AssignmentSubmission;
use App\Models\ClassStudent;
use App\Models\File;
use App\Models\GradeComponent;
use App\Models\GradeLevel;
use App\Models\GradePeriod;
use App\Models\Guest;
use App\Models\Journal;
use App\Models\LearningMaterial;
use App\Models\Permission;
use App\Models\QuestionBank;
use App\Models\Role;
use App\Models\Room;
use App\Models\Schedule;
use App\Models\School;
use App\Models\SchoolClass;
use App\Models\Semester;
use App\Models\Student;
use App\Models\Subject;
use App\Models\Teacher;
use App\Models\TeachingAssignment;
use App\Models\TeachingMaterial;
use App\Models\TimeSlot;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Tests\TestCase;

/**
 * Batch 2 Remediation (Finding M2 + Task 3):
 * Pengujian isolasi multi-sekolah pada Journal, TeachingMaterial, LMS,
 * FileStorageService, QuestionBank, GuestService, pengguna tanpa school scope,
 * inkonsistensi relasi parent-child, dan kebijakan akses super_admin.
 */
class Batch2MultiSchoolIsolationTest extends TestCase
{
    use RefreshDatabase;

    protected School $schoolA;

    protected School $schoolB;

    protected User $teacherAUser;

    protected Teacher $teacherA;

    protected User $teacherBUser;

    protected Teacher $teacherB;

    protected User $adminSchoolA;

    protected User $adminSchoolB;

    protected User $scopelessUser;

    protected User $superAdminUser;

    protected User $studentAUser;

    protected Student $studentA;

    protected User $studentBUser;

    protected Student $studentB;

    protected SchoolClass $classA;

    protected SchoolClass $classB;

    protected Subject $subjectA;

    protected Subject $subjectB;

    protected GradeLevel $gradeLevelA;

    protected GradeLevel $gradeLevelB;

    protected GradeComponent $gradeComponentA;

    protected GradeComponent $gradeComponentB;

    protected QuestionBank $bankA;

    protected QuestionBank $bankB;

    protected File $fileA;

    protected File $fileB;

    protected LearningMaterial $learningMaterialA;

    protected LearningMaterial $learningMaterialB;

    protected TeachingMaterial $materialA;

    protected TeachingMaterial $materialB;

    protected Assignment $assignmentA;

    protected Assignment $assignmentB;

    protected AssignmentSubmission $submissionA;

    protected AssignmentSubmission $submissionB;

    protected Schedule $scheduleA;

    protected Schedule $scheduleB;

    protected Journal $journalA;

    protected Journal $journalB;

    protected Guest $guestB;

    protected function setUp(): void
    {
        parent::setUp();
        Storage::fake('local');
        Storage::fake('public');

        $this->schoolA = School::create([
            'name' => 'SMP Lab Uji Tenant A',
            'npsn' => '20598001',
            'level' => 'smp',
            'status' => 'active',
        ]);
        $this->schoolB = School::create([
            'name' => 'SMP Lab Uji Tenant B',
            'npsn' => '20598002',
            'level' => 'smp',
            'status' => 'active',
        ]);

        $roleTeacher = Role::firstOrCreate(['code' => 'teacher'], ['name' => 'Guru', 'is_system' => true]);
        $roleStudent = Role::firstOrCreate(['code' => 'student'], ['name' => 'Siswa', 'is_system' => true]);
        $roleAdmin = Role::firstOrCreate(['code' => 'admin_kurikulum'], ['name' => 'Admin Kurikulum', 'is_system' => true]);
        $roleSuperAdmin = Role::firstOrCreate(['code' => 'super_admin'], ['name' => 'Super Admin', 'is_system' => true]);

        $permCodes = [
            'academic.journal.read', 'academic.journal.write', 'academic.schedule.manage',
            'academic.material.manage', 'academic.assignment.manage',
            'cbt.bank.write', 'file.manage', 'guest.book.read', 'guest.book.manage',
        ];
        $permIds = [];
        foreach ($permCodes as $code) {
            $permIds[] = Permission::firstOrCreate(['code' => $code], ['description' => $code])->id;
        }
        $roleAdmin->permissions()->syncWithoutDetaching($permIds);
        $roleSuperAdmin->permissions()->syncWithoutDetaching($permIds);
        $roleTeacher->permissions()->syncWithoutDetaching(
            Permission::whereIn('code', ['academic.journal.read', 'academic.journal.write', 'cbt.bank.write'])->pluck('id')->all()
        );

        $this->teacherAUser = $this->makeUser('ms_teacher_a', $this->schoolA->id, $roleTeacher);
        $this->teacherBUser = $this->makeUser('ms_teacher_b', $this->schoolB->id, $roleTeacher);
        $this->adminSchoolA = $this->makeUser('ms_admin_a', $this->schoolA->id, $roleAdmin);
        $this->adminSchoolB = $this->makeUser('ms_admin_b', $this->schoolB->id, $roleAdmin);
        $this->scopelessUser = $this->makeUser('ms_scopeless', null, $roleAdmin);
        $this->superAdminUser = $this->makeUser('ms_super_admin', null, $roleSuperAdmin);
        $this->studentAUser = $this->makeUser('ms_student_a', $this->schoolA->id, $roleStudent);
        $this->studentBUser = $this->makeUser('ms_student_b', $this->schoolB->id, $roleStudent);

        $this->teacherA = Teacher::create([
            'school_id' => $this->schoolA->id,
            'user_id' => $this->teacherAUser->id,
            'nip' => '198001012000011001',
            'full_name' => 'Guru Sekolah A',
            'status' => 'aktif',
        ]);
        $this->teacherB = Teacher::create([
            'school_id' => $this->schoolB->id,
            'user_id' => $this->teacherBUser->id,
            'nip' => '198001012000012002',
            'full_name' => 'Guru Sekolah B',
            'status' => 'aktif',
        ]);
        // Pengguna tanpa school scope dengan profil guru tanpa school_id
        Teacher::create([
            'school_id' => null,
            'user_id' => $this->scopelessUser->id,
            'nip' => '198001012000019999',
            'full_name' => 'Pengguna Tanpa School Scope',
            'status' => 'aktif',
        ]);

        // Academic master Sekolah A
        $ayA = AcademicYear::create([
            'school_id' => $this->schoolA->id,
            'name' => '2026/2027 MS-A',
            'start_date' => '2026-07-01',
            'end_date' => '2027-06-30',
            'is_active' => true,
        ]);
        $semA = Semester::create([
            'academic_year_id' => $ayA->id,
            'name' => 'Ganjil MS-A',
            'semester_type' => 'ganjil',
            'start_date' => '2026-07-01',
            'end_date' => '2026-12-31',
            'is_active' => true,
        ]);
        GradePeriod::create(['semester_id' => $semA->id, 'month' => 11, 'status' => 'open']);
        $this->gradeLevelA = GradeLevel::create(['school_id' => $this->schoolA->id, 'name' => 'Kelas 7 MS-A', 'sort_order' => 7]);
        $this->classA = SchoolClass::create([
            'school_id' => $this->schoolA->id,
            'academic_year_id' => $ayA->id,
            'grade_level_id' => $this->gradeLevelA->id,
            'homeroom_teacher_id' => $this->teacherA->id,
            'name' => 'VII-A MS',
            'capacity' => 30,
        ]);
        $this->subjectA = Subject::create(['school_id' => $this->schoolA->id, 'code' => 'MTK-MSA', 'name' => 'Matematika A', 'subject_group' => 'wajib']);
        TeachingAssignment::create(['teacher_id' => $this->teacherA->id, 'class_id' => $this->classA->id, 'subject_id' => $this->subjectA->id, 'semester_id' => $semA->id]);
        $this->gradeComponentA = GradeComponent::create([
            'subject_id' => $this->subjectA->id,
            'semester_id' => $semA->id,
            'class_id' => $this->classA->id,
            'code' => 'TGS-A',
            'name' => 'Tugas A',
            'weight' => 30,
        ]);

        // Academic master Sekolah B
        $ayB = AcademicYear::create([
            'school_id' => $this->schoolB->id,
            'name' => '2026/2027 MS-B',
            'start_date' => '2026-07-01',
            'end_date' => '2027-06-30',
            'is_active' => true,
        ]);
        $semB = Semester::create([
            'academic_year_id' => $ayB->id,
            'name' => 'Ganjil MS-B',
            'semester_type' => 'ganjil',
            'start_date' => '2026-07-01',
            'end_date' => '2026-12-31',
            'is_active' => true,
        ]);
        GradePeriod::create(['semester_id' => $semB->id, 'month' => 11, 'status' => 'open']);
        $this->gradeLevelB = GradeLevel::create(['school_id' => $this->schoolB->id, 'name' => 'Kelas 7 MS-B', 'sort_order' => 7]);
        $this->classB = SchoolClass::create([
            'school_id' => $this->schoolB->id,
            'academic_year_id' => $ayB->id,
            'grade_level_id' => $this->gradeLevelB->id,
            'homeroom_teacher_id' => $this->teacherB->id,
            'name' => 'VII-B MS',
            'capacity' => 30,
        ]);
        $this->subjectB = Subject::create(['school_id' => $this->schoolB->id, 'code' => 'MTK-MSB', 'name' => 'Matematika B', 'subject_group' => 'wajib']);
        TeachingAssignment::create(['teacher_id' => $this->teacherB->id, 'class_id' => $this->classB->id, 'subject_id' => $this->subjectB->id, 'semester_id' => $semB->id]);
        $this->gradeComponentB = GradeComponent::create([
            'subject_id' => $this->subjectB->id,
            'semester_id' => $semB->id,
            'class_id' => $this->classB->id,
            'code' => 'TGS-B',
            'name' => 'Tugas B',
            'weight' => 30,
        ]);

        // Students
        $this->studentA = Student::create([
            'school_id' => $this->schoolA->id,
            'user_id' => $this->studentAUser->id,
            'nis' => 'MSA001',
            'nisn' => '00981001',
            'nik_enc' => 'enc_msa_1',
            'full_name' => 'Siswa Sekolah A',
            'gender' => 'L',
            'birth_place' => 'Malang',
            'birth_date' => '2012-01-01',
            'entry_date' => '2026-07-01',
            'status' => 'aktif',
        ]);
        ClassStudent::create(['class_id' => $this->classA->id, 'student_id' => $this->studentA->id, 'joined_at' => '2026-07-01']);

        $this->studentB = Student::create([
            'school_id' => $this->schoolB->id,
            'user_id' => $this->studentBUser->id,
            'nis' => 'MSB001',
            'nisn' => '00982001',
            'nik_enc' => 'enc_msb_1',
            'full_name' => 'Siswa Sekolah B',
            'gender' => 'P',
            'birth_place' => 'Surabaya',
            'birth_date' => '2012-02-02',
            'entry_date' => '2026-07-01',
            'status' => 'aktif',
        ]);
        ClassStudent::create(['class_id' => $this->classB->id, 'student_id' => $this->studentB->id, 'joined_at' => '2026-07-01']);

        // Files
        Storage::disk('local')->put('private/ms-a.pdf', 'content-a');
        Storage::disk('local')->put('private/ms-b.pdf', 'content-b');

        $this->fileA = File::create([
            'school_id' => $this->schoolA->id,
            'owner_id' => $this->teacherAUser->id,
            'owner_type' => 'User',
            'bucket' => 'learning-materials',
            'object_key' => 'private/ms-a.pdf',
            'mime_type' => 'application/pdf',
            'size_bytes' => 9,
            'visibility' => 'privat',
            'checksum' => hash('sha256', 'content-a'),
        ]);
        $this->fileB = File::create([
            'school_id' => $this->schoolB->id,
            'owner_id' => $this->teacherBUser->id,
            'owner_type' => 'User',
            'bucket' => 'learning-materials',
            'object_key' => 'private/ms-b.pdf',
            'mime_type' => 'application/pdf',
            'size_bytes' => 9,
            'visibility' => 'privat',
            'checksum' => hash('sha256', 'content-b'),
        ]);

        // Banks
        $this->bankA = QuestionBank::create([
            'school_id' => $this->schoolA->id,
            'subject_id' => $this->subjectA->id,
            'owner_id' => $this->teacherAUser->id,
            'name' => 'Bank Sekolah A',
        ]);
        $this->bankB = QuestionBank::create([
            'school_id' => $this->schoolB->id,
            'subject_id' => $this->subjectB->id,
            'owner_id' => $this->teacherBUser->id,
            'name' => 'Bank Sekolah B',
        ]);

        // TeachingMaterials (materialA / materialB)
        $this->materialA = TeachingMaterial::create([
            'title' => 'Perangkat Ajar Sekolah A',
            'material_type' => 'modul',
            'grade_level_id' => $this->gradeLevelA->id,
            'subject_id' => $this->subjectA->id,
            'uploaded_by' => $this->teacherAUser->id,
            'file_id' => $this->fileA->id,
            'version' => 1,
        ]);
        $this->materialB = TeachingMaterial::create([
            'title' => 'Perangkat Ajar Sekolah B',
            'material_type' => 'modul',
            'grade_level_id' => $this->gradeLevelB->id,
            'subject_id' => $this->subjectB->id,
            'uploaded_by' => $this->teacherBUser->id,
            'file_id' => $this->fileB->id,
            'version' => 1,
        ]);

        // LMS Materials & Assignments
        $this->learningMaterialA = LearningMaterial::create([
            'class_id' => $this->classA->id,
            'subject_id' => $this->subjectA->id,
            'teacher_id' => $this->teacherA->id,
            'title' => 'Materi Kelas A',
            'file_id' => $this->fileA->id,
        ]);
        $this->learningMaterialB = LearningMaterial::create([
            'class_id' => $this->classB->id,
            'subject_id' => $this->subjectB->id,
            'teacher_id' => $this->teacherB->id,
            'title' => 'Materi Kelas B',
            'file_id' => $this->fileB->id,
        ]);

        $this->assignmentA = Assignment::create([
            'class_id' => $this->classA->id,
            'subject_id' => $this->subjectA->id,
            'teacher_id' => $this->teacherA->id,
            'title' => 'Tugas Kelas A',
            'due_at' => Carbon::now()->addDays(2),
            'grade_component_id' => $this->gradeComponentA->id,
            'file_id' => $this->fileA->id,
        ]);
        $this->assignmentB = Assignment::create([
            'class_id' => $this->classB->id,
            'subject_id' => $this->subjectB->id,
            'teacher_id' => $this->teacherB->id,
            'title' => 'Tugas Kelas B',
            'due_at' => Carbon::now()->addDays(2),
            'grade_component_id' => $this->gradeComponentB->id,
            'file_id' => $this->fileB->id,
        ]);

        $this->submissionA = AssignmentSubmission::create([
            'assignment_id' => $this->assignmentA->id,
            'student_id' => $this->studentA->id,
            'notes' => 'Jawaban Siswa A',
            'submitted_at' => Carbon::now(),
        ]);
        $this->submissionB = AssignmentSubmission::create([
            'assignment_id' => $this->assignmentB->id,
            'student_id' => $this->studentB->id,
            'notes' => 'Jawaban Siswa B',
            'submitted_at' => Carbon::now(),
        ]);

        // Schedules & Journals
        $roomA = Room::create(['school_id' => $this->schoolA->id, 'code' => 'R-MSA', 'name' => 'Ruang A', 'room_type' => 'kelas', 'capacity' => 30]);
        $roomB = Room::create(['school_id' => $this->schoolB->id, 'code' => 'R-MSB', 'name' => 'Ruang B', 'room_type' => 'kelas', 'capacity' => 30]);
        $slotA = TimeSlot::create(['school_id' => $this->schoolA->id, 'name' => 'Slot MS-A', 'start_time' => '07:00', 'end_time' => '07:45', 'day_type' => 'reguler']);
        $slotB = TimeSlot::create(['school_id' => $this->schoolB->id, 'name' => 'Slot MS-B', 'start_time' => '07:00', 'end_time' => '07:45', 'day_type' => 'reguler']);

        $this->scheduleA = Schedule::create([
            'semester_id' => $semA->id,
            'class_id' => $this->classA->id,
            'subject_id' => $this->subjectA->id,
            'teacher_id' => $this->teacherA->id,
            'room_id' => $roomA->id,
            'time_slot_id' => $slotA->id,
            'day_of_week' => 1,
        ]);
        $this->scheduleB = Schedule::create([
            'semester_id' => $semB->id,
            'class_id' => $this->classB->id,
            'subject_id' => $this->subjectB->id,
            'teacher_id' => $this->teacherB->id,
            'room_id' => $roomB->id,
            'time_slot_id' => $slotB->id,
            'day_of_week' => 1,
        ]);

        $this->journalA = Journal::create([
            'schedule_id' => $this->scheduleA->id,
            'teacher_id' => $this->teacherA->id,
            'session_date' => Carbon::now()->toDateString(),
            'topic' => 'Topik Jurnal A',
            'method' => 'Diskusi',
        ]);
        $this->journalB = Journal::create([
            'schedule_id' => $this->scheduleB->id,
            'teacher_id' => $this->teacherB->id,
            'session_date' => Carbon::now()->toDateString(),
            'topic' => 'Topik Jurnal B',
            'method' => 'Praktik',
        ]);

        // Guest Sekolah B
        $this->guestB = Guest::create([
            'school_id' => $this->schoolB->id,
            'target_user_id' => $this->teacherBUser->id,
            'full_name' => 'Tamu Sekolah B',
            'phone' => '081234567891',
            'purpose' => 'Kunjungan Sekolah B',
            'signature_token_hash' => hash('sha256', Str::random(40)),
            'signature_token_expires_at' => Carbon::now()->addHours(12),
            'check_in' => Carbon::now(),
        ]);
    }

    private function makeUser(string $username, ?string $schoolId, Role $role): User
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

    public function test_task3_teacher_a_can_access_school_a_resources(): void
    {
        $this->actingAs($this->teacherAUser, 'sanctum')->getJson("/api/v1/journals/{$this->journalA->id}")->assertOk();
        $this->actingAs($this->teacherAUser, 'sanctum')->getJson("/api/v1/materials/{$this->learningMaterialA->id}")->assertOk();
        $this->actingAs($this->teacherAUser, 'sanctum')->getJson("/api/v1/assignments/{$this->assignmentA->id}")->assertOk();
        $this->actingAs($this->teacherAUser, 'sanctum')->getJson("/api/v1/teaching-materials/{$this->materialA->id}")->assertOk();
        $this->actingAs($this->teacherAUser, 'sanctum')->getJson("/api/v1/question-banks/{$this->bankA->id}")->assertOk();
        $this->actingAs($this->teacherAUser, 'sanctum')->getJson("/api/v1/files/{$this->fileA->id}/url")->assertOk();
    }

    public function test_task3_teacher_a_and_teacher_b_are_strictly_isolated_across_schools(): void
    {
        // Guru Sekolah A membaca resource Sekolah B -> 403
        $this->actingAs($this->teacherAUser, 'sanctum')->getJson("/api/v1/journals/{$this->journalB->id}")->assertStatus(403);
        $this->actingAs($this->teacherAUser, 'sanctum')->getJson("/api/v1/materials/{$this->learningMaterialB->id}")->assertStatus(403);
        $this->actingAs($this->teacherAUser, 'sanctum')->getJson("/api/v1/assignments/{$this->assignmentB->id}")->assertStatus(403);
        $this->actingAs($this->teacherAUser, 'sanctum')->getJson("/api/v1/teaching-materials/{$this->materialB->id}")->assertStatus(403);
        $this->actingAs($this->teacherAUser, 'sanctum')->getJson("/api/v1/question-banks/{$this->bankB->id}")->assertStatus(403);
        $this->actingAs($this->teacherAUser, 'sanctum')->getJson("/api/v1/files/{$this->fileB->id}/url")->assertStatus(403);

        // Daftar baca Guru A tidak boleh membocorkan ID resource Sekolah B
        $this->assertNotContains($this->journalB->id, collect($this->actingAs($this->teacherAUser, 'sanctum')->getJson('/api/v1/journals')->assertOk()->json('data'))->pluck('id')->all());
        $this->assertNotContains($this->learningMaterialB->id, collect($this->actingAs($this->teacherAUser, 'sanctum')->getJson('/api/v1/materials')->assertOk()->json('data'))->pluck('id')->all());
        $this->assertNotContains($this->assignmentB->id, collect($this->actingAs($this->teacherAUser, 'sanctum')->getJson('/api/v1/assignments')->assertOk()->json('data'))->pluck('id')->all());
        $this->assertNotContains($this->materialB->id, collect($this->actingAs($this->teacherAUser, 'sanctum')->getJson('/api/v1/teaching-materials')->assertOk()->json('data'))->pluck('id')->all());
        $this->assertNotContains($this->bankB->id, collect($this->actingAs($this->teacherAUser, 'sanctum')->getJson('/api/v1/question-banks')->assertOk()->json('data'))->pluck('id')->all());

        // Guru Sekolah B mencoba mengubah/menghapus resource Sekolah A -> 403
        $this->app['auth']->forgetGuards();
        $this->actingAs($this->teacherBUser, 'sanctum')->postJson('/api/v1/journals', [
            'schedule_id' => $this->scheduleA->id,
            'session_date' => Carbon::now()->addDay()->toDateString(),
            'topic' => 'Injeksi Jurnal A',
            'method' => 'Ceramah',
        ])->assertStatus(403);
        $this->actingAs($this->teacherBUser, 'sanctum')->putJson("/api/v1/journals/{$this->journalA->id}", ['topic' => 'Bajakan'])->assertStatus(403);
        $this->actingAs($this->teacherBUser, 'sanctum')->deleteJson("/api/v1/journals/{$this->journalA->id}")->assertStatus(403);
        $this->actingAs($this->teacherBUser, 'sanctum')->putJson("/api/v1/materials/{$this->learningMaterialA->id}", ['title' => 'Bajakan'])->assertStatus(403);
        $this->actingAs($this->teacherBUser, 'sanctum')->deleteJson("/api/v1/materials/{$this->learningMaterialA->id}")->assertStatus(403);
        $this->actingAs($this->teacherBUser, 'sanctum')->deleteJson("/api/v1/assignments/{$this->assignmentA->id}")->assertStatus(403);
        $this->actingAs($this->teacherBUser, 'sanctum')->getJson("/api/v1/assignments/{$this->assignmentA->id}/submissions")->assertStatus(403);
        $this->actingAs($this->teacherBUser, 'sanctum')->patchJson("/api/v1/assignments/{$this->assignmentA->id}/submissions/{$this->submissionA->id}/grade", ['score' => 99])->assertStatus(403);
        $this->actingAs($this->teacherBUser, 'sanctum')->post("/api/v1/teaching-materials/{$this->materialA->id}/versions", [
            'file' => UploadedFile::fake()->create('tamper.pdf', 50, 'application/pdf'),
        ], ['Accept' => 'application/json'])->assertStatus(403);
        $this->actingAs($this->teacherBUser, 'sanctum')->deleteJson("/api/v1/teaching-materials/{$this->materialA->id}")->assertStatus(403);
        $this->actingAs($this->teacherBUser, 'sanctum')->postJson('/api/v1/questions', [
            'bank_id' => $this->bankA->id,
            'question_type' => 'pg',
            'body' => ['content' => 'Injeksi B ke A'],
        ])->assertStatus(403);
    }

    public function test_task3_cross_school_child_ids_and_inconsistent_parent_child_relations_fail_closed(): void
    {
        // 1. Guru A menautkan child fileB (Sekolah B) ke material/assignment/teaching-material Sekolah A -> 403
        $this->actingAs($this->teacherAUser, 'sanctum')
            ->postJson('/api/v1/materials', [
                'class_id' => $this->classA->id,
                'subject_id' => $this->subjectA->id,
                'title' => 'Materi dengan File Sekolah B',
                'file_id' => $this->fileB->id,
            ])->assertStatus(403);

        $this->actingAs($this->teacherAUser, 'sanctum')
            ->postJson('/api/v1/assignments', [
                'class_id' => $this->classA->id,
                'subject_id' => $this->subjectA->id,
                'title' => 'Tugas dengan File Sekolah B',
                'due_at' => Carbon::now()->addDays(2)->toDateTimeString(),
                'grade_component_id' => $this->gradeComponentA->id,
                'file_id' => $this->fileB->id,
            ])->assertStatus(403);

        $this->actingAs($this->teacherAUser, 'sanctum')
            ->postJson('/api/v1/teaching-materials', [
                'title' => 'Perangkat Ajar dengan Subject Sekolah B',
                'material_type' => 'modul',
                'subject_id' => $this->subjectB->id,
                'file_id' => $this->fileA->id,
            ])->assertStatus(403);

        // 2. Guru A memakai subject Sekolah B di kelas Sekolah A -> 403
        $this->actingAs($this->teacherAUser, 'sanctum')
            ->postJson('/api/v1/materials', [
                'class_id' => $this->classA->id,
                'subject_id' => $this->subjectB->id,
                'title' => 'Relasi Kelas A & Mapel B',
            ])->assertStatus(403);

        // 3. Parent-child inkonsisten: TeachingMaterial milik uploader Sekolah A tetapi subject Sekolah B -> fail-closed 403
        $inconsistentTm = TeachingMaterial::create([
            'title' => 'Perangkat Ajar Inkonsisten',
            'material_type' => 'modul',
            'grade_level_id' => $this->gradeLevelA->id,
            'subject_id' => $this->subjectB->id,
            'uploaded_by' => $this->teacherAUser->id,
            'file_id' => $this->fileA->id,
            'version' => 1,
        ]);
        $this->actingAs($this->teacherAUser, 'sanctum')
            ->getJson("/api/v1/teaching-materials/{$inconsistentTm->id}")
            ->assertStatus(403);

        // 4. Parent-child inkonsisten: QuestionBank ber-school_id A namun subject_id Sekolah B -> fail-closed 403
        $inconsistentBank = QuestionBank::create([
            'school_id' => $this->schoolA->id,
            'subject_id' => $this->subjectB->id,
            'owner_id' => $this->teacherAUser->id,
            'name' => 'Bank Inkonsisten',
        ]);
        $this->actingAs($this->teacherAUser, 'sanctum')
            ->getJson("/api/v1/question-banks/{$inconsistentBank->id}")
            ->assertStatus(403);

        // 5. Parent-child inkonsisten: LearningMaterial di kelas A namun ditautkan ke fileB atau guru sekolah B -> fail-closed 403
        $inconsistentLm = LearningMaterial::create([
            'class_id' => $this->classA->id,
            'subject_id' => $this->subjectB->id,
            'teacher_id' => $this->teacherA->id,
            'title' => 'Materi Inkonsisten',
        ]);
        $this->actingAs($this->adminSchoolA, 'sanctum')
            ->getJson("/api/v1/materials/{$inconsistentLm->id}")
            ->assertStatus(403);
    }

    public function test_task3_m2_admin_school_a_cannot_access_or_mutate_school_b_resources(): void
    {
        // FileStorageService Rule #1 & file.manage (adminSchoolA mengakses fileB -> 403)
        $this->actingAs($this->adminSchoolA, 'sanctum')
            ->getJson("/api/v1/files/{$this->fileB->id}/url")
            ->assertStatus(403);

        // LmsService: deleteMaterial, deleteAssignment, listSubmissions, gradeSubmission -> 403
        $this->actingAs($this->adminSchoolA, 'sanctum')
            ->deleteJson("/api/v1/materials/{$this->learningMaterialB->id}")
            ->assertStatus(403);

        $this->actingAs($this->adminSchoolA, 'sanctum')
            ->getJson("/api/v1/assignments/{$this->assignmentB->id}/submissions")
            ->assertStatus(403);

        $this->actingAs($this->adminSchoolA, 'sanctum')
            ->patchJson("/api/v1/assignments/{$this->assignmentB->id}/submissions/{$this->submissionB->id}/grade", [
                'score' => 95,
            ])->assertStatus(403);

        $this->actingAs($this->adminSchoolA, 'sanctum')
            ->deleteJson("/api/v1/assignments/{$this->assignmentB->id}")
            ->assertStatus(403);

        // TeachingMaterialService: getTeachingMaterialDetail, createVersion, deleteTeachingMaterial -> 403
        $this->actingAs($this->adminSchoolA, 'sanctum')
            ->getJson("/api/v1/teaching-materials/{$this->materialB->id}")
            ->assertStatus(403);

        $this->actingAs($this->adminSchoolA, 'sanctum')
            ->post("/api/v1/teaching-materials/{$this->materialB->id}/versions", [
                'file' => UploadedFile::fake()->create('admin-a-v2.pdf', 50, 'application/pdf'),
            ], ['Accept' => 'application/json'])
            ->assertStatus(403);

        $this->actingAs($this->adminSchoolA, 'sanctum')
            ->deleteJson("/api/v1/teaching-materials/{$this->materialB->id}")
            ->assertStatus(403);

        // AcademicJournalService: createJournal, updateJournal, deleteJournal, getJournal -> 403
        $this->actingAs($this->adminSchoolA, 'sanctum')
            ->getJson("/api/v1/journals/{$this->journalB->id}")
            ->assertStatus(403);

        $this->actingAs($this->adminSchoolA, 'sanctum')
            ->postJson('/api/v1/journals', [
                'schedule_id' => $this->scheduleB->id,
                'session_date' => Carbon::now()->addDay()->toDateString(),
                'topic' => 'Admin A Coba Isi Jurnal Sekolah B',
                'method' => 'Ceramah',
            ])->assertStatus(403);

        $this->actingAs($this->adminSchoolA, 'sanctum')
            ->putJson("/api/v1/journals/{$this->journalB->id}", ['topic' => 'Admin A Ubah Jurnal B'])
            ->assertStatus(403);

        $this->actingAs($this->adminSchoolA, 'sanctum')
            ->deleteJson("/api/v1/journals/{$this->journalB->id}")
            ->assertStatus(403);

        // QuestionBankService & GuestService lintas sekolah -> 403
        $this->actingAs($this->adminSchoolA, 'sanctum')
            ->getJson("/api/v1/question-banks/{$this->bankB->id}")
            ->assertStatus(403);

        $this->actingAs($this->adminSchoolA, 'sanctum')
            ->getJson("/api/v1/guests/{$this->guestB->id}")
            ->assertStatus(403);

        $this->actingAs($this->adminSchoolA, 'sanctum')
            ->patchJson("/api/v1/guests/{$this->guestB->id}/checkout")
            ->assertStatus(403);

        // Pastikan resource Sekolah B tetap utuh di DB
        $this->assertDatabaseHas('learning_materials', ['id' => $this->learningMaterialB->id]);
        $this->assertDatabaseHas('assignments', ['id' => $this->assignmentB->id]);
        $this->assertDatabaseHas('teaching_materials', ['id' => $this->materialB->id]);
        $this->assertDatabaseHas('journals', ['id' => $this->journalB->id]);
    }

    public function test_task3_user_without_school_scope_is_blocked_from_tenanted_resources(): void
    {
        // Pengguna tanpa school_id (bukan super_admin) tidak boleh membaca list maupun mengakses detail/write resource ber-school_id
        $this->actingAs($this->scopelessUser, 'sanctum')->getJson("/api/v1/files/{$this->fileA->id}/url")->assertStatus(403);
        $this->actingAs($this->scopelessUser, 'sanctum')->getJson("/api/v1/journals/{$this->journalA->id}")->assertStatus(403);
        $this->actingAs($this->scopelessUser, 'sanctum')->deleteJson("/api/v1/journals/{$this->journalA->id}")->assertStatus(403);
        $this->actingAs($this->scopelessUser, 'sanctum')->getJson("/api/v1/materials/{$this->learningMaterialA->id}")->assertStatus(403);
        $this->actingAs($this->scopelessUser, 'sanctum')->deleteJson("/api/v1/materials/{$this->learningMaterialA->id}")->assertStatus(403);
        $this->actingAs($this->scopelessUser, 'sanctum')->getJson("/api/v1/assignments/{$this->assignmentA->id}/submissions")->assertStatus(403);
        $this->actingAs($this->scopelessUser, 'sanctum')->deleteJson("/api/v1/assignments/{$this->assignmentA->id}")->assertStatus(403);
        $this->actingAs($this->scopelessUser, 'sanctum')->getJson("/api/v1/teaching-materials/{$this->materialA->id}")->assertStatus(403);
        $this->actingAs($this->scopelessUser, 'sanctum')->deleteJson("/api/v1/teaching-materials/{$this->materialA->id}")->assertStatus(403);
        $this->actingAs($this->scopelessUser, 'sanctum')->getJson("/api/v1/question-banks/{$this->bankA->id}")->assertStatus(403);
        $this->actingAs($this->scopelessUser, 'sanctum')->getJson("/api/v1/guests/{$this->guestB->id}")->assertStatus(403);

        // Daftar list juga harus kosong (tidak bocor data tenanted)
        $this->assertCount(0, $this->actingAs($this->scopelessUser, 'sanctum')->getJson('/api/v1/journals')->assertOk()->json('data'));
        $this->assertCount(0, $this->actingAs($this->scopelessUser, 'sanctum')->getJson('/api/v1/materials')->assertOk()->json('data'));
        $this->assertCount(0, $this->actingAs($this->scopelessUser, 'sanctum')->getJson('/api/v1/assignments')->assertOk()->json('data'));
        $this->assertCount(0, $this->actingAs($this->scopelessUser, 'sanctum')->getJson('/api/v1/teaching-materials')->assertOk()->json('data'));
        $this->assertCount(0, $this->actingAs($this->scopelessUser, 'sanctum')->getJson('/api/v1/question-banks')->assertOk()->json('data'));
        $this->assertCount(0, $this->actingAs($this->scopelessUser, 'sanctum')->getJson('/api/v1/guests')->assertOk()->json('data'));
    }

    public function test_task3_super_admin_retains_cross_school_access_per_policy(): void
    {
        $this->actingAs($this->superAdminUser, 'sanctum')->getJson("/api/v1/files/{$this->fileA->id}/url")->assertOk();
        $this->actingAs($this->superAdminUser, 'sanctum')->getJson("/api/v1/files/{$this->fileB->id}/url")->assertOk();
        $this->actingAs($this->superAdminUser, 'sanctum')->getJson("/api/v1/journals/{$this->journalA->id}")->assertOk();
        $this->actingAs($this->superAdminUser, 'sanctum')->getJson("/api/v1/journals/{$this->journalB->id}")->assertOk();
        $this->actingAs($this->superAdminUser, 'sanctum')->getJson("/api/v1/materials/{$this->learningMaterialA->id}")->assertOk();
        $this->actingAs($this->superAdminUser, 'sanctum')->getJson("/api/v1/materials/{$this->learningMaterialB->id}")->assertOk();
        $this->actingAs($this->superAdminUser, 'sanctum')->getJson("/api/v1/assignments/{$this->assignmentB->id}/submissions")->assertOk();
        $this->actingAs($this->superAdminUser, 'sanctum')->getJson("/api/v1/teaching-materials/{$this->materialA->id}")->assertOk();
        $this->actingAs($this->superAdminUser, 'sanctum')->getJson("/api/v1/teaching-materials/{$this->materialB->id}")->assertOk();
        $this->actingAs($this->superAdminUser, 'sanctum')->getJson("/api/v1/question-banks/{$this->bankA->id}")->assertOk();
        $this->actingAs($this->superAdminUser, 'sanctum')->getJson("/api/v1/question-banks/{$this->bankB->id}")->assertOk();
        $this->actingAs($this->superAdminUser, 'sanctum')->getJson("/api/v1/guests/{$this->guestB->id}")->assertOk();
    }
}
