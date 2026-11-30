<?php

namespace App\Services;

use App\Models\File;
use App\Models\ProgramMaterial;
use App\Models\ProgramTarget;
use App\Models\ProgramTask;
use App\Models\ProgramTaskSubmission;
use App\Models\School;
use App\Models\SchoolClass;
use App\Models\Semester;
use App\Models\Student;
use App\Models\StudentProgramProfile;
use App\Models\TahfidzRecord;
use App\Models\Teacher;
use App\Models\TeachingAssignment;
use App\Models\User;
use App\Services\Storage\FileStorageService;
use Illuminate\Contracts\Pagination\LengthAwarePaginator;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Str;
use Symfony\Component\HttpKernel\Exception\HttpException;

class ProgramKhususService
{
    // =========================================================================
    // SECTION 1: SISWA (STUDENT) - BE-PROG-01
    // =========================================================================

    /**
     * Resolusi program belajar efektif siswa.
     * Prioritas: student.program_type khusus -> activeClasses.program_type khusus -> 'reguler'.
     */
    public function resolveEffectiveProgram(Student $student): string
    {
        $student->loadMissing('activeClasses');

        $studentProg = $student->program_type;
        $classProg = $student->activeClasses->first()?->program_type;

        if (empty($studentProg) || ($studentProg === 'reguler' && in_array($classProg, ['tahfidz', 'icp', 'inklusi'], true))) {
            return $classProg ?? 'reguler';
        }

        return $studentProg;
    }

    /**
     * Verifikasi bahwa siswa terdaftar dalam program khusus.
     * Siswa 'reguler' atau program yang tidak sesuai akan memicu HTTP 403.
     */
    public function ensureStudentInProgram(Student $student, ?string $requestedProgram = null): string
    {
        $effective = $this->resolveEffectiveProgram($student);

        if ($effective === 'reguler') {
            throw new HttpException(403, 'Akses ditolak: Anda terdaftar sebagai siswa program Reguler.');
        }

        if ($requestedProgram !== null && $requestedProgram !== '' && $requestedProgram !== $effective) {
            throw new HttpException(403, "Akses ditolak: Anda tidak memiliki akses ke program {$requestedProgram}.");
        }

        return $effective;
    }

    /**
     * Mengambil daftar materi program siswa dengan filter dan paginasi (bebas N+1).
     */
    public function getMaterialsForStudent(Student $student, array $filters = []): LengthAwarePaginator
    {
        $requestedProgram = $filters['program_type'] ?? null;
        $effectiveProgram = $this->ensureStudentInProgram($student, $requestedProgram);

        $student->loadMissing('activeClasses');
        $activeClassIds = $student->activeClasses->pluck('id')->all();

        $query = ProgramMaterial::with(['file', 'creator:id,username'])
            ->where('program_type', $effectiveProgram)
            ->where(function ($q) use ($student, $activeClassIds) {
                $q->where('target_scope', 'all')
                    ->orWhere(function ($sub) use ($student) {
                        $sub->where('target_scope', 'student')
                            ->where('assigned_student_id', $student->id);
                    });

                if (! empty($activeClassIds)) {
                    $q->orWhere(function ($sub) use ($activeClassIds) {
                        $sub->where('target_scope', 'class')
                            ->whereIn('class_id', $activeClassIds);
                    });
                }
            });

        if (! empty($student->school_id)) {
            $query->where(function ($q) use ($student) {
                $q->whereNull('school_id')->orWhere('school_id', $student->school_id);
            });
        }

        if (! empty($filters['q'])) {
            $keyword = '%'.$filters['q'].'%';
            $query->where(function ($q) use ($keyword) {
                $q->where('title', 'ilike', $keyword)
                    ->orWhere('description', 'ilike', $keyword);
            });
        }

        if (! empty($filters['material_type']) && $filters['material_type'] !== 'all') {
            $query->where('material_type', $filters['material_type']);
        }

        $perPage = min(max((int) ($filters['per_page'] ?? 15), 1), 100);

        return $query->orderBy('created_at', 'desc')->paginate($perPage);
    }

    /**
     * Mengambil daftar target capaian program siswa dengan filter dan paginasi.
     */
    public function getTargetsForStudent(Student $student, array $filters = []): LengthAwarePaginator
    {
        $requestedProgram = $filters['program_type'] ?? null;
        $effectiveProgram = $this->ensureStudentInProgram($student, $requestedProgram);

        $query = ProgramTarget::with(['setter:id,username'])
            ->where('student_id', $student->id)
            ->where('program_type', $effectiveProgram);

        if (! empty($filters['status']) && $filters['status'] !== 'all') {
            $query->where('status', $filters['status']);
        }

        if (! empty($filters['domain']) && $filters['domain'] !== 'all') {
            $query->where('domain', $filters['domain']);
        }

        $perPage = min(max((int) ($filters['per_page'] ?? 15), 1), 100);

        return $query->orderBy('created_at', 'desc')->paginate($perPage);
    }

    /**
     * Mengambil daftar tugas program khusus siswa beserta status pengumpulan (bebas N+1).
     */
    public function getTasksForStudent(Student $student, array $filters = []): LengthAwarePaginator
    {
        $requestedProgram = $filters['program_type'] ?? null;
        $effectiveProgram = $this->ensureStudentInProgram($student, $requestedProgram);

        $student->loadMissing('activeClasses');
        $activeClassIds = $student->activeClasses->pluck('id')->all();

        $query = ProgramTask::with([
            'file',
            'creator:id,username',
            'submissions' => function ($q) use ($student) {
                $q->where('student_id', $student->id)->with('file');
            },
        ])
            ->where('program_type', $effectiveProgram)
            ->where(function ($q) use ($student, $activeClassIds) {
                $q->where('target_scope', 'all')
                    ->orWhere(function ($sub) use ($student) {
                        $sub->where('target_scope', 'student')
                            ->where('assigned_student_id', $student->id);
                    });

                if (! empty($activeClassIds)) {
                    $q->orWhere(function ($sub) use ($activeClassIds) {
                        $sub->where('target_scope', 'class')
                            ->whereIn('class_id', $activeClassIds);
                    });
                }
            });

        if (! empty($student->school_id)) {
            $query->where(function ($q) use ($student) {
                $q->whereNull('school_id')->orWhere('school_id', $student->school_id);
            });
        }

        if (! empty($filters['status'])) {
            if ($filters['status'] === 'submitted') {
                $query->whereHas('submissions', function ($q) use ($student) {
                    $q->where('student_id', $student->id);
                });
            } elseif ($filters['status'] === 'pending') {
                $query->whereDoesntHave('submissions', function ($q) use ($student) {
                    $q->where('student_id', $student->id);
                });
            }
        }

        $perPage = min(max((int) ($filters['per_page'] ?? 15), 1), 100);

        return $query->orderBy('due_at', 'asc')->orderBy('created_at', 'desc')->paginate($perPage);
    }

    /**
     * Submit tugas program khusus dengan dukungan Idempotency-Key dan pencatatan audit log.
     */
    public function submitTask(string $taskId, Student $student, array $data, ?string $idempotencyKey = null, ?Request $request = null): array
    {
        $task = ProgramTask::where('id', $taskId)->first();
        if (! $task) {
            throw new HttpException(404, 'Tugas program tidak ditemukan.');
        }

        $effectiveProgram = $this->ensureStudentInProgram($student, $task->program_type);

        // P1-28: Isolasi school_id antara tugas program dan siswa
        if (! empty($task->school_id) && ! empty($student->school_id) && (string) $task->school_id !== (string) $student->school_id) {
            throw new HttpException(403, 'Akses ditolak: Tugas program berada di luar sekolah Anda.');
        }

        // P1-28: Validasi target_scope ('student' | 'class' | 'all') menggunakan kelas aktif siswa
        if ($task->target_scope === 'student') {
            if ((string) $task->assigned_student_id !== (string) $student->id) {
                throw new HttpException(403, 'Akses ditolak: Tugas khusus individu ini tidak ditujukan untuk Anda.');
            }
        } elseif ($task->target_scope === 'class') {
            $student->loadMissing('activeClasses');
            $activeClassIds = $student->activeClasses->pluck('id')->all();
            if (! $task->class_id || ! in_array($task->class_id, $activeClassIds, true)) {
                throw new HttpException(403, 'Akses ditolak: Tugas kelas ini berada di luar kelas aktif Anda.');
            }
        }

        // P1-28: Validasi kepemilikan file_id untuk mencegah penautan file privat pengguna lain
        if (! empty($data['file_id'])) {
            $file = File::find($data['file_id']);
            if (! $file) {
                throw new HttpException(422, 'Berkas lampiran tidak ditemukan.');
            }
            if (! empty($file->school_id) && ! empty($student->school_id) && (string) $file->school_id !== (string) $student->school_id) {
                throw new HttpException(403, 'Akses ditolak: Berkas lampiran berasal dari sekolah lain.');
            }
            $ownsFile = (string) $file->owner_id === (string) $student->user_id
                || (string) $file->owner_id === (string) $student->id;
            if (! $ownsFile) {
                throw new HttpException(403, 'Akses ditolak: Anda hanya dapat melampirkan berkas milik Anda sendiri.');
            }
        }

        // Normalize payload representation for idempotency mismatch detection
        $payloadHash = hash('sha256', json_encode([
            'task_id' => $task->id,
            'student_id' => $student->id,
            'file_id' => $data['file_id'] ?? null,
            'link' => $data['link'] ?? null,
            'notes' => $data['notes'] ?? null,
        ]));

        if ($idempotencyKey) {
            $cacheKey = "idemp:prog_submit:{$student->id}:{$idempotencyKey}";
            $cached = Cache::get($cacheKey);

            if ($cached) {
                $cachedData = is_array($cached) ? $cached : ['submission_id' => $cached, 'payload_hash' => $payloadHash];
                if (isset($cachedData['payload_hash']) && $cachedData['payload_hash'] !== $payloadHash) {
                    throw new HttpException(422, 'Idempotency-Key telah digunakan untuk request dengan parameter yang berbeda.');
                }

                $cachedSubmission = ProgramTaskSubmission::with(['task', 'file'])->find($cachedData['submission_id']);
                if ($cachedSubmission) {
                    return [
                        'submission' => $cachedSubmission,
                        'is_replay' => true,
                    ];
                }
            }
        }

        $submission = ProgramTaskSubmission::updateOrCreate(
            [
                'task_id' => $task->id,
                'student_id' => $student->id,
            ],
            [
                'file_id' => $data['file_id'] ?? null,
                'link' => $data['link'] ?? null,
                'notes' => $data['notes'] ?? null,
                'status' => 'dikumpulkan',
                'submitted_at' => now(),
            ]
        );

        if ($idempotencyKey) {
            $cacheKey = "idemp:prog_submit:{$student->id}:{$idempotencyKey}";
            Cache::put($cacheKey, [
                'submission_id' => $submission->id,
                'payload_hash' => $payloadHash,
            ], 86400); // 24 jam
        }

        // Audit Log
        app(AuditLogService::class)->record(
            action: 'portal.program.task.submit',
            entity: 'ProgramTaskSubmission',
            entityId: $submission->id,
            newValues: [
                'task_id' => $task->id,
                'task_title' => $task->title,
                'student_id' => $student->id,
                'status' => 'dikumpulkan',
            ],
            request: $request,
            isAuthoritative: true
        );

        return [
            'submission' => $submission->load(['task', 'file']),
            'is_replay' => false,
        ];
    }

    // =========================================================================
    // SECTION 2: GURU PEMBINA / ADMIN (TEACHER & ADMIN) - BE-PROG-02
    // =========================================================================

    /**
     * Memeriksa hak akses dan cakupan binaan guru/admin terhadap program, kelas, atau siswa (Anti-IDOR).
     */
    public function ensureUserCanManageProgram(
        User $user,
        string $programType,
        ?string $classId = null,
        ?string $studentId = null
    ): bool {
        $user->loadMissing(['roles', 'teacher']);

        $isPrivileged = $user->hasRole('super_admin')
            || $user->hasRole('admin_tu')
            || $user->can('program.manage');

        // P1-28: Isolasi school_id untuk non-super_admin terhadap kelas & siswa sasaran (Batch 2/3 M2 fail-closed)
        if ($classId !== null) {
            $targetClass = SchoolClass::find($classId);
            if ($targetClass && ! $user->hasRole('super_admin')) {
                if (! empty($targetClass->school_id) && (string) $targetClass->school_id !== (string) $user->school_id) {
                    throw new HttpException(403, 'Akses ditolak: Kelas sasaran berada di luar sekolah penugasan Anda.');
                }
            }
        }

        if ($studentId !== null) {
            $targetStudent = Student::with('activeClasses')->find($studentId);
            if (! $targetStudent) {
                throw new HttpException(404, 'Data siswa sasaran tidak ditemukan.');
            }
            if (! $user->hasRole('super_admin')) {
                if (! empty($targetStudent->school_id) && (string) $targetStudent->school_id !== (string) $user->school_id) {
                    throw new HttpException(403, 'Akses ditolak: Siswa sasaran berada di luar sekolah penugasan Anda.');
                }

                $activeSchoolIds = $targetStudent->activeClasses
                    ->pluck('school_id')
                    ->filter(fn ($id) => ! empty($id))
                    ->unique()
                    ->values();
                foreach ($activeSchoolIds as $classSchoolId) {
                    if (! empty($targetStudent->school_id) && (string) $classSchoolId !== (string) $targetStudent->school_id) {
                        throw new HttpException(403, 'Akses ditolak: Relasi sekolah antara siswa dan kelas aktifnya tidak konsisten.');
                    }
                    if ((string) $classSchoolId !== (string) $user->school_id) {
                        throw new HttpException(403, 'Akses ditolak: Kelas aktif siswa berada di luar sekolah penugasan Anda.');
                    }
                }
            }
        }

        if ($isPrivileged) {
            return true;
        }

        $teacher = $user->teacher;
        if (! $teacher) {
            throw new HttpException(403, 'Akses ditolak: Hanya guru pembina atau administrator yang dapat mengelola program ini.');
        }

        // Ambil ID semua kelas yang dibina guru (wali kelas atau guru pengajar)
        $homeroomClassIds = SchoolClass::where('homeroom_teacher_id', $teacher->id)->pluck('id')->toArray();
        $teachingClassIds = TeachingAssignment::where('teacher_id', $teacher->id)->pluck('class_id')->toArray();
        $allTaughtClassIds = array_unique(array_merge($homeroomClassIds, $teachingClassIds));

        // 1. Jika classId ditentukan
        if ($classId !== null) {
            if (! in_array($classId, $allTaughtClassIds, true)) {
                throw new HttpException(403, 'Akses ditolak: Anda bukan pengajar atau wali kelas pada kelas ini.');
            }
        }

        // 2. Jika studentId ditentukan (P1-28: gunakan hanya activeClasses dengan left_at IS NULL)
        if ($studentId !== null) {
            $studentClassIds = $targetStudent->activeClasses->pluck('id')->filter()->toArray();

            $hasOverlap = ! empty(array_intersect($studentClassIds, $allTaughtClassIds));
            if (! $hasOverlap) {
                throw new HttpException(403, 'Akses ditolak: Siswa ini berada di luar cakupan kelas aktif binaan Anda.');
            }
        }

        // 3. Jika classId & studentId tidak ditentukan (lingkup materi/tugas seluruh program)
        if ($classId === null && $studentId === null) {
            $teachesProgram = SchoolClass::whereIn('id', $allTaughtClassIds)
                ->where('program_type', $programType)
                ->exists();

            if (! $teachesProgram) {
                throw new HttpException(403, "Akses ditolak: Anda tidak terdaftar sebagai pengajar atau pembina pada program {$programType}.");
            }
        }

        return true;
    }

    /**
     * Mengembalikan cakupan kelas dan program guru non-admin, atau null jika user memiliki akses penuh.
     *
     * @return array{class_ids: array<int, string>, programs: array<int, string>}|null
     */
    protected function getTeacherProgramScope(User $user): ?array
    {
        $user->loadMissing(['roles', 'teacher']);

        if ($user->hasRole(['super_admin', 'admin', 'admin_tu', 'admin_kurikulum', 'principal']) || $user->can('program.manage')) {
            return null;
        }

        $teacher = $user->teacher;
        if (! $teacher) {
            return ['class_ids' => [], 'programs' => []];
        }

        $homeroomClassIds = SchoolClass::where('homeroom_teacher_id', $teacher->id)->pluck('id')->toArray();
        $teachingClassIds = TeachingAssignment::where('teacher_id', $teacher->id)->pluck('class_id')->toArray();
        $allTaughtClassIds = array_values(array_unique(array_merge($homeroomClassIds, $teachingClassIds)));

        $taughtPrograms = empty($allTaughtClassIds)
            ? []
            : SchoolClass::whereIn('id', $allTaughtClassIds)->pluck('program_type')->filter()->unique()->values()->toArray();

        return [
            'class_ids' => $allTaughtClassIds,
            'programs' => $taughtPrograms,
        ];
    }

    /**
     * Guru/Admin: Daftar materi program khusus dengan filter dan paginasi (bebas N+1).
     */
    public function listMaterialsForTeacher(User $user, array $filters = []): LengthAwarePaginator
    {
        $query = ProgramMaterial::with(['creator:id,username', 'file', 'schoolClass:id,name,program_type', 'assignedStudent:id,full_name,nis'])
            ->orderBy('created_at', 'desc');

        $scope = $this->getTeacherProgramScope($user);
        if ($scope !== null) {
            $query->where(function ($q) use ($scope, $user) {
                $q->where('created_by', $user->id);
                if (! empty($scope['class_ids'])) {
                    $q->orWhereIn('class_id', $scope['class_ids']);
                }
                if (! empty($scope['programs'])) {
                    $q->orWhere(function ($sub) use ($scope) {
                        $sub->whereNull('class_id')->whereIn('program_type', $scope['programs']);
                    });
                }
            });
        }

        if (! $user->hasRole('super_admin')) {
            if (! empty($user->school_id)) {
                $query->where('school_id', $user->school_id);
            } else {
                $query->whereNull('school_id');
            }
        }

        if (! empty($filters['program_type'])) {
            $query->where('program_type', $filters['program_type']);
        }

        if (! empty($filters['class_id'])) {
            $query->where('class_id', $filters['class_id']);
        }

        if (! empty($filters['material_type']) && $filters['material_type'] !== 'all') {
            $query->where('material_type', $filters['material_type']);
        }

        if (! empty($filters['q'])) {
            $keyword = '%'.$filters['q'].'%';
            $query->where(function ($q) use ($keyword) {
                $q->where('title', 'ilike', $keyword)
                    ->orWhere('description', 'ilike', $keyword);
            });
        }

        $perPage = min(max((int) ($filters['per_page'] ?? 15), 1), 100);

        return $query->paginate($perPage);
    }

    protected function assertRecordSchoolAccess(User $user, ?string $recordSchoolId): void
    {
        if ($user->hasRole('super_admin')) {
            return;
        }
        if (! empty($recordSchoolId) && (string) $recordSchoolId !== (string) $user->school_id) {
            throw new HttpException(403, 'Akses ditolak: Data program berada di luar sekolah penugasan Anda.');
        }
    }

    protected function assertTeacherFileAccess(User $user, ?string $fileId): void
    {
        if (empty($fileId)) {
            return;
        }
        $file = File::find($fileId);
        if (! $file || empty($file->object_key)) {
            throw new HttpException(422, 'Berkas lampiran tidak ditemukan atau tidak tersedia.');
        }
        if (app(FileStorageService::class)->isSensitiveDomainFile($file)) {
            throw new HttpException(403, 'Akses ditolak: Berkas modul sensitif tidak dapat ditautkan melalui jalur ini.');
        }
        $this->assertRecordSchoolAccess($user, $file->school_id);
        if ($user->hasRole(['super_admin', 'admin', 'admin_tu']) || $user->can('program.manage')) {
            return;
        }
        $teacherId = $user->teacher?->id;
        $ownsFile = ! empty($file->owner_id) && (
            (string) $file->owner_id === (string) $user->id
            || ($teacherId !== null && (string) $file->owner_id === (string) $teacherId)
        );
        if (! $ownsFile) {
            throw new HttpException(403, 'Akses ditolak: Anda hanya dapat menautkan berkas milik Anda sendiri.');
        }
    }

    /**
     * Guru/Admin: Tambah materi baru untuk program khusus.
     */
    public function createMaterial(User $user, array $data, ?Request $request = null): ProgramMaterial
    {
        $this->ensureUserCanManageProgram(
            $user,
            $data['program_type'],
            $data['class_id'] ?? null,
            $data['assigned_student_id'] ?? null
        );
        $this->assertTeacherFileAccess($user, $data['file_id'] ?? null);

        $material = ProgramMaterial::create([
            'school_id' => $user->school_id,
            'program_type' => $data['program_type'],
            'title' => $data['title'],
            'description' => $data['description'] ?? null,
            'material_type' => $data['material_type'],
            'external_url' => $data['external_url'] ?? null,
            'file_id' => $data['file_id'] ?? null,
            'created_by' => $user->id,
            'class_id' => $data['class_id'] ?? null,
            'target_scope' => $data['target_scope'] ?? 'all',
            'assigned_student_id' => $data['assigned_student_id'] ?? null,
            'meta' => $data['meta'] ?? null,
        ]);

        app(AuditLogService::class)->record(
            action: 'program.material.create',
            entity: 'ProgramMaterial',
            entityId: $material->id,
            newValues: $material->only(['program_type', 'title', 'material_type', 'class_id']),
            actor: $user,
            request: $request,
            isAuthoritative: true
        );

        return $material->load(['creator:id,username', 'file', 'schoolClass:id,name', 'assignedStudent:id,full_name']);
    }

    /**
     * Guru/Admin: Perbarui materi program khusus.
     */
    public function updateMaterial(User $user, string $id, array $data, ?Request $request = null): ProgramMaterial
    {
        $material = ProgramMaterial::findOrFail($id);
        $this->assertRecordSchoolAccess($user, $material->school_id);

        $this->ensureUserCanManageProgram(
            $user,
            $material->program_type,
            $material->class_id,
            $material->assigned_student_id
        );
        $this->assertTeacherFileAccess($user, $data['file_id'] ?? null);

        if (isset($data['class_id']) && $data['class_id'] !== $material->class_id) {
            $this->ensureUserCanManageProgram($user, $material->program_type, $data['class_id'], null);
        }

        $oldValues = $material->only(['title', 'description', 'material_type', 'external_url', 'class_id']);
        $material->update($data);

        app(AuditLogService::class)->record(
            action: 'program.material.update',
            entity: 'ProgramMaterial',
            entityId: $material->id,
            oldValues: $oldValues,
            newValues: $material->only(['title', 'description', 'material_type', 'external_url', 'class_id']),
            actor: $user,
            request: $request,
            isAuthoritative: true
        );

        return $material->load(['creator:id,username', 'file', 'schoolClass:id,name', 'assignedStudent:id,full_name']);
    }

    /**
     * Guru/Admin: Hapus materi program khusus (Soft Delete).
     */
    public function deleteMaterial(User $user, string $id, ?Request $request = null): bool
    {
        $material = ProgramMaterial::findOrFail($id);
        $this->assertRecordSchoolAccess($user, $material->school_id);

        $this->ensureUserCanManageProgram(
            $user,
            $material->program_type,
            $material->class_id,
            $material->assigned_student_id
        );

        $oldValues = $material->only(['id', 'program_type', 'title']);
        $material->delete();

        app(AuditLogService::class)->record(
            action: 'program.material.delete',
            entity: 'ProgramMaterial',
            entityId: $id,
            oldValues: $oldValues,
            actor: $user,
            request: $request,
            isAuthoritative: true
        );

        return true;
    }

    /**
     * Guru/Admin: Daftar target siswa program khusus dengan filter dan paginasi (bebas N+1).
     */
    public function listTargetsForTeacher(User $user, array $filters = []): LengthAwarePaginator
    {
        $query = ProgramTarget::with(['student:id,full_name,nis', 'student.classes:id,name', 'setter:id,username'])
            ->orderBy('created_at', 'desc');

        $scope = $this->getTeacherProgramScope($user);
        if ($scope !== null) {
            $query->where(function ($q) use ($scope, $user) {
                $q->where('set_by', $user->id);
                if (! empty($scope['class_ids'])) {
                    $q->orWhereHas('student.activeClasses', function ($cq) use ($scope) {
                        $cq->whereIn('classes.id', $scope['class_ids']);
                    });
                }
            });
        }

        if (! $user->hasRole('super_admin')) {
            if (! empty($user->school_id)) {
                $query->where('school_id', $user->school_id);
            } else {
                $query->whereNull('school_id');
            }
        }

        if (! empty($filters['program_type'])) {
            $query->where('program_type', $filters['program_type']);
        }

        if (! empty($filters['student_id'])) {
            $query->where('student_id', $filters['student_id']);
        }

        if (! empty($filters['domain']) && $filters['domain'] !== 'all') {
            $query->where('domain', $filters['domain']);
        }

        if (! empty($filters['status']) && $filters['status'] !== 'all') {
            $query->where('status', $filters['status']);
        }

        if (! empty($filters['q'])) {
            $keyword = '%'.$filters['q'].'%';
            $query->where(function ($q) use ($keyword) {
                $q->where('title', 'ilike', $keyword)
                    ->orWhereHas('student', function ($sq) use ($keyword) {
                        $sq->where('full_name', 'ilike', $keyword)
                            ->orWhere('nis', 'ilike', $keyword);
                    });
            });
        }

        $perPage = min(max((int) ($filters['per_page'] ?? 15), 1), 100);

        return $query->paginate($perPage);
    }

    /**
     * Guru/Admin: Buat target capaian baru untuk siswa sasaran.
     */
    public function createTarget(User $user, array $data, ?Request $request = null): ProgramTarget
    {
        $this->ensureUserCanManageProgram(
            $user,
            $data['program_type'],
            null,
            $data['student_id']
        );

        $target = ProgramTarget::create([
            'school_id' => $user->school_id,
            'student_id' => $data['student_id'],
            'program_type' => $data['program_type'],
            'title' => $data['title'],
            'domain' => $data['domain'] ?? null,
            'target_value' => $data['target_value'] ?? null,
            'current_value' => $data['current_value'] ?? null,
            'period' => $data['period'] ?? null,
            'status' => $data['status'] ?? 'aktif',
            'set_by' => $user->id,
        ]);

        app(AuditLogService::class)->record(
            action: 'program.target.create',
            entity: 'ProgramTarget',
            entityId: $target->id,
            newValues: $target->only(['student_id', 'program_type', 'title', 'status']),
            actor: $user,
            request: $request,
            isAuthoritative: true
        );

        return $target->load(['student:id,full_name,nis', 'setter:id,username']);
    }

    /**
     * Guru/Admin: Perbarui target capaian siswa.
     */
    public function updateTarget(User $user, string $id, array $data, ?Request $request = null): ProgramTarget
    {
        $target = ProgramTarget::findOrFail($id);
        $this->assertRecordSchoolAccess($user, $target->school_id);

        $this->ensureUserCanManageProgram(
            $user,
            $target->program_type,
            null,
            $target->student_id
        );

        $oldValues = $target->only(['title', 'domain', 'target_value', 'current_value', 'period', 'status']);
        $target->update($data);

        app(AuditLogService::class)->record(
            action: 'program.target.update',
            entity: 'ProgramTarget',
            entityId: $target->id,
            oldValues: $oldValues,
            newValues: $target->only(['title', 'domain', 'target_value', 'current_value', 'period', 'status']),
            actor: $user,
            request: $request,
            isAuthoritative: true
        );

        return $target->load(['student:id,full_name,nis', 'setter:id,username']);
    }

    /**
     * Guru/Admin: Hapus target capaian program (Soft Delete).
     */
    public function deleteTarget(User $user, string $id, ?Request $request = null): bool
    {
        $target = ProgramTarget::findOrFail($id);
        $this->assertRecordSchoolAccess($user, $target->school_id);

        $this->ensureUserCanManageProgram(
            $user,
            $target->program_type,
            null,
            $target->student_id
        );

        $oldValues = $target->only(['id', 'program_type', 'title', 'student_id']);
        $target->delete();

        app(AuditLogService::class)->record(
            action: 'program.target.delete',
            entity: 'ProgramTarget',
            entityId: $id,
            oldValues: $oldValues,
            actor: $user,
            request: $request,
            isAuthoritative: true
        );

        return true;
    }

    /**
     * Guru/Admin: Daftar tugas program khusus dengan filter dan paginasi (bebas N+1).
     */
    public function listTasksForTeacher(User $user, array $filters = []): LengthAwarePaginator
    {
        $query = ProgramTask::with(['creator:id,username', 'file', 'schoolClass:id,name,program_type'])
            ->withCount('submissions')
            ->orderBy('created_at', 'desc');

        $scope = $this->getTeacherProgramScope($user);
        if ($scope !== null) {
            $query->where(function ($q) use ($scope, $user) {
                $q->where('created_by', $user->id);
                if (! empty($scope['class_ids'])) {
                    $q->orWhereIn('class_id', $scope['class_ids']);
                }
                if (! empty($scope['programs'])) {
                    $q->orWhere(function ($sub) use ($scope) {
                        $sub->whereNull('class_id')->whereIn('program_type', $scope['programs']);
                    });
                }
            });
        }

        if (! $user->hasRole('super_admin')) {
            if (! empty($user->school_id)) {
                $query->where('school_id', $user->school_id);
            } else {
                $query->whereNull('school_id');
            }
        }

        if (! empty($filters['program_type'])) {
            $query->where('program_type', $filters['program_type']);
        }

        if (! empty($filters['class_id'])) {
            $query->where('class_id', $filters['class_id']);
        }

        if (! empty($filters['q'])) {
            $keyword = '%'.$filters['q'].'%';
            $query->where(function ($q) use ($keyword) {
                $q->where('title', 'ilike', $keyword)
                    ->orWhere('instructions', 'ilike', $keyword);
            });
        }

        $perPage = min(max((int) ($filters['per_page'] ?? 15), 1), 100);

        return $query->paginate($perPage);
    }

    /**
     * Guru/Admin: Buat penugasan baru pada program khusus.
     */
    public function createTask(User $user, array $data, ?Request $request = null): ProgramTask
    {
        $this->ensureUserCanManageProgram(
            $user,
            $data['program_type'],
            $data['class_id'] ?? null,
            $data['assigned_student_id'] ?? null
        );
        $this->assertTeacherFileAccess($user, $data['file_id'] ?? null);

        $task = ProgramTask::create([
            'school_id' => $user->school_id,
            'program_type' => $data['program_type'],
            'title' => $data['title'],
            'instructions' => $data['instructions'] ?? null,
            'due_at' => $data['due_at'] ?? null,
            'file_id' => $data['file_id'] ?? null,
            'created_by' => $user->id,
            'class_id' => $data['class_id'] ?? null,
            'target_scope' => $data['target_scope'] ?? 'all',
            'assigned_student_id' => $data['assigned_student_id'] ?? null,
            'meta' => $data['meta'] ?? null,
        ]);

        app(AuditLogService::class)->record(
            action: 'program.task.create',
            entity: 'ProgramTask',
            entityId: $task->id,
            newValues: $task->only(['program_type', 'title', 'class_id', 'due_at']),
            actor: $user,
            request: $request,
            isAuthoritative: true
        );

        return $task->load(['creator:id,username', 'file', 'schoolClass:id,name']);
    }

    /**
     * Guru/Admin: Perbarui tugas program khusus.
     */
    public function updateTask(User $user, string $id, array $data, ?Request $request = null): ProgramTask
    {
        $task = ProgramTask::findOrFail($id);
        $this->assertRecordSchoolAccess($user, $task->school_id);
        $this->assertTeacherFileAccess($user, $data['file_id'] ?? null);

        $this->ensureUserCanManageProgram(
            $user,
            $task->program_type,
            $task->class_id,
            $task->assigned_student_id
        );

        if (isset($data['class_id']) && $data['class_id'] !== $task->class_id) {
            $this->ensureUserCanManageProgram($user, $task->program_type, $data['class_id'], null);
        }

        $oldValues = $task->only(['title', 'instructions', 'due_at', 'class_id']);
        $task->update($data);

        app(AuditLogService::class)->record(
            action: 'program.task.update',
            entity: 'ProgramTask',
            entityId: $task->id,
            oldValues: $oldValues,
            newValues: $task->only(['title', 'instructions', 'due_at', 'class_id']),
            actor: $user,
            request: $request,
            isAuthoritative: true
        );

        return $task->load(['creator:id,username', 'file', 'schoolClass:id,name']);
    }

    /**
     * Guru/Admin: Hapus tugas program khusus (Soft Delete).
     */
    public function deleteTask(User $user, string $id, ?Request $request = null): bool
    {
        $task = ProgramTask::findOrFail($id);
        $this->assertRecordSchoolAccess($user, $task->school_id);

        $this->ensureUserCanManageProgram(
            $user,
            $task->program_type,
            $task->class_id,
            $task->assigned_student_id
        );

        $oldValues = $task->only(['id', 'program_type', 'title']);
        $task->delete();

        app(AuditLogService::class)->record(
            action: 'program.task.delete',
            entity: 'ProgramTask',
            entityId: $id,
            oldValues: $oldValues,
            actor: $user,
            request: $request,
            isAuthoritative: true
        );

        return true;
    }

    /**
     * Guru/Admin: Daftar submission siswa untuk satu tugas program khusus.
     */
    public function listSubmissionsForTask(User $user, string $taskId, array $filters = []): LengthAwarePaginator
    {
        $task = ProgramTask::findOrFail($taskId);
        $this->assertRecordSchoolAccess($user, $task->school_id);

        $this->ensureUserCanManageProgram(
            $user,
            $task->program_type,
            $task->class_id,
            $task->assigned_student_id
        );

        $query = ProgramTaskSubmission::with(['student:id,full_name,nis', 'student.classes:id,name', 'file', 'grader:id,username'])
            ->where('task_id', $taskId)
            ->orderBy('submitted_at', 'desc');

        if (! empty($filters['status']) && $filters['status'] !== 'all') {
            $query->where('status', $filters['status']);
        }

        $perPage = min(max((int) ($filters['per_page'] ?? 15), 1), 100);

        return $query->paginate($perPage);
    }

    /**
     * Guru/Admin: Beri nilai dan catatan umpan balik submission tugas siswa.
     */
    public function gradeSubmission(User $user, string $submissionId, array $data, ?Request $request = null): ProgramTaskSubmission
    {
        $submission = ProgramTaskSubmission::with(['task'])->findOrFail($submissionId);
        $this->assertRecordSchoolAccess($user, $submission->task?->school_id);

        $this->ensureUserCanManageProgram(
            $user,
            $submission->task->program_type,
            $submission->task->class_id,
            $submission->student_id
        );

        $oldValues = $submission->only(['status', 'score', 'feedback', 'graded_by', 'graded_at']);

        $submission->update([
            'score' => $data['score'],
            'feedback' => $data['feedback'] ?? null,
            'status' => $data['status'] ?? 'dinilai',
            'graded_by' => $user->id,
            'graded_at' => now(),
        ]);

        app(AuditLogService::class)->record(
            action: 'program.submission.grade',
            entity: 'ProgramTaskSubmission',
            entityId: $submission->id,
            oldValues: $oldValues,
            newValues: $submission->only(['status', 'score', 'feedback', 'graded_by', 'graded_at']),
            actor: $user,
            request: $request,
            isAuthoritative: true
        );

        return $submission->load(['student:id,full_name,nis', 'file', 'grader:id,username']);
    }

    // =========================================================================
    // SECTION 3: RAPOR PROGRAM KHUSUS (TAHFIDZ BULANAN/SEMESTER & INKLUSI KHUSUS)
    // =========================================================================

    /**
     * Guru/Admin: Ambil daftar rapor program khusus (Tahfidz bulanan/semester & Inklusi khusus) milik siswa.
     */
    public function getStudentProgramReport(User $user, string $studentId): array
    {
        $student = Student::with(['classes', 'programProfile'])->findOrFail($studentId);
        $this->assertRecordSchoolAccess($user, $student->school_id);

        $effectiveProgram = $this->resolveEffectiveProgram($student);
        $this->ensureUserCanManageProgram($user, $effectiveProgram, null, $student->id);

        $meta = is_array($student->programProfile?->meta_data) ? $student->programProfile->meta_data : [];

        return [
            'student_id' => $student->id,
            'student_name' => $student->full_name,
            'nis' => $student->nis,
            'program_type' => $effectiveProgram,
            'monthly_reports' => array_values($meta['monthly_reports'] ?? []),
            'semester_reports' => array_values($meta['semester_reports'] ?? []),
            'special_reports' => array_values($meta['special_reports'] ?? []),
        ];
    }

    /**
     * Validasi integritas program belajar siswa sebelum memproses rapor program khusus.
     */
    protected function resolveAndValidateStudentProgramForReport(Student $student): string
    {
        $student->loadMissing(['activeClasses', 'programProfile']);

        if (in_array(strtolower((string) $student->status), ['lulus', 'keluar', 'pindah', 'nonaktif', 'inactive', 'alumni'], true)) {
            throw new HttpException(422, 'Siswa tidak berada dalam status aktif untuk pembaruan rapor program khusus.');
        }

        $specialPrograms = ['tahfidz', 'icp', 'inklusi'];
        $classSpecialPrograms = $student->activeClasses
            ->pluck('program_type')
            ->filter(fn ($p) => in_array($p, $specialPrograms, true))
            ->unique()
            ->values();

        if ($classSpecialPrograms->count() > 1) {
            throw new HttpException(422, 'Rombongan belajar aktif siswa memiliki jenis program khusus yang bertentangan.');
        }

        $classSpecial = $classSpecialPrograms->first();
        if (in_array($student->program_type, $specialPrograms, true) && $classSpecial !== null && $classSpecial !== $student->program_type) {
            throw new HttpException(422, 'Program belajar siswa tidak konsisten dengan rombongan belajar aktifnya.');
        }

        $effectiveProgram = $this->resolveEffectiveProgram($student);
        if (! in_array($effectiveProgram, ['tahfidz', 'inklusi'], true)) {
            throw new HttpException(422, 'Rapor program khusus hanya tersedia untuk siswa yang terdaftar pada program Tahfidz atau Inklusi.');
        }

        return $effectiveProgram;
    }

    /**
     * Guru/Admin: Simpan atau perbarui rapor program khusus siswa (Tahfidz / Inklusi).
     */
    public function upsertStudentProgramReport(User $user, string $studentId, array $data, ?Request $request = null): StudentProgramProfile
    {
        $reportKind = $data['report_kind'];
        $period = trim((string) $data['period']);

        $result = DB::transaction(function () use ($user, $studentId, $data, $reportKind, $period) {
            // F-03: Kunci baris induk Student terlebih dahulu agar insert profil pertama atomik di PostgreSQL
            $student = Student::where('id', $studentId)
                ->lockForUpdate()
                ->first();

            if (! $student) {
                throw new HttpException(404, 'Data siswa sasaran tidak ditemukan.');
            }

            $student->load(['classes', 'activeClasses', 'programProfile']);

            $this->assertRecordSchoolAccess($user, $student->school_id);

            $effectiveProgram = $this->resolveAndValidateStudentProgramForReport($student);
            $requestedProgram = $data['program_type'] ?? null;

            if ($requestedProgram !== $effectiveProgram) {
                throw new HttpException(422, "Jenis program pada permintaan ({$requestedProgram}) tidak sesuai dengan program efektif siswa ({$effectiveProgram}).");
            }

            if ($effectiveProgram === 'tahfidz' && ! in_array($reportKind, ['monthly', 'semester'], true)) {
                throw new HttpException(422, 'Program Tahfidz hanya mendukung rapor bulanan (monthly) atau akhir semester (semester).');
            }

            if ($effectiveProgram === 'inklusi' && $reportKind !== 'special') {
                throw new HttpException(422, 'Program Inklusi hanya mendukung rapor khusus (special).');
            }

            $this->ensureUserCanManageProgram($user, $effectiveProgram, null, $student->id);

            $bucketKey = match ($reportKind) {
                'monthly' => 'monthly_reports',
                'semester' => 'semester_reports',
                default => 'special_reports',
            };

            $profile = StudentProgramProfile::where('student_id', $student->id)
                ->lockForUpdate()
                ->first();

            if ($profile && ! empty($profile->program_type) && (string) $profile->program_type !== (string) $effectiveProgram) {
                throw new HttpException(422, 'Pembaruan ditolak: Jenis program pada profil siswa yang sudah ada tidak sesuai dengan program efektif siswa.');
            }

            if (! $profile) {
                $profile = new StudentProgramProfile(['student_id' => $student->id]);
            }

            $oldMeta = is_array($profile->meta_data) ? $profile->meta_data : [];
            $meta = $oldMeta;

            $existingList = is_array($meta[$bucketKey] ?? null) ? $meta[$bucketKey] : [];
            $existingEntry = collect($existingList)->first(
                fn ($item) => is_array($item) && ($item['period'] ?? null) === $period
            );

            $entry = array_filter([
                'id' => $existingEntry['id'] ?? (string) Str::uuid7(),
                'report_kind' => $reportKind,
                'period' => $period,
                'title' => $data['title'] ?? ($existingEntry['title'] ?? null),
                'summary' => $data['summary'] ?? ($existingEntry['summary'] ?? null),
                'evaluator' => $data['evaluator'] ?? ($existingEntry['evaluator'] ?? $user->username),
                'grade' => $data['grade'] ?? ($existingEntry['grade'] ?? null),
                'score' => array_key_exists('score', $data) ? ($data['score'] !== null ? (float) $data['score'] : null) : ($existingEntry['score'] ?? null),
                'juz_achieved' => array_key_exists('juz_achieved', $data) ? ($data['juz_achieved'] !== null ? (float) $data['juz_achieved'] : null) : ($existingEntry['juz_achieved'] ?? null),
                'surah_range' => $data['surah_range'] ?? ($existingEntry['surah_range'] ?? null),
                'tajwid_score' => array_key_exists('tajwid_score', $data) ? ($data['tajwid_score'] !== null ? (float) $data['tajwid_score'] : null) : ($existingEntry['tajwid_score'] ?? null),
                'fluency_score' => array_key_exists('fluency_score', $data) ? ($data['fluency_score'] !== null ? (float) $data['fluency_score'] : null) : ($existingEntry['fluency_score'] ?? null),
                'domains' => $data['domains'] ?? ($existingEntry['domains'] ?? null),
                'recommendation' => $data['recommendation'] ?? ($existingEntry['recommendation'] ?? null),
                'issued_at' => $data['issued_at'] ?? ($existingEntry['issued_at'] ?? now()->toDateString()),
                'updated_at' => now()->toIso8601String(),
                'updated_by' => $user->id,
            ], fn ($v) => $v !== null);

            $replaced = false;
            $updatedList = [];
            foreach ($existingList as $item) {
                if (is_array($item) && ($item['period'] ?? null) === $period) {
                    $updatedList[] = $entry;
                    $replaced = true;
                } else {
                    $updatedList[] = $item;
                }
            }
            if (! $replaced) {
                $updatedList[] = $entry;
            }

            $meta[$bucketKey] = array_values($updatedList);

            $profile->program_type = $effectiveProgram;
            $profile->meta_data = $meta;
            $profile->save();

            return [
                'profile' => $profile->fresh(),
                'student_id' => $student->id,
                'program_type' => $effectiveProgram,
                'bucket_key' => $bucketKey,
                'old_meta' => $oldMeta,
                'entry' => $entry,
            ];
        });

        app(AuditLogService::class)->record(
            action: 'program.report.upsert',
            entity: 'student_program_profiles',
            entityId: $result['profile']->id,
            oldValues: [$result['bucket_key'] => $result['old_meta'][$result['bucket_key']] ?? []],
            newValues: [
                'student_id' => $result['student_id'],
                'program_type' => $result['program_type'],
                $result['bucket_key'] => $result['entry'],
            ],
            actor: $user,
            request: $request,
            isAuthoritative: true
        );

        return $result['profile'];
    }

    // =========================================================================
    // SECTION 4: PENILAIAN TAHFIDZ PER SURAH & PROGRES HAFALAN
    // =========================================================================

    /**
     * Pastikan hanya Guru Khusus Tahfidz (pengampu mapel TAHFIDZ / jabatan Guru Tahfidz / role tahfidz_teacher)
     * atau Administrator sekolah yang berwenang mengelola penilaian Tahfidz (Anti-IDOR).
     * Mengembalikan daftar class_id binaan bila akses berbasis pengampu mapel TAHFIDZ, atau null untuk akses penuh.
     *
     * @return array<int, string>|null
     */
    protected function assertCanManageTahfidzAssessments(User $user, ?string $studentId = null): ?array
    {
        $user->loadMissing(['roles', 'teacher']);

        if (! $user->hasRole('super_admin') && empty($user->school_id) && School::query()->exists()) {
            throw new HttpException(403, 'Akses ditolak: Akun pengelola Tahfidz tidak terikat pada sekolah yang sah.');
        }

        if ($studentId !== null) {
            $targetStudent = Student::with(['activeClasses', 'user'])->find($studentId);
            if (! $targetStudent) {
                throw new HttpException(404, 'Data siswa sasaran tidak ditemukan.');
            }
            $this->assertRecordSchoolAccess($user, $targetStudent->school_id);
            $this->assertRecordSchoolAccess($user, $targetStudent->user?->school_id);
            foreach ($targetStudent->activeClasses as $cls) {
                $this->assertRecordSchoolAccess($user, $cls->school_id);
                if (! empty($targetStudent->school_id) && ! empty($cls->school_id) && (string) $cls->school_id !== (string) $targetStudent->school_id) {
                    throw new HttpException(403, 'Akses ditolak: Relasi sekolah antara siswa dan kelasnya tidak konsisten.');
                }
            }
        }

        // 1. Admin / PJ / pemilik permission khusus tahfidz.manage / posisi Guru Tahfidz -> akses penuh Tahfidz sekolahnya
        $isGlobalTahfidzManager = $user->hasRole(['super_admin', 'admin', 'admin_tu', 'admin_kurikulum', 'kurikulum', 'principal', 'tahfidz_teacher', 'guru_tahfidz'])
            || $user->hasPermission('tahfidz.manage');

        $teacher = $user->teacher;
        if (! $isGlobalTahfidzManager && $teacher && str_contains(mb_strtolower((string) $teacher->position), 'tahfidz')) {
            $isGlobalTahfidzManager = true;
        }

        if ($isGlobalTahfidzManager) {
            return null;
        }

        // 2. Guru pengampu mata pelajaran berkode TAHFIDZ pada rombel binaan -> dibatasi hanya rombel tempat ia mengajar TAHFIDZ
        if ($teacher) {
            $assignmentQuery = TeachingAssignment::where('teacher_id', $teacher->id)
                ->whereHas('subject', fn ($q) => $q->where('code', 'like', 'TAHFIDZ%'));

            if (! $user->hasRole('super_admin')) {
                $assignmentQuery->whereHas('schoolClass', function ($cq) use ($user) {
                    if (! empty($user->school_id)) {
                        $cq->where('school_id', $user->school_id);
                    } else {
                        $cq->whereNull('school_id');
                    }
                });
            }

            $tahfidzClassIds = $assignmentQuery
                ->pluck('class_id')
                ->filter()
                ->unique()
                ->values()
                ->all();

            if (! empty($tahfidzClassIds)) {
                if ($studentId !== null) {
                    $studentClassIds = $targetStudent->activeClasses->pluck('id')->filter()->all();
                    if (empty(array_intersect($studentClassIds, $tahfidzClassIds))) {
                        throw new HttpException(403, 'Akses ditolak: Siswa berada di luar kelas pengampuan Tahfidz Anda.');
                    }
                }

                return $tahfidzClassIds;
            }
        }

        throw new HttpException(403, 'Akses ditolak: Penilaian Tahfidz hanya dapat dikelola oleh Guru Khusus Tahfidz atau Administrator.');
    }

    /**
     * Daftar siswa program Tahfidz dalam cakupan Guru Khusus Tahfidz/admin beserta ringkasan profil.
     */
    public function listTahfidzStudentsForTeacher(User $user, array $filters = []): array
    {
        $allowedClassIds = $this->assertCanManageTahfidzAssessments($user);

        $query = Student::with(['activeClasses:id,name,program_type,school_id', 'programProfile'])
            ->where(function ($q) {
                $q->where('program_type', 'tahfidz')
                    ->orWhereHas('activeClasses', fn ($c) => $c->where('program_type', 'tahfidz'));
            })
            ->orderBy('full_name', 'asc');

        if ($allowedClassIds !== null) {
            $query->whereHas('activeClasses', fn ($c) => $c->whereIn('classes.id', $allowedClassIds));
        }

        if (! $user->hasRole('super_admin')) {
            if (! empty($user->school_id)) {
                $query->where('school_id', $user->school_id);
            } else {
                $query->whereNull('school_id');
            }
        }

        if (! empty($filters['q'])) {
            $op = DB::connection()->getDriverName() === 'pgsql' ? 'ilike' : 'like';
            $kw = '%'.trim((string) $filters['q']).'%';
            $query->where(function ($q) use ($op, $kw) {
                $q->where('full_name', $op, $kw)->orWhere('nis', $op, $kw);
            });
        }

        return $query->limit(200)->get()->map(function (Student $s) {
            $activeClass = $s->activeClasses->first();

            return [
                'id' => $s->id,
                'nis' => $s->nis,
                'nisn' => $s->nisn,
                'full_name' => $s->full_name,
                'class_id' => $activeClass?->id,
                'class_name' => $activeClass?->name ?? '-',
                'program_type' => $this->resolveEffectiveProgram($s),
                'profile' => $s->programProfile?->meta_data ?? [],
            ];
        })->values()->all();
    }

    /**
     * Daftar riwayat penilaian Tahfidz per surah untuk Guru Khusus Tahfidz/admin (Anti-IDOR).
     */
    public function listTahfidzRecordsForTeacher(User $user, array $filters = []): LengthAwarePaginator
    {
        $allowedClassIds = $this->assertCanManageTahfidzAssessments(
            $user,
            ! empty($filters['student_id']) ? (string) $filters['student_id'] : null
        );

        $query = TahfidzRecord::with(['student:id,full_name,nis,school_id', 'student.activeClasses:id,name', 'semester:id,name', 'grader:id,username', 'grader.teacher:id,user_id,full_name'])
            ->orderByDesc('assessed_at')
            ->orderByDesc('created_at');

        if ($allowedClassIds !== null) {
            $query->whereHas('student.activeClasses', fn ($c) => $c->whereIn('classes.id', $allowedClassIds));
        }

        if (! $user->hasRole('super_admin')) {
            if (! empty($user->school_id)) {
                $query->where('school_id', $user->school_id)
                    ->whereHas('student', fn ($sq) => $sq->where('school_id', $user->school_id));
            } else {
                $query->whereNull('school_id')
                    ->whereHas('student', fn ($sq) => $sq->whereNull('school_id'));
            }
        }

        if (! empty($filters['student_id'])) {
            $query->where('student_id', $filters['student_id']);
        }
        if (! empty($filters['semester_id'])) {
            $query->where('semester_id', $filters['semester_id']);
        }
        if (! empty($filters['juz_number'])) {
            $query->where('juz_number', (int) $filters['juz_number']);
        }
        if (! empty($filters['assessment_type']) && $filters['assessment_type'] !== 'all') {
            $query->where('assessment_type', $filters['assessment_type']);
        }
        if (! empty($filters['q'])) {
            $op = DB::connection()->getDriverName() === 'pgsql' ? 'ilike' : 'like';
            $kw = '%'.trim((string) $filters['q']).'%';
            $query->where(function ($q) use ($op, $kw) {
                $q->where('surah_name', $op, $kw)
                    ->orWhere('progress_note', $op, $kw)
                    ->orWhereHas('student', fn ($sq) => $sq->where('full_name', $op, $kw));
            });
        }

        $perPage = min(max((int) ($filters['per_page'] ?? 20), 1), 100);

        return $query->paginate($perPage);
    }

    /**
     * Pembina/Admin: Tambah penilaian Tahfidz per surah + sinkronkan ringkasan profil siswa.
     */
    public function createTahfidzRecord(User $user, array $data, ?Request $request = null): TahfidzRecord
    {
        $student = Student::with('activeClasses')->findOrFail($data['student_id']);
        $this->assertCanManageTahfidzAssessments($user, $student->id);

        if ($this->resolveEffectiveProgram($student) !== 'tahfidz') {
            throw new HttpException(422, 'Siswa sasaran tidak terdaftar pada program Tahfidz Al-Qur\'an.');
        }

        $semesterId = $data['semester_id']
            ?? Semester::where('is_active', true)->value('id')
            ?? Semester::orderByDesc('start_date')->value('id');

        $score = round((float) $data['score'], 2);
        $predicate = TahfidzRecord::resolvePredicate($score);

        $record = DB::transaction(function () use ($user, $student, $semesterId, $data, $score, $predicate) {
            $created = TahfidzRecord::create([
                'school_id' => $student->school_id ?? $user->school_id,
                'student_id' => $student->id,
                'semester_id' => $semesterId,
                'graded_by' => $user->id,
                'juz_number' => (int) $data['juz_number'],
                'surah_number' => isset($data['surah_number']) ? (int) $data['surah_number'] : null,
                'surah_name' => trim((string) $data['surah_name']),
                'ayah_range' => isset($data['ayah_range']) ? trim((string) $data['ayah_range']) : null,
                'assessment_type' => $data['assessment_type'],
                'score' => $score,
                'predicate' => $predicate,
                'progress_note' => $data['progress_note'] ?? null,
                'assessed_at' => $data['assessed_at'] ?? now()->toDateString(),
            ]);

            $this->syncStudentTahfidzProfileMeta($student, $user);

            return $created;
        });

        app(AuditLogService::class)->record(
            action: 'program.tahfidz.record.create',
            entity: 'TahfidzRecord',
            entityId: $record->id,
            newValues: $record->only(['student_id', 'juz_number', 'surah_name', 'assessment_type', 'score', 'predicate']),
            actor: $user,
            request: $request,
            isAuthoritative: true
        );

        return $record->load(['student:id,full_name,nis', 'semester:id,name', 'grader:id,username', 'grader.teacher:id,user_id,full_name']);
    }

    /**
     * Pembina/Admin: Perbarui penilaian Tahfidz per surah.
     */
    public function updateTahfidzRecord(User $user, string $id, array $data, ?Request $request = null): TahfidzRecord
    {
        $record = TahfidzRecord::with('student.activeClasses')->findOrFail($id);
        $this->assertRecordSchoolAccess($user, $record->school_id);
        if (! $record->student) {
            if (! $user->hasRole('super_admin')) {
                throw new HttpException(403, 'Akses ditolak: Data siswa pada penilaian Tahfidz tidak tersedia.');
            }
        } else {
            $this->assertCanManageTahfidzAssessments($user, $record->student_id);
        }

        $oldValues = $record->only(['juz_number', 'surah_name', 'assessment_type', 'score', 'predicate', 'progress_note', 'assessed_at']);

        DB::transaction(function () use ($record, $data, $user) {
            if (array_key_exists('score', $data)) {
                $data['score'] = round((float) $data['score'], 2);
                $data['predicate'] = TahfidzRecord::resolvePredicate($data['score']);
            }
            if (array_key_exists('surah_name', $data)) {
                $data['surah_name'] = trim((string) $data['surah_name']);
            }

            $record->update($data);
            if ($record->student) {
                $this->syncStudentTahfidzProfileMeta($record->student, $user);
            }
        });

        app(AuditLogService::class)->record(
            action: 'program.tahfidz.record.update',
            entity: 'TahfidzRecord',
            entityId: $record->id,
            oldValues: $oldValues,
            newValues: $record->only(['juz_number', 'surah_name', 'assessment_type', 'score', 'predicate', 'progress_note', 'assessed_at']),
            actor: $user,
            request: $request,
            isAuthoritative: true
        );

        return $record->fresh(['student:id,full_name,nis', 'semester:id,name', 'grader:id,username', 'grader.teacher:id,user_id,full_name']);
    }

    /**
     * Pembina/Admin: Hapus penilaian Tahfidz per surah (Soft Delete).
     */
    public function deleteTahfidzRecord(User $user, string $id, ?Request $request = null): bool
    {
        $record = TahfidzRecord::with('student')->findOrFail($id);
        $this->assertRecordSchoolAccess($user, $record->school_id);
        if (! $record->student) {
            if (! $user->hasRole('super_admin')) {
                throw new HttpException(403, 'Akses ditolak: Data siswa pada penilaian Tahfidz tidak tersedia.');
            }
        } else {
            $this->assertCanManageTahfidzAssessments($user, $record->student_id);
        }

        $oldValues = $record->only(['id', 'student_id', 'surah_name', 'score']);

        DB::transaction(function () use ($record, $user) {
            $student = $record->student;
            $record->delete();
            if ($student) {
                $this->syncStudentTahfidzProfileMeta($student, $user);
            }
        });

        app(AuditLogService::class)->record(
            action: 'program.tahfidz.record.delete',
            entity: 'TahfidzRecord',
            entityId: $id,
            oldValues: $oldValues,
            actor: $user,
            request: $request,
            isAuthoritative: true
        );

        return true;
    }

    /**
     * Pembina/Admin: Atur target juz semester dan catatan umum progres hafalan siswa Tahfidz.
     */
    public function upsertTahfidzProfile(User $user, string $studentId, array $data, ?Request $request = null): array
    {
        $user->loadMissing('teacher');

        $result = DB::transaction(function () use ($user, $studentId, $data) {
            $student = Student::where('id', $studentId)->lockForUpdate()->first();
            if (! $student) {
                throw new HttpException(404, 'Data siswa sasaran tidak ditemukan.');
            }
            $student->load('activeClasses');

            $this->assertCanManageTahfidzAssessments($user, $student->id);

            if ($this->resolveEffectiveProgram($student) !== 'tahfidz') {
                throw new HttpException(422, 'Siswa sasaran tidak terdaftar pada program Tahfidz Al-Qur\'an.');
            }

            $profile = StudentProgramProfile::where('student_id', $student->id)
                ->lockForUpdate()
                ->first();
            if ($profile && ! empty($profile->program_type) && (string) $profile->program_type !== 'tahfidz') {
                throw new HttpException(422, 'Pembaruan ditolak: Profil program siswa tidak sesuai dengan program Tahfidz.');
            }
            if (! $profile) {
                $profile = new StudentProgramProfile(['student_id' => $student->id]);
            }

            $oldMeta = is_array($profile->meta_data) ? $profile->meta_data : [];
            $profile->program_type = 'tahfidz';

            $meta = $oldMeta;
            $meta['target_juz'] = (float) $data['target_juz'];
            if (array_key_exists('current_juz', $data) && $data['current_juz'] !== null) {
                $meta['current_juz'] = (float) $data['current_juz'];
            }
            if (array_key_exists('current_surah', $data) && $data['current_surah'] !== null) {
                $meta['current_surah'] = trim((string) $data['current_surah']);
            }
            if (array_key_exists('last_tasmi_grade', $data) && $data['last_tasmi_grade'] !== null) {
                $meta['last_tasmi_grade'] = trim((string) $data['last_tasmi_grade']);
            }
            if (array_key_exists('progress_summary', $data)) {
                $meta['progress_summary'] = $data['progress_summary'];
            }
            $meta['tasmi_evaluator'] = $meta['tasmi_evaluator'] ?? ($user->teacher?->full_name ?? $user->username);
            $profile->meta_data = $meta;
            $profile->save();

            return [
                'profile_id' => $profile->id,
                'old_meta' => $oldMeta,
                'meta' => $meta,
            ];
        });

        app(AuditLogService::class)->record(
            action: 'program.tahfidz.profile.upsert',
            entity: 'StudentProgramProfile',
            entityId: $result['profile_id'],
            oldValues: $result['old_meta'],
            newValues: $result['meta'],
            actor: $user,
            request: $request,
            isAuthoritative: true
        );

        return $result['meta'];
    }

    /**
     * Sinkronkan ringkasan meta_data Tahfidz dari riwayat penilaian surah terbaru tanpa menghapus mutaba'ah & target_juz.
     */
    protected function syncStudentTahfidzProfileMeta(Student $student, ?User $fallbackUser = null): void
    {
        Student::where('id', $student->id)->lockForUpdate()->first();

        $profile = StudentProgramProfile::where('student_id', $student->id)
            ->lockForUpdate()
            ->first();
        if (! $profile) {
            $profile = new StudentProgramProfile([
                'student_id' => $student->id,
                'program_type' => 'tahfidz',
            ]);
        } elseif (empty($profile->program_type)) {
            $profile->program_type = 'tahfidz';
        }
        $meta = is_array($profile->meta_data) ? $profile->meta_data : [];

        $latestRecord = TahfidzRecord::with(['grader.teacher'])
            ->where('student_id', $student->id)
            ->orderByDesc('assessed_at')
            ->orderByDesc('created_at')
            ->first();

        if (! $latestRecord) {
            $profile->meta_data = $meta;
            $profile->save();

            return;
        }

        $latestTasmi = TahfidzRecord::with(['grader.teacher'])
            ->where('student_id', $student->id)
            ->where('assessment_type', 'tasmi')
            ->orderByDesc('assessed_at')
            ->orderByDesc('created_at')
            ->first();

        $maxJuz = (int) TahfidzRecord::where('student_id', $student->id)->max('juz_number');
        $meta['current_juz'] = max((float) ($meta['current_juz'] ?? 0), (float) $maxJuz);
        $meta['target_juz'] = $meta['target_juz'] ?? 5;
        $meta['current_surah'] = $latestRecord->surah_name;
        $gradeSource = $latestTasmi ?? $latestRecord;
        $fallbackUser?->loadMissing('teacher');
        $meta['last_tasmi_grade'] = $gradeSource->predicate;
        $meta['last_tasmi_date'] = $gradeSource->assessed_at?->format('Y-m-d');
        $meta['tasmi_evaluator'] = $gradeSource->grader?->teacher?->full_name
            ?? $gradeSource->grader?->username
            ?? $fallbackUser?->teacher?->full_name
            ?? $fallbackUser?->username
            ?? ($meta['tasmi_evaluator'] ?? null);

        $profile->meta_data = $meta;
        $profile->save();
    }

    /**
     * Ringkasan & riwayat nilai Tahfidz per surah untuk Portal Siswa maupun Portal Orang Tua.
     */
    public function getTahfidzOverviewForStudent(Student $student, array $filters = [], bool $enforceProgram = true): array
    {
        if ($enforceProgram) {
            $this->ensureStudentInProgram($student, 'tahfidz');
        }

        $student->loadMissing('programProfile');
        $profileMeta = $student->programProfile?->meta_data ?? [];

        $query = TahfidzRecord::with(['semester:id,name', 'grader:id,username', 'grader.teacher:id,user_id,full_name'])
            ->where('student_id', $student->id)
            ->orderByDesc('assessed_at')
            ->orderByDesc('created_at');

        if (! empty($filters['semester_id'])) {
            $query->where('semester_id', $filters['semester_id']);
        }
        if (! empty($filters['juz_number'])) {
            $query->where('juz_number', (int) $filters['juz_number']);
        }

        $records = $query->limit(100)->get();
        $distinctSurahs = $records->map(fn ($r) => mb_strtolower(trim($r->surah_name)))->unique()->count();
        $avgScore = $records->isNotEmpty() ? round((float) $records->avg('score'), 2) : null;

        return [
            'program_type' => $this->resolveEffectiveProgram($student),
            'profile' => $profileMeta,
            'stats' => [
                'current_juz' => (float) ($profileMeta['current_juz'] ?? 0),
                'target_juz' => (float) ($profileMeta['target_juz'] ?? 0),
                'average_score' => $avgScore,
                'total_records' => $records->count(),
                'distinct_surahs' => $distinctSurahs,
            ],
            'records' => $records->map(fn (TahfidzRecord $r) => [
                'id' => $r->id,
                'semester_id' => $r->semester_id,
                'semester_name' => $r->semester?->name,
                'juz_number' => $r->juz_number,
                'surah_number' => $r->surah_number,
                'surah_name' => $r->surah_name,
                'ayah_range' => $r->ayah_range,
                'assessment_type' => $r->assessment_type,
                'score' => $r->score,
                'predicate' => $r->predicate,
                'progress_note' => $r->progress_note,
                'assessed_at' => $r->assessed_at?->format('Y-m-d'),
                'grader_name' => $r->grader?->teacher?->full_name ?? $r->grader?->username ?? '-',
            ])->values()->all(),
        ];
    }

    /**
     * Kompilasi snapshot Tahfidz per surah untuk E-Rapor Semester (`ReportCardService`).
     * Aturan: Semua surah semester berjalan masuk; bila 1 surah dinilai >1x, prioritaskan Tasmi' terbaru lalu setoran terbaru.
     */
    public function compileSemesterTahfidzSnapshot(Student $student, Semester $semester): ?array
    {
        if (! Schema::hasTable('tahfidz_records')) {
            return null;
        }

        $records = TahfidzRecord::with(['grader:id,username', 'grader.teacher:id,user_id,full_name'])
            ->where('student_id', $student->id)
            ->where(function ($q) use ($semester) {
                $q->where('semester_id', $semester->id);
                if ($semester->start_date && $semester->end_date) {
                    $q->orWhere(function ($sub) use ($semester) {
                        $sub->whereNull('semester_id')
                            ->whereBetween('assessed_at', [$semester->start_date, $semester->end_date]);
                    });
                }
            })
            ->orderByDesc('assessed_at')
            ->orderByDesc('created_at')
            ->get();

        $isTahfidzStudent = $this->resolveEffectiveProgram($student) === 'tahfidz';
        $student->loadMissing('programProfile');
        $meta = $student->programProfile?->meta_data ?? [];

        return $this->buildTahfidzSnapshot($records, $isTahfidzStudent, $meta);
    }

    /**
     * Versi batch untuk generate rapor satu kelas.
     *
     * Sebelumnya snapshot Tahfidz dikompilasi per siswa sehingga menambah
     * 4-5 query per siswa (N+1). Metode ini mengambil seluruh catatan dalam
     * satu query, lalu memetakan hasilnya per student_id.
     *
     * @return array<string, array|null> [student_id => snapshot]
     */
    public function compileSemesterTahfidzSnapshots($students, Semester $semester): array
    {
        $students = collect($students);

        if ($students->isEmpty() || ! Schema::hasTable('tahfidz_records')) {
            return [];
        }

        $studentIds = $students->pluck('id')->all();

        $recordsByStudent = TahfidzRecord::with(['grader:id,username', 'grader.teacher:id,user_id,full_name'])
            ->whereIn('student_id', $studentIds)
            ->where(function ($q) use ($semester) {
                $q->where('semester_id', $semester->id);
                if ($semester->start_date && $semester->end_date) {
                    $q->orWhere(function ($sub) use ($semester) {
                        $sub->whereNull('semester_id')
                            ->whereBetween('assessed_at', [$semester->start_date, $semester->end_date]);
                    });
                }
            })
            ->orderByDesc('assessed_at')
            ->orderByDesc('created_at')
            ->get()
            ->groupBy('student_id');

        $profiles = StudentProgramProfile::whereIn('student_id', $studentIds)
            ->get()
            ->keyBy('student_id');

        $snapshots = [];
        foreach ($students as $student) {
            $snapshots[$student->id] = $this->buildTahfidzSnapshot(
                $recordsByStudent->get($student->id, collect()),
                $this->resolveEffectiveProgram($student) === 'tahfidz',
                $profiles->get($student->id)?->meta_data ?? []
            );
        }

        return $snapshots;
    }

    /**
     * Penyusun snapshot dari data yang sudah dimuat (dipakai versi tunggal & batch).
     */
    protected function buildTahfidzSnapshot($records, bool $isTahfidzStudent, array $meta): ?array
    {
        if (! $isTahfidzStudent && $records->isEmpty()) {
            return null;
        }

        // Seleksi per surah: prioritaskan penilaian 'tasmi' terbaru, fallback ke penilaian terbaru
        $perSurah = $records
            ->groupBy(fn (TahfidzRecord $r) => mb_strtolower(trim($r->surah_name)))
            ->map(function ($group) {
                /** @var TahfidzRecord $selected */
                $selected = $group->firstWhere('assessment_type', 'tasmi') ?? $group->first();

                return [
                    'id' => $selected->id,
                    'juz_number' => $selected->juz_number,
                    'surah_number' => $selected->surah_number,
                    'surah_name' => $selected->surah_name,
                    'ayah_range' => $selected->ayah_range,
                    'assessment_type' => $selected->assessment_type,
                    'score' => (float) $selected->score,
                    'predicate' => $selected->predicate,
                    'progress_note' => $selected->progress_note,
                    'assessed_at' => $selected->assessed_at?->format('Y-m-d'),
                    'grader_name' => $selected->grader?->teacher?->full_name ?? $selected->grader?->username ?? '-',
                ];
            })
            ->sortBy([
                ['juz_number', 'asc'],
                ['surah_number', 'asc'],
                ['surah_name', 'asc'],
            ])
            ->values()
            ->all();

        $avgScore = count($perSurah) > 0
            ? round(collect($perSurah)->avg('score'), 2)
            : null;

        return [
            'target_juz' => (float) ($meta['target_juz'] ?? 0),
            'current_juz' => (float) ($meta['current_juz'] ?? 0),
            'last_tasmi_grade' => $meta['last_tasmi_grade'] ?? null,
            'tasmi_evaluator' => $meta['tasmi_evaluator'] ?? null,
            'progress_note' => $meta['progress_summary']
                ?? ($records->first()?->progress_note ?: 'Menunjukkan progres hafalan dan adab halaqah yang baik.'),
            'average_score' => $avgScore,
            'total_surahs' => count($perSurah),
            'surahs' => $perSurah,
        ];
    }
}
