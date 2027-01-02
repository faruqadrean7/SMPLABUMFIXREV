<?php

namespace Tests\Feature\Teacher;

use App\Models\Assignment;
use App\Models\Attendance;
use App\Models\CharacterNote;
use App\Models\Exam;
use App\Models\ExamParticipant;
use App\Models\ExamRoom;
use App\Models\ExamSession;
use App\Models\Grade;
use App\Models\GradeComponent;
use App\Models\GradePeriod;
use App\Models\Guardian;
use App\Models\Journal;
use App\Models\PointType;
use App\Models\ReportCard;
use App\Models\Room;
use App\Models\Schedule;
use App\Models\SchoolClass;
use App\Models\Semester;
use App\Models\Student;
use App\Models\StudentPoint;
use App\Models\Subject;
use App\Models\Teacher;
use App\Models\TeachingMaterial;
use App\Models\User;
use Database\Seeders\TeacherDemoSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

class GapFixesSixModulesVerificationTest extends TestCase
{
    use RefreshDatabase;

    protected User $userMtk;

    protected Teacher $teacherMtk;

    protected User $userWalas;

    protected Teacher $teacherWalas;

    protected User $userKurikulum;

    protected SchoolClass $class7A;

    protected Subject $subjectMtk;

    protected Student $student7A;

    protected User $studentUser7A;

    protected Semester $semesterGanjil;

    protected GradePeriod $openPeriod;

    protected function setUp(): void
    {
        parent::setUp();

        (new TeacherDemoSeeder)->run();

        $this->userMtk = User::where('username', 'guru.mtk.staging')->firstOrFail();
        $this->teacherMtk = Teacher::where('user_id', $this->userMtk->id)->firstOrFail();

        $this->userWalas = User::where('username', 'walas.7a.staging')->firstOrFail();
        $this->teacherWalas = Teacher::where('user_id', $this->userWalas->id)->firstOrFail();

        $this->userKurikulum = User::where('username', 'kurikulum.staging')->firstOrFail();

        $this->class7A = SchoolClass::where('name', '7-A')->firstOrFail();
        $this->subjectMtk = Subject::where('code', 'MTK-7')->firstOrFail();

        $this->student7A = Student::whereHas('classes', fn ($q) => $q->where('classes.id', $this->class7A->id))
            ->orderBy('nis')
            ->firstOrFail();
        $this->studentUser7A = User::findOrFail($this->student7A->user_id);

        $this->semesterGanjil = Semester::where('name', 'Ganjil')->firstOrFail();
        $this->openPeriod = GradePeriod::where('status', 'open')->firstOrFail();
    }

    public function test_gap_01_class_students_returns_real_nisn_gender_guardian_attendance_and_points(): void
    {
        // Unauthenticated -> 401
        $this->getJson("/api/v1/me/teacher/classes/{$this->class7A->id}/students")
            ->assertStatus(401);

        // Unauthorized teacher (not teaching or homeroom for 7-A) -> 403
        $this->actingAs($this->userKurikulum)
            ->getJson("/api/v1/me/teacher/classes/{$this->class7A->id}/students")
            ->assertStatus(403);

        // Attach primary guardian to student7A
        $guardian = Guardian::create([
            'school_id' => TeacherDemoSeeder::DEFAULT_SCHOOL_ID,
            'full_name' => 'Budi Santoso Ortu',
            'nik_enc' => '3578010101800001',
            'gender' => 'L',
            'whatsapp_number' => '081234567890',
            'phone' => '081234567890',
        ]);
        $this->student7A->guardians()->syncWithoutDetaching([
            $guardian->id => ['relationship' => 'Ayah', 'is_primary' => true],
        ]);

        // Clear seeded attendance for this student and record 2 deterministic days within active semester (1 hadir, 1 alpa => 50%)
        Attendance::where('student_id', $this->student7A->id)->delete();
        $schedule = Schedule::where('class_id', $this->class7A->id)->firstOrFail();
        $day1 = Carbon::parse($this->semesterGanjil->start_date)->addDays(10)->toDateString();
        $day2 = Carbon::parse($this->semesterGanjil->start_date)->addDays(11)->toDateString();
        $journal1 = Journal::create([
            'schedule_id' => $schedule->id,
            'teacher_id' => $this->teacherMtk->id,
            'session_date' => $day1,
            'topic' => 'Persamaan Linear 1',
            'method' => 'Diskusi',
        ]);
        $journal2 = Journal::create([
            'schedule_id' => $schedule->id,
            'teacher_id' => $this->teacherMtk->id,
            'session_date' => $day2,
            'topic' => 'Persamaan Linear 2',
            'method' => 'Latihan',
        ]);
        Attendance::create([
            'journal_id' => $journal1->id,
            'student_id' => $this->student7A->id,
            'att_date' => $day1,
            'status' => 'hadir',
            'source' => 'manual',
            'recorded_by' => $this->userMtk->id,
        ]);
        Attendance::create([
            'journal_id' => $journal2->id,
            'student_id' => $this->student7A->id,
            'att_date' => $day2,
            'status' => 'alpa',
            'source' => 'manual',
            'recorded_by' => $this->userMtk->id,
        ]);

        // Record student achievement points (+15)
        $pointType = PointType::create([
            'school_id' => TeacherDemoSeeder::DEFAULT_SCHOOL_ID,
            'kind' => 'prestasi',
            'name' => 'Juara Olimpiade Matematika',
            'points' => 15,
            'severity' => 'rendah',
        ]);
        StudentPoint::create([
            'student_id' => $this->student7A->id,
            'point_type_id' => $pointType->id,
            'recorded_by' => $this->userMtk->id,
            'point_date' => now()->toDateString(),
        ]);

        $response = $this->actingAs($this->userMtk)
            ->getJson("/api/v1/me/teacher/classes/{$this->class7A->id}/students");

        $response->assertOk();
        $students = collect($response->json('data'));
        $target = $students->firstWhere('studentId', $this->student7A->id);

        $this->assertNotNull($target);
        $this->assertSame($this->student7A->nisn, $target['nisn']);
        $this->assertSame($this->student7A->gender, $target['gender']);
        $this->assertSame('Budi Santoso Ortu', $target['parentName']);
        $this->assertSame('081234567890', $target['parentPhone']);
        $this->assertEquals(50.0, $target['attendanceRate']);
        $this->assertEquals(15, $target['totalPoints']);
    }

    public function test_gap_02_dynamic_kktp_used_in_teacher_grading_and_student_grades(): void
    {
        // Set subject KKTP above default 75
        $this->subjectMtk->update(['kktp' => 82.0]);

        // Set all MTK-7 components on this semester to value 80.0 so average = 80.0
        $components = GradeComponent::where('subject_id', $this->subjectMtk->id)
            ->where('semester_id', $this->semesterGanjil->id)
            ->get();

        $this->assertNotEmpty($components);

        foreach ($components as $component) {
            Grade::updateOrCreate(
                [
                    'student_id' => $this->student7A->id,
                    'component_id' => $component->id,
                    'period_id' => $this->openPeriod->id,
                ],
                [
                    'value' => 80.0,
                    'source' => 'manual',
                    'entered_by' => $this->userMtk->id,
                ]
            );
        }

        // Teacher gradebook should expose kktp = 82 and mark score 80 as NOT tuntas
        $teacherRes = $this->actingAs($this->userMtk)
            ->getJson("/api/v1/me/teacher/grades?class_id={$this->class7A->id}&subject_id={$this->subjectMtk->id}&period_id={$this->openPeriod->id}");

        $teacherRes->assertOk()
            ->assertJsonPath('data.period.kktp', 82)
            ->assertJsonPath('data.components.0.kktp', 82);

        $gradeRow = collect($teacherRes->json('data.grades'))->firstWhere('student_id', $this->student7A->id);
        $this->assertNotNull($gradeRow);
        $this->assertEquals(80.0, $gradeRow['final_score']);
        $this->assertFalse($gradeRow['is_tuntas']);

        // Student grades endpoint should also expose dynamic kktp = 82
        $studentRes = $this->actingAs($this->studentUser7A)
            ->getJson('/api/v1/me/grades');

        $studentRes->assertOk();
        $mtkRow = collect($studentRes->json('data'))->firstWhere('subjectCode', 'MTK-7');
        $this->assertNotNull($mtkRow);
        $this->assertEquals(82, $mtkRow['passingGrade']);
        $this->assertFalse($mtkRow['isPassed']);
    }

    public function test_gap_06_semester_report_card_includes_homeroom_teacher_and_character_dimensions_and_renders_pdf(): void
    {
        CharacterNote::updateOrCreate(
            [
                'student_id' => $this->student7A->id,
                'period_id' => $this->openPeriod->id,
            ],
            [
                'scale_data' => [
                    'beriman_bertakwa' => 'sangat_baik',
                    'gotong_royong' => 'baik',
                    'bernalar_kritis' => 'sangat_baik',
                ],
                'homeroom_note' => 'Aktif membimbing teman dalam diskusi kelompok.',
                'author_id' => $this->userWalas->id,
            ]
        );

        GradePeriod::where('semester_id', $this->semesterGanjil->id)->update([
            'status' => 'locked',
            'locked_at' => now(),
            'locked_by' => $this->userKurikulum->id,
        ]);

        $genRes = $this->actingAs($this->userWalas)
            ->postJson('/api/v1/report-cards/generate', [
                'semester_id' => $this->semesterGanjil->id,
                'student_id' => $this->student7A->id,
                'status' => 'draft',
            ]);

        $genRes->assertCreated();
        $reportCardId = $genRes->json('data.id');
        $reportCard = ReportCard::findOrFail($reportCardId);

        $this->assertSame(
            $this->teacherWalas->full_name,
            data_get($reportCard->data_snapshot, 'homeroom_teacher.name')
        );
        $this->assertSame(
            'sangat_baik',
            data_get($reportCard->data_snapshot, 'character_dimensions.beriman_bertakwa')
        );

        $this->actingAs($this->userWalas)
            ->patchJson("/api/v1/report-cards/{$reportCardId}/approve", [
                'status' => 'terbit',
                'note' => 'Terbit resmi',
            ])
            ->assertOk();

        $pdfRes = $this->actingAs($this->userWalas)
            ->get("/api/v1/report-cards/{$reportCardId}/pdf");

        $pdfRes->assertOk();
        $this->assertStringContainsString('%PDF', (string) $pdfRes->getContent());
    }

    public function test_gap_07_and_08_cbt_result_mode_after_submit_and_teacher_exam_scope(): void
    {
        $room = Room::firstOrFail();

        $examAfterSubmit = Exam::create([
            'school_id' => TeacherDemoSeeder::DEFAULT_SCHOOL_ID,
            'subject_id' => $this->subjectMtk->id,
            'created_by' => $this->userKurikulum->id,
            'title' => 'Ujian Matematika After Submit',
            'exam_type' => 'harian',
            'duration_min' => 60,
            'start_at' => now()->subHours(2),
            'end_at' => now()->addHours(2),
            'passing_grade' => 75,
            'shuffle_questions' => false,
            'shuffle_options' => false,
            'package_mode' => 'single',
            'show_result_mode' => 'after_submit',
            'status' => 'berlangsung',
        ]);

        $examRoom = ExamRoom::create([
            'exam_id' => $examAfterSubmit->id,
            'room_id' => $room->id,
            'proctor_id' => $this->userWalas->id,
            'session_no' => 1,
            'token' => 'ABC123',
        ]);

        ExamParticipant::create([
            'exam_id' => $examAfterSubmit->id,
            'student_id' => $this->student7A->id,
            'exam_room_id' => $examRoom->id,
            'package_code' => 'A',
        ]);

        ExamSession::create([
            'exam_id' => $examAfterSubmit->id,
            'student_id' => $this->student7A->id,
            'status' => ExamSession::STATUS_FINISHED,
            'started_at' => now()->subHour(),
            'submitted_at' => now()->subMinutes(10),
            'seed' => 1001,
            'score' => 91.5,
        ]);

        $examNever = Exam::create([
            'school_id' => TeacherDemoSeeder::DEFAULT_SCHOOL_ID,
            'subject_id' => $this->subjectMtk->id,
            'created_by' => $this->userKurikulum->id,
            'title' => 'Ujian Matematika Tertutup',
            'exam_type' => 'SAS',
            'duration_min' => 90,
            'start_at' => now()->subHours(2),
            'end_at' => now()->addHours(2),
            'passing_grade' => 75,
            'shuffle_questions' => false,
            'shuffle_options' => false,
            'package_mode' => 'single',
            'show_result_mode' => 'never',
            'status' => 'berlangsung',
        ]);

        ExamParticipant::create([
            'exam_id' => $examNever->id,
            'student_id' => $this->student7A->id,
            'exam_room_id' => $examRoom->id,
            'package_code' => 'A',
        ]);

        ExamSession::create([
            'exam_id' => $examNever->id,
            'student_id' => $this->student7A->id,
            'status' => ExamSession::STATUS_FINISHED,
            'started_at' => now()->subHour(),
            'submitted_at' => now()->subMinutes(5),
            'seed' => 1002,
            'score' => 88.0,
        ]);

        // Gap 7: Student endpoint reveals score for after_submit and hides for never
        $studentExamsRes = $this->actingAs($this->studentUser7A)
            ->getJson('/api/v1/me/exams');

        $studentExamsRes->assertOk();
        $rows = collect($studentExamsRes->json('data'));
        $rowAfter = $rows->firstWhere('id', $examAfterSubmit->id);
        $rowNever = $rows->firstWhere('id', $examNever->id);

        $this->assertNotNull($rowAfter);
        $this->assertEquals(91.5, $rowAfter['score']);
        $this->assertNotNull($rowNever);
        $this->assertNull($rowNever['score']);

        // Gap 8: Both subject teacher (MTK) and proctor (Walas) see the exam with real classNames
        $mtkExamsRes = $this->actingAs($this->userMtk)->getJson('/api/v1/me/teacher/exams');
        $mtkExamsRes->assertOk();
        $mtkFound = collect($mtkExamsRes->json('data'))->firstWhere('id', $examAfterSubmit->id);
        $this->assertNotNull($mtkFound);
        $this->assertContains('7-A', $mtkFound['classNames']);

        $walasExamsRes = $this->actingAs($this->userWalas)->getJson('/api/v1/me/teacher/exams');
        $walasExamsRes->assertOk();
        $walasFound = collect($walasExamsRes->json('data'))->firstWhere('id', $examAfterSubmit->id);
        $this->assertNotNull($walasFound);
        $this->assertContains('7-A', $walasFound['classNames']);
    }

    public function test_gap_09_assignment_lock_persists_and_blocks_student_submission(): void
    {
        $assignment = Assignment::create([
            'class_id' => $this->class7A->id,
            'subject_id' => $this->subjectMtk->id,
            'teacher_id' => $this->teacherMtk->id,
            'title' => 'Latihan Soal Aljabar',
            'description' => 'Kerjakan nomor 1-5.',
            'due_at' => now()->addDays(2),
            'max_score' => 100,
            'allow_late' => true,
            'is_locked' => false,
        ]);

        // 401 unauthenticated
        $this->patchJson("/api/v1/me/teacher/assignments/{$assignment->id}/lock", ['is_locked' => true])
            ->assertStatus(401);

        // 403 unauthorized teacher
        $this->actingAs($this->userWalas)
            ->patchJson("/api/v1/me/teacher/assignments/{$assignment->id}/lock", ['is_locked' => true])
            ->assertStatus(403);

        // Owner locks assignment
        $this->actingAs($this->userMtk)
            ->patchJson("/api/v1/me/teacher/assignments/{$assignment->id}/lock", ['is_locked' => true])
            ->assertOk()
            ->assertJsonPath('data.is_locked', true);

        $this->assertDatabaseHas('assignments', [
            'id' => $assignment->id,
            'is_locked' => true,
        ]);

        // Student submission must be blocked with 422
        $this->actingAs($this->studentUser7A)
            ->postJson("/api/v1/me/tasks/{$assignment->id}/submit", [
                'notes' => 'Jawaban saya',
            ])
            ->assertStatus(422);

        // Owner unlocks via /api/v1/assignments/{id}/lock and student can submit
        $this->actingAs($this->userMtk)
            ->patchJson("/api/v1/assignments/{$assignment->id}/lock", ['is_locked' => false])
            ->assertOk()
            ->assertJsonPath('data.is_locked', false);

        $this->actingAs($this->studentUser7A)
            ->postJson("/api/v1/me/tasks/{$assignment->id}/submit", [
                'notes' => 'Jawaban saya setelah dibuka kembali',
            ])
            ->assertStatus(201);
    }

    public function test_gap_10_teacher_material_upload_normalizes_canonical_type_and_grade_level(): void
    {
        Storage::fake('local');

        $pdf = UploadedFile::fake()->create('modul-aljabar.pdf', 120, 'application/pdf');

        $res = $this->actingAs($this->userMtk)
            ->post('/api/v1/me/teacher/materials', [
                'title' => 'Modul Ajar Persamaan Linear',
                'subject_id' => $this->subjectMtk->id,
                'class_id' => $this->class7A->id,
                'category' => 'modul_ajar',
                'version' => '1.0',
                'file' => $pdf,
            ]);

        $res->assertStatus(201)
            ->assertJsonPath('data.material_type', 'modul')
            ->assertJsonPath('data.category', 'modul_ajar')
            ->assertJsonPath('data.grade_level_id', $this->class7A->grade_level_id);

        $materialId = $res->json('data.id');
        $material = TeachingMaterial::findOrFail($materialId);

        $this->assertSame('modul', $material->material_type);
        $this->assertSame($this->class7A->grade_level_id, $material->grade_level_id);
        $this->assertNotNull($material->file_id);

        // Student can resolve signed/temporary download URL for this private material file
        $this->actingAs($this->studentUser7A)
            ->getJson("/api/v1/files/{$material->file_id}/url")
            ->assertOk()
            ->assertJsonStructure(['data' => ['url']]);
    }
}
