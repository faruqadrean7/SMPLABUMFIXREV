<?php

use App\Http\Controllers\Api\V1\UksWorkspaceController;
use Illuminate\Support\Facades\Route;

// =========================================================================
// MODUL 12: UKS & KESEHATAN — Terenkripsi & Hak Akses Khusus
// =========================================================================
Route::middleware(['auth:sanctum', 'permission:uks.manage'])->group(function () {
    Route::get('/uks/summary', [UksWorkspaceController::class, 'summary']);
    Route::get('/uks/students-lookup', [UksWorkspaceController::class, 'studentsLookup']);

    Route::get('/uks/health-profiles', [UksWorkspaceController::class, 'indexHealthProfiles']);
    Route::post('/uks/health-profiles', [UksWorkspaceController::class, 'storeHealthProfile']);
    Route::patch('/uks/health-profiles/{id}', [UksWorkspaceController::class, 'updateHealthProfile']);
    Route::delete('/uks/health-profiles/{id}', [UksWorkspaceController::class, 'destroyHealthProfile']);

    Route::get('/uks/periodic-checks', [UksWorkspaceController::class, 'indexPeriodicChecks']);
    Route::post('/uks/periodic-checks', [UksWorkspaceController::class, 'storePeriodicCheck']);
    Route::patch('/uks/periodic-checks/{id}', [UksWorkspaceController::class, 'updatePeriodicCheck']);
    Route::delete('/uks/periodic-checks/{id}', [UksWorkspaceController::class, 'destroyPeriodicCheck']);

    Route::get('/uks/visits', [UksWorkspaceController::class, 'indexVisits']);
    Route::post('/uks/visits', [UksWorkspaceController::class, 'storeVisit']);
    Route::patch('/uks/visits/{id}', [UksWorkspaceController::class, 'updateVisit']);
    Route::delete('/uks/visits/{id}', [UksWorkspaceController::class, 'destroyVisit']);

    Route::get('/uks/medicines', [UksWorkspaceController::class, 'indexMedicines']);
    Route::post('/uks/medicines', [UksWorkspaceController::class, 'storeMedicine']);
    Route::patch('/uks/medicines/{id}', [UksWorkspaceController::class, 'updateMedicine']);
    Route::delete('/uks/medicines/{id}', [UksWorkspaceController::class, 'destroyMedicine']);

    Route::get('/uks/referrals', [UksWorkspaceController::class, 'indexReferrals']);
    Route::post('/uks/referrals', [UksWorkspaceController::class, 'storeReferral']);
    Route::patch('/uks/referrals/{id}', [UksWorkspaceController::class, 'updateReferral']);
    Route::delete('/uks/referrals/{id}', [UksWorkspaceController::class, 'destroyReferral']);
});
