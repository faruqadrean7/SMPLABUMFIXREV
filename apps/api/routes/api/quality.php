<?php

use App\Http\Controllers\Api\V1\QualityController;
use Illuminate\Support\Facades\Route;

// =========================================================================
// INT-16: MUTU & AKREDITASI
// =========================================================================
Route::middleware('auth:sanctum')->group(function () {
    Route::get('/quality/indicators', [QualityController::class, 'index']);
    Route::post('/quality/indicators', [QualityController::class, 'storeIndicator']);
    Route::post('/quality/indicators/{indicatorId}/evidences', [QualityController::class, 'storeEvidence']);
    Route::post('/quality/evidences/{evidenceId}/verify', [QualityController::class, 'verifyEvidence']);
    Route::post('/quality/indicators/{indicatorId}/findings', [QualityController::class, 'storeFinding']);
    Route::patch('/quality/findings/{findingId}', [QualityController::class, 'updateFinding']);
});
