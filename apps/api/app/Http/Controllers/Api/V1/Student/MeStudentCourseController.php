<?php

namespace App\Http\Controllers\Api\V1\Student;

use App\Http\Controllers\Controller;
use App\Models\Assignment;
use App\Models\ClassStudent;
use App\Models\ExamParticipant;
use App\Models\Grade;
use App\Models\LearningMaterial;
use App\Models\LearningMaterialProgress;
use App\Models\LmsDiscussion;
use App\Models\Schedule;
use App\Models\Semester;
use App\Models\Student;
use App\Models\Subject;
use App\Models\TeachingAssignment;
use App\Traits\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class MeStudentCourseController extends Controller
{
    use ApiResponse;

    protected function resolveStudent(Request $request): ?Student
    {
        return $request->user()?->student;
    }

    /**
     * GET /api/v1/me/courses
     * Daftar mata pelajaran aktif sesuai penempatan kelas siswa.
     */
    public function index(Request $request): JsonResponse
    {
        $student = $this->resolveStudent($request);
        if (! $student) {
            return $this->errorResponse('Akses ditolak: Profil siswa tidak ditemukan.', 'FORBIDDEN', 403);
        }

        $student->loadMissing(['activeClasses.academicYear']);
        $currentClass = $student->activeClasses->first();
        if (! $currentClass) {
            return $this->successResponse([]);
        }

        $activeSemester = Semester::where('is_active', true)->first();
        $semesterLabel = $activeSemester?->name ?? 'Semester Aktif';

        $assignmentsBySubject = TeachingAssignment::with(['subject', 'teacher'])
            ->where('class_id', $currentClass->id)
            ->get()
            ->keyBy('subject_id');

        $materials = LearningMaterial::with(['subject', 'teacher'])
            ->where('class_id', $currentClass->id)
            ->get();

        $schedules = Schedule::with(['subject', 'teacher'])
            ->where('class_id', $currentClass->id)
            ->get();

        $subjectIds = collect()
            ->merge($assignmentsBySubject->keys())
            ->merge($materials->pluck('subject_id'))
            ->merge($schedules->pluck('subject_id'))
            ->filter()
            ->unique()
            ->values();

        if ($subjectIds->isEmpty()) {
            return $this->successResponse([]);
        }

        $subjects = Subject::whereIn('id', $subjectIds)->orderBy('name')->get();
        $completedMaterialIds = LearningMaterialProgress::where('student_id', $student->id)
            ->whereNotNull('completed_at')
            ->pluck('material_id')
            ->flip();

        $taskCounts = Assignment::where('class_id', $currentClass->id)
            ->whereIn('subject_id', $subjectIds)
            ->selectRaw('subject_id, count(*) as total')
            ->groupBy('subject_id')
            ->pluck('total', 'subject_id');

        $data = $subjects->map(function (Subject $subj) use (
            $assignmentsBySubject,
            $materials,
            $schedules,
            $completedMaterialIds,
            $taskCounts,
            $currentClass,
            $semesterLabel
        ) {
            $ta = $assignmentsBySubject->get($subj->id);
            $sched = $schedules->firstWhere('subject_id', $subj->id);
            $subjMaterials = $materials->where('subject_id', $subj->id);
            $totalMat = $subjMaterials->count();
            $completedMat = $subjMaterials->filter(fn (LearningMaterial $m) => $completedMaterialIds->has($m->id))->count();
            $pct = $totalMat > 0 ? (int) round(($completedMat / $totalMat) * 100) : 0;

            $teacherName = $ta?->teacher?->full_name
                ?? $sched?->teacher?->full_name
                ?? $subjMaterials->first()?->teacher?->full_name
                ?? 'Guru Pengampu';

            $jpCount = $schedules->where('subject_id', $subj->id)->count();
            $latestMaterial = $subjMaterials->sortByDesc('updated_at')->first();

            return [
                'id' => (string) $subj->id,
                'subjectId' => (string) $subj->id,
                'code' => $subj->code ?? 'MP',
                'name' => $subj->name,
                'category' => ucfirst((string) ($subj->subject_group ?: 'Wajib')),
                'jp' => $jpCount > 0 ? ($jpCount * 2).' JP/minggu' : 'Terjadwal',
                'teacher' => $teacherName,
                'className' => $currentClass->name,
                'semester' => $semesterLabel,
                'description' => "Mata pelajaran {$subj->name} untuk kelas {$currentClass->name}.",
                'lastActivity' => $latestMaterial?->updated_at?->diffForHumans() ?? 'Terjadwal semester aktif',
                'totalMaterials' => $totalMat,
                'completedMaterials' => $completedMat,
                'progressPercent' => $pct,
                'taskCount' => (int) ($taskCounts[$subj->id] ?? 0),
            ];
        })->values()->all();

        return $this->successResponse($data);
    }

    /**
     * GET /api/v1/me/courses/{subjectId}
     * Detail ruang belajar 7 tab untuk 1 mata pelajaran siswa.
     */
    public function show(string $subjectId, Request $request): JsonResponse
    {
        $student = $this->resolveStudent($request);
        if (! $student) {
            return $this->errorResponse('Akses ditolak: Profil siswa tidak ditemukan.', 'FORBIDDEN', 403);
        }

        $student->loadMissing(['activeClasses']);
        $currentClass = $student->activeClasses->first();
        if (! $currentClass) {
            return $this->errorResponse('Kelas aktif siswa tidak ditemukan.', 'FORBIDDEN', 403);
        }

        $subject = Subject::find($subjectId);
        if (! $subject) {
            return $this->errorResponse('Mata pelajaran tidak ditemukan.', 'NOT_FOUND', 404);
        }

        // Pastikan mapel benar-benar ada di kelas siswa (anti-IDOR lintas sekolah/kelas)
        $hasAccess = TeachingAssignment::where('class_id', $currentClass->id)->where('subject_id', $subject->id)->exists()
            || Schedule::where('class_id', $currentClass->id)->where('subject_id', $subject->id)->exists()
            || LearningMaterial::where('class_id', $currentClass->id)->where('subject_id', $subject->id)->exists();

        if (! $hasAccess) {
            return $this->errorResponse('Akses ditolak: Mata pelajaran tidak terdaftar pada kelas Anda.', 'FORBIDDEN', 403);
        }

        $activeSemester = Semester::where('is_active', true)->first();
        $ta = TeachingAssignment::with('teacher')
            ->where('class_id', $currentClass->id)
            ->where('subject_id', $subject->id)
            ->first();

        $materials = LearningMaterial::with(['file', 'teacher'])
            ->where('class_id', $currentClass->id)
            ->where('subject_id', $subject->id)
            ->orderBy('sort_order')
            ->orderBy('created_at')
            ->get();

        $completedIds = LearningMaterialProgress::where('student_id', $student->id)
            ->whereIn('material_id', $materials->pluck('id'))
            ->whereNotNull('completed_at')
            ->pluck('material_id')
            ->flip();

        $chapters = $materials
            ->groupBy(fn (LearningMaterial $m) => $m->chapter_title ?: 'Materi Pembelajaran')
            ->map(function ($items, $chapterTitle) use ($completedIds) {
                $mappedItems = $items->map(function (LearningMaterial $m) use ($completedIds) {
                    $isLocked = $m->publish_at !== null && $m->publish_at->isFuture();

                    return [
                        'id' => (string) $m->id,
                        'title' => $m->title,
                        'type' => $m->material_type ?: 'PDF',
                        'meta' => ($m->material_type ?: 'PDF').($m->file?->size_bytes ? ' · '.max(1, (int) round($m->file->size_bytes / 1024)).' KB' : ''),
                        'summary' => $m->description ?: 'Materi pembelajaran dari guru pengampu.',
                        'locked' => $isLocked,
                        'unlockDate' => $isLocked ? 'Dibuka pada '.$m->publish_at->format('d M Y H:i') : null,
                        'downloadable' => (bool) ($m->downloadable ?? true),
                        'completed' => $completedIds->has($m->id),
                        'fileId' => $m->file_id,
                        'fileUrl' => $m->file?->url,
                        'externalUrl' => is_array($m->content_meta) ? ($m->content_meta['external_url'] ?? null) : null,
                    ];
                })->values()->all();

                return [
                    'id' => md5((string) $chapterTitle),
                    'title' => (string) $chapterTitle,
                    'publishNote' => count($mappedItems).' materi tersedia sesuai jadwal guru',
                    'items' => $mappedItems,
                ];
            })
            ->values()
            ->all();

        $tasks = Assignment::where('class_id', $currentClass->id)
            ->where('subject_id', $subject->id)
            ->orderBy('due_at', 'desc')
            ->get()
            ->map(fn (Assignment $a) => [
                'id' => (string) $a->id,
                'title' => $a->title,
                'status' => $a->is_locked ? 'terkunci' : 'aktif',
                'dueDate' => $a->due_at?->format('Y-m-d') ?? '-',
                'dueTime' => $a->due_at?->format('H:i') ?? '',
            ])->values()->all();

        $exams = ExamParticipant::with('exam')
            ->where('student_id', $student->id)
            ->whereHas('exam', fn ($q) => $q->where('subject_id', $subject->id))
            ->get()
            ->map(fn (ExamParticipant $p) => [
                'id' => (string) $p->exam_id,
                'title' => $p->exam?->title ?? 'Ujian CBT',
                'examType' => strtoupper((string) ($p->exam?->exam_type ?? 'CBT')),
                'durationMinutes' => $p->exam?->duration_min ?? 60,
                'totalQuestions' => $p->exam?->questions()->count() ?? 0,
                'status' => $p->exam?->status ?? 'terjadwal',
                'window' => ($p->exam?->start_at?->format('d M Y H:i') ?? '-').' s.d. '.($p->exam?->end_at?->format('H:i') ?? '-'),
            ])->values()->all();

        $discussions = LmsDiscussion::withCount('replies')
            ->where('subject_id', $subject->id)
            ->when($student->school_id, fn ($q) => $q->where(fn ($sub) => $sub->where('school_id', $student->school_id)->orWhereNull('school_id')))
            ->orderByDesc('created_at')
            ->limit(10)
            ->get()
            ->map(fn (LmsDiscussion $d) => [
                'id' => (string) $d->id,
                'title' => $d->topic,
                'body' => $d->message_body,
                'repliesCount' => (int) ($d->replies_count ?? 0),
                'time' => $d->created_at?->diffForHumans() ?? '-',
            ])->values()->all();

        $grades = Grade::with('component')
            ->where('student_id', $student->id)
            ->whereHas('component', fn ($q) => $q->where('subject_id', $subject->id))
            ->get();

        $gradeSummary = null;
        if ($grades->isNotEmpty()) {
            $weighted = 0.0;
            $totalWeight = 0.0;
            $components = $grades->map(function (Grade $g) use (&$weighted, &$totalWeight) {
                $w = (float) ($g->component?->weight ?? 0);
                if ($w > 0) {
                    $weighted += (float) $g->value * $w;
                    $totalWeight += $w;
                }

                return [
                    'name' => $g->component?->name ?? 'Komponen',
                    'kind' => $g->component?->code ?? 'Nilai',
                    'weight' => $w > 0 ? $w.'%' : '-',
                    'score' => (float) $g->value,
                    'status' => 'Terpublikasi',
                ];
            })->values()->all();

            $finalScore = $totalWeight > 0 ? round($weighted / $totalWeight, 1) : round((float) $grades->avg('value'), 1);
            $gradeSummary = [
                'finalScore' => $finalScore,
                'letterGrade' => $finalScore >= 85 ? 'A' : ($finalScore >= 75 ? 'B' : ($finalScore >= 65 ? 'C' : 'D')),
                'components' => $components,
            ];
        }

        $totalMaterials = $materials->count();
        $completedMaterials = $completedIds->count();
        $progressPercent = $totalMaterials > 0 ? (int) round(($completedMaterials / $totalMaterials) * 100) : 0;

        return $this->successResponse([
            'id' => (string) $subject->id,
            'subjectId' => (string) $subject->id,
            'code' => $subject->code ?? 'MP',
            'name' => $subject->name,
            'category' => ucfirst((string) ($subject->subject_group ?: 'Wajib')),
            'jp' => 'Kurikulum Merdeka',
            'teacher' => $ta?->teacher?->full_name ?? 'Guru Pengampu',
            'className' => $currentClass->name,
            'semester' => $activeSemester?->name ?? 'Semester Aktif',
            'description' => "Ruang belajar terstruktur untuk mata pelajaran {$subject->name}.",
            'lastActivity' => $materials->sortByDesc('updated_at')->first()?->updated_at?->diffForHumans() ?? '-',
            'totalMaterials' => $totalMaterials,
            'completedMaterials' => $completedMaterials,
            'progressPercent' => $progressPercent,
            'taskCount' => count($tasks),
            'chapters' => $chapters,
            'tasks' => $tasks,
            'exams' => $exams,
            'discussions' => $discussions,
            'gradeSummary' => $gradeSummary,
        ]);
    }

    /**
     * POST /api/v1/me/materials/{id}/complete
     * Toggle status selesai materi pembelajaran oleh siswa.
     */
    public function toggleMaterialComplete(string $id, Request $request): JsonResponse
    {
        $student = $this->resolveStudent($request);
        if (! $student) {
            return $this->errorResponse('Akses ditolak: Profil siswa tidak ditemukan.', 'FORBIDDEN', 403);
        }

        $material = LearningMaterial::find($id);
        if (! $material) {
            return $this->errorResponse('Materi tidak ditemukan.', 'NOT_FOUND', 404);
        }

        $isEnrolled = ClassStudent::where('class_id', $material->class_id)
            ->where('student_id', $student->id)
            ->whereNull('left_at')
            ->exists();

        if (! $isEnrolled) {
            return $this->errorResponse('Akses ditolak: Materi ini bukan milik kelas Anda.', 'FORBIDDEN', 403);
        }

        if ($material->publish_at !== null && $material->publish_at->isFuture()) {
            return $this->errorResponse('Materi ini belum dibuka sesuai jadwal publikasi guru.', 'MATERIAL_LOCKED', 422);
        }

        $existing = LearningMaterialProgress::where('material_id', $material->id)
            ->where('student_id', $student->id)
            ->first();

        if ($existing && $existing->completed_at !== null) {
            $existing->delete();
            $completed = false;
        } else {
            LearningMaterialProgress::updateOrCreate(
                ['material_id' => $material->id, 'student_id' => $student->id],
                ['completed_at' => now()]
            );
            $completed = true;
        }

        return $this->successResponse([
            'material_id' => (string) $material->id,
            'completed' => $completed,
        ]);
    }
}
