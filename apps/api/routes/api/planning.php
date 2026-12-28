<?php

use App\Http\Controllers\Api\V1\PlanningController;
use Illuminate\Support\Facades\Route;

// =========================================================================
// INT-17: PERENCANAAN & PROGRAM (RKJM / RKT / RKAS)
// =========================================================================
Route::middleware('auth:sanctum')->group(function () {
    Route::get('/planning/budget-summary', [PlanningController::class, 'budgetSummary']);
    Route::get('/planning/programs', [PlanningController::class, 'index']);
    Route::post('/planning/programs', [PlanningController::class, 'store']);
    Route::get('/planning/programs/{id}', [PlanningController::class, 'show']);
    Route::patch('/planning/programs/{id}', [PlanningController::class, 'update']);
    Route::post('/planning/programs/{programId}/activities', [PlanningController::class, 'storeActivity']);
});
