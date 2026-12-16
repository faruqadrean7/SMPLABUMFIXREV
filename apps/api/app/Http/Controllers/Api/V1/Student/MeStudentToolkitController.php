<?php

namespace App\Http\Controllers\Api\V1\Student;

use App\Http\Controllers\Controller;
use App\Models\Achievement;
use App\Models\AssignmentSubmission;
use App\Models\LearningMaterialProgress;
use App\Models\StudentPlannerItem;
use App\Models\StudentStudyNote;
use App\Models\VirtualClass;
use App\Traits\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class MeStudentToolkitController extends Controller
{
    use ApiResponse;

    /**
     * GET /api/v1/me/gamification
     * Gamifikasi personal berbasis progres nyata tanpa leaderboard publik.
     */
    public function gamification(Request $request): JsonResponse
    {
        $student = $request->user()?->student;
        if (! $student) {
            return $this->errorResponse('Akses ditolak: Profil siswa tidak ditemukan.', 'FORBIDDEN', 403);
        }

        $completedMaterials = LearningMaterialProgress::where('student_id', $student->id)
            ->whereNotNull('completed_at')
            ->count();
        $submittedTasks = AssignmentSubmission::where('student_id', $student->id)
            ->where('is_draft', false)
            ->count();
        $onTimeTasks = AssignmentSubmission::with('assignment')
            ->where('student_id', $student->id)
            ->where('is_draft', false)
            ->get()
            ->filter(fn (AssignmentSubmission $s) => ! $s->is_late)
            ->count();
        $achievementsCount = Achievement::where('student_id', $student->id)->count();

        $activityPoints = ($completedMaterials * 10) + ($submittedTasks * 20) + ($achievementsCount * 25);
        $weeklyGoalPercent = min(100, ($completedMaterials * 15) + ($submittedTasks * 25));

        return $this->successResponse([
            'activityPoints' => $activityPoints,
            'streakDays' => min(30, $completedMaterials + $submittedTasks),
            'weeklyGoalPercent' => $weeklyGoalPercent,
            'badges' => [
                [
                    'id' => 'bdg-material',
                    'icon' => '📘',
                    'name' => 'Pembelajar Aktif',
                    'desc' => 'Menyelesaikan minimal 3 materi pembelajaran',
                    'unlocked' => $completedMaterials >= 3,
                ],
                [
                    'id' => 'bdg-ontime',
                    'icon' => '⏱️',
                    'name' => 'Pengumpul Tepat Waktu',
                    'desc' => 'Mengumpulkan tugas sebelum tenggat',
                    'unlocked' => $onTimeTasks >= 1,
                ],
                [
                    'id' => 'bdg-task',
                    'icon' => '🚀',
                    'name' => 'Penuntas Tugas',
                    'desc' => 'Mengumpulkan minimal 3 tugas LMS',
                    'unlocked' => $submittedTasks >= 3,
                ],
                [
                    'id' => 'bdg-ach',
                    'icon' => '🏆',
                    'name' => 'Siswa Berprestasi',
                    'desc' => 'Memiliki catatan prestasi kesiswaan',
                    'unlocked' => $achievementsCount >= 1,
                ],
            ],
            'weeklyTargets' => [
                ['id' => 'wt-1', 'label' => 'Materi diselesaikan', 'current' => min(5, $completedMaterials), 'target' => 5],
                ['id' => 'wt-2', 'label' => 'Tugas dikumpulkan', 'current' => min(3, $submittedTasks), 'target' => 3],
                ['id' => 'wt-3', 'label' => 'Pengumpulan tepat waktu', 'current' => min(3, $onTimeTasks), 'target' => 3],
            ],
        ]);
    }

    /**
     * GET /api/v1/me/planner
     */
    public function indexPlanner(Request $request): JsonResponse
    {
        $student = $request->user()?->student;
        if (! $student) {
            return $this->errorResponse('Akses ditolak: Profil siswa tidak ditemukan.', 'FORBIDDEN', 403);
        }

        $items = StudentPlannerItem::where('student_id', $student->id)
            ->orderBy('is_done')
            ->orderByDesc('created_at')
            ->get()
            ->map(fn (StudentPlannerItem $p) => [
                'id' => (string) $p->id,
                'text' => $p->title,
                'subject' => $p->subject_name,
                'due' => $p->due_label,
                'done' => (bool) $p->is_done,
            ])->values()->all();

        return $this->successResponse($items);
    }

    /**
     * POST /api/v1/me/planner
     */
    public function storePlanner(Request $request): JsonResponse
    {
        $student = $request->user()?->student;
        if (! $student) {
            return $this->errorResponse('Akses ditolak: Profil siswa tidak ditemukan.', 'FORBIDDEN', 403);
        }

        $validated = $request->validate([
            'text' => ['required', 'string', 'max:255'],
            'subject' => ['nullable', 'string', 'max:120'],
            'due_date' => ['nullable', 'string', 'max:80'],
        ]);

        $item = StudentPlannerItem::create([
            'student_id' => $student->id,
            'title' => trim($validated['text']),
            'subject_name' => trim((string) ($validated['subject'] ?? 'Target Pribadi')),
            'due_label' => trim((string) ($validated['due_date'] ?? 'Minggu ini')),
            'is_done' => false,
        ]);

        return $this->successResponse([
            'id' => (string) $item->id,
            'text' => $item->title,
            'subject' => $item->subject_name,
            'due' => $item->due_label,
            'done' => false,
        ], 201);
    }

    /**
     * PATCH /api/v1/me/planner/{id}
     */
    public function updatePlanner(string $id, Request $request): JsonResponse
    {
        $student = $request->user()?->student;
        if (! $student) {
            return $this->errorResponse('Akses ditolak: Profil siswa tidak ditemukan.', 'FORBIDDEN', 403);
        }

        $item = StudentPlannerItem::where('id', $id)->where('student_id', $student->id)->first();
        if (! $item) {
            return $this->errorResponse('Target belajar tidak ditemukan.', 'NOT_FOUND', 404);
        }

        $validated = $request->validate([
            'done' => ['required', 'boolean'],
        ]);

        $item->update(['is_done' => (bool) $validated['done']]);

        return $this->successResponse([
            'id' => (string) $item->id,
            'text' => $item->title,
            'subject' => $item->subject_name,
            'due' => $item->due_label,
            'done' => (bool) $item->is_done,
        ]);
    }

    /**
     * DELETE /api/v1/me/planner/{id}
     */
    public function destroyPlanner(string $id, Request $request): JsonResponse
    {
        $student = $request->user()?->student;
        if (! $student) {
            return $this->errorResponse('Akses ditolak: Profil siswa tidak ditemukan.', 'FORBIDDEN', 403);
        }

        $deleted = StudentPlannerItem::where('id', $id)->where('student_id', $student->id)->delete();
        if (! $deleted) {
            return $this->errorResponse('Target belajar tidak ditemukan.', 'NOT_FOUND', 404);
        }

        return $this->successResponse(['deleted' => true]);
    }

    /**
     * GET /api/v1/me/notes
     */
    public function indexNotes(Request $request): JsonResponse
    {
        $student = $request->user()?->student;
        if (! $student) {
            return $this->errorResponse('Akses ditolak: Profil siswa tidak ditemukan.', 'FORBIDDEN', 403);
        }

        $notes = StudentStudyNote::where('student_id', $student->id)
            ->orderByDesc('updated_at')
            ->get()
            ->map(fn (StudentStudyNote $n) => [
                'id' => (string) $n->id,
                'subject' => $n->subject_name,
                'chapter' => $n->chapter,
                'title' => $n->title,
                'content' => $n->content,
                'updatedAt' => $n->updated_at?->diffForHumans() ?? '-',
            ])->values()->all();

        return $this->successResponse($notes);
    }

    /**
     * POST /api/v1/me/notes
     */
    public function storeNote(Request $request): JsonResponse
    {
        $student = $request->user()?->student;
        if (! $student) {
            return $this->errorResponse('Akses ditolak: Profil siswa tidak ditemukan.', 'FORBIDDEN', 403);
        }

        $validated = $request->validate([
            'subject' => ['required', 'string', 'max:120'],
            'chapter' => ['required', 'string', 'max:150'],
            'title' => ['required', 'string', 'max:200'],
            'content' => ['required', 'string', 'max:10000'],
        ]);

        $note = StudentStudyNote::create([
            'student_id' => $student->id,
            'subject_name' => trim($validated['subject']),
            'chapter' => trim($validated['chapter']),
            'title' => trim($validated['title']),
            'content' => trim($validated['content']),
        ]);

        return $this->successResponse([
            'id' => (string) $note->id,
            'subject' => $note->subject_name,
            'chapter' => $note->chapter,
            'title' => $note->title,
            'content' => $note->content,
            'updatedAt' => 'Baru saja',
        ], 201);
    }

    /**
     * DELETE /api/v1/me/notes/{id}
     */
    public function destroyNote(string $id, Request $request): JsonResponse
    {
        $student = $request->user()?->student;
        if (! $student) {
            return $this->errorResponse('Akses ditolak: Profil siswa tidak ditemukan.', 'FORBIDDEN', 403);
        }

        $deleted = StudentStudyNote::where('id', $id)->where('student_id', $student->id)->delete();
        if (! $deleted) {
            return $this->errorResponse('Catatan belajar tidak ditemukan.', 'NOT_FOUND', 404);
        }

        return $this->successResponse(['deleted' => true]);
    }

    /**
     * GET /api/v1/me/virtual-classes
     */
    public function virtualClasses(Request $request): JsonResponse
    {
        $student = $request->user()?->student;
        if (! $student) {
            return $this->errorResponse('Akses ditolak: Profil siswa tidak ditemukan.', 'FORBIDDEN', 403);
        }

        $student->loadMissing('activeClasses');
        $classIds = $student->activeClasses->pluck('id')->all();

        $rows = VirtualClass::with(['subject', 'teacher'])
            ->when($student->school_id, fn ($q) => $q->where(fn ($sub) => $sub->where('school_id', $student->school_id)->orWhereNull('school_id')))
            ->where(function ($q) use ($classIds) {
                $q->whereNull('class_id');
                if (! empty($classIds)) {
                    $q->orWhereIn('class_id', $classIds);
                }
            })
            ->orderByDesc('created_at')
            ->get()
            ->map(function (VirtualClass $vc) {
                $safeUrl = fn (?string $u) => ($u && str_starts_with($u, 'https://')) ? $u : null;

                return [
                    'id' => (string) $vc->id,
                    'subject' => $vc->subject?->name ?? 'Pembelajaran',
                    'topic' => $vc->topic,
                    'teacher' => $vc->teacher?->full_name ?? 'Guru Pengampu',
                    'schedule' => $vc->scheduled_label,
                    'status' => $vc->status,
                    'meetingUrl' => $safeUrl($vc->meeting_url),
                    'recordingAvailable' => $safeUrl($vc->recording_url) !== null,
                    'recordingUrl' => $safeUrl($vc->recording_url),
                    'materialName' => $vc->material_name,
                    'materialUrl' => $safeUrl($vc->material_url),
                ];
            })->values()->all();

        return $this->successResponse($rows);
    }
}
