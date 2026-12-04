<?php

namespace App\Http\Controllers\Api\V1\Rpt;

use App\Http\Controllers\Controller;
use App\Http\Requests\Rpt\ExportReportRequest;
use App\Http\Requests\Rpt\GenerateReportRequest;
use App\Services\Rpt\AttendancePrintService;
use App\Services\Rpt\ReportService;
use App\Traits\ApiResponse;
use Illuminate\Database\Eloquent\ModelNotFoundException;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Symfony\Component\HttpKernel\Exception\HttpException;
use Throwable;

class ReportController extends Controller
{
    use ApiResponse;

    public function __construct(
        protected ReportService $service,
        protected AttendancePrintService $attendancePrintService
    ) {}

    /**
     * BE-RPT-01: Laporan rekapitulasi data terstruktur.
     * GET /api/v1/reports/{type}
     */
    public function show(string $type, GenerateReportRequest $request): JsonResponse
    {
        try {
            $data = $this->service->generateReport($type, $request->validated(), $request);

            return $this->successResponse($data);
        } catch (HttpException $e) {
            return $this->errorResponse($e->getMessage(), 'HTTP_ERROR', $e->getStatusCode());
        } catch (Throwable $e) {
            report($e);

            return $this->errorResponse('Terjadi kesalahan saat membuat laporan rekapitulasi.', 'INTERNAL_ERROR', 500);
        }
    }

    /**
     * BE-RPT-01: Ekspor laporan rekapitulasi ke format berkas (CSV).
     * GET /api/v1/reports/{type}/export
     */
    public function export(string $type, ExportReportRequest $request): Response|JsonResponse
    {
        try {
            $export = $this->service->exportReport($type, $request->validated(), $request);

            return response($export['content'], 200, [
                'Content-Type' => 'text/csv; charset=UTF-8',
                'Content-Disposition' => 'attachment; filename="'.$export['filename'].'"',
                'X-Report-Type' => $type,
            ]);
        } catch (HttpException $e) {
            return $this->errorResponse($e->getMessage(), 'HTTP_ERROR', $e->getStatusCode());
        } catch (Throwable $e) {
            report($e);

            return $this->errorResponse('Gagal mengekspor berkas laporan.', 'INTERNAL_ERROR', 500);
        }
    }

    /**
     * BE-RPT-01: Daftar Hadir Cetak (Absen_Cetak).
     * GET /api/v1/reports/attendance/printable
     */
    public function printableAttendance(Request $request): JsonResponse
    {
        try {
            return $this->successResponse($this->attendancePrintService->getPrintableSheet($request));
        } catch (ModelNotFoundException) {
            return $this->errorResponse('Kelas tidak ditemukan.', 'NOT_FOUND', 404);
        } catch (HttpException $e) {
            return $this->errorResponse($e->getMessage(), 'HTTP_ERROR', $e->getStatusCode());
        } catch (Throwable $e) {
            report($e);

            return $this->errorResponse('Gagal memuat daftar hadir cetak.', 'INTERNAL_ERROR', 500);
        }
    }

    /**
     * BE-RPT-01: Unduh PDF Daftar Hadir Cetak (Absen_Cetak).
     * GET /api/v1/reports/attendance/printable/pdf
     */
    public function printableAttendancePdf(Request $request): Response|JsonResponse
    {
        try {
            $pdf = $this->attendancePrintService->renderPrintablePdf($request);

            return response($pdf, 200, [
                'Content-Type' => 'application/pdf',
                'Content-Disposition' => 'inline; filename="daftar-hadir-siswa.pdf"',
            ]);
        } catch (ModelNotFoundException) {
            return $this->errorResponse('Kelas tidak ditemukan.', 'NOT_FOUND', 404);
        } catch (HttpException $e) {
            return $this->errorResponse($e->getMessage(), 'HTTP_ERROR', $e->getStatusCode());
        } catch (Throwable $e) {
            report($e);

            return $this->errorResponse('Gagal mencetak daftar hadir PDF.', 'INTERNAL_ERROR', 500);
        }
    }

    /**
     * BE-RPT-01: Matriks Rekapitulasi Presensi Bulanan (Rekap_Absen).
     * GET /api/v1/reports/attendance/monthly-matrix
     */
    public function monthlyAttendanceMatrix(Request $request): JsonResponse
    {
        try {
            return $this->successResponse($this->attendancePrintService->getMonthlyMatrix($request));
        } catch (ModelNotFoundException) {
            return $this->errorResponse('Kelas tidak ditemukan.', 'NOT_FOUND', 404);
        } catch (HttpException $e) {
            return $this->errorResponse($e->getMessage(), 'HTTP_ERROR', $e->getStatusCode());
        } catch (Throwable $e) {
            report($e);

            return $this->errorResponse('Gagal memuat matriks rekapitulasi presensi bulanan.', 'INTERNAL_ERROR', 500);
        }
    }

    /**
     * BE-RPT-01: Ekspor Matriks Rekapitulasi Presensi Bulanan (CSV / PDF).
     * GET /api/v1/reports/attendance/monthly-matrix/export
     */
    public function exportMonthlyAttendanceMatrix(Request $request): Response|JsonResponse
    {
        try {
            $format = strtolower((string) $request->query('format', 'csv'));
            if ($format === 'pdf') {
                $pdf = $this->attendancePrintService->renderMonthlyMatrixPdf($request);

                return response($pdf, 200, [
                    'Content-Type' => 'application/pdf',
                    'Content-Disposition' => 'inline; filename="rekap-absen-bulanan.pdf"',
                ]);
            }

            $export = $this->attendancePrintService->exportMonthlyMatrixCsv($request);

            return response($export['content'], 200, [
                'Content-Type' => 'text/csv; charset=UTF-8',
                'Content-Disposition' => 'attachment; filename="'.$export['filename'].'"',
            ]);
        } catch (ModelNotFoundException) {
            return $this->errorResponse('Kelas tidak ditemukan.', 'NOT_FOUND', 404);
        } catch (HttpException $e) {
            return $this->errorResponse($e->getMessage(), 'HTTP_ERROR', $e->getStatusCode());
        } catch (Throwable $e) {
            report($e);

            return $this->errorResponse('Gagal mengekspor matriks rekapitulasi presensi.', 'INTERNAL_ERROR', 500);
        }
    }
}
