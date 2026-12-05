<?php

use App\Http\Controllers\Api\V1\BkWorkspaceController;
use Illuminate\Support\Facades\Route;

// =========================================================================
// MODUL 09: BIMBINGAN KONSELING (BK) — Terenkripsi & Terbatas
// =========================================================================
Route::middleware(['auth:sanctum', 'permission:counseling.case.read,counseling.case.write'])->group(function () {
    Route::get('/bk/students-lookup', [BkWorkspaceController::class, 'studentsLookup']);
    Route::get('/bk/cases', [BkWorkspaceController::class, 'indexCases']);
    Route::get('/bk/sessions', [BkWorkspaceController::class, 'indexSessions']);
    Route::get('/bk/follow-ups', [BkWorkspaceController::class, 'indexFollowUps']);
    Route::get('/bk/parent-contacts', [BkWorkspaceController::class, 'indexParentContacts']);
});

Route::middleware(['auth:sanctum', 'permission:counseling.case.write'])->group(function () {
    Route::post('/bk/sessions', [BkWorkspaceController::class, 'storeSession']);
    Route::post('/bk/follow-ups', [BkWorkspaceController::class, 'storeFollowUp']);
    Route::post('/bk/parent-contacts', [BkWorkspaceController::class, 'storeParentContact']);
});
