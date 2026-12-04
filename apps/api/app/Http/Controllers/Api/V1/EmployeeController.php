<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Requests\Master\StoreEmployeeRequest;
use App\Http\Requests\Master\UpdateEmployeeRequest;
use App\Services\Master\EmployeeBukuIndukService;
use App\Traits\ApiResponse;
use Illuminate\Database\Eloquent\ModelNotFoundException;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Symfony\Component\HttpKernel\Exception\HttpException;
use Throwable;

class EmployeeController extends Controller
{
    use ApiResponse;

    public function __construct(
        protected EmployeeBukuIndukService $employeeService
    ) {}

    /**
     * BE-MST-03: Detail profil pegawai (payload form edit tidak dimasking).
     * GET /api/v1/employees/{id}
     */
    public function show(Request $request, string $id): JsonResponse
    {
        try {
            return $this->successResponse($this->employeeService->getEmployeeDetail($id, $request));
        } catch (ModelNotFoundException) {
            return $this->errorResponse('Profil pegawai tidak ditemukan', 'NOT_FOUND', 404);
        } catch (HttpException $e) {
            return $this->handleHttpException($e);
        } catch (Throwable $e) {
            report($e);

            return $this->errorResponse('Gagal memuat detail pegawai', 'INTERNAL_ERROR', 500);
        }
    }

    /**
     * BE-MST-03: Tambah pegawai baru lengkap (adopsi spreadsheet Master Pegawai).
     * POST /api/v1/employees
     */
    public function store(StoreEmployeeRequest $request): JsonResponse
    {
        try {
            return $this->successResponse(
                $this->employeeService->createEmployee($request->validated(), $request),
                201
            );
        } catch (HttpException $e) {
            $code = $e->getStatusCode() === 409 ? 'CONFLICT' : 'BUSINESS_RULE_VIOLATION';

            return $this->errorResponse($e->getMessage(), $code, $e->getStatusCode());
        } catch (Throwable $e) {
            report($e);

            return $this->errorResponse('Gagal menambahkan data pegawai', 'INTERNAL_ERROR', 500);
        }
    }

    /**
     * BE-MST-03: Perbarui profil & riwayat kepegawaian.
     * PUT /api/v1/employees/{id}
     */
    public function update(UpdateEmployeeRequest $request, string $id): JsonResponse
    {
        try {
            return $this->successResponse(
                $this->employeeService->updateEmployee($id, $request->validated(), $request)
            );
        } catch (ModelNotFoundException) {
            return $this->errorResponse('Profil pegawai tidak ditemukan', 'NOT_FOUND', 404);
        } catch (HttpException $e) {
            $code = $e->getStatusCode() === 409 ? 'CONFLICT' : 'BUSINESS_RULE_VIOLATION';

            return $this->errorResponse($e->getMessage(), $code, $e->getStatusCode());
        } catch (Throwable $e) {
            report($e);

            return $this->errorResponse('Gagal memperbarui data pegawai', 'INTERNAL_ERROR', 500);
        }
    }

    /**
     * BE-MST-03: Hapus data pegawai (soft delete).
     * DELETE /api/v1/employees/{id}
     */
    public function destroy(Request $request, string $id): JsonResponse
    {
        try {
            $this->employeeService->deleteEmployee($id, $request);

            return $this->successResponse(['message' => 'Data pegawai berhasil dihapus.']);
        } catch (ModelNotFoundException) {
            return $this->errorResponse('Profil pegawai tidak ditemukan', 'NOT_FOUND', 404);
        } catch (HttpException $e) {
            return $this->handleHttpException($e);
        } catch (Throwable $e) {
            report($e);

            return $this->errorResponse('Gagal menghapus data pegawai', 'INTERNAL_ERROR', 500);
        }
    }

    /**
     * BE-MST-03: Daftar pegawai terpadu (Guru & Tendik).
     * GET /api/v1/employees
     */
    public function index(Request $request): JsonResponse
    {
        try {
            return $this->successResponse($this->employeeService->listEmployees($request));
        } catch (HttpException $e) {
            return $this->handleHttpException($e);
        } catch (Throwable $e) {
            report($e);

            return $this->errorResponse('Gagal memuat daftar pegawai', 'INTERNAL_ERROR', 500);
        }
    }

    /**
     * BE-MST-03: Statistik kepegawaian (Usia, Masa Kerja, Pendidikan x Kategori & Gender).
     * GET /api/v1/employees/statistics
     */
    public function statistics(Request $request): JsonResponse
    {
        try {
            return $this->successResponse($this->employeeService->getStatistics($request));
        } catch (HttpException $e) {
            return $this->handleHttpException($e);
        } catch (Throwable $e) {
            report($e);

            return $this->errorResponse('Gagal memuat statistik kepegawaian', 'INTERNAL_ERROR', 500);
        }
    }

    /**
     * BE-MST-03: Rekapitulasi SK & Masa Kerja GT/PT.
     * GET /api/v1/employees/rekap-sk
     */
    public function rekapSk(Request $request): JsonResponse
    {
        try {
            return $this->successResponse($this->employeeService->getSkGtPtRecap($request));
        } catch (HttpException $e) {
            return $this->handleHttpException($e);
        } catch (Throwable $e) {
            report($e);

            return $this->errorResponse('Gagal memuat rekapitulasi SK GT/PT', 'INTERNAL_ERROR', 500);
        }
    }

    /**
     * BE-MST-03: Buku Induk & Riwayat Pegawai lengkap.
     * GET /api/v1/employees/{id}/buku-induk
     */
    public function bukuInduk(Request $request, string $id): JsonResponse
    {
        try {
            return $this->successResponse($this->employeeService->getBukuInduk($id, $request));
        } catch (ModelNotFoundException) {
            return $this->errorResponse('Profil pegawai tidak ditemukan', 'NOT_FOUND', 404);
        } catch (HttpException $e) {
            return $this->handleHttpException($e);
        } catch (Throwable $e) {
            report($e);

            return $this->errorResponse('Gagal memuat Buku Induk pegawai', 'INTERNAL_ERROR', 500);
        }
    }

    /**
     * BE-MST-03: Ekspor PDF resmi Buku Induk Pegawai.
     * GET /api/v1/employees/{id}/buku-induk/pdf
     */
    public function bukuIndukPdf(Request $request, string $id): Response|JsonResponse
    {
        try {
            $pdf = $this->employeeService->renderPdf($id, $request);

            return response($pdf, 200, [
                'Content-Type' => 'application/pdf',
                'Content-Disposition' => 'inline; filename="buku-induk-pegawai.pdf"',
            ]);
        } catch (ModelNotFoundException) {
            return $this->errorResponse('Profil pegawai tidak ditemukan', 'NOT_FOUND', 404);
        } catch (HttpException $e) {
            return $this->handleHttpException($e);
        } catch (Throwable $e) {
            report($e);

            return $this->errorResponse('Gagal mencetak PDF Buku Induk pegawai', 'INTERNAL_ERROR', 500);
        }
    }
}
