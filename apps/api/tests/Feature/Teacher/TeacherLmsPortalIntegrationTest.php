<?php

namespace Tests\Feature\Teacher;

use App\Models\AcademicYear;
use App\Models\Assignment;
use App\Models\AssignmentSubmission;
use App\Models\ClassStudent;
use App\Models\Exam;
use App\Models\ExamQuestion;
use App\Models\ExamQuestionReport;
use App\Models\ExamSession;
use App\Models\Grade;
use App\Models\GradeComponent;
use App\Models\GradeLevel;
use App\Models\GradePeriod;
use App\Models\LearningMaterial;
use App\Models\LearningMaterialProgress;
use App\Models\LmsDiscussion;
use App\Models\Permission;
use App\Models\PortalDirectMessage;
use App\Models\PortalDirectThread;
use App\Models\Question;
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
use App\Models\TimeSlot;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Tests\TestCase;

class TeacherLmsPortalIntegrationTest extends TestCase
{
    use RefreshDatabase;

    private School $school;

    private User $teacherUser;

    private Teacher $teacher;

    private User $adminUser;

    private User $studentUser;

    private Student $student;

    private SchoolClass $class;

    private SchoolClass $unassignedClass;

    private Subject $subject;

    private Subject $unassignedSubject;

    private Semester $semester;

    private GradePeriod $period;

    private GradeComponent $component;

    private Schedule $schedule;

    protected function setUp(): void
    {
        parent::setUp();

        $this->school = School::create([
            'name' => 'SMA Lab Integrasi Guru',
            'npsn' => '20539991',
            'address' => 'Jl. Fiktif Pendidikan No. 1',
            'phone' => '0341555999',
            'email' => 'integrasi-guru@test.local',
        ]);

        $teacherRole = Role::firstOrCreate(['code' => 'teacher'], ['name' => 'Guru', 'is_system' => true]);
        $studentRole = Role::firstOrCreate(['code' => 'student'], ['name' => 'Siswa', 'is_system' => true]);
        $adminRole = Role::firstOrCreate(['code' => 'admin_kurikulum'], ['name' => 'Admin Kurikulum', 'is_system' => true]);

        foreach (['academic.assignment.manage', 'academic.grade.write', 'academic.material.manage'] as $permCode) {
            $perm = Permission::firstOrCreate(['code' => $permCode], ['description' => $permCode]);
            $teacherRole->permissions()->syncWithoutDetaching([$perm->id]);
        }
        $schedPerm = Permission::firstOrCreate(['code' => 'academic.schedule.manage'], ['description' => 'academic.schedule.manage']);
        $adminRole->permissions()->syncWithoutDetaching([$schedPerm->id]);

        $this->teacherUser = User::create([
            'school_id' => $this->school->id,
            'username' => 'guru_lms_'.uniqid(),
            'email' => 'guru_lms_'.uniqid().'@test.local',
            'password_hash' => Hash::make('Password123!'),
            'status' => 'active',
        ]);
        $this->teacherUser->roles()->attach($teacherRole->id);

        $this->teacher = Teacher::create([
            'school_id' => $this->school->id,
            'user_id' => $this->teacherUser->id,
            'nip' => '198801012026011001',
            'nuptk' => '5544332211009988',
            'full_name' => 'Budi Santoso M.Pd',
            'status' => 'aktif',
        ]);

        $this->adminUser = User::create([
            'school_id' => $this->school->id,
            'username' => 'admin_kurikulum_'.uniqid(),
            'email' => 'admin_kurikulum_'.uniqid().'@test.local',
            'password_hash' => Hash::make('Password123!'),
            'status' => 'active',
        ]);
        $this->adminUser->roles()->attach($adminRole->id);

        $this->studentUser = User::create([
            'school_id' => $this->school->id,
            'username' => 'siswa_lms_'.uniqid(),
            'email' => 'siswa_lms_'.uniqid().'@test.local',
            'password_hash' => Hash::make('Password123!'),
            'status' => 'active',
        ]);
        $this->studentUser->roles()->attach($studentRole->id);

        $this->student = Student::create([
            'school_id' => $this->school->id,
            'user_id' => $this->studentUser->id,
            'nis' => 'SIS-9001',
            'nisn' => '0099887766',
            'nik_enc' => 'enc_sis_9001',
            'full_name' => 'Citra Kirana',
            'gender' => 'P',
            'birth_place' => 'Bandung',
            'birth_date' => '2010-05-10',
            'entry_date' => '2026-07-01',
            'status' => 'aktif',
        ]);

        $ay = AcademicYear::create([
            'school_id' => $this->school->id,
            'name' => '2026/2027 Integrasi',
            'start_date' => '2026-07-01',
            'end_date' => '2027-06-30',
            'status' => 'active',
        ]);

        $this->semester = Semester::create([
            'academic_year_id' => $ay->id,
            'name' => 'Semester Ganjil',
            'semester_type' => 'ganjil',
            'start_date' => '2026-07-01',
            'end_date' => '2026-12-31',
            'is_active' => true,
        ]);

        $this->period = GradePeriod::create([
            'semester_id' => $this->semester->id,
            'month' => 11,
            'status' => 'open',
        ]);

        $gl = GradeLevel::create(['name' => 'Kelas XI', 'sort_order' => 11]);

        $this->class = SchoolClass::create([
            'school_id' => $this->school->id,
            'academic_year_id' => $ay->id,
            'grade_level_id' => $gl->id,
            'homeroom_teacher_id' => $this->teacher->id,
            'name' => 'XI IPA 1',
            'capacity' => 36,
        ]);

        $this->unassignedClass = SchoolClass::create([
            'school_id' => $this->school->id,
            'academic_year_id' => $ay->id,
            'grade_level_id' => $gl->id,
            'name' => 'XI IPS 9',
            'capacity' => 36,
        ]);

        ClassStudent::create([
            'class_id' => $this->class->id,
            'student_id' => $this->student->id,
            'joined_at' => '2026-07-01',
        ]);

        $this->subject = Subject::create([
            'code' => 'MAT-XI',
            'name' => 'Matematika Wajib',
            'subject_group' => 'wajib',
        ]);

        $this->unassignedSubject = Subject::create([
            'code' => 'BIO-XI',
            'name' => 'Biologi Lanjut',
            'subject_group' => 'peminatan',
        ]);

        TeachingAssignment::create([
            'teacher_id' => $this->teacher->id,
            'class_id' => $this->class->id,
            'subject_id' => $this->subject->id,
            'semester_id' => $this->semester->id,
            'hours_per_week' => 4,
        ]);

        $this->component = GradeComponent::create([
            'subject_id' => $this->subject->id,
            'semester_id' => $this->semester->id,
            'class_id' => $this->class->id,
            'code' => 'TGS-MAT',
            'name' => 'Tugas Harian',
            'weight' => 40.0,
        ]);

        $room = Room::create([
            'school_id' => $this->school->id,
            'code' => 'R-101',
            'name' => 'Ruang XI IPA 1',
            'room_type' => 'classroom',
            'capacity' => 36,
        ]);

        $slot = TimeSlot::create([
            'school_id' => $this->school->id,
            'name' => 'Jam 1-2',
            'start_time' => '07:00:00',
            'end_time' => '08:30:00',
            'day_type' => 'regular',
        ]);

        $this->schedule = Schedule::create([
            'semester_id' => $this->semester->id,
            'class_id' => $this->class->id,
            'subject_id' => $this->subject->id,
            'teacher_id' => $this->teacher->id,
            'room_id' => $room->id,
            'time_slot_id' => $slot->id,
            'day_of_week' => 1,
        ]);
    }

    public function test_teacher_reminders_aggregates_pending_grading_cbt_and_messages(): void
    {
        $assignment = Assignment::create([
            'teacher_id' => $this->teacher->id,
            'class_id' => $this->class->id,
            'subject_id' => $this->subject->id,
            'title' => 'Latihan Matriks',
            'due_at' => now()->addDays(2),
            'max_score' => 100,
        ]);

        AssignmentSubmission::create([
            'assignment_id' => $assignment->id,
            'student_id' => $this->student->id,
            'submitted_at' => now(),
            'is_draft' => false,
            'score' => null,
        ]);

        $bank = QuestionBank::create([
            'school_id' => $this->school->id,
            'subject_id' => $this->subject->id,
            'owner_id' => $this->teacherUser->id,
            'name' => 'Bank Matriks',
        ]);

        $exam = Exam::create([
            'school_id' => $this->school->id,
            'subject_id' => $this->subject->id,
            'created_by' => $this->teacherUser->id,
            'title' => 'UH Matriks',
            'exam_type' => 'uh',
            'duration_min' => 60,
            'start_at' => now()->subHour(),
            'end_at' => now()->addHour(),
            'status' => Exam::STATUS_IN_PROGRESS,
        ]);

        $question = Question::create([
            'bank_id' => $bank->id,
            'question_type' => 'pg',
            'body' => [
                'text' => 'Determinan matriks identitas?',
                'options' => ['A' => '1', 'B' => '0'],
                'correct' => 'A',
            ],
            'status' => 'active',
        ]);

        $eq = ExamQuestion::create([
            'exam_id' => $exam->id,
            'question_id' => $question->id,
            'sort_order' => 1,
        ]);

        $session = ExamSession::create([
            'exam_id' => $exam->id,
            'student_id' => $this->student->id,
            'status' => ExamSession::STATUS_IN_PROGRESS,
            'seed' => 123456,
            'started_at' => now(),
        ]);

        ExamQuestionReport::create([
            'exam_id' => $exam->id,
            'session_id' => $session->id,
            'question_id' => $question->id,
            'student_id' => $this->student->id,
            'description' => 'Gambar opsi A buram',
            'status' => 'terbuka',
        ]);

        $thread = PortalDirectThread::create([
            'school_id' => $this->school->id,
            'student_id' => $this->student->id,
            'staff_user_id' => $this->teacherUser->id,
            'subject' => 'Tanya Soal No 4',
            'unread_by_staff' => true,
        ]);

        PortalDirectMessage::create([
            'thread_id' => $thread->id,
            'sender_user_id' => $this->studentUser->id,
            'sender_role' => 'student',
            'body' => 'Pak izin bertanya untuk soal nomor 4.',
        ]);

        $response = $this->actingAs($this->teacherUser, 'sanctum')
            ->getJson('/api/v1/me/teacher/reminders');

        $response->assertOk()
            ->assertJsonPath('data.counts.pending_grading', 1)
            ->assertJsonPath('data.counts.open_question_reports', 1)
            ->assertJsonPath('data.counts.unread_messages', 1);

        $reminderIds = collect($response->json('data.reminders'))->pluck('id')->all();
        $this->assertContains('rem-grading', $reminderIds);
        $this->assertContains('rem-cbt-reports', $reminderIds);
        $this->assertContains('rem-forum', $reminderIds);
    }

    public function test_class_workspace_enforces_anti_idor_and_returns_8_tab_payload(): void
    {
        $forbidden = $this->actingAs($this->teacherUser, 'sanctum')
            ->getJson("/api/v1/me/teacher/classes/{$this->unassignedClass->id}/workspace");
        $forbidden->assertStatus(403);

        $ok = $this->actingAs($this->teacherUser, 'sanctum')
            ->getJson("/api/v1/me/teacher/classes/{$this->class->id}/workspace");

        $ok->assertOk()
            ->assertJsonPath('data.class_name', 'XI IPA 1')
            ->assertJsonPath('data.summary.student_count', 1)
            ->assertJsonPath('data.students.0.name', 'Citra Kirana');
    }

    public function test_teacher_curriculum_plans_crud_and_subject_ownership(): void
    {
        $forbidden = $this->actingAs($this->teacherUser, 'sanctum')
            ->putJson('/api/v1/me/teacher/curriculum-plans', [
                'subject_id' => $this->unassignedSubject->id,
                'cp_summary' => 'Ilegal',
            ]);
        $forbidden->assertStatus(403);

        $put = $this->actingAs($this->teacherUser, 'sanctum')
            ->putJson('/api/v1/me/teacher/curriculum-plans', [
                'subject_id' => $this->subject->id,
                'cp_summary' => 'Memahami operasi matriks dan invers.',
                'tp_items' => ['TP1: Operasi Penjumlahan Matriks', 'TP2: Determinan 2x2'],
                'plan_summary' => 'Pertemuan 1-4 fokus konsep dasar dan latihan.',
            ]);
        $put->assertOk()
            ->assertJsonPath('data.cp_summary', 'Memahami operasi matriks dan invers.');

        $get = $this->actingAs($this->teacherUser, 'sanctum')
            ->getJson('/api/v1/me/teacher/curriculum-plans');
        $get->assertOk()
            ->assertJsonPath('data.0.subject_name', 'Matematika Wajib')
            ->assertJsonPath('data.0.tp_items.1', 'TP2: Determinan 2x2');
    }

    public function test_learning_materials_list_and_student_completion_progress(): void
    {
        $material = LearningMaterial::create([
            'class_id' => $this->class->id,
            'subject_id' => $this->subject->id,
            'teacher_id' => $this->teacher->id,
            'title' => 'Modul Determinan Matriks',
            'chapter_title' => 'Bab 2',
            'material_type' => 'document',
            'downloadable' => true,
        ]);

        LearningMaterialProgress::create([
            'material_id' => $material->id,
            'student_id' => $this->student->id,
            'completed_at' => now(),
        ]);

        $list = $this->actingAs($this->teacherUser, 'sanctum')
            ->getJson('/api/v1/me/teacher/learning-materials');
        $list->assertOk()
            ->assertJsonPath('data.0.title', 'Modul Determinan Matriks')
            ->assertJsonPath('data.0.completed_students_count', 1)
            ->assertJsonPath('data.0.total_students_count', 1);

        $progress = $this->actingAs($this->teacherUser, 'sanctum')
            ->getJson("/api/v1/me/teacher/learning-materials/{$material->id}/progress");
        $progress->assertOk()
            ->assertJsonPath('data.completed_count', 1)
            ->assertJsonPath('data.students.0.completed', true);
    }

    public function test_bulk_grade_updates_submissions_and_syncs_gradebook(): void
    {
        $assignment = Assignment::create([
            'teacher_id' => $this->teacher->id,
            'class_id' => $this->class->id,
            'subject_id' => $this->subject->id,
            'grade_component_id' => $this->component->id,
            'title' => 'Tugas Proyek Matriks',
            'due_at' => now()->setMonth(11)->setDay(15),
            'max_score' => 100,
        ]);

        $submission = AssignmentSubmission::create([
            'assignment_id' => $assignment->id,
            'student_id' => $this->student->id,
            'submitted_at' => now(),
            'is_draft' => false,
        ]);

        $resp = $this->actingAs($this->teacherUser, 'sanctum')
            ->postJson("/api/v1/me/teacher/assignments/{$assignment->id}/bulk-grade", [
                'period_id' => $this->period->id,
                'grades' => [
                    [
                        'submission_id' => $submission->id,
                        'score' => 92,
                        'feedback' => 'Langkah determinan sangat rapi',
                    ],
                ],
            ]);

        $resp->assertOk()->assertJsonPath('data.updated_count', 1);

        $submission->refresh();
        $this->assertEquals(92.0, (float) $submission->score);
        $this->assertEquals('Langkah determinan sangat rapi', $submission->feedback);

        $gradebookRow = Grade::where('student_id', $this->student->id)
            ->where('component_id', $this->component->id)
            ->where('period_id', $this->period->id)
            ->first();
        $this->assertNotNull($gradebookRow);
        $this->assertEquals(92.0, (float) $gradebookRow->value);
    }

    public function test_schedule_change_request_flows_from_teacher_to_admin_kurikulum_approval(): void
    {
        // Teacher submits change request
        $submit = $this->actingAs($this->teacherUser, 'sanctum')
            ->postJson('/api/v1/me/teacher/schedule-change-requests', [
                'schedule_id' => $this->schedule->id,
                'requested_day' => 3,
                'requested_start_time' => '09:00',
                'requested_end_time' => '10:30',
                'reason' => 'Pelatihan MGMP Kabupaten hari Senin pagi',
            ]);

        $submit->assertStatus(201)->assertJsonPath('data.status', 'menunggu');
        $requestId = $submit->json('data.id');

        // Admin Akademik sees request
        $adminList = $this->actingAs($this->adminUser, 'sanctum')
            ->getJson('/api/v1/schedule-change-requests');
        $adminList->assertOk()->assertJsonPath('data.0.id', $requestId);

        // Admin approves and updates active schedule
        $decide = $this->actingAs($this->adminUser, 'sanctum')
            ->patchJson("/api/v1/schedule-change-requests/{$requestId}/decision", [
                'decision' => 'disetujui',
                'review_note' => 'Disetujui sesuai kalender MGMP',
            ]);
        $decide->assertOk()->assertJsonPath('data.status', 'disetujui');

        $this->schedule->refresh();
        $this->assertSame(3, (int) $this->schedule->day_of_week);
        $this->assertDatabaseHas('audit_logs', [
            'entity' => 'schedule_change_requests',
            'entity_id' => $requestId,
            'action' => 'schedule_change_decision',
        ]);
    }

    public function test_teacher_profile_disables_2fa_and_interaction_endpoints_work(): void
    {
        $profileResp = $this->actingAs($this->teacherUser, 'sanctum')
            ->getJson('/api/v1/me/teacher/profile');

        $profileResp->assertOk()
            ->assertJsonPath('data.name', 'Budi Santoso M.Pd')
            ->assertJsonPath('data.twoFactorEnabled', false)
            ->assertJsonPath('data.homeroomClass', 'XI IPA 1');

        // Discussion + official teacher reply
        $discussion = LmsDiscussion::create([
            'school_id' => $this->school->id,
            'class_id' => $this->class->id,
            'subject_id' => $this->subject->id,
            'created_by' => $this->studentUser->id,
            'topic' => 'Pertanyaan Invers Matriks',
            'subject_name' => 'Matematika Wajib',
            'audience_role' => 'siswa',
            'message_body' => 'Bagaimana jika determinan bernilai nol?',
            'status' => 'aktif',
        ]);

        $replyResp = $this->actingAs($this->teacherUser, 'sanctum')
            ->postJson("/api/v1/me/teacher/discussions/{$discussion->id}/replies", [
                'body' => 'Matriks dengan determinan 0 disebut matriks singular dan tidak memiliki invers.',
            ]);
        $replyResp->assertStatus(201);

        $vcCreate = $this->actingAs($this->teacherUser, 'sanctum')
            ->postJson('/api/v1/me/teacher/virtual-classes', [
                'class_id' => $this->class->id,
                'subject_id' => $this->subject->id,
                'topic' => 'Klinik Soal Matriks',
                'scheduled_label' => 'Kamis, 10.00 WIB',
                'meeting_url' => 'https://meet.google.com/abc-defg-hij',
            ]);
        $vcCreate->assertStatus(201);
    }

    public function test_audit_fixes_material_meta_and_teacher_announcement_cross_role(): void
    {
        // 1. POST /materials preserves video_url & content_body in content_meta for Guru & Siswa
        $createMat = $this->actingAs($this->teacherUser, 'sanctum')
            ->postJson('/api/v1/materials', [
                'class_id' => $this->class->id,
                'subject_id' => $this->subject->id,
                'title' => 'Video Konsep Matriks 2x2',
                'chapter_title' => 'Bab 1',
                'material_type' => 'Video',
                'downloadable' => true,
                'video_url' => 'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
                'content_body' => 'Ringkasan konsep matriks identitas dan determinan.',
            ]);
        $createMat->assertStatus(201);

        $teacherMaterials = $this->actingAs($this->teacherUser, 'sanctum')
            ->getJson('/api/v1/me/teacher/learning-materials');
        $teacherMaterials->assertOk()
            ->assertJsonPath('data.0.video_url', 'https://www.youtube.com/watch?v=dQw4w9WgXcQ')
            ->assertJsonPath('data.0.content_body', 'Ringkasan konsep matriks identitas dan determinan.');

        $studentWorkspace = $this->actingAs($this->studentUser, 'sanctum')
            ->getJson("/api/v1/me/courses/{$this->subject->id}");
        $studentWorkspace->assertOk()
            ->assertJsonPath('data.chapters.0.items.0.externalUrl', 'https://www.youtube.com/watch?v=dQw4w9WgXcQ');

        // 2. POST /announcements with StoreAnnouncementRequest fields works for teacher -> student
        $annResp = $this->actingAs($this->teacherUser, 'sanctum')
            ->postJson('/api/v1/announcements', [
                'title' => 'Persiapan Kuis Matriks',
                'body' => 'Bawa buku catatan lengkap pada pertemuan berikutnya.',
                'priority' => 'high',
                'target_type' => 'kelas',
                'target_ids' => [$this->class->id],
            ]);
        $annResp->assertStatus(201);

        $studentAnn = $this->actingAs($this->studentUser, 'sanctum')
            ->getJson('/api/v1/announcements');
        $studentAnn->assertOk();
        $titles = collect($studentAnn->json('data'))->pluck('title')->all();
        $this->assertContains('Persiapan Kuis Matriks', $titles);
    }

    public function test_two_way_guru_siswa_communication_across_all_channels(): void
    {
        // A. FORUM DISKUSI 2-ARAH: Guru buat topik -> Siswa baca & balas -> Guru baca (getTeacherClassIds) & balas resmi -> Guru kunci -> Siswa diblokir
        $teacherTopic = $this->actingAs($this->teacherUser, 'sanctum')
            ->postJson('/api/v1/me/teacher/discussions', [
                'class_id' => $this->class->id,
                'subject_id' => $this->subject->id,
                'title' => 'Diskusi Kisi-Kisi UAS Matriks',
                'body' => 'Silakan ajukan nomor soal yang masih membingungkan.',
                'is_pinned' => true,
            ]);
        $teacherTopic->assertStatus(201)->assertJsonPath('data.is_pinned', true);
        $discussionId = $teacherTopic->json('data.id');

        // Siswa melihat topik buatan guru beserta nama lengkap guru
        $studentForum = $this->actingAs($this->studentUser, 'sanctum')
            ->getJson('/api/v1/me/discussions');
        $studentForum->assertOk()
            ->assertJsonPath('data.0.id', $discussionId)
            ->assertJsonPath('data.0.author', 'Budi Santoso M.Pd')
            ->assertJsonPath('data.0.pinned', true);

        // Siswa membalas topik forum
        $studentReply = $this->actingAs($this->studentUser, 'sanctum')
            ->postJson("/api/v1/me/discussions/{$discussionId}/replies", [
                'body' => 'Pak, untuk soal invers ordo 2x2 apakah boleh langsung rumus?',
            ]);
        $studentReply->assertStatus(201);

        // Guru mengambil daftar diskusi (memastikan getTeacherClassIds & getTeacherSubjectIds bekerja tanpa error)
        $teacherForum = $this->actingAs($this->teacherUser, 'sanctum')
            ->getJson('/api/v1/me/teacher/discussions');
        $teacherForum->assertOk()
            ->assertJsonPath('data.0.id', $discussionId)
            ->assertJsonPath('data.0.replies.0.author', 'Citra Kirana');

        // Guru membalas resmi
        $officialReply = $this->actingAs($this->teacherUser, 'sanctum')
            ->postJson("/api/v1/me/teacher/discussions/{$discussionId}/replies", [
                'body' => 'Boleh memakai rumus cepat selama determinannya dituliskan.',
            ]);
        $officialReply->assertStatus(201)->assertJsonPath('data.is_official', true);

        // Guru mengunci diskusi -> balasan siswa berikutnya harus ditolak (422)
        $this->actingAs($this->teacherUser, 'sanctum')
            ->patchJson("/api/v1/me/teacher/discussions/{$discussionId}/moderate", [
                'is_locked' => true,
            ])
            ->assertOk();

        $this->actingAs($this->studentUser, 'sanctum')
            ->postJson("/api/v1/me/discussions/{$discussionId}/replies", [
                'body' => 'Tes balas saat dikunci',
            ])
            ->assertStatus(422);

        // B. PESAN PRIBADI 2-ARAH: Guru daftar penerima -> Guru mulai DM ke siswa -> Siswa terima & balas -> Guru baca & mark read
        $recipients = $this->actingAs($this->teacherUser, 'sanctum')
            ->getJson('/api/v1/me/teacher/message-recipients');
        $recipients->assertOk()->assertJsonPath('data.0.id', $this->student->id);

        $teacherDm = $this->actingAs($this->teacherUser, 'sanctum')
            ->postJson('/api/v1/me/teacher/messages', [
                'student_id' => $this->student->id,
                'subject' => 'Bimbingan Tugas Matriks',
                'body' => 'Citra, tolong lengkapi langkah pembuktian pada halaman 2 ya.',
            ]);
        $teacherDm->assertStatus(201);
        $threadId = $teacherDm->json('data.thread_id');

        // Siswa melihat DM dari guru di Portal Siswa
        $studentInbox = $this->actingAs($this->studentUser, 'sanctum')
            ->getJson('/api/v1/me/messages');
        $studentInbox->assertOk()
            ->assertJsonPath('data.threads.0.id', $threadId)
            ->assertJsonPath('data.threads.0.recipient', 'Budi Santoso M.Pd')
            ->assertJsonPath('data.threads.0.unread', true);

        // Siswa membalas DM ke guru
        $this->actingAs($this->studentUser, 'sanctum')
            ->postJson('/api/v1/me/messages', [
                'thread_id' => $threadId,
                'body' => 'Baik Pak, sudah saya perbaiki dan unggah ulang.',
            ])
            ->assertStatus(201);

        // Guru melihat unread_by_staff = true lalu menandai terbaca
        $teacherInbox = $this->actingAs($this->teacherUser, 'sanctum')
            ->getJson('/api/v1/me/teacher/messages');
        $teacherInbox->assertOk()
            ->assertJsonPath('data.0.unread_by_staff', true);

        $this->actingAs($this->teacherUser, 'sanctum')
            ->patchJson("/api/v1/me/teacher/messages/{$threadId}/read")
            ->assertOk()
            ->assertJsonPath('data.unread_by_staff', false);

        // C. KELAS VIRTUAL: Guru buat sesi -> Siswa melihat di Portal Siswa
        $this->actingAs($this->teacherUser, 'sanctum')
            ->postJson('/api/v1/me/teacher/virtual-classes', [
                'class_id' => $this->class->id,
                'subject_id' => $this->subject->id,
                'topic' => 'Review Matriks Online',
                'scheduled_label' => 'Sabtu, 08.00 WIB',
                'meeting_url' => 'https://meet.google.com/sis-tlab-um1',
            ])
            ->assertStatus(201);

        $studentVc = $this->actingAs($this->studentUser, 'sanctum')
            ->getJson('/api/v1/me/virtual-classes');
        $studentVc->assertOk()
            ->assertJsonPath('data.0.topic', 'Review Matriks Online')
            ->assertJsonPath('data.0.teacher', 'Budi Santoso M.Pd')
            ->assertJsonPath('data.0.meetingUrl', 'https://meet.google.com/sis-tlab-um1');
    }
}
