<?php

use App\Http\Controllers\Api\V1\SarprasWorkspaceController;
use Illuminate\Support\Facades\Route;

// =========================================================================
// MODUL 07: SARANA & PRASARANA (SARPRAS)
// =========================================================================
Route::middleware(['auth:sanctum', 'permission:facility.asset.manage,facility.booking.manage'])->group(function () {
    Route::get('/sarpras/condition-report', [SarprasWorkspaceController::class, 'conditionReport']);
    Route::get('/sarpras/assets', [SarprasWorkspaceController::class, 'assets']);
    Route::get('/sarpras/rooms', [SarprasWorkspaceController::class, 'indexRooms']);
    Route::post('/sarpras/rooms', [SarprasWorkspaceController::class, 'storeRoom']);

    Route::get('/sarpras/loans', [SarprasWorkspaceController::class, 'indexLoans']);
    Route::post('/sarpras/loans', [SarprasWorkspaceController::class, 'storeLoan']);
    Route::patch('/sarpras/loans/{id}/return', [SarprasWorkspaceController::class, 'returnLoan']);

    Route::get('/sarpras/movements', [SarprasWorkspaceController::class, 'indexMovements']);
    Route::post('/sarpras/movements', [SarprasWorkspaceController::class, 'storeMovement']);

    Route::get('/sarpras/procurements', [SarprasWorkspaceController::class, 'indexProcurements']);
    Route::post('/sarpras/procurements', [SarprasWorkspaceController::class, 'storeProcurement']);

    Route::get('/sarpras/disposals', [SarprasWorkspaceController::class, 'indexDisposals']);
    Route::post('/sarpras/disposals', [SarprasWorkspaceController::class, 'storeDisposal']);
});
