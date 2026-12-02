<?php

namespace App\Services;

use App\Models\AuditLog;
use App\Models\Download;
use App\Models\User;
use App\Services\Storage\FileStorageService;
use App\Support\PaginationHelper;
use Illuminate\Contracts\Pagination\LengthAwarePaginator;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Symfony\Component\HttpKernel\Exception\HttpException;

class DownloadService
{
    protected FileStorageService $fileStorageService;

    public function __construct(?FileStorageService $fileStorageService = null)
    {
        $this->fileStorageService = $fileStorageService ?? app(FileStorageService::class);
    }

    /**
     * BE-CMS-06: List downloads with category, visibility, and search filters.
     */
    public function listDownloads(Request $request, bool $isPublic = false): LengthAwarePaginator|Collection
    {
        $query = Download::with('file');

        if ($isPublic) {
            $query->publicView()
                ->whereHas('file', fn ($q) => $q->whereIn('visibility', ['publik', 'public']));
        } elseif ($visibility = $request->query('visibility')) {
            $query->where('visibility', $visibility);
        }

        if ($category = $request->query('category')) {
            $query->where('category', $category);
        }

        if ($search = $request->query('search')) {
            $query->where('title', 'like', "%{$search}%");
        }

        $user = $request->user();
        if (! $isPublic && $user && ! $user->hasRole('super_admin')) {
            if (! empty($user->school_id)) {
                $query->where(function ($q) use ($user) {
                    $q->whereNull('school_id')->orWhere('school_id', $user->school_id);
                });
            } else {
                $query->whereNull('school_id');
            }
        }

        if ($schoolId = $request->query('school_id')) {
            $query->where('school_id', $schoolId);
        }

        $query->orderBy('created_at', 'desc');

        if ($request->query('all') === 'true' || $request->query('paginate') === 'false') {
            return $query->get();
        }

        $perPage = PaginationHelper::clamp($request->query('per_page'), 15);

        return $query->paginate($perPage);
    }

    /**
     * BE-CMS-06: Get single download item.
     */
    public function getDownload(string $id, bool $isPublic = false, ?User $user = null): Download
    {
        $query = Download::with('file');

        if ($isPublic) {
            $query->publicView()
                ->whereHas('file', fn ($q) => $q->whereIn('visibility', ['publik', 'public']));
        }

        $download = $query->findOrFail($id);

        if (! $isPublic && $user) {
            if (! $this->fileStorageService->matchesUserSchool($user, $download->school_id)
                || ($download->file && ! $this->fileStorageService->matchesUserSchool($user, $download->file->school_id))) {
                throw new HttpException(403, 'Akses ditolak: Dokumen unduhan berada di luar sekolah penugasan Anda.');
            }
        }

        return $download;
    }

    /**
     * BE-CMS-06: Create download item.
     */
    public function createDownload(array $data, Request $request): Download
    {
        $user = $request->user();
        if (! $user) {
            throw new HttpException(401, 'Unauthenticated');
        }

        if (! $user->hasRole('super_admin') && ! empty($data['school_id']) && (string) $data['school_id'] !== (string) $user->school_id) {
            throw new HttpException(403, 'Akses ditolak: Tidak dapat membuat dokumen unduhan untuk sekolah lain.');
        }

        $schoolId = $user->hasRole('super_admin')
            ? ($data['school_id'] ?? $user->school_id)
            : $user->school_id;
        $requirePublic = ($data['visibility'] ?? null) === 'publik';

        return DB::transaction(function () use ($data, $schoolId, $requirePublic, $user, $request) {
            $this->fileStorageService->authorizeFileAttachment(
                (string) $data['file_id'],
                $user,
                $schoolId,
                $requirePublic
            );

            $download = Download::create([
                'school_id' => $schoolId,
                'title' => $data['title'],
                'category' => $data['category'],
                'visibility' => $data['visibility'],
                'file_id' => $data['file_id'],
            ]);

            $this->logAudit(
                $user->id,
                'download.created',
                'Download',
                $download->id,
                null,
                $download->toArray(),
                $request
            );

            return $download->load('file');
        });
    }

    /**
     * BE-CMS-06: Update download item.
     */
    public function updateDownload(string $id, array $data, Request $request): Download
    {
        $user = $request->user();
        if (! $user) {
            throw new HttpException(401, 'Unauthenticated');
        }

        return DB::transaction(function () use ($id, $data, $user, $request) {
            $download = Download::with('file')->where('id', $id)->lockForUpdate()->firstOrFail();

            if (! $this->fileStorageService->matchesUserSchool($user, $download->school_id)) {
                throw new HttpException(403, 'Akses ditolak: Dokumen unduhan berada di luar sekolah penugasan Anda.');
            }

            if (! $user->hasRole('super_admin') && ! empty($data['school_id']) && (string) $data['school_id'] !== (string) $download->school_id) {
                throw new HttpException(403, 'Akses ditolak: Tidak dapat memindahkan dokumen unduhan ke sekolah lain.');
            }

            $targetSchoolId = $user->hasRole('super_admin')
                ? ($data['school_id'] ?? $download->school_id)
                : $download->school_id;
            $targetVisibility = $data['visibility'] ?? $download->visibility;
            $requirePublic = $targetVisibility === 'publik';

            if (isset($data['file_id']) && (string) $data['file_id'] !== (string) $download->file_id) {
                $this->fileStorageService->authorizeFileAttachment(
                    (string) $data['file_id'],
                    $user,
                    $targetSchoolId,
                    $requirePublic
                );
            } elseif ($requirePublic && $download->file && ! in_array($download->file->visibility, ['publik', 'public'], true)) {
                throw new HttpException(422, 'Berkas privat tidak dapat diubah menjadi unduhan publik.');
            }

            $oldValue = $download->toArray();

            if (isset($data['title'])) {
                $download->title = $data['title'];
            }

            if (isset($data['category'])) {
                $download->category = $data['category'];
            }

            if (isset($data['visibility'])) {
                $download->visibility = $data['visibility'];
            }

            if (isset($data['file_id'])) {
                $download->file_id = $data['file_id'];
            }

            if (isset($data['school_id']) && $user->hasRole('super_admin')) {
                $download->school_id = $data['school_id'];
            }

            $download->save();

            $this->logAudit(
                $user->id,
                'download.updated',
                'Download',
                $download->id,
                $oldValue,
                $download->fresh()->toArray(),
                $request
            );

            return $download->fresh(['file']);
        });
    }

    /**
     * BE-CMS-06: Delete download item.
     */
    public function deleteDownload(string $id, Request $request): void
    {
        $user = $request->user();
        if (! $user) {
            throw new HttpException(401, 'Unauthenticated');
        }

        DB::transaction(function () use ($id, $user, $request) {
            $download = Download::findOrFail($id);
            if (! $this->fileStorageService->matchesUserSchool($user, $download->school_id)) {
                throw new HttpException(403, 'Akses ditolak: Dokumen unduhan berada di luar sekolah penugasan Anda.');
            }

            $oldValue = $download->toArray();

            $download->delete();

            $this->logAudit(
                $user->id,
                'download.deleted',
                'Download',
                $id,
                $oldValue,
                null,
                $request
            );
        });
    }

    /**
     * Log action into audit_logs.
     */
    protected function logAudit(
        ?string $actorId,
        string $action,
        string $entity,
        string $entityId,
        ?array $oldValue,
        ?array $newValue,
        Request $request
    ): void {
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
    }
}
