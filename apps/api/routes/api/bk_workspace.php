<?php

use App\Http\Controllers\Api\V1\BkWorkspaceController;
use Illuminate\Support\Facades\Route;

// =========================================================================
// MODUL 09: BIMBINGAN KONSELING (BK) — Terenkripsi & Terbatas
// =========================================================================
Route::middleware(['auth:sanctum', 'permission:counseling.case.read,counseling.case.write'])->group(function () {
    Route::get('/bk/summary', [BkWorkspaceController::class, 'summary']);
    Route::get('/bk/students-lookup', [BkWorkspaceController::class, 'studentsLookup']);
    Route::get('/bk/cases', [BkWorkspaceController::class, 'indexCases']);
    Route::get('/bk/sessions', [BkWorkspaceController::class, 'indexSessions']);
    Route::get('/bk/follow-ups', [BkWorkspaceController::class, 'indexFollowUps']);
    Route::get('/bk/parent-contacts', [BkWorkspaceController::class, 'indexParentContacts']);
});

Route::middleware(['auth:sanctum', 'permission:counseling.case.write'])->group(function () {
    Route::post('/bk/cases', [BkWorkspaceController::class, 'storeCase']);
    Route::patch('/bk/cases/{id}', [BkWorkspaceController::class, 'updateCase']);
    Route::delete('/bk/cases/{id}', [BkWorkspaceController::class, 'destroyCase']);

    Route::post('/bk/sessions', [BkWorkspaceController::class, 'storeSession']);
    Route::patch('/bk/sessions/{id}', [BkWorkspaceController::class, 'updateSession']);
    Route::delete('/bk/sessions/{id}', [BkWorkspaceController::class, 'destroySession']);

    Route::post('/bk/follow-ups', [BkWorkspaceController::class, 'storeFollowUp']);
    Route::patch('/bk/follow-ups/{id}', [BkWorkspaceController::class, 'updateFollowUp']);
    Route::delete('/bk/follow-ups/{id}', [BkWorkspaceController::class, 'destroyFollowUp']);

    Route::post('/bk/parent-contacts', [BkWorkspaceController::class, 'storeParentContact']);
    Route::patch('/bk/parent-contacts/{id}', [BkWorkspaceController::class, 'updateParentContact']);
    Route::delete('/bk/parent-contacts/{id}', [BkWorkspaceController::class, 'destroyParentContact']);
});
