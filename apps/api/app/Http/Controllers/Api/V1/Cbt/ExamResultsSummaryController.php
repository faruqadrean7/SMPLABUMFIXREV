<?php

namespace App\Http\Controllers\Api\V1\Cbt;

use App\Http\Controllers\Controller;
use App\Models\ExamSession;
use App\Traits\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

class ExamResultsSummaryController extends Controller
{
    use ApiResponse;

    /**
     * Read-only result summary for the main web application.
     * Deliberately excludes answers, question content, and grading metadata.
     */
    public function index(Request $request): JsonResponse
    {
        $user = $request->user();

        if (! $user) {
            return $this->errorResponse('Sesi tidak valid atau telah berakhir.', 'UNAUTHENTICATED', 401);
        }

        $filters = $request->validate([
            'page' => ['nullable', 'integer', 'min:1'],
            'per_page' => ['nullable', 'integer', 'min:1', 'max:100'],
            'exam_id' => ['nullable', 'uuid'],
            'subject_id' => ['nullable', 'uuid'],
            'status' => ['nullable', Rule::in(['selesai'])],
        ]);

        $query = ExamSession::query()
            ->with(['exam.subject', 'exam.questions.question', 'student', 'answers'])
            ->where('status', 'selesai')
            ->latest('submitted_at');

        if (! empty($filters['exam_id'])) {
            $query->where('exam_id', $filters['exam_id']);
        }

        if (! empty($filters['subject_id'])) {
            $query->whereHas('exam', fn ($exam) => $exam->where('subject_id', $filters['subject_id']));
        }

        if ($user->student) {
            $query->where('student_id', $user->student->id);
        } elseif ($this->isCbtAdmin($user)) {
            if ($user->school_id) {
                $query->whereHas('exam', fn ($exam) => $exam->where('school_id', $user->school_id));
            } elseif (! $user->hasRole('super_admin')) {
                return $this->errorResponse('Akun admin belum memiliki sekolah penugasan.', 'FORBIDDEN', 403);
            }
        } else {
            // Guru hanya boleh melihat hasil ujian yang dibuatnya sendiri.
            $query->whereHas('exam', fn ($exam) => $exam->where('created_by', $user->id));
        }

        $paginator = $query->paginate((int) ($filters['per_page'] ?? 25));
        $results = $paginator->getCollection()->map(function (ExamSession $session): array {
            $exam = $session->exam;
            $scoreVisible = $this->isScoreVisible($session);
            $score = $scoreVisible && $session->score !== null
                ? (float) $session->score
                : null;
            $passingGrade = (float) ($exam?->passing_grade ?? 75);
            $essayQuestionIds = $exam?->questions
                ?->filter(fn ($examQuestion): bool => $examQuestion->question?->question_type === 'uraian')
                ->pluck('question_id')
                ->all() ?? [];
            $answeredEssayCount = ! empty($essayQuestionIds)
                ? $session->answers->whereIn('question_id', $essayQuestionIds)->filter(fn ($answer): bool => $answer->answer !== null && $answer->answer !== '')->count()
                : 0;
            $gradedEssayCount = ! empty($essayQuestionIds)
                ? $session->answers->whereIn('question_id', $essayQuestionIds)->whereNotNull('score')->count()
                : 0;
            $gradingStatus = $answeredEssayCount > $gradedEssayCount
                ? 'partial_grading'
                : ($session->score === null ? 'pending_grading' : 'final');

            return [
                'exam_id' => $exam?->id,
                'exam_title' => $exam?->title ?? 'Ujian CBT',
                'subject_name' => $exam?->subject?->name,
                'student_id' => $session->student_id,
                'student_name' => $session->student?->full_name,
                'status' => 'selesai',
                'submitted_at' => $session->submitted_at?->toIso8601String(),
                'score' => $score,
                'score_visible' => $scoreVisible,
                'grading_status' => $gradingStatus,
                'passing_grade' => $scoreVisible ? $passingGrade : null,
                'is_passed' => $scoreVisible && $score !== null ? $score >= $passingGrade : null,
            ];
        })->values();

        return $this->successResponse([
            'results' => $results,
            'count' => $paginator->total(),
            'pagination' => [
                'current_page' => $paginator->currentPage(),
                'per_page' => $paginator->perPage(),
                'last_page' => $paginator->lastPage(),
                'total' => $paginator->total(),
            ],
        ]);
    }

    protected function isCbtAdmin($user): bool
    {
        return $user->hasRole([
            'super_admin',
            'admin',
            'admin_tu',
            'admin_kurikulum',
            'principal',
            'cbt_operator',
            'digital_learning_staff',
        ]);
    }

    protected function isScoreVisible(ExamSession $session): bool
    {
        $exam = $session->exam;

        if (! $exam || $session->status !== 'selesai' || $session->score === null) {
            return false;
        }

        return in_array($exam->show_result_mode, ['after_submit', 'immediate'], true)
            || ($exam->show_result_mode === 'after_release' && in_array($exam->status, ['selesai', 'arsip', 'completed', 'archived'], true));
    }
}
