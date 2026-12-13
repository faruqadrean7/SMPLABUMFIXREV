<?php

use App\Http\Controllers\Api\V1\KeuanganWorkspaceController;
use Illuminate\Support\Facades\Route;

// =========================================================================
// MODUL 05: KEUANGAN (Kas, Anggaran, RAPBS/RKAS, Honorarium, Rekonsiliasi)
// =========================================================================
Route::middleware(['auth:sanctum', 'permission:finance.report.view,finance.fee.manage,finance.payment.verify'])->group(function () {
    Route::get('/keuangan/summary', [KeuanganWorkspaceController::class, 'summary']);
    Route::get('/keuangan/fee-types', [KeuanganWorkspaceController::class, 'feeTypes']);
    Route::get('/keuangan/payrolls', [KeuanganWorkspaceController::class, 'payrolls']);
    Route::get('/keuangan/payment-proofs', [KeuanganWorkspaceController::class, 'paymentProofs']);
    Route::get('/keuangan/cash-transactions', [KeuanganWorkspaceController::class, 'indexCash']);
    Route::get('/keuangan/budgets', [KeuanganWorkspaceController::class, 'indexBudgets']);
    Route::get('/keuangan/honorariums', [KeuanganWorkspaceController::class, 'indexHonorariums']);
    Route::get('/keuangan/reconciliations', [KeuanganWorkspaceController::class, 'indexReconciliations']);
});

Route::middleware(['auth:sanctum', 'permission:finance.fee.manage,finance.payment.verify'])->group(function () {
    Route::patch('/keuangan/payrolls/{id}/status', [KeuanganWorkspaceController::class, 'updatePayrollStatus']);

    Route::post('/keuangan/cash-transactions', [KeuanganWorkspaceController::class, 'storeCash']);
    Route::patch('/keuangan/cash-transactions/{id}', [KeuanganWorkspaceController::class, 'updateCash']);
    Route::delete('/keuangan/cash-transactions/{id}', [KeuanganWorkspaceController::class, 'destroyCash']);

    Route::post('/keuangan/budgets', [KeuanganWorkspaceController::class, 'storeBudget']);
    Route::patch('/keuangan/budgets/{id}', [KeuanganWorkspaceController::class, 'updateBudget']);
    Route::delete('/keuangan/budgets/{id}', [KeuanganWorkspaceController::class, 'destroyBudget']);

    Route::post('/keuangan/honorariums', [KeuanganWorkspaceController::class, 'storeHonorarium']);
    Route::patch('/keuangan/honorariums/{id}', [KeuanganWorkspaceController::class, 'updateHonorarium']);
    Route::delete('/keuangan/honorariums/{id}', [KeuanganWorkspaceController::class, 'destroyHonorarium']);

    Route::post('/keuangan/reconciliations', [KeuanganWorkspaceController::class, 'storeReconciliation']);
    Route::patch('/keuangan/reconciliations/{id}', [KeuanganWorkspaceController::class, 'updateReconciliation']);
    Route::delete('/keuangan/reconciliations/{id}', [KeuanganWorkspaceController::class, 'destroyReconciliation']);
});
