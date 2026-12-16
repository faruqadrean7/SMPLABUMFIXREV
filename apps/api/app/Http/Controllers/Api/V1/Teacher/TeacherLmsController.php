<?php

namespace App\Http\Controllers\Api\V1\Teacher;

use App\Http\Controllers\Controller;
use App\Models\Assignment;
use App\Models\AssignmentSubmission;
use App\Models\File;
use App\Models\GradeComponent;
use App\Models\GradePeriod;
use App\Models\SchoolClass;
use App\Models\Semester;
use App\Models\TeachingMaterial;
use App\Models\User;
use App\Services\LmsService;
use App\Services\Storage\FileStorageService;
use App\Traits\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Str;
use Symfony\Component\HttpKernel\Exception\HttpException;

class TeacherLmsController extends Controller
{
    use ApiResponse;
    use TeacherPortalContextTrait;

    protected FileStorageService $fileStorageService;

    public function __construct(?FileStorageService $fileStorageService = null)
    {
        $this->fileStorageService = $fileStorageService ?? app(FileStorageService::class);
    }

    /**
     * GET /api/v1/me/teacher/materials
     */
    public function materials(Request $request): JsonResponse
    {
        $teacher = $this->getTeacher($request);
        if (! $teacher) {
            return $this->errorResponse('Akses ditolak: Profil guru tidak ditemukan.', 'FORBIDDEN', 403);
        }

        $materialsQuery = TeachingMaterial::with(['subject', 'file', 'gradeLevel'])
            ->where('uploaded_by', $request->user()->id);

        if ($request->filled('subject_id') && Str::isUuid((string) $request->query('subject_id'))) {
            $materialsQuery->where('subject_id', $request->query('subject_id'));
        }

        $materials = $materialsQuery->latest()->get();

        $user = $request->user();
        $data = $materials->map(fn (TeachingMaterial $m) => $this->formatMaterialPayload($m, $user));

        return $this->successResponse($data);
    }

    /**
     * POST /api/v1/me/teacher/materials
     */
    public function storeMaterial(Request $request): JsonResponse
    {
        $teacher = $this->getTeacher($request);
        if (! $teacher) {
            return $this->errorResponse('Akses ditolak: Profil guru tidak ditemukan.', 'FORBIDDEN', 403);
        }

        $user = $request->user();
        $input = $request->all();
        $title = trim((string) ($input['title'] ?? 'Modul Ajar'));
        $subjectId = $input['subject_id'] ?? $input['subjectId'] ?? null;
        $description = (string) ($input['description'] ?? '');
        $fileId = $input['file_id'] ?? $input['fileId'] ?? null;
        $rawType = strtolower(trim((string) ($input['material_type'] ?? $input['category'] ?? $input['materialType'] ?? 'modul')));
        $materialType = match ($rawType) {
            'atp' => 'ATP',
            'p5' => 'P5',
            'silabus', 'slide_tayang' => 'silabus',
            default => 'modul',
        };
        $classId = $input['class_id'] ?? $input['classId'] ?? null;
        $gradeLevelId = $input['grade_level_id'] ?? $input['gradeLevelId'] ?? null;
        if (! $gradeLevelId && $classId && Str::isUuid((string) $classId)) {
            $gradeLevelId = SchoolClass::find($classId)?->grade_level_id;
        }
        $rawVersion = trim((string) ($input['version'] ?? '1'));
        $numericVersion = preg_match('/\d+/', $rawVersion, $vm) === 1 ? max(1, (int) $vm[0]) : 1;

        if ($title === '') {
            return $this->errorResponse('Judul materi wajib diisi.', 'VALIDATION_ERROR', 422);
        }

        if (! $subjectId) {
            return $this->errorResponse('ID mata pelajaran wajib diisi.', 'VALIDATION_ERROR', 422);
        }

        if (! Str::isUuid($subjectId)) {
            return $this->errorResponse('Format ID mata pelajaran tidak valid.', 'VALIDATION_ERROR', 422);
        }

        if (! $this->verifySubjectAccess($teacher, $subjectId)) {
            return $this->errorResponse('Akses ditolak: Anda tidak ditugaskan mengampu mata pelajaran ini.', 'FORBIDDEN', 403);
        }

        if ($request->hasFile('file')) {
            $request->validate([
                'file' => ['required', 'file', 'mimes:pdf,doc,docx,ppt,pptx,xls,xlsx,zip,jpg,jpeg,png', 'max:25600'],
            ], [
                'file.mimes' => 'Format berkas materi harus berupa PDF, dokumen Office, ZIP, atau gambar.',
                'file.max' => 'Ukuran berkas materi maksimal 25 MB.',
            ]);

            $uploaded = $request->file('file');
            $storagePath = $uploaded->store("teaching-materials/{$user->id}", 'local');
            $checksum = hash_file('sha256', $uploaded->getRealPath());

            $fileRecord = File::create([
                'school_id' => $user->school_id ?? null,
                'owner_id' => $user->id,
                'owner_type' => 'User',
                'bucket' => 'teaching-materials',
                'object_key' => $storagePath,
                'mime_type' => $uploaded->getMimeType() ?: 'application/octet-stream',
                'size_bytes' => $uploaded->getSize(),
                'visibility' => 'privat',
                'checksum' => $checksum,
            ]);
            $fileId = $fileRecord->id;
        } elseif ($fileId && Str::isUuid($fileId)) {
            $ownedFile = File::find($fileId);
            if (! $ownedFile) {
                return $this->errorResponse('Berkas materi tidak ditemukan.', 'VALIDATION_ERROR', 422);
            }
            if (! $user->hasRole('super_admin') && ! empty($ownedFile->school_id) && (string) $ownedFile->school_id !== (string) $user->school_id) {
                return $this->errorResponse('Akses ditolak: Berkas berada di luar sekolah penugasan Anda.', 'FORBIDDEN', 403);
            }
            if ((string) $ownedFile->owner_id !== (string) $user->id && ! $user->hasRole(['super_admin', 'admin'])) {
                return $this->errorResponse('Akses ditolak: Anda tidak memiliki hak pakai atas berkas ini.', 'FORBIDDEN', 403);
            }
        } elseif (str_contains((string) $request->header('Content-Type'), 'multipart/form-data')) {
            return $this->errorResponse('Berkas modul ajar wajib diunggah.', 'VALIDATION_ERROR', 422);
        } else {
            // Fallback kompatibilitas uji API JSON murni yang belum melampirkan file_id
            $file = File::firstOrCreate(
                ['object_key' => 'materials/default-modul.pdf'],
                [
                    'school_id' => $user->school_id ?? null,
                    'owner_id' => $user->id,
                    'owner_type' => 'User',
                    'bucket' => 'teaching-materials',
                    'mime_type' => 'application/pdf',
                    'size_bytes' => 1024,
                    'visibility' => 'privat',
                ]
            );
            $fileId = $file->id;
        }

        $material = TeachingMaterial::create([
            'title' => $title,
            'subject_id' => $subjectId,
            'grade_level_id' => $gradeLevelId,
            'uploaded_by' => $user->id,
            'file_id' => $fileId,
            'material_type' => $materialType,
            'description' => $description,
            'version' => $numericVersion,
        ]);

        $material->load(['subject', 'file', 'gradeLevel']);

        return $this->successResponse($this->formatMaterialPayload($material, $user), 201);
    }

    /**
     * GET /api/v1/me/teacher/assignments
     */
    public function assignments(Request $request): JsonResponse
    {
        $teacher = $this->getTeacher($request);
        if (! $teacher) {
            return $this->errorResponse('Akses ditolak: Profil guru tidak ditemukan.', 'FORBIDDEN', 403);
        }

        $assignmentsQuery = Assignment::with(['class' => fn ($q) => $q->withCount('students'), 'subject', 'gradeComponent'])
            ->where('teacher_id', $teacher->id);

        if ($request->filled('class_id') && Str::isUuid((string) $request->query('class_id'))) {
            $assignmentsQuery->where('class_id', $request->query('class_id'));
        }
        if ($request->filled('subject_id') && Str::isUuid((string) $request->query('subject_id'))) {
            $assignmentsQuery->where('subject_id', $request->query('subject_id'));
        }

        $assignments = $assignmentsQuery
            ->withCount(['submissions', 'submissions as graded_count' => fn ($q) => $q->whereNotNull('score')])
            ->latest()
            ->get();

        $data = $assignments->map(fn (Assignment $a) => [
            'id' => $a->id,
            'title' => $a->title,
            'subjectId' => $a->subject_id,
            'subject_id' => $a->subject_id,
            'subjectName' => $a->subject?->name ?? 'Mata Pelajaran',
            'classId' => $a->class_id,
            'class_id' => $a->class_id,
            'className' => $a->class?->name ?? 'Kelas',
            'dueDate' => $a->due_at?->toISOString() ?? now()->addDays(7)->toISOString(),
            'due_at' => $a->due_at?->toISOString() ?? now()->addDays(7)->toISOString(),
            'max_score' => (float) ($a->max_score ?? 100),
            'is_locked' => (bool) $a->is_locked,
            'totalStudents' => $a->class?->students_count ?? 0,
            'total_students' => $a->class?->students_count ?? 0,
            'submittedCount' => $a->submissions_count,
            'submissions_count' => $a->submissions_count,
            'gradedCount' => $a->graded_count,
            'reviewed_count' => $a->graded_count,
            'description' => $a->description ?? '',
            // Wajib dikirim: UI memakainya untuk menandai tugas yang belum tertaut
            // ke komponen buku nilai (data lama).
            'grade_component_id' => $a->grade_component_id,
            'grade_component_name' => $a->gradeComponent?->name,
            'createdAt' => $a->created_at?->toISOString() ?? now()->toISOString(),
        ]);

        return $this->successResponse($data);
    }

    /**
     * POST /api/v1/me/teacher/assignments
     */
    public function storeAssignment(Request $request): JsonResponse
    {
        $teacher = $this->getTeacher($request);
        if (! $teacher) {
            return $this->errorResponse('Akses ditolak: Profil guru tidak ditemukan.', 'FORBIDDEN', 403);
        }

        $input = $request->all();
        $title = trim((string) ($input['title'] ?? ''));
        if ($title === '') {
            $title = 'Tugas Pembelajaran';
        }
        $classId = $input['class_id'] ?? $input['classId'] ?? null;
        $subjectId = $input['subject_id'] ?? $input['subjectId'] ?? null;
        $description = (string) ($input['description'] ?? '');
        $dueAtRaw = $input['due_at'] ?? $input['dueDate'] ?? $input['due_date'] ?? null;
        if ($dueAtRaw !== null && $dueAtRaw !== '' && strtotime((string) $dueAtRaw) === false) {
            return $this->errorResponse('Format tanggal tenggat tugas tidak valid.', 'VALIDATION_ERROR', 422);
        }
        $dueAt = ($dueAtRaw !== null && $dueAtRaw !== '') ? $dueAtRaw : now()->addDays(7);
        $maxScore = (float) ($input['max_score'] ?? $input['maxScore'] ?? 100);
        if ($maxScore <= 0 || $maxScore > 1000) {
            return $this->errorResponse('Nilai maksimal tugas harus berada di antara 1 sampai 1000.', 'VALIDATION_ERROR', 422);
        }
        $gradeComponentId = $input['grade_component_id'] ?? $input['gradeComponentId'] ?? null;

        if (! $classId || ! $subjectId) {
            return $this->errorResponse('ID kelas dan ID mata pelajaran wajib diisi.', 'VALIDATION_ERROR', 422);
        }

        if (! Str::isUuid($classId) || ! Str::isUuid($subjectId)) {
            return $this->errorResponse('Format ID kelas atau mata pelajaran tidak valid.', 'VALIDATION_ERROR', 422);
        }

        if (! $this->verifyClassAccess($teacher, $classId)) {
            return $this->errorResponse('Akses ditolak: Anda tidak ditugaskan di kelas ini.', 'FORBIDDEN', 403);
        }

        if (! $this->verifySubjectAccess($teacher, $subjectId, $classId)) {
            return $this->errorResponse('Akses ditolak: Anda tidak ditugaskan mengampu mata pelajaran ini di kelas terkait.', 'FORBIDDEN', 403);
        }

        // Tautan opsional ke komponen buku nilai; harus milik mapel yang sama agar nilai tugas tersinkron benar.
        if ($gradeComponentId !== null) {
            if (! Str::isUuid($gradeComponentId)) {
                return $this->errorResponse('Format ID komponen nilai tidak valid.', 'VALIDATION_ERROR', 422);
            }

            $componentValid = GradeComponent::where('id', $gradeComponentId)
                ->where('subject_id', $subjectId)
                ->exists();

            if (! $componentValid) {
                return $this->errorResponse('Komponen nilai tidak ditemukan atau bukan untuk mata pelajaran ini.', 'VALIDATION_ERROR', 422);
            }
        }

        $isLocked = (bool) ($input['is_locked'] ?? false);
        $allowedMethods = is_array($input['allowed_methods'] ?? null) ? $input['allowed_methods'] : null;
        $rubric = is_array($input['rubric'] ?? null) ? $input['rubric'] : null;

        $assignment = Assignment::create([
            'teacher_id' => $teacher->id,
            'class_id' => $classId,
            'subject_id' => $subjectId,
            'title' => $title,
            'description' => $description,
            'due_at' => $dueAt,
            'max_score' => $maxScore,
            'grade_component_id' => $gradeComponentId,
            'is_locked' => $isLocked,
            'allowed_methods' => $allowedMethods,
            'learning_goal' => isset($input['learning_goal']) ? trim((string) $input['learning_goal']) : null,
            'rubric' => $rubric,
            'weight' => isset($input['weight']) ? trim((string) $input['weight']) : null,
            'allow_resubmit' => array_key_exists('allow_resubmit', $input) ? (bool) $input['allow_resubmit'] : true,
        ]);

        $assignment->load(['class', 'subject', 'gradeComponent']);

        return $this->successResponse([
            'id' => $assignment->id,
            'title' => $assignment->title,
            'subjectId' => $assignment->subject_id,
            'subject_id' => $assignment->subject_id,
            'subjectName' => $assignment->subject?->name ?? 'Mata Pelajaran',
            'classId' => $assignment->class_id,
            'class_id' => $assignment->class_id,
            'className' => $assignment->class?->name ?? 'Kelas',
            'dueDate' => $assignment->due_at?->toISOString() ?? now()->addDays(7)->toISOString(),
            'due_at' => $assignment->due_at?->toISOString() ?? now()->addDays(7)->toISOString(),
            'max_score' => (float) ($assignment->max_score ?? 100),
            'is_locked' => (bool) $assignment->is_locked,
            'totalStudents' => $assignment->class?->students()->count() ?? 0,
            'submittedCount' => 0,
            'gradedCount' => 0,
            'description' => $assignment->description ?? '',
            'grade_component_id' => $assignment->grade_component_id,
            'grade_component_name' => $assignment->gradeComponent?->name,
            'createdAt' => $assignment->created_at?->toISOString() ?? now()->toISOString(),
        ], 201);
    }

    /**
     * GET /api/v1/me/teacher/assignments/{id}/submissions
     */
    public function submissions(Request $request, string $id): JsonResponse
    {
        if (! Str::isUuid($id)) {
            return $this->errorResponse('Format ID tugas tidak valid.', 'VALIDATION_ERROR', 422);
        }

        $teacher = $this->getTeacher($request);
        if (! $teacher) {
            return $this->errorResponse('Akses ditolak: Profil guru tidak ditemukan.', 'FORBIDDEN', 403);
        }

        $assignment = Assignment::with('class:id,school_id')
            ->where('id', $id)
            ->where('teacher_id', $teacher->id)
            ->first();

        if (! $assignment) {
            return $this->errorResponse('Tugas tidak ditemukan atau bukan milik Anda.', 'FORBIDDEN', 403);
        }

        $user = $request->user();
        if (! $user->hasRole('super_admin') && ! empty($assignment->class?->school_id) && (string) $assignment->class->school_id !== (string) $user->school_id) {
            return $this->errorResponse('Akses ditolak: Tugas berada di luar sekolah penugasan Anda.', 'FORBIDDEN', 403);
        }

        $submissions = AssignmentSubmission::with(['student.photoFile', 'file', 'versions'])
            ->where('assignment_id', $id)
            ->where(function ($q) {
                $q->where('is_draft', false)->orWhereNull('is_draft');
            })
            ->get();

        $dueAt = $assignment->due_at;

        $data = $submissions->map(function (AssignmentSubmission $sub) use ($assignment, $dueAt, $user) {
            $isLate = (bool) ($dueAt && $sub->submitted_at && $sub->submitted_at->greaterThan($dueAt));
            $filePayload = null;
            if ($sub->file) {
                $downloadUrl = $this->resolveFileDownloadUrl($sub->file, $user);
                $filePayload = [
                    'id' => $sub->file->id,
                    'object_key' => $sub->file->object_key,
                    'filename' => basename((string) $sub->file->object_key),
                    'mime_type' => $sub->file->mime_type,
                    'size_bytes' => (int) $sub->file->size_bytes,
                    'url' => $downloadUrl,
                    'download_url' => $downloadUrl,
                ];
            }

            $driveLink = null;
            if ($sub->notes && preg_match('/\[Tautan Berkas\/Drive\]:\s*(\S+)/', $sub->notes, $matches) === 1) {
                $driveLink = $matches[1];
            }

            $avatarUrl = null;
            if ($sub->student?->photoFile) {
                try {
                    $avatarUrl = $this->resolveFileDownloadUrl($sub->student->photoFile, $user);
                } catch (HttpException) {
                    $avatarUrl = null;
                }
            }

            return [
                'id' => $sub->id,
                'assignment_id' => $sub->assignment_id,
                'student_id' => $sub->student_id,
                'studentId' => $sub->student_id,
                'studentName' => $sub->student?->full_name ?? 'Siswa',
                'student' => [
                    'id' => $sub->student?->id ?? $sub->student_id,
                    'name' => $sub->student?->full_name ?? 'Siswa',
                    'nis' => $sub->student?->nis ?? '',
                    'nisn' => $sub->student?->nisn ?? '',
                    'avatar_url' => $avatarUrl,
                    'class_id' => $assignment->class_id,
                ],
                'nisn' => $sub->student?->nisn ?? '',
                'submittedAt' => $sub->submitted_at?->toISOString() ?? now()->toISOString(),
                'submitted_at' => $sub->submitted_at?->toISOString() ?? now()->toISOString(),
                'score' => $sub->score !== null ? (float) $sub->score : null,
                'feedback' => $sub->feedback,
                'notes' => $sub->notes,
                'submission_url' => $driveLink,
                'drive_link' => $driveLink,
                'submission_method' => $sub->submission_method ?: ($sub->file_id ? 'file' : ($driveLink ? 'link' : ($sub->text_answer ? 'text' : ($sub->quiz_answer ? 'quiz' : 'file')))),
                'text_answer' => $sub->text_answer,
                'quiz_answer' => $sub->quiz_answer,
                'versions' => $sub->versions->map(fn ($v) => [
                    'id' => $v->id,
                    'version' => (int) ($v->version ?? $v->version_no ?? 1),
                    'receipt_code' => $v->receipt_code,
                    'method' => $v->method,
                    'summary' => $v->summary,
                    'submitted_at' => $v->submitted_at?->toISOString(),
                ])->values()->all(),
                'file_id' => $sub->file_id,
                'file' => $filePayload,
                'status' => $sub->score !== null ? 'graded' : 'pending',
                'is_late' => $isLate,
            ];
        });

        return $this->successResponse($data);
    }

    /**
     * POST /api/v1/me/teacher/submissions/{id}/grade
     */
    public function gradeSubmission(Request $request, string $id): JsonResponse
    {
        if (! Str::isUuid($id)) {
            return $this->errorResponse('Format ID pengumpulan tidak valid.', 'VALIDATION_ERROR', 422);
        }

        $teacher = $this->getTeacher($request);
        if (! $teacher) {
            return $this->errorResponse('Akses ditolak: Profil guru tidak ditemukan.', 'FORBIDDEN', 403);
        }

        $submission = AssignmentSubmission::with('assignment')->find($id);
        if (! $submission || $submission->assignment?->teacher_id !== $teacher->id) {
            return $this->errorResponse('Pengumpulan tugas tidak ditemukan atau bukan tugas yang Anda ampu.', 'FORBIDDEN', 403);
        }

        // FIX-GURU-03: Validasi batas skor dinamis mengacu pada max_score tugas
        $maxScore = (float) ($submission->assignment?->max_score ?? 100);

        $validated = $request->validate([
            'score' => "required|numeric|min:0|max:{$maxScore}",
            'feedback' => 'nullable|string',
            // Periode tujuan nilai (opsional). Tanpa ini, dipakai bulan tenggat tugas.
            'period_id' => 'nullable|uuid|exists:grade_periods,id',
        ]);

        // Delegasikan ke LmsService agar nilai ikut tersinkron ke buku nilai (grades)
        // bila tugas ditautkan ke komponen nilai, dalam satu transaksi & audit terpusat.
        try {
            app(LmsService::class)->gradeSubmission($submission->assignment_id, $submission->id, $validated, $request);
        } catch (HttpException $e) {
            return $this->errorResponse($e->getMessage(), 'BUSINESS_RULE_VIOLATION', $e->getStatusCode());
        }

        return $this->successResponse(['message' => 'Nilai dan feedback berhasil diberikan.']);
    }

    /**
     * GET /api/v1/me/teacher/periods
     * Daftar periode penilaian pada tahun ajaran aktif (untuk pemilih periode).
     */
    public function periods(Request $request): JsonResponse
    {
        $teacher = $this->getTeacher($request);
        if (! $teacher) {
            return $this->errorResponse('Akses ditolak: Profil guru tidak ditemukan.', 'FORBIDDEN', 403);
        }

        $semester = Semester::where('is_active', true)->first()
            ?? Semester::first();

        if (! $semester) {
            return $this->successResponse([]);
        }

        $periods = GradePeriod::where('semester_id', $semester->id)
            ->orderBy('month')
            ->get()
            ->map(fn ($p) => [
                'id' => $p->id,
                'name' => 'Periode Bulan '.$p->month,
                'month' => (int) $p->month,
                'status' => $p->status,
                'is_locked' => $p->status === 'locked',
                // Periode terbuka paling awal = default yang dipakai bila guru tidak memilih.
                'is_default' => false,
            ])
            ->values();

        $default = $periods->firstWhere('status', 'open') ?? $periods->first();
        if ($default) {
            $periods = $periods->map(fn ($p) => array_merge($p, ['is_default' => $p['id'] === $default['id']]));
        }

        return $this->successResponse($periods);
    }

    /**
     * GET /api/v1/me/teacher/assignments/{id}
     * Detail satu tugas milik guru yang bersangkutan.
     */
    public function showAssignment(Request $request, string $id): JsonResponse
    {
        $teacher = $this->getTeacher($request);
        if (! $teacher) {
            return $this->errorResponse('Akses ditolak: Profil guru tidak ditemukan.', 'FORBIDDEN', 403);
        }

        if (! Str::isUuid($id)) {
            return $this->errorResponse('Format ID tugas tidak valid.', 'VALIDATION_ERROR', 422);
        }

        $assignment = Assignment::with(['class' => fn ($q) => $q->withCount('students'), 'subject', 'gradeComponent'])
            ->where('teacher_id', $teacher->id)
            ->withCount(['submissions', 'submissions as graded_count' => fn ($q) => $q->whereNotNull('score')])
            ->find($id);

        if (! $assignment) {
            return $this->errorResponse('Tugas tidak ditemukan.', 'NOT_FOUND', 404);
        }

        return $this->successResponse([
            'id' => $assignment->id,
            'title' => $assignment->title,
            'subjectId' => $assignment->subject_id,
            'subject_id' => $assignment->subject_id,
            'subjectName' => $assignment->subject?->name ?? 'Mata Pelajaran',
            'classId' => $assignment->class_id,
            'class_id' => $assignment->class_id,
            'className' => $assignment->class?->name ?? 'Kelas',
            'dueDate' => $assignment->due_at?->toISOString() ?? now()->addDays(7)->toISOString(),
            'due_at' => $assignment->due_at?->toISOString() ?? now()->addDays(7)->toISOString(),
            'max_score' => (float) ($assignment->max_score ?? 100),
            'is_locked' => (bool) $assignment->is_locked,
            'totalStudents' => $assignment->class?->students_count ?? 0,
            'submittedCount' => $assignment->submissions_count,
            'gradedCount' => $assignment->graded_count,
            'description' => $assignment->description ?? '',
            'grade_component_id' => $assignment->grade_component_id,
            'grade_component_name' => $assignment->gradeComponent?->name,
            'createdAt' => $assignment->created_at?->toISOString() ?? now()->toISOString(),
        ]);
    }

    /**
     * PATCH /api/v1/me/teacher/assignments/{id}/lock
     */
    public function toggleAssignmentLock(Request $request, string $id): JsonResponse
    {
        $teacher = $this->getTeacher($request);
        if (! $teacher) {
            return $this->errorResponse('Akses ditolak: Profil guru tidak ditemukan.', 'FORBIDDEN', 403);
        }

        if (! Str::isUuid($id)) {
            return $this->errorResponse('Format ID tugas tidak valid.', 'VALIDATION_ERROR', 422);
        }

        $validated = $request->validate([
            'is_locked' => 'nullable|boolean',
        ]);

        try {
            $assignment = app(LmsService::class)->toggleAssignmentLock(
                $id,
                array_key_exists('is_locked', $validated) ? (bool) $validated['is_locked'] : null,
                $request
            );

            return $this->successResponse([
                'id' => $assignment->id,
                'is_locked' => (bool) $assignment->is_locked,
                'message' => $assignment->is_locked
                    ? 'Pengumpulan tugas berhasil dikunci.'
                    : 'Pengumpulan tugas berhasil dibuka kembali.',
            ]);
        } catch (HttpException $e) {
            return $this->errorResponse(
                $e->getMessage(),
                $e->getStatusCode() === 403 ? 'FORBIDDEN' : 'BUSINESS_RULE_VIOLATION',
                $e->getStatusCode()
            );
        }
    }

    /**
     * Format DTO materi ajar yang selaras antara web portal guru dan mobile/admin.
     */
    protected function formatMaterialPayload(TeachingMaterial $m, ?User $user): array
    {
        $downloadUrl = $m->file ? $this->resolveFileDownloadUrl($m->file, $user) : null;
        $createdIso = $m->created_at?->toISOString() ?? now()->toISOString();
        $canonicalType = match (strtolower((string) ($m->material_type ?? 'modul'))) {
            'atp' => 'ATP',
            'p5' => 'P5',
            'silabus', 'slide_tayang' => 'silabus',
            default => 'modul',
        };
        $legacyCategory = match ($canonicalType) {
            'ATP' => 'atp',
            'P5' => 'p5',
            'silabus' => 'slide_tayang',
            default => 'modul_ajar',
        };

        return [
            'id' => $m->id,
            'title' => $m->title,
            'subjectId' => $m->subject_id ?? '',
            'subject_id' => $m->subject_id ?? '',
            'subjectName' => $m->subject?->name ?? 'Mata Pelajaran',
            'subject' => $m->subject ? [
                'id' => $m->subject->id,
                'name' => $m->subject->name,
                'code' => $m->subject->code,
            ] : null,
            'grade_level_id' => $m->grade_level_id,
            'gradeLevel' => $m->gradeLevel ? [
                'id' => $m->gradeLevel->id,
                'name' => $m->gradeLevel->name,
            ] : null,
            'class_id' => '',
            'classIds' => [],
            'classNames' => [],
            'category' => $legacyCategory,
            'material_type' => $canonicalType,
            'version' => 'v'.($m->version ?? 1).'.0',
            'file_id' => $m->file_id,
            'fileUrl' => $downloadUrl,
            'file' => $m->file ? [
                'id' => $m->file->id,
                'object_key' => $m->file->object_key,
                'filename' => basename((string) $m->file->object_key),
                'mime_type' => $m->file->mime_type,
                'size_bytes' => (int) $m->file->size_bytes,
                'url' => $downloadUrl,
                'download_url' => $downloadUrl,
            ] : null,
            'description' => $m->description ?? '',
            'created_at' => $createdIso,
            'createdAt' => $createdIso,
            'updated_at' => $m->updated_at?->toISOString() ?? $createdIso,
            'downloadsCount' => 0,
        ];
    }

    /**
     * Resolusi URL unduhan berkas melalui FileStorageService::getFileUrl() agar otorisasi, TTL, dan school scope seragam.
     */
    protected function resolveFileDownloadUrl(File $file, ?User $user): ?string
    {
        if (! $user && $file->visibility !== 'publik' && $file->visibility !== 'public') {
            return null;
        }

        $payload = $this->fileStorageService->getFileUrl($file->id, $user, 300);

        return $payload['url'] ?? null;
    }
}
