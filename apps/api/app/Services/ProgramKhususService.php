<?php

namespace App\Services;

use App\Models\File;
use App\Models\ProgramMaterial;
use App\Models\ProgramTarget;
use App\Models\ProgramTask;
use App\Models\ProgramTaskSubmission;
use App\Models\SchoolClass;
use App\Models\Student;
use App\Models\StudentProgramProfile;
use App\Models\Teacher;
use App\Models\TeachingAssignment;
use App\Models\User;
use Illuminate\Contracts\Pagination\LengthAwarePaginator;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cache;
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

        // P1-28: Isolasi school_id untuk non-super_admin terhadap kelas & siswa sasaran
        if ($classId !== null) {
            $targetClass = SchoolClass::find($classId);
            if ($targetClass && ! $user->hasRole('super_admin') && ! empty($user->school_id) && ! empty($targetClass->school_id) && (string) $targetClass->school_id !== (string) $user->school_id) {
                throw new HttpException(403, 'Akses ditolak: Kelas sasaran berada di luar sekolah penugasan Anda.');
            }
        }

        if ($studentId !== null) {
            $targetStudent = Student::with('activeClasses')->find($studentId);
            if (! $targetStudent) {
                throw new HttpException(404, 'Data siswa sasaran tidak ditemukan.');
            }
            if (! $user->hasRole('super_admin') && ! empty($user->school_id) && ! empty($targetStudent->school_id) && (string) $targetStudent->school_id !== (string) $user->school_id) {
                throw new HttpException(403, 'Akses ditolak: Siswa sasaran berada di luar sekolah penugasan Anda.');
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

        if (! empty($user->school_id)) {
            $query->where(function ($q) use ($user) {
                $q->whereNull('school_id')->orWhere('school_id', $user->school_id);
            });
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
        if (! empty($user->school_id) && ! empty($recordSchoolId) && (string) $recordSchoolId !== (string) $user->school_id) {
            throw new HttpException(403, 'Akses ditolak: Data program berada di luar sekolah penugasan Anda.');
        }
    }

    protected function assertTeacherFileAccess(User $user, ?string $fileId): void
    {
        if (empty($fileId)) {
            return;
        }
        $file = File::find($fileId);
        if (! $file) {
            throw new HttpException(422, 'Berkas lampiran tidak ditemukan.');
        }
        $this->assertRecordSchoolAccess($user, $file->school_id);
        if ($user->hasRole(['super_admin', 'admin', 'admin_tu']) || $user->can('program.manage')) {
            return;
        }
        $teacherId = $user->teacher?->id;
        $ownsFile = (string) $file->owner_id === (string) $user->id
            || ($teacherId !== null && (string) $file->owner_id === (string) $teacherId);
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

        if (! empty($user->school_id)) {
            $query->where(function ($q) use ($user) {
                $q->whereNull('school_id')->orWhere('school_id', $user->school_id);
            });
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

        if (! empty($user->school_id)) {
            $query->where(function ($q) use ($user) {
                $q->whereNull('school_id')->orWhere('school_id', $user->school_id);
            });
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
     * Guru/Admin: Simpan atau perbarui rapor program khusus siswa (Tahfidz / Inklusi).
     */
    public function upsertStudentProgramReport(User $user, string $studentId, array $data, ?Request $request = null): StudentProgramProfile
    {
        $student = Student::with(['classes', 'programProfile'])->findOrFail($studentId);
        $this->assertRecordSchoolAccess($user, $student->school_id);

        $programType = $data['program_type'];
        $reportKind = $data['report_kind'];

        if ($programType === 'tahfidz' && ! in_array($reportKind, ['monthly', 'semester'], true)) {
            throw new HttpException(422, 'Program Tahfidz hanya mendukung rapor bulanan (monthly) atau akhir semester (semester).');
        }

        if ($programType === 'inklusi' && $reportKind !== 'special') {
            throw new HttpException(422, 'Program Inklusi hanya mendukung rapor khusus (special).');
        }

        $this->ensureUserCanManageProgram($user, $programType, null, $student->id);

        $profile = StudentProgramProfile::firstOrNew(['student_id' => $student->id]);
        $oldMeta = is_array($profile->meta_data) ? $profile->meta_data : [];
        $meta = $oldMeta;

        $bucketKey = match ($reportKind) {
            'monthly' => 'monthly_reports',
            'semester' => 'semester_reports',
            default => 'special_reports',
        };

        $existingList = is_array($meta[$bucketKey] ?? null) ? $meta[$bucketKey] : [];
        $period = trim((string) $data['period']);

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

        $profile->program_type = $programType;
        $profile->meta_data = $meta;
        $profile->save();

        app(AuditLogService::class)->record(
            action: 'program.report.upsert',
            entity: 'student_program_profiles',
            entityId: $profile->id,
            oldValues: [$bucketKey => $oldMeta[$bucketKey] ?? []],
            newValues: ['student_id' => $student->id, 'program_type' => $programType, $bucketKey => $entry],
            actor: $user,
            request: $request,
            isAuthoritative: true
        );

        return $profile->fresh();
    }
}
