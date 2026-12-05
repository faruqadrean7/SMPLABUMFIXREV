<?php

use App\Http\Controllers\Api\V1\UksWorkspaceController;
use Illuminate\Support\Facades\Route;

// =========================================================================
// MODUL 12: UKS & KESEHATAN — Terenkripsi & Hak Akses Khusus
// =========================================================================
Route::middleware(['auth:sanctum', 'permission:uks.manage'])->group(function () {
    Route::get('/uks/students-lookup', [UksWorkspaceController::class, 'studentsLookup']);
    Route::get('/uks/health-profiles', [UksWorkspaceController::class, 'indexHealthProfiles']);
    Route::post('/uks/health-profiles', [UksWorkspaceController::class, 'storeHealthProfile']);
    Route::get('/uks/periodic-checks', [UksWorkspaceController::class, 'indexPeriodicChecks']);
    Route::post('/uks/periodic-checks', [UksWorkspaceController::class, 'storePeriodicCheck']);
    Route::get('/uks/visits', [UksWorkspaceController::class, 'indexVisits']);
    Route::post('/uks/visits', [UksWorkspaceController::class, 'storeVisit']);
    Route::get('/uks/medicines', [UksWorkspaceController::class, 'indexMedicines']);
    Route::post('/uks/medicines', [UksWorkspaceController::class, 'storeMedicine']);
    Route::get('/uks/referrals', [UksWorkspaceController::class, 'indexReferrals']);
    Route::post('/uks/referrals', [UksWorkspaceController::class, 'storeReferral']);
});
