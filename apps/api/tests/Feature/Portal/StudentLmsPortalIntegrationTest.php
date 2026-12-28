<?php

namespace Tests\Feature\Portal;

use App\Models\AcademicCalendarEvent;
use App\Models\AcademicYear;
use App\Models\Assignment;
use App\Models\Attendance;
use App\Models\ClassStudent;
use App\Models\Exam;
use App\Models\ExamParticipant;
use App\Models\ExamQuestion;
use App\Models\ExamRoom;
use App\Models\ExamSession;
use App\Models\GradeLevel;
use App\Models\LearningMaterial;
use App\Models\LibraryBook;
use App\Models\LmsDiscussion;
use App\Models\Permission;
use App\Models\Question;
use App\Models\QuestionBank;
use App\Models\Role;
use App\Models\Room;
use App\Models\School;
use App\Models\SchoolClass;
use App\Models\SchoolEvent;
use App\Models\Semester;
use App\Models\Student;
use App\Models\Subject;
use App\Models\Teacher;
use App\Models\TeachingAssignment;
use App\Models\User;
use App\Models\VirtualClass;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Tests\TestCase;

class StudentLmsPortalIntegrationTest extends TestCase
{
    use RefreshDatabase;

    private School $school;

    private User $studentUser1;

    private Student $student1;

    private User $studentUser2;

    private Student $student2;

    private User $teacherUser;

    private Teacher $teacher;

    private SchoolClass $classA;

    private SchoolClass $classB;

    private Subject $subjectMtk;

    private Subject $subjectIpa;

    protected function setUp(): void
    {
        parent::setUp();

        $this->school = School::create([
            'name' => 'SMP Lab Malang',
            'npsn' => '20533800',
            'address' => 'Malang',
        ]);

        $roleStudent = Role::firstOrCreate(['code' => 'student'], ['name' => 'Siswa', 'is_system' => true]);
        $roleTeacher = Role::firstOrCreate(['code' => 'teacher'], ['name' => 'Guru', 'is_system' => true]);

        $ay = AcademicYear::create([
            'school_id' => $this->school->id,
            'name' => '2026/2027',
            'start_date' => now()->subMonths(4)->toDateString(),
            'end_date' => now()->addMonths(8)->toDateString(),
            'is_active' => true,
        ]);
        $semester = Semester::create([
            'academic_year_id' => $ay->id,
            'name' => 'Ganjil 2026/2027',
            'semester_type' => 'odd',
            'is_active' => true,
            'start_date' => now()->subMonths(2)->toDateString(),
            'end_date' => now()->addMonths(4)->toDateString(),
        ]);

        $gl = GradeLevel::create(['school_id' => $this->school->id, 'name' => 'Kelas VIII', 'level' => 8]);

        $this->teacherUser = User::create([
            'school_id' => $this->school->id,
            'username' => 'guru_lms_test',
            'email' => 'guru.lms@test.local',
            'password_hash' => Hash::make('Password123!'),
            'status' => 'active',
        ]);
        $this->teacherUser->roles()->attach($roleTeacher->id);
        $this->teacher = Teacher::create([
            'school_id' => $this->school->id,
            'user_id' => $this->teacherUser->id,
            'nip' => '198801012015011001',
            'full_name' => 'Pak Budi Santoso',
            'gender' => 'male',
            'status' => 'aktif',
        ]);

        $this->classA = SchoolClass::create([
            'school_id' => $this->school->id,
            'academic_year_id' => $ay->id,
            'grade_level_id' => $gl->id,
            'homeroom_teacher_id' => $this->teacher->id,
            'name' => 'VIII-A',
            'program_type' => 'reguler',
            'capacity' => 36,
        ]);

        $this->classB = SchoolClass::create([
            'school_id' => $this->school->id,
            'academic_year_id' => $ay->id,
            'grade_level_id' => $gl->id,
            'name' => 'VIII-B',
            'program_type' => 'reguler',
            'capacity' => 36,
        ]);

        $this->subjectMtk = Subject::create([
            'school_id' => $this->school->id,
            'code' => 'MTK-8',
            'name' => 'Matematika',
            'subject_group' => 'wajib',
            'kktp' => 75,
        ]);

        $this->subjectIpa = Subject::create([
            'school_id' => $this->school->id,
            'code' => 'IPA-8',
            'name' => 'Ilmu Pengetahuan Alam',
            'subject_group' => 'wajib',
            'kktp' => 75,
        ]);

        TeachingAssignment::create([
            'semester_id' => $semester->id,
            'class_id' => $this->classA->id,
            'subject_id' => $this->subjectMtk->id,
            'teacher_id' => $this->teacher->id,
        ]);
        TeachingAssignment::create([
            'semester_id' => $semester->id,
            'class_id' => $this->classB->id,
            'subject_id' => $this->subjectIpa->id,
            'teacher_id' => $this->teacher->id,
        ]);

        $this->studentUser1 = User::create([
            'school_id' => $this->school->id,
            'username' => 'siswa_lms_1',
            'email' => 'siswa1.lms@test.local',
            'password_hash' => Hash::make('Password123!'),
            'status' => 'active',
        ]);
        $this->studentUser1->roles()->attach($roleStudent->id);
        $this->student1 = Student::create([
            'school_id' => $this->school->id,
            'user_id' => $this->studentUser1->id,
            'nis' => '262708001',
            'nisn' => '0099887701',
            'nik_enc' => '3578010101019001',
            'full_name' => 'Ahmad Fikri',
            'gender' => 'L',
            'birth_place' => 'Malang',
            'birth_date' => '2012-05-10',
            'religion' => 'Islam',
            'address' => 'Jl. Contoh No. 1, Malang',
            'entry_date' => '2025-07-15',
            'status' => 'aktif',
            'program_type' => 'reguler',
        ]);
        ClassStudent::create([
            'class_id' => $this->classA->id,
            'student_id' => $this->student1->id,
            'joined_at' => now()->subMonth(),
        ]);

        $this->studentUser2 = User::create([
            'school_id' => $this->school->id,
            'username' => 'siswa_lms_2',
            'email' => 'siswa2.lms@test.local',
            'password_hash' => Hash::make('Password123!'),
            'status' => 'active',
        ]);
        $this->studentUser2->roles()->attach($roleStudent->id);
        $this->student2 = Student::create([
            'school_id' => $this->school->id,
            'user_id' => $this->studentUser2->id,
            'nis' => '262708002',
            'nisn' => '0099887702',
            'nik_enc' => '3578010101019002',
            'full_name' => 'Siti Aisyah',
            'gender' => 'P',
            'birth_place' => 'Malang',
            'birth_date' => '2012-06-12',
            'religion' => 'Islam',
            'address' => 'Jl. Contoh No. 2, Malang',
            'entry_date' => '2025-07-15',
            'status' => 'aktif',
            'program_type' => 'reguler',
        ]);
        ClassStudent::create([
            'class_id' => $this->classB->id,
            'student_id' => $this->student2->id,
            'joined_at' => now()->subMonth(),
        ]);
    }

    public function test_sis_lms_unauthenticated_and_non_student_guards(): void
    {
        $this->getJson('/api/v1/me/courses')->assertUnauthorized();
        $this->getJson('/api/v1/me/attendance')->assertUnauthorized();
        $this->getJson('/api/v1/me/discussions')->assertUnauthorized();
        $this->getJson('/api/v1/me/library/books')->assertUnauthorized();
        $this->getJson('/api/v1/me/planner')->assertUnauthorized();

        $this->actingAs($this->teacherUser, 'sanctum')
            ->getJson('/api/v1/me/courses')
            ->assertForbidden();
    }

    public function test_sis_lms_courses_and_material_progress_with_schedule_lock(): void
    {
        $matOpen = LearningMaterial::create([
            'class_id' => $this->classA->id,
            'subject_id' => $this->subjectMtk->id,
            'teacher_id' => $this->teacher->id,
            'title' => 'Bilangan Bulat',
            'chapter_title' => 'Bab 1',
            'material_type' => 'PDF',
            'publish_at' => now()->subDay(),
            'downloadable' => true,
        ]);
        $matLocked = LearningMaterial::create([
            'class_id' => $this->classA->id,
            'subject_id' => $this->subjectMtk->id,
            'teacher_id' => $this->teacher->id,
            'title' => 'Persamaan Linear',
            'chapter_title' => 'Bab 2',
            'material_type' => 'Video',
            'publish_at' => now()->addDays(5),
            'downloadable' => false,
        ]);

        $this->actingAs($this->studentUser1, 'sanctum')
            ->getJson('/api/v1/me/courses')
            ->assertOk()
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.name', 'Matematika');

        $this->actingAs($this->studentUser1, 'sanctum')
            ->getJson("/api/v1/me/courses/{$this->subjectMtk->id}")
            ->assertOk()
            ->assertJsonPath('data.chapters.0.items.0.locked', false)
            ->assertJsonPath('data.chapters.1.items.0.locked', true);

        // Cross-class subject forbidden (IDOR protection)
        $this->actingAs($this->studentUser1, 'sanctum')
            ->getJson("/api/v1/me/courses/{$this->subjectIpa->id}")
            ->assertForbidden();

        // Locked material cannot be marked complete
        $this->actingAs($this->studentUser1, 'sanctum')
            ->postJson("/api/v1/me/materials/{$matLocked->id}/complete")
            ->assertStatus(422);

        // Open material toggle works
        $this->actingAs($this->studentUser1, 'sanctum')
            ->postJson("/api/v1/me/materials/{$matOpen->id}/complete")
            ->assertOk()
            ->assertJsonPath('data.completed', true);
    }

    public function test_sis_lms_task_draft_and_versioned_submission_snapshot(): void
    {
        $assignment = Assignment::create([
            'class_id' => $this->classA->id,
            'subject_id' => $this->subjectMtk->id,
            'teacher_id' => $this->teacher->id,
            'title' => 'Laporan Bilangan Bulat',
            'learning_goal' => 'Memahami operasi hitung bilangan bulat',
            'rubric' => [['aspect' => 'Ketepatan', 'weight' => '60%']],
            'allowed_methods' => ['text', 'link'],
            'allow_resubmit' => false,
            'due_at' => now()->addDays(2),
            'max_score' => 100,
        ]);

        // Save draft
        $this->actingAs($this->studentUser1, 'sanctum')
            ->postJson("/api/v1/me/tasks/{$assignment->id}/draft", [
                'method' => 'text',
                'content' => 'Draf awal jawaban siswa',
            ])
            ->assertOk()
            ->assertJsonPath('data.method', 'text');

        // Tasks endpoint reflects 'draf'
        $this->actingAs($this->studentUser1, 'sanctum')
            ->getJson('/api/v1/me/tasks')
            ->assertOk()
            ->assertJsonPath('data.0.status', 'draf');

        // Submit final text answer
        $this->actingAs($this->studentUser1, 'sanctum')
            ->postJson("/api/v1/me/tasks/{$assignment->id}/submit", [
                'method' => 'text',
                'text_answer' => 'Jawaban final operasi bilangan bulat.',
            ])
            ->assertCreated();

        $this->assertDatabaseHas('assignment_submission_versions', [
            'assignment_id' => $assignment->id,
            'student_id' => $this->student1->id,
            'version' => 1,
            'method' => 'text',
        ]);

        // Resubmit blocked because allow_resubmit = false
        $this->actingAs($this->studentUser1, 'sanctum')
            ->postJson("/api/v1/me/tasks/{$assignment->id}/submit", [
                'method' => 'text',
                'text_answer' => 'Ubah jawaban',
            ])
            ->assertStatus(422);
    }

    public function test_sis_lms_cbt_question_report_endpoint(): void
    {
        $bank = QuestionBank::create([
            'school_id' => $this->school->id,
            'subject_id' => $this->subjectMtk->id,
            'owner_id' => $this->teacherUser->id,
            'name' => 'Bank MTK',
        ]);
        $question = Question::create([
            'bank_id' => $bank->id,
            'question_type' => 'pg',
            'body' => ['text' => 'Berapa 2 + 2?'],
            'status' => 'published',
        ]);
        $exam = Exam::create([
            'school_id' => $this->school->id,
            'subject_id' => $this->subjectMtk->id,
            'created_by' => $this->teacherUser->id,
            'title' => 'UH 1 Matematika',
            'exam_type' => 'harian',
            'duration_min' => 45,
            'start_at' => now()->subMinutes(10),
            'end_at' => now()->addHour(),
            'status' => 'berlangsung',
        ]);
        ExamQuestion::create(['exam_id' => $exam->id, 'question_id' => $question->id, 'sort_order' => 1]);
        $room = Room::create(['school_id' => $this->school->id, 'code' => 'LAB1', 'name' => 'Lab 1', 'room_type' => 'laboratorium', 'capacity' => 30]);
        $examRoom = ExamRoom::create(['exam_id' => $exam->id, 'room_id' => $room->id, 'token' => 'ABC123']);
        ExamParticipant::create(['exam_id' => $exam->id, 'student_id' => $this->student1->id, 'exam_room_id' => $examRoom->id]);
        ExamSession::create([
            'exam_id' => $exam->id,
            'student_id' => $this->student1->id,
            'status' => 'mengerjakan',
            'started_at' => now(),
            'deadline_at' => now()->addMinutes(45),
            'seed' => 'seed-1',
        ]);

        // Student 2 without session gets 403
        $this->actingAs($this->studentUser2, 'sanctum')
            ->postJson("/api/v1/exams/{$exam->id}/questions/{$question->id}/report", [
                'description' => 'Gambar tidak tampil',
            ])
            ->assertForbidden();

        // Student 1 with active session succeeds
        $this->actingAs($this->studentUser1, 'sanctum')
            ->postJson("/api/v1/exams/{$exam->id}/questions/{$question->id}/report", [
                'description' => 'Soal nomor 1 opsi tidak lengkap.',
            ])
            ->assertCreated();

        $this->assertDatabaseHas('exam_question_reports', [
            'exam_id' => $exam->id,
            'question_id' => $question->id,
            'student_id' => $this->student1->id,
        ]);
    }

    public function test_sis_lms_attendance_and_calendar_endpoints(): void
    {
        Attendance::create([
            'student_id' => $this->student1->id,
            'att_date' => now()->toDateString(),
            'status' => 'hadir',
            'source' => 'kelas',
        ]);

        $this->actingAs($this->studentUser1, 'sanctum')
            ->getJson('/api/v1/me/attendance')
            ->assertOk()
            ->assertJsonPath('data.summary.hadir', 1);

        $this->actingAs($this->studentUser1, 'sanctum')
            ->getJson('/api/v1/me/calendar')
            ->assertOk();
    }

    /**
     * ERP-06: Old calendar entries beyond limit (30/20) must not hide upcoming events.
     */
    public function test_erp_06_student_calendar_filters_date_range_before_limit(): void
    {
        for ($i = 1; $i <= 35; $i++) {
            AcademicCalendarEvent::create([
                'school_id' => $this->student1->school_id,
                'title' => "Agenda Lama {$i}",
                'category' => 'kegiatan',
                'start_date' => now()->subDays(120 - $i)->toDateString(),
                'end_date' => now()->subDays(120 - $i)->toDateString(),
            ]);
        }
        AcademicCalendarEvent::create([
            'school_id' => $this->student1->school_id,
            'title' => 'Agenda Akademik Mendatang',
            'category' => 'ujian',
            'start_date' => now()->addDays(5)->toDateString(),
            'end_date' => now()->addDays(6)->toDateString(),
        ]);

        for ($i = 1; $i <= 25; $i++) {
            SchoolEvent::create([
                'school_id' => $this->student1->school_id,
                'title' => "Event Lama {$i}",
                'category' => 'kegiatan',
                'start_at' => now()->subDays(90 - $i),
                'end_at' => now()->subDays(90 - $i)->addHour(),
            ]);
        }
        SchoolEvent::create([
            'school_id' => $this->student1->school_id,
            'title' => 'Event Sekolah Mendatang',
            'category' => 'kegiatan',
            'start_at' => now()->addDays(7),
            'end_at' => now()->addDays(7)->addHours(2),
        ]);

        $res = $this->actingAs($this->studentUser1, 'sanctum')
            ->getJson('/api/v1/me/calendar')
            ->assertOk();

        $titles = collect($res->json('data'))->pluck('title')->all();
        $this->assertContains('Agenda Akademik Mendatang', $titles);
        $this->assertContains('Event Sekolah Mendatang', $titles);
        $this->assertNotContains('Agenda Lama 1', $titles);
        $this->assertNotContains('Event Lama 1', $titles);
    }

    public function test_sis_lms_discussions_and_restricted_private_messages(): void
    {
        $threadRes = $this->actingAs($this->studentUser1, 'sanctum')
            ->postJson('/api/v1/me/discussions', [
                'subject_id' => $this->subjectMtk->id,
                'title' => 'Tanya soal pecahan',
                'body' => 'Bagaimana menyamakan penyebut?',
            ])
            ->assertCreated();

        $threadId = $threadRes->json('data.id');

        $this->actingAs($this->studentUser1, 'sanctum')
            ->postJson("/api/v1/me/discussions/{$threadId}/replies", [
                'body' => 'Terima kasih penjelasannya!',
            ])
            ->assertCreated();

        // Locked discussion blocks reply
        LmsDiscussion::where('id', $threadId)->update(['is_locked' => true]);
        $this->actingAs($this->studentUser1, 'sanctum')
            ->postJson("/api/v1/me/discussions/{$threadId}/replies", [
                'body' => 'Balasan setelah dikunci',
            ])
            ->assertStatus(422);

        // Private message to teacher succeeds
        $this->actingAs($this->studentUser1, 'sanctum')
            ->postJson('/api/v1/me/messages', [
                'recipient_id' => $this->teacherUser->id,
                'subject' => 'Konsultasi Materi',
                'body' => 'Selamat siang Pak, mohon bimbingannya.',
            ])
            ->assertCreated();

        // Peer-to-peer student messaging must be blocked (403)
        $this->actingAs($this->studentUser1, 'sanctum')
            ->postJson('/api/v1/me/messages', [
                'recipient_id' => $this->studentUser2->id,
                'subject' => 'Chat teman',
                'body' => 'Halo',
            ])
            ->assertForbidden();
    }

    public function test_sis_lms_library_documents_toolkit_and_profile(): void
    {
        $book = LibraryBook::create([
            'school_id' => $this->school->id,
            'title' => 'Atlas Sains SMP',
            'author' => 'Tim Sains',
            'category' => 'Sains',
            'book_type' => 'fisik',
            'stock' => 3,
        ]);

        $this->actingAs($this->studentUser1, 'sanctum')
            ->getJson('/api/v1/me/library/books')
            ->assertOk()
            ->assertJsonFragment(['title' => 'Atlas Sains SMP']);

        $this->actingAs($this->studentUser1, 'sanctum')
            ->postJson('/api/v1/me/library/loan-requests', ['book_id' => $book->id])
            ->assertCreated();

        $this->actingAs($this->studentUser1, 'sanctum')
            ->getJson('/api/v1/me/documents')
            ->assertOk()
            ->assertJsonFragment(['restricted' => true]);

        $this->actingAs($this->studentUser1, 'sanctum')
            ->getJson('/api/v1/me/student-card')
            ->assertOk()
            ->assertJsonPath('data.nis', '262708001');

        // Planner & notes CRUD + isolation
        $planRes = $this->actingAs($this->studentUser1, 'sanctum')
            ->postJson('/api/v1/me/planner', ['text' => 'Latihan 5 soal'])
            ->assertCreated();
        $planId = $planRes->json('data.id');

        $this->actingAs($this->studentUser2, 'sanctum')
            ->patchJson("/api/v1/me/planner/{$planId}", ['done' => true])
            ->assertNotFound();

        $this->actingAs($this->studentUser1, 'sanctum')
            ->patchJson("/api/v1/me/planner/{$planId}", ['done' => true])
            ->assertOk()
            ->assertJsonPath('data.done', true);

        $noteRes = $this->actingAs($this->studentUser1, 'sanctum')
            ->postJson('/api/v1/me/notes', [
                'subject' => 'Matematika',
                'chapter' => 'Bab 1',
                'title' => 'Catatan Bilangan',
                'content' => 'Ringkasan operasi hitung.',
            ])
            ->assertCreated();
        $noteId = $noteRes->json('data.id');

        $this->actingAs($this->studentUser2, 'sanctum')
            ->deleteJson("/api/v1/me/notes/{$noteId}")
            ->assertNotFound();

        VirtualClass::create([
            'school_id' => $this->school->id,
            'class_id' => $this->classA->id,
            'subject_id' => $this->subjectMtk->id,
            'teacher_id' => $this->teacher->id,
            'topic' => 'Klinik Matematika',
            'scheduled_label' => 'Rabu, 15:00 WIB',
            'meeting_url' => 'https://meet.google.com/abc-defg-hij',
            'status' => 'Tersedia',
        ]);

        $this->actingAs($this->studentUser1, 'sanctum')
            ->getJson('/api/v1/me/virtual-classes')
            ->assertOk()
            ->assertJsonCount(1, 'data');

        $this->actingAs($this->studentUser1, 'sanctum')
            ->getJson('/api/v1/me/gamification')
            ->assertOk();

        $this->actingAs($this->studentUser1, 'sanctum')
            ->getJson('/api/v1/me/profile')
            ->assertOk()
            ->assertJsonPath('data.nis', '262708001');
    }

    public function test_sis_lms_cross_role_integration_with_admin_and_teacher(): void
    {
        $roleAdmin = Role::firstOrCreate(['code' => 'super_admin'], ['name' => 'Super Admin', 'is_system' => true]);
        $permLib = Permission::firstOrCreate(['code' => 'library.book.manage'], ['description' => 'Kelola Perpus']);
        $roleAdmin->permissions()->syncWithoutDetaching([$permLib->id]);

        $adminUser = User::create([
            'school_id' => $this->school->id,
            'username' => 'admin_cross_test',
            'email' => 'admin.cross@test.local',
            'password_hash' => Hash::make('Password123!'),
            'status' => 'active',
        ]);
        $adminUser->roles()->attach($roleAdmin->id);

        // 1. Admin Perpustakaan memproses ajuan pinjam siswa -> Loan aktif
        $book = LibraryBook::create([
            'school_id' => $this->school->id,
            'title' => 'Fisika Terpadu',
            'author' => 'Tim Sains',
            'category' => 'Sains',
            'book_type' => 'fisik',
            'stock' => 2,
        ]);

        $loanReqRes = $this->actingAs($this->studentUser1, 'sanctum')
            ->postJson('/api/v1/me/library/loan-requests', ['book_id' => $book->id, 'notes' => 'Butuh untuk pr'])
            ->assertCreated();
        $loanReqId = $loanReqRes->json('data.id');

        $this->actingAs($adminUser, 'sanctum')
            ->getJson('/api/v1/perpustakaan/loan-requests')
            ->assertOk()
            ->assertJsonFragment(['id' => $loanReqId, 'status' => 'menunggu']);

        $this->actingAs($adminUser, 'sanctum')
            ->patchJson("/api/v1/perpustakaan/loan-requests/{$loanReqId}/decision", ['decision' => 'disetujui'])
            ->assertOk();

        $this->actingAs($this->studentUser1, 'sanctum')
            ->getJson('/api/v1/me/library/loans')
            ->assertOk()
            ->assertJsonFragment(['status' => 'Sedang Dipinjam']);

        // 2. Guru & Admin membuat Virtual Class -> tampil di Portal Siswa
        $this->actingAs($this->teacherUser, 'sanctum')
            ->postJson('/api/v1/me/teacher/virtual-classes', [
                'class_id' => $this->classA->id,
                'subject_id' => $this->subjectMtk->id,
                'topic' => 'Review Ujian Matematika',
                'scheduled_label' => 'Kamis, 14:00 WIB',
                'meeting_url' => 'https://meet.google.com/xyz-1234-abc',
            ])
            ->assertCreated();

        $this->actingAs($this->studentUser1, 'sanctum')
            ->getJson('/api/v1/me/virtual-classes')
            ->assertOk()
            ->assertJsonFragment(['topic' => 'Review Ujian Matematika']);

        // 3. Siswa kirim diskusi & pesan pribadi -> Guru baca, balas resmi & moderasi
        $discRes = $this->actingAs($this->studentUser1, 'sanctum')
            ->postJson('/api/v1/me/discussions', [
                'subject_id' => $this->subjectMtk->id,
                'title' => 'Tanya Rumus Akar',
                'body' => 'Mohon penjelasan akar kuadrat.',
            ])
            ->assertCreated();
        $discId = $discRes->json('data.id');

        $this->actingAs($this->teacherUser, 'sanctum')
            ->postJson("/api/v1/me/teacher/discussions/{$discId}/replies", ['body' => 'Gunakan faktor prima ya.'])
            ->assertCreated();

        $this->actingAs($this->teacherUser, 'sanctum')
            ->patchJson("/api/v1/me/teacher/discussions/{$discId}/moderate", ['is_pinned' => true, 'resolve_reports' => true])
            ->assertOk()
            ->assertJsonPath('data.is_pinned', true);

        $msgRes = $this->actingAs($this->studentUser1, 'sanctum')
            ->postJson('/api/v1/me/messages', [
                'recipient_id' => $this->teacherUser->id,
                'subject' => 'Bimbingan Tugas',
                'body' => 'Izin bertanya soal nomor 3.',
            ])
            ->assertCreated();
        $threadId = $msgRes->json('data.id');

        $this->actingAs($this->teacherUser, 'sanctum')
            ->getJson('/api/v1/me/teacher/messages')
            ->assertOk()
            ->assertJsonFragment(['id' => $threadId]);

        $this->actingAs($this->teacherUser, 'sanctum')
            ->postJson('/api/v1/me/teacher/messages', [
                'thread_id' => $threadId,
                'body' => 'Silakan cek langkah kedua pada modul bab 1.',
            ])
            ->assertCreated();

        // 4. Siswa mengajukan koreksi TU melalui /me/tu-requests sesuai kontrak
        $this->actingAs($this->studentUser1, 'sanctum')
            ->postJson('/api/v1/me/tu-requests', [
                'service_type' => 'pengajuan_lain',
                'purpose' => 'Permohonan Koreksi Data: Alamat',
                'notes' => 'Mohon update alamat domisili terbaru.',
            ])
            ->assertCreated();

        // 5. Guru/Admin melihat & menyelesaikan laporan soal CBT dari siswa
        $bank = QuestionBank::create(['school_id' => $this->school->id, 'subject_id' => $this->subjectMtk->id, 'owner_id' => $this->teacherUser->id, 'name' => 'Bank Cross']);
        $question = Question::create(['bank_id' => $bank->id, 'question_type' => 'pg', 'body' => ['text' => 'Soal 1'], 'status' => 'published']);
        $exam = Exam::create(['school_id' => $this->school->id, 'subject_id' => $this->subjectMtk->id, 'created_by' => $this->teacherUser->id, 'title' => 'CBT Cross', 'exam_type' => 'harian', 'duration_min' => 30, 'start_at' => now()->subMinute(), 'end_at' => now()->addHour(), 'status' => 'berlangsung']);
        ExamQuestion::create(['exam_id' => $exam->id, 'question_id' => $question->id, 'sort_order' => 1]);
        $room = Room::create(['school_id' => $this->school->id, 'code' => 'R-CROSS', 'name' => 'Lab Cross', 'room_type' => 'laboratorium', 'capacity' => 20]);
        $examRoom = ExamRoom::create(['exam_id' => $exam->id, 'room_id' => $room->id, 'token' => 'CRS123']);
        ExamParticipant::create(['exam_id' => $exam->id, 'student_id' => $this->student1->id, 'exam_room_id' => $examRoom->id]);
        ExamSession::create(['exam_id' => $exam->id, 'student_id' => $this->student1->id, 'status' => 'mengerjakan', 'started_at' => now(), 'deadline_at' => now()->addMinutes(30), 'seed' => 'seed-c']);

        $repRes = $this->actingAs($this->studentUser1, 'sanctum')
            ->postJson("/api/v1/exams/{$exam->id}/questions/{$question->id}/report", ['description' => 'Gambar buram'])
            ->assertCreated();
        $repId = $repRes->json('data.id');

        $this->actingAs($this->teacherUser, 'sanctum')
            ->getJson("/api/v1/exams/{$exam->id}/question-reports")
            ->assertOk()
            ->assertJsonFragment(['id' => $repId, 'status' => 'terbuka']);

        $this->actingAs($this->teacherUser, 'sanctum')
            ->patchJson("/api/v1/exams/question-reports/{$repId}/resolve")
            ->assertOk()
            ->assertJsonPath('data.status', 'selesai');
    }
}
