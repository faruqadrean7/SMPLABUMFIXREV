<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Requests\Master\ImportDapodikRequest;
use App\Http\Requests\Master\SyncBulkDapodikRequest;
use App\Http\Requests\Master\SyncDapodikRequest;
use App\Services\Master\DapodikReconciliationService;
use App\Traits\ApiResponse;
use Illuminate\Database\Eloquent\ModelNotFoundException;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Symfony\Component\HttpKernel\Exception\HttpException;
use Throwable;

class DapodikController extends Controller
{
    use ApiResponse;

    public function __construct(
        protected DapodikReconciliationService $dapodikService
    ) {}

    /**
     * BE-MST-09: Unggah & proses rekonsiliasi berkas ekspor Dapodik (CSV/XLSX).
     * POST /api/v1/dapodik/import
     */
    public function import(ImportDapodikRequest $request): JsonResponse
    {
        try {
            $batch = $this->dapodikService->importDapodik($request->file('file'), $request);

            return $this->successResponse($batch, 201);
        } catch (HttpException $e) {
            return $this->handleHttpException($e);
        } catch (Throwable $e) {
            report($e);

            return $this->errorResponse('Gagal memproses berkas impor Dapodik', 'INTERNAL_ERROR', 500);
        }
    }

    /**
     * BE-MST-09: Daftar batch impor Dapodik.
     * GET /api/v1/dapodik/imports
     */
    public function imports(Request $request): JsonResponse
    {
        try {
            return $this->paginatedResponse($this->dapodikService->listImports($request));
        } catch (HttpException $e) {
            return $this->handleHttpException($e);
        } catch (Throwable $e) {
            report($e);

            return $this->errorResponse('Gagal memuat riwayat impor Dapodik', 'INTERNAL_ERROR', 500);
        }
    }

    /**
     * BE-MST-09: Detail rekonsiliasi batch impor Dapodik.
     * GET /api/v1/dapodik/imports/{importId}/reconciliation
     */
    public function reconciliation(Request $request, string $importId): JsonResponse
    {
        try {
            return $this->successResponse($this->dapodikService->getReconciliation($importId, $request));
        } catch (ModelNotFoundException) {
            return $this->errorResponse('Batch impor Dapodik tidak ditemukan', 'NOT_FOUND', 404);
        } catch (HttpException $e) {
            return $this->handleHttpException($e);
        } catch (Throwable $e) {
            report($e);

            return $this->errorResponse('Gagal memuat data rekonsiliasi Dapodik', 'INTERNAL_ERROR', 500);
        }
    }

    /**
     * BE-MST-09: Komparasi field per siswa (Buku Induk Portal vs Dapodik).
     * GET /api/v1/dapodik/compare/{studentId}
     */
    public function compare(Request $request, string $studentId): JsonResponse
    {
        try {
            $importId = $request->query('import_id');

            return $this->successResponse($this->dapodikService->compareStudent($studentId, $importId ? (string) $importId : null, $request));
        } catch (ModelNotFoundException) {
            return $this->errorResponse('Siswa tidak ditemukan', 'NOT_FOUND', 404);
        } catch (HttpException $e) {
            return $this->handleHttpException($e);
        } catch (Throwable $e) {
            report($e);

            return $this->errorResponse('Gagal membandingkan data siswa dengan Dapodik', 'INTERNAL_ERROR', 500);
        }
    }

    /**
     * BE-MST-09: Sinkronkan field terpilih dari Dapodik ke profil siswa portal.
     * POST /api/v1/dapodik/sync/{studentId}
     */
    public function sync(SyncDapodikRequest $request, string $studentId): JsonResponse
    {
        try {
            $data = $request->validated();
            $student = $this->dapodikService->syncFromDapodik(
                $studentId,
                $data['fields'],
                $data['import_id'] ?? null,
                $data['reason'],
                $request
            );

            return $this->successResponse($student);
        } catch (ModelNotFoundException) {
            return $this->errorResponse('Siswa atau rekaman Dapodik tidak ditemukan', 'NOT_FOUND', 404);
        } catch (HttpException $e) {
            return $this->handleHttpException($e);
        } catch (Throwable $e) {
            report($e);

            return $this->errorResponse('Gagal menyinkronkan data dari Dapodik', 'INTERNAL_ERROR', 500);
        }
    }

    /**
     * BE-MST-09: Sinkronisasi massal field terpilih pada satu batch Dapodik.
     * POST /api/v1/dapodik/sync-bulk
     */
    public function syncBulk(SyncBulkDapodikRequest $request): JsonResponse
    {
        try {
            $data = $request->validated();
            $result = $this->dapodikService->syncBulkFromDapodik(
                $data['import_id'],
                $data['fields'],
                $data['reason'],
                $request
            );

            return $this->successResponse($result);
        } catch (ModelNotFoundException) {
            return $this->errorResponse('Batch impor Dapodik tidak ditemukan', 'NOT_FOUND', 404);
        } catch (HttpException $e) {
            return $this->handleHttpException($e);
        } catch (Throwable $e) {
            report($e);

            return $this->errorResponse('Gagal menjalankan sinkronisasi massal Dapodik', 'INTERNAL_ERROR', 500);
        }
    }
}
