<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Services\Reports\PelaporanWorkspaceService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;

class PelaporanWorkspaceController extends Controller
{
    public function __construct(private readonly PelaporanWorkspaceService $service) {}

    public function summary(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'section' => ['nullable', 'in:kesiswaan-akademik,keuangan-kepegawaian,sarpras-statistik,evaluasi-rekap,ekspor-pdf-excel'],
            'date_from' => ['nullable', 'date'],
            'date_to' => ['nullable', 'date', 'after_or_equal:date_from'],
        ]);

        $section = $validated['section'] ?? 'evaluasi-rekap';
        if ($section === 'ekspor-pdf-excel') {
            $section = 'evaluasi-rekap';
        }

        return response()->json([
            'data' => $this->service->getSummary(
                $request->user(),
                $section,
                $validated['date_from'] ?? null,
                $validated['date_to'] ?? null
            ),
        ]);
    }

    public function indexExports(Request $request): JsonResponse
    {
        return response()->json($this->service->listExportLogs($request->user(), $request));
    }

    public function storeExport(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'report_type' => ['required', 'in:kesiswaan-akademik,keuangan-kepegawaian,sarpras-statistik,evaluasi-rekap'],
            'format' => ['nullable', 'in:csv,excel,pdf'],
            'date_from' => ['nullable', 'date'],
            'date_to' => ['nullable', 'date', 'after_or_equal:date_from'],
        ]);

        return response()->json([
            'message' => 'Laporan berhasil diekspor dan dicatat ke log audit.',
            'data' => $this->service->generateExport(
                $request->user(),
                $validated['report_type'],
                $validated['format'] ?? 'csv',
                $request,
                $validated['date_from'] ?? null,
                $validated['date_to'] ?? null
            ),
        ], 201);
    }

    public function downloadExportPdf(Request $request, string $id): Response
    {
        $validated = $request->validate([
            'date_from' => ['nullable', 'date'],
            'date_to' => ['nullable', 'date', 'after_or_equal:date_from'],
        ]);

        $pdf = $this->service->renderExportPdf(
            $request->user(),
            $id,
            $validated['date_from'] ?? null,
            $validated['date_to'] ?? null
        );

        return response($pdf['content'], 200, [
            'Content-Type' => 'application/pdf',
            'Content-Disposition' => 'attachment; filename="'.$pdf['filename'].'"',
        ]);
    }

    public function destroyExport(Request $request, string $id): JsonResponse
    {
        $this->service->deleteExportLog($request->user(), $id, $request);

        return response()->json([
            'message' => 'Riwayat ekspor laporan berhasil dihapus.',
        ]);
    }
}
