<?php

use App\Http\Controllers\Api\V1\SarprasWorkspaceController;
use Illuminate\Support\Facades\Route;

// =========================================================================
// MODUL 07: SARANA & PRASARANA (SARPRAS)
// =========================================================================
Route::middleware(['auth:sanctum', 'permission:facility.asset.manage,facility.booking.manage'])->group(function () {
    Route::get('/sarpras/condition-report', [SarprasWorkspaceController::class, 'conditionReport']);
    Route::get('/sarpras/master-rooms', [SarprasWorkspaceController::class, 'masterRooms']);
    Route::get('/sarpras/assets', [SarprasWorkspaceController::class, 'assets']);
    Route::get('/sarpras/rooms', [SarprasWorkspaceController::class, 'indexRooms']);
    Route::get('/sarpras/loans', [SarprasWorkspaceController::class, 'indexLoans']);
    Route::get('/sarpras/movements', [SarprasWorkspaceController::class, 'indexMovements']);
    Route::get('/sarpras/procurements', [SarprasWorkspaceController::class, 'indexProcurements']);
    Route::get('/sarpras/disposals', [SarprasWorkspaceController::class, 'indexDisposals']);
});

Route::middleware(['auth:sanctum', 'permission:facility.asset.manage'])->group(function () {
    Route::post('/sarpras/assets', [SarprasWorkspaceController::class, 'storeAsset']);
    Route::patch('/sarpras/assets/{id}', [SarprasWorkspaceController::class, 'updateAsset']);
    Route::delete('/sarpras/assets/{id}', [SarprasWorkspaceController::class, 'destroyAsset']);

    Route::post('/sarpras/rooms', [SarprasWorkspaceController::class, 'storeRoom']);
    Route::patch('/sarpras/rooms/{id}', [SarprasWorkspaceController::class, 'updateRoom']);
    Route::delete('/sarpras/rooms/{id}', [SarprasWorkspaceController::class, 'destroyRoom']);

    Route::post('/sarpras/loans', [SarprasWorkspaceController::class, 'storeLoan']);
    Route::patch('/sarpras/loans/{id}/return', [SarprasWorkspaceController::class, 'returnLoan']);
    Route::delete('/sarpras/loans/{id}', [SarprasWorkspaceController::class, 'destroyLoan']);

    Route::post('/sarpras/movements', [SarprasWorkspaceController::class, 'storeMovement']);
    Route::delete('/sarpras/movements/{id}', [SarprasWorkspaceController::class, 'destroyMovement']);

    Route::post('/sarpras/procurements', [SarprasWorkspaceController::class, 'storeProcurement']);
    Route::patch('/sarpras/procurements/{id}', [SarprasWorkspaceController::class, 'updateProcurement']);
    Route::delete('/sarpras/procurements/{id}', [SarprasWorkspaceController::class, 'destroyProcurement']);

    Route::post('/sarpras/disposals', [SarprasWorkspaceController::class, 'storeDisposal']);
    Route::delete('/sarpras/disposals/{id}', [SarprasWorkspaceController::class, 'destroyDisposal']);
});
