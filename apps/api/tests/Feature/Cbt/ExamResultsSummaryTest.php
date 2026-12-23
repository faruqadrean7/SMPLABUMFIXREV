<?php

namespace Tests\Feature\Cbt;

use App\Models\Exam;
use App\Models\ExamSession;
use App\Models\Student;
use App\Models\Subject;
use App\Models\User;
use Carbon\Carbon;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Tests\TestCase;

class ExamResultsSummaryTest extends TestCase
{
    use RefreshDatabase;

    public function test_student_only_sees_own_result_and_score_visibility_is_respected(): void
    {
        $user = User::create([
            'username' => 'student_summary',
            'email' => 'student_summary@test.sch.id',
            'password_hash' => Hash::make('secret123'),
            'status' => 'active',
        ]);
        $student = Student::create([
            'user_id' => $user->id,
            'full_name' => 'Siswa Ringkasan',
            'nis' => 'SUM001',
            'nisn' => '9000000001',
            'nik_enc' => 'enc_summary_001',
            'gender' => 'L',
            'birth_place' => 'Malang',
            'birth_date' => '2010-01-01',
            'entry_date' => '2026-07-01',
            'status' => 'aktif',
        ]);
        $subject = Subject::create([
            'code' => 'SUM-CBT',
            'name' => 'Ringkasan CBT',
            'subject_group' => 'muatan_nasional',
        ]);
        $exam = Exam::create([
            'subject_id' => $subject->id,
            'created_by' => $user->id,
            'title' => 'Ujian Ringkasan',
            'exam_type' => 'kuis',
            'duration_min' => 60,
            'start_at' => Carbon::now()->subHour(),
            'end_at' => Carbon::now()->addHour(),
            'show_result_mode' => 'after_release',
            'status' => 'berlangsung',
        ]);
        ExamSession::create([
            'exam_id' => $exam->id,
            'student_id' => $student->id,
            'status' => 'selesai',
            'seed' => 'summary-seed-001',
            'submitted_at' => Carbon::now(),
            'score' => 88,
        ]);

        $this->actingAs($user, 'sanctum')
            ->getJson('/api/v1/cbt/results-summary')
            ->assertOk()
            ->assertJsonPath('data.count', 1)
            ->assertJsonPath('data.results.0.score', null)
            ->assertJsonPath('data.results.0.score_visible', false)
            ->assertJsonMissing(['answer'])
            ->assertJsonMissing(['is_correct']);
    }

    public function test_teacher_summary_is_scoped_to_exams_created_by_that_teacher(): void
    {
        $teacher = User::create([
            'username' => 'teacher_summary',
            'email' => 'teacher_summary@test.sch.id',
            'password_hash' => Hash::make('secret123'),
            'status' => 'active',
        ]);
        $otherTeacher = User::create([
            'username' => 'other_teacher_summary',
            'email' => 'other_teacher_summary@test.sch.id',
            'password_hash' => Hash::make('secret123'),
            'status' => 'active',
        ]);
        $subject = Subject::create([
            'code' => 'SUM-SCOPE',
            'name' => 'Scope CBT',
            'subject_group' => 'muatan_nasional',
        ]);
        $studentUser = User::create([
            'username' => 'student_scope_summary',
            'email' => 'student_scope_summary@test.sch.id',
            'password_hash' => Hash::make('secret123'),
            'status' => 'active',
        ]);
        $student = Student::create([
            'user_id' => $studentUser->id,
            'full_name' => 'Siswa Scope',
            'nis' => 'SUM002',
            'nisn' => '9000000002',
            'nik_enc' => 'enc_summary_002',
            'gender' => 'L',
            'birth_place' => 'Malang',
            'birth_date' => '2010-01-01',
            'entry_date' => '2026-07-01',
            'status' => 'aktif',
        ]);
        foreach ([[$teacher, 'Milik Guru'], [$otherTeacher, 'Milik Orang Lain']] as [$owner, $title]) {
            $exam = Exam::create([
                'subject_id' => $subject->id,
                'created_by' => $owner->id,
                'title' => $title,
                'exam_type' => 'kuis',
                'duration_min' => 60,
                'start_at' => Carbon::now()->subHour(),
                'end_at' => Carbon::now()->addHour(),
                'show_result_mode' => 'immediate',
                'status' => 'berlangsung',
            ]);
            ExamSession::create([
                'exam_id' => $exam->id,
                'student_id' => $student->id,
                'status' => 'selesai',
                'seed' => 'summary-seed-002',
                'submitted_at' => Carbon::now(),
                'score' => 80,
            ]);
        }

        $this->actingAs($teacher, 'sanctum')
            ->getJson('/api/v1/cbt/results-summary')
            ->assertOk()
            ->assertJsonPath('data.count', 1)
            ->assertJsonPath('data.results.0.exam_title', 'Milik Guru');
    }
}
