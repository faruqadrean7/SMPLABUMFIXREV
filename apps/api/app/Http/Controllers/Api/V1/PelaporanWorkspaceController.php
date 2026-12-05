<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Services\Reports\PelaporanWorkspaceService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class PelaporanWorkspaceController extends Controller
{
    public function __construct(private readonly PelaporanWorkspaceService $service) {}

    public function summary(Request $request): JsonResponse
    {
        $section = (string) $request->query('section', 'evaluasi-rekap');

        return response()->json([
            'data' => $this->service->getSummary($request->user(), $section),
        ]);
    }

    public function indexExports(Request $request): JsonResponse
    {
        return response()->json($this->service->listExportLogs($request->user()));
    }

    public function storeExport(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'report_type' => ['required', 'in:kesiswaan-akademik,keuangan-kepegawaian,sarpras-statistik,evaluasi-rekap'],
            'format' => ['nullable', 'in:csv,excel,pdf'],
        ]);

        return response()->json([
            'message' => 'Laporan berhasil diekspor dan dicatat ke log audit.',
            'data' => $this->service->generateExport(
                $request->user(),
                $validated['report_type'],
                $validated['format'] ?? 'csv',
                $request
            ),
        ], 201);
    }
}
