<?php

use App\Http\Controllers\Api\V1\PelaporanWorkspaceController;
use Illuminate\Support\Facades\Route;

// =========================================================================
// MODUL 15: PELAPORAN & MANAJEMEN (Agregasi Lintas Modul & Ekspor)
// =========================================================================
Route::middleware(['auth:sanctum', 'permission:reports.view,executive.dashboard.view,dashboard.executive'])->group(function () {
    Route::get('/pelaporan/summary', [PelaporanWorkspaceController::class, 'summary']);
    Route::get('/pelaporan/exports', [PelaporanWorkspaceController::class, 'indexExports']);
    Route::post('/pelaporan/exports', [PelaporanWorkspaceController::class, 'storeExport']);
    Route::get('/pelaporan/exports/{id}/pdf', [PelaporanWorkspaceController::class, 'downloadExportPdf']);
    Route::delete('/pelaporan/exports/{id}', [PelaporanWorkspaceController::class, 'destroyExport']);
});
