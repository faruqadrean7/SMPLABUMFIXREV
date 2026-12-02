<?php

namespace App\Services;

use App\Models\AuditLog;
use App\Models\File;
use App\Models\GradeLevel;
use App\Models\Subject;
use App\Models\TeachingMaterial;
use App\Models\User;
use App\Services\Storage\FileStorageService;
use App\Support\PaginationHelper;
use Illuminate\Contracts\Pagination\LengthAwarePaginator;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Symfony\Component\HttpKernel\Exception\HttpException;

class TeachingMaterialService
{
    /**
     * BE-ACD-06: Mengambil daftar perangkat ajar dengan filter, paginasi, & scope civitas/sekolah.
     */
    public function listTeachingMaterials(array $filters, Request $request): LengthAwarePaginator
    {
        /** @var User|null $currentUser */
        $currentUser = $request->user();
        $this->authorizeCivitasRead($currentUser);

        $query = TeachingMaterial::with(['gradeLevel', 'subject', 'uploader:id,username,school_id', 'file', 'versions.file'])
            ->whereNull('parent_id') // Hanya tampilkan berkas utama/induk di daftar direktori
            ->orderBy('created_at', 'desc');

        if (! $currentUser->hasRole('super_admin')) {
            if (! empty($currentUser->school_id)) {
                $schoolId = $currentUser->school_id;
                $query->whereHas('uploader', fn ($q) => $q->where('school_id', $schoolId));
            } else {
                $query->whereHas('uploader', fn ($q) => $q->whereNull('school_id'));
            }
        }

        if (! empty($filters['search'])) {
            $search = $filters['search'];
            $query->where(function ($q) use ($search) {
                $q->where('title', 'like', "%{$search}%")
                    ->orWhere('description', 'like', "%{$search}%");
            });
        }

        if (! empty($filters['material_type'])) {
            $query->where('material_type', $filters['material_type']);
        }

        if (! empty($filters['grade_level_id'])) {
            $query->where('grade_level_id', $filters['grade_level_id']);
        }

        if (! empty($filters['subject_id'])) {
            $query->where('subject_id', $filters['subject_id']);
        }

        if (! empty($filters['uploaded_by'])) {
            $query->where('uploaded_by', $filters['uploaded_by']);
        }

        $perPage = PaginationHelper::clamp($filters['per_page'] ?? null, 15);

        return $query->paginate($perPage);
    }

    /**
     * BE-ACD-06: Mengunggah perangkat ajar baru (P0-09: hanya guru/admin akademik berwenang).
     */
    public function createTeachingMaterial(array $data, Request $request): TeachingMaterial
    {
        /** @var User|null $currentUser */
        $currentUser = $request->user();
        $this->authorizeManageOrTeach($currentUser);

        if (! $currentUser->hasRole('super_admin')) {
            if (! empty($data['subject_id'])) {
                $subject = Subject::findOrFail($data['subject_id']);
                if (! empty($subject->school_id) && (string) $currentUser->school_id !== (string) $subject->school_id) {
                    throw new HttpException(403, 'Akses ditolak: Mata pelajaran berada di luar sekolah penugasan Anda.');
                }
            }
            if (! empty($data['grade_level_id'])) {
                $gradeLevel = GradeLevel::findOrFail($data['grade_level_id']);
                if (! empty($gradeLevel->school_id) && (string) $currentUser->school_id !== (string) $gradeLevel->school_id) {
                    throw new HttpException(403, 'Akses ditolak: Tingkat kelas berada di luar sekolah penugasan Anda.');
                }
            }
        }

        $fileId = $data['file_id'] ?? null;

        if ($request->hasFile('file')) {
            $uploaded = $request->file('file');
            $storagePath = $uploaded->store("teaching-materials/{$currentUser->id}", 'local');
            $checksum = hash_file('sha256', $uploaded->getRealPath());

            // P0-09: Selaraskan disk penyimpanan ('local') dengan visibility ('privat')
            $fileRecord = File::create([
                'school_id' => $currentUser->school_id ?? null,
                'owner_id' => $currentUser->id,
                'owner_type' => 'User',
                'bucket' => 'teaching-materials',
                'object_key' => $storagePath,
                'mime_type' => $uploaded->getMimeType() ?: 'application/octet-stream',
                'size_bytes' => $uploaded->getSize(),
                'visibility' => 'privat',
                'checksum' => $checksum,
            ]);

            $fileId = $fileRecord->id;
        } elseif ($fileId) {
            $this->authorizeFileAttachmentOwnership($fileId, $currentUser);
        }

        if (! $fileId) {
            throw new HttpException(422, 'Berkas perangkat ajar wajib diunggah.');
        }

        return DB::transaction(function () use ($data, $currentUser, $fileId, $request) {
            $version = (int) ($data['version'] ?? 1);

            $material = TeachingMaterial::create([
                'title' => trim($data['title']),
                'description' => isset($data['description']) ? trim($data['description']) : null,
                'material_type' => $data['material_type'],
                'grade_level_id' => $data['grade_level_id'] ?? null,
                'subject_id' => $data['subject_id'] ?? null,
                'uploaded_by' => $currentUser->id,
                'file_id' => $fileId,
                'version' => $version,
            ]);

            $this->logAudit(
                $currentUser->id,
                'teaching_material.created',
                'TeachingMaterial',
                $material->id,
                null,
                $material->toArray(),
                $request
            );

            return $material->load(['gradeLevel', 'subject', 'uploader', 'file']);
        });
    }

    /**
     * BE-ACD-06: Mengambil detail perangkat ajar beserta versi riwayatnya (scoped civitas/sekolah).
     */
    public function getTeachingMaterialDetail(string $id, ?Request $request = null): TeachingMaterial
    {
        $currentUser = $request?->user();
        if ($request !== null) {
            $this->authorizeCivitasRead($currentUser);
        }

        $material = TeachingMaterial::with([
            'gradeLevel:id,name,sort_order,school_id',
            'subject:id,code,name,school_id',
            'uploader:id,username,school_id',
            'file',
            'parent.uploader:id,username,school_id',
            'versions.file',
            'versions.uploader:id,username,school_id',
        ])->findOrFail($id);

        $this->assertMaterialSameSchool($currentUser, $material);

        return $material;
    }

    /**
     * BE-ACD-06: Mengunggah versi baru (revisi) dari perangkat ajar (P0-09: hanya pemilik atau admin).
     */
    public function createVersion(string $id, array $data, Request $request): TeachingMaterial
    {
        /** @var User|null $currentUser */
        $currentUser = $request->user();
        $this->authorizeManageOrTeach($currentUser);

        $original = TeachingMaterial::with([
            'gradeLevel:id,school_id',
            'subject:id,school_id',
            'uploader:id,school_id',
            'file:id,school_id',
            'parent.uploader:id,school_id',
        ])->findOrFail($id);

        $this->assertMaterialSameSchool($currentUser, $original);

        $rootParent = $original->parent_id !== null ? $original->parent : $original;
        if ($rootParent) {
            $this->assertMaterialSameSchool($currentUser, $rootParent);
        }

        if (! $this->isAcademicAdmin($currentUser) && $rootParent->uploaded_by !== $currentUser->id) {
            throw new HttpException(403, 'Anda hanya dapat mengunggah revisi untuk perangkat ajar milik Anda sendiri.');
        }

        $fileId = $data['file_id'] ?? null;

        if ($request->hasFile('file')) {
            $uploaded = $request->file('file');
            $storagePath = $uploaded->store("teaching-materials/{$currentUser->id}", 'local');
            $checksum = hash_file('sha256', $uploaded->getRealPath());

            // P0-09: Selaraskan disk penyimpanan ('local') dengan visibility ('privat')
            $fileRecord = File::create([
                'school_id' => $currentUser->school_id ?? null,
                'owner_id' => $currentUser->id,
                'owner_type' => 'User',
                'bucket' => 'teaching-materials',
                'object_key' => $storagePath,
                'mime_type' => $uploaded->getMimeType() ?: 'application/octet-stream',
                'size_bytes' => $uploaded->getSize(),
                'visibility' => 'privat',
                'checksum' => $checksum,
            ]);

            $fileId = $fileRecord->id;
        } elseif ($fileId) {
            $this->authorizeFileAttachmentOwnership($fileId, $currentUser);
        }

        if (! $fileId) {
            throw new HttpException(422, 'Berkas revisi perangkat ajar wajib diunggah.');
        }

        return DB::transaction(function () use ($rootParent, $data, $currentUser, $fileId, $request) {
            $maxVersion = TeachingMaterial::where('id', $rootParent->id)
                ->orWhere('parent_id', $rootParent->id)
                ->max('version');

            $nextVersion = isset($data['version']) ? (int) $data['version'] : ($maxVersion + 1);

            $newVersion = TeachingMaterial::create([
                'title' => ! empty($data['title']) ? trim($data['title']) : $rootParent->title,
                'description' => isset($data['description']) ? trim($data['description']) : $rootParent->description,
                'material_type' => $rootParent->material_type,
                'grade_level_id' => $rootParent->grade_level_id,
                'subject_id' => $rootParent->subject_id,
                'uploaded_by' => $currentUser->id,
                'file_id' => $fileId,
                'version' => $nextVersion,
                'parent_id' => $rootParent->id,
            ]);

            $this->logAudit(
                $currentUser->id,
                'teaching_material.version_created',
                'TeachingMaterial',
                $newVersion->id,
                null,
                $newVersion->toArray(),
                $request
            );

            return $newVersion->load(['gradeLevel', 'subject', 'uploader', 'file', 'parent']);
        });
    }

    /**
     * BE-ACD-06: Menghapus perangkat ajar.
     */
    public function deleteTeachingMaterial(string $id, Request $request): bool
    {
        /** @var User|null $currentUser */
        $currentUser = $request->user();
        $this->authorizeManageOrTeach($currentUser);

        $material = TeachingMaterial::with([
            'gradeLevel:id,school_id',
            'subject:id,school_id',
            'uploader:id,school_id',
            'file:id,school_id',
            'parent.uploader:id,school_id',
        ])->findOrFail($id);

        $this->assertMaterialSameSchool($currentUser, $material);

        // Otorisasi: hanya pemilik (uploader) atau admin pada sekolah yang sama yang berhak menghapus
        if (! $this->isAcademicAdmin($currentUser) && $material->uploaded_by !== $currentUser->id) {
            throw new HttpException(403, 'Anda tidak memiliki hak akses untuk menghapus perangkat ajar ini.');
        }

        return DB::transaction(function () use ($material, $currentUser, $request) {
            $oldData = $material->toArray();

            $material->delete();

            $this->logAudit(
                $currentUser->id,
                'teaching_material.deleted',
                'TeachingMaterial',
                $material->id,
                $oldData,
                null,
                $request
            );

            return true;
        });
    }

    /**
     * P0-09: Memastikan hanya guru atau administrator akademik yang dapat mengunggah/mengubah perangkat ajar.
     */
    protected function authorizeManageOrTeach(?User $user): void
    {
        if (! $user) {
            throw new HttpException(401, 'Unauthenticated');
        }

        if ($this->isAcademicAdmin($user)) {
            return;
        }

        $isTeacher = $user->teacher()->exists()
            || $user->hasRole('teacher')
            || $user->hasRole('guru')
            || $user->hasRole('homeroom')
            || $user->hasRole('wali_kelas')
            || $user->hasPermission('academic.journal.write')
            || $user->hasPermission('academic.assignment.manage')
            || $user->hasPermission('academic.material.manage');

        if (! $isTeacher) {
            throw new HttpException(403, 'Akses ditolak: Hanya guru atau administrator akademik yang berwenang mengelola perangkat ajar.');
        }
    }

    /**
     * Cek apakah pengguna adalah administrator akademik.
     */
    protected function isAcademicAdmin(User $user): bool
    {
        return $user->hasRole('super_admin')
            || $user->hasRole('admin_tu')
            || $user->hasRole('principal')
            || $user->hasRole('curriculum')
            || $user->hasPermission('academic.schedule.manage')
            || $user->roles()->where('code', 'like', 'admin%')->exists();
    }

    /**
     * P0-09: Memastikan hanya civitas sekolah aktif (bukan tamu/eksternal) yang dapat membaca daftar/detail perangkat ajar.
     */
    protected function authorizeCivitasRead(?User $user): void
    {
        if (! $user) {
            throw new HttpException(401, 'Unauthenticated');
        }

        if ($this->isAcademicAdmin($user)) {
            return;
        }

        $isCivitas = $user->teacher()->exists()
            || $user->student()->exists()
            || $user->guardian()->exists()
            || $user->hasRole(['teacher', 'guru', 'homeroom', 'wali_kelas', 'student', 'siswa', 'guardian', 'ortu', 'counselor', 'guru_bk'])
            || $user->hasPermission('academic.journal.write')
            || $user->hasPermission('academic.assignment.manage')
            || $user->hasPermission('academic.material.manage');

        if (! $isCivitas) {
            throw new HttpException(403, 'Akses ditolak: Anda tidak berwenang mengakses direktori perangkat ajar.');
        }
    }

    protected function assertMaterialSameSchool(?User $user, TeachingMaterial $material): void
    {
        if (! $user || $user->hasRole('super_admin')) {
            return;
        }

        $material->loadMissing([
            'uploader:id,school_id',
            'subject:id,school_id',
            'gradeLevel:id,school_id',
            'file:id,school_id',
            'parent.uploader:id,school_id',
        ]);

        $schoolIds = array_values(array_unique(array_filter([
            $material->uploader?->school_id,
            $material->subject?->school_id,
            $material->gradeLevel?->school_id,
            $material->file?->school_id,
            $material->parent?->uploader?->school_id,
        ], fn ($v) => ! empty($v))));

        if (count($schoolIds) > 1) {
            throw new HttpException(403, 'Akses ditolak: Relasi sekolah pada perangkat ajar tidak konsisten.');
        }

        if (! empty($schoolIds) && (string) $user->school_id !== (string) $schoolIds[0]) {
            throw new HttpException(403, 'Akses ditolak: Perangkat ajar berada di luar sekolah Anda.');
        }
    }

    /**
     * P0-09: Cegah IDOR penyematan file_id privat milik pengguna lain atau lintas sekolah pada perangkat ajar.
     */
    protected function authorizeFileAttachmentOwnership(string $fileId, User $user): void
    {
        $file = File::findOrFail($fileId);
        if (empty($file->object_key)) {
            throw new HttpException(404, 'Berkas tidak ditemukan atau tidak tersedia.');
        }

        if (app(FileStorageService::class)->isSensitiveDomainFile($file)) {
            throw new HttpException(403, 'Akses ditolak: Berkas modul sensitif tidak dapat ditautkan melalui jalur ini.');
        }

        if (! $user->hasRole('super_admin') && ! empty($file->school_id) && (string) $file->school_id !== (string) $user->school_id) {
            throw new HttpException(403, 'Akses ditolak: Berkas berada di luar sekolah penugasan Anda.');
        }

        if ($this->isAcademicAdmin($user)) {
            return;
        }

        if (empty($file->owner_id) || (string) $file->owner_id !== (string) $user->id) {
            throw new HttpException(403, 'Akses ditolak: Anda tidak berwenang melampirkan berkas milik pengguna lain.');
        }
    }

    /**
     * Catat log audit keamanan.
     */
    protected function logAudit(
        ?string $actorId,
        string $action,
        string $entity,
        ?string $entityId,
        ?array $oldValue,
        ?array $newValue,
        Request $request
    ): void {
        try {
            AuditLog::create([
                'actor_id' => $actorId,
                'action' => $action,
                'entity' => $entity,
                'entity_id' => $entityId,
                'old_value' => $oldValue,
                'new_value' => $newValue,
                'ip' => $request->ip(),
                'user_agent' => $request->userAgent(),
            ]);
        } catch (\Throwable $e) {
            report($e);
        }
    }
}
