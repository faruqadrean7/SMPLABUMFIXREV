<?php

use App\Http\Controllers\Api\V1\DigitalLearningWorkspaceController;
use Illuminate\Support\Facades\Route;

// =========================================================================
// MODUL 14: DIGITAL LEARNING (Video Pembelajaran & Portal Terpadu LMS/CBT)
// =========================================================================
Route::middleware(['auth:sanctum', 'permission:cbt.bank.write,cbt.exam.manage,cbt.proctor.action,academic.schedule.read'])->group(function () {
    Route::get('/digital-learning/videos', [DigitalLearningWorkspaceController::class, 'indexVideos']);
    Route::get('/digital-learning/portal-summary', [DigitalLearningWorkspaceController::class, 'portalSummary']);
    Route::get('/digital-learning/discussions', [DigitalLearningWorkspaceController::class, 'indexDiscussions']);
});

Route::middleware(['auth:sanctum', 'permission:cbt.bank.write,cbt.exam.manage'])->group(function () {
    Route::post('/digital-learning/videos', [DigitalLearningWorkspaceController::class, 'storeVideo']);
    Route::post('/digital-learning/discussions', [DigitalLearningWorkspaceController::class, 'storeDiscussion']);
});
