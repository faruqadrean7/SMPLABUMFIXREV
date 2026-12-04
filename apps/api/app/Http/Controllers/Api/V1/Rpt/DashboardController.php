<?php

namespace App\Http\Controllers\Api\V1\Rpt;

use App\Http\Controllers\Controller;
use App\Services\Rpt\DashboardService;
use App\Services\Rpt\ExecutiveDemographicsService;
use App\Traits\ApiResponse;
use Illuminate\Database\Eloquent\ModelNotFoundException;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Symfony\Component\HttpKernel\Exception\HttpException;
use Throwable;

class DashboardController extends Controller
{
    use ApiResponse;

    public function __construct(
        protected DashboardService $service,
        protected ExecutiveDemographicsService $demographicsService
    ) {}

    /**
     * BE-RPT-02: Dashboard Eksekutif untuk Pimpinan / Kepala Sekolah.
     * GET /api/v1/dashboard/executive
     */
    public function executive(Request $request): JsonResponse
    {
        try {
            $data = $this->service->getExecutiveDashboard($request);

            return $this->successResponse($data);
        } catch (HttpException $e) {
            return $this->errorResponse($e->getMessage(), 'HTTP_ERROR', $e->getStatusCode());
        } catch (Throwable $e) {
            report($e);

            return $this->errorResponse('Terjadi kesalahan saat memuat dashboard eksekutif.', 'INTERNAL_ERROR', 500);
        }
    }

    public function executiveOverview(Request $request): JsonResponse
    {
        return $this->handleModularExecutive(fn () => $this->service->getExecutiveOverview($request), 'overview');
    }

    public function executiveAttendance(Request $request): JsonResponse
    {
        return $this->handleModularExecutive(fn () => $this->service->getExecutiveAttendance($request), 'kehadiran');
    }

    public function executiveAcademic(Request $request): JsonResponse
    {
        return $this->handleModularExecutive(fn () => $this->service->getExecutiveAcademic($request), 'akademik');
    }

    public function executiveApprovals(Request $request): JsonResponse
    {
        return $this->handleModularExecutive(fn () => $this->service->getExecutiveApprovals($request), 'persetujuan');
    }

    public function executiveAlerts(Request $request): JsonResponse
    {
        return $this->handleModularExecutive(fn () => $this->service->getExecutiveAlerts($request), 'peringatan');
    }

    public function executiveActivity(Request $request): JsonResponse
    {
        return $this->handleModularExecutive(fn () => $this->service->getExecutiveActivity($request), 'aktivitas');
    }

    public function executiveDrilldown(Request $request): JsonResponse
    {
        return $this->handleModularExecutive(fn () => $this->service->getExecutiveDrilldown($request), 'detail');
    }

    public function executiveTrends(Request $request): JsonResponse
    {
        return $this->handleModularExecutive(fn () => $this->service->getExecutiveTrends($request), 'tren');
    }

    public function executiveFilters(Request $request): JsonResponse
    {
        return $this->handleModularExecutive(fn () => $this->service->getExecutiveFilters($request), 'filter');
    }

    /**
     * BE-RPT-02: Agregasi Demografi & Rombel (Dashboard_Utama).
     * GET /api/v1/dashboard/executive/demographics
     */
    public function executiveDemographics(Request $request): JsonResponse
    {
        return $this->handleModularExecutive(fn () => $this->demographicsService->getExecutiveDemographics($request), 'demografi');
    }

    /**
     * BE-RPT-02: Leger & Kontak Darurat Kelas Perwalian (Dashboard_Wali_Kelas).
     * GET /api/v1/dashboard/homeroom-roster
     */
    public function homeroomRoster(Request $request): JsonResponse
    {
        try {
            return $this->successResponse($this->demographicsService->getHomeroomRoster($request));
        } catch (ModelNotFoundException) {
            return $this->errorResponse('Kelas tidak ditemukan.', 'NOT_FOUND', 404);
        } catch (HttpException $e) {
            return $this->errorResponse($e->getMessage(), 'HTTP_ERROR', $e->getStatusCode());
        } catch (Throwable $e) {
            report($e);

            return $this->errorResponse('Terjadi kesalahan saat memuat daftar siswa wali kelas.', 'INTERNAL_ERROR', 500);
        }
    }

    protected function handleModularExecutive(callable $fn, string $label): JsonResponse
    {
        try {
            return $this->successResponse($fn());
        } catch (HttpException $e) {
            return $this->errorResponse($e->getMessage(), 'HTTP_ERROR', $e->getStatusCode());
        } catch (Throwable $e) {
            report($e);

            return $this->errorResponse("Terjadi kesalahan saat memuat modul {$label}.", 'INTERNAL_ERROR', 500);
        }
    }

    /**
     * BE-RPT-02: Dashboard Guru.
     * GET /api/v1/dashboard/teacher
     */
    public function teacher(Request $request): JsonResponse
    {
        try {
            $data = $this->service->getTeacherDashboard($request);

            return $this->successResponse($data);
        } catch (HttpException $e) {
            return $this->errorResponse($e->getMessage(), 'HTTP_ERROR', $e->getStatusCode());
        } catch (Throwable $e) {
            report($e);

            return $this->errorResponse('Terjadi kesalahan saat memuat dashboard guru.', 'INTERNAL_ERROR', 500);
        }
    }

    /**
     * BE-RPT-02: Dashboard Siswa.
     * GET /api/v1/dashboard/student
     */
    public function student(Request $request): JsonResponse
    {
        try {
            $data = $this->service->getStudentDashboard($request);

            return $this->successResponse($data);
        } catch (HttpException $e) {
            return $this->errorResponse($e->getMessage(), 'HTTP_ERROR', $e->getStatusCode());
        } catch (Throwable $e) {
            report($e);

            return $this->errorResponse('Terjadi kesalahan saat memuat dashboard siswa.', 'INTERNAL_ERROR', 500);
        }
    }

    /**
     * BE-RPT-02: Dashboard Wali Murid / Orang Tua.
     * GET /api/v1/dashboard/guardian/{studentId?}
     */
    public function guardian(Request $request, ?string $studentId = null): JsonResponse
    {
        try {
            $data = $this->service->getGuardianDashboard($studentId, $request);

            return $this->successResponse($data);
        } catch (ModelNotFoundException) {
            return $this->errorResponse('Data siswa tidak ditemukan.', 'NOT_FOUND', 404);
        } catch (HttpException $e) {
            return $this->errorResponse($e->getMessage(), 'HTTP_ERROR', $e->getStatusCode());
        } catch (Throwable $e) {
            report($e);

            return $this->errorResponse('Terjadi kesalahan saat memuat dashboard wali murid.', 'INTERNAL_ERROR', 500);
        }
    }
}
