<?php

use App\Http\Controllers\Api\V1\EkskulWorkspaceController;
use Illuminate\Support\Facades\Route;

// =========================================================================
// MODUL 13: EKSTRAKURIKULER (Anggota, Jadwal/Presensi, Penilaian/Sertifikat)
// =========================================================================
Route::middleware(['auth:sanctum', 'permission:ekstrakurikuler.manage,student.point.write'])->group(function () {
    Route::get('/ekskul/summary', [EkskulWorkspaceController::class, 'summary']);
    Route::get('/ekskul/lookups', [EkskulWorkspaceController::class, 'lookups']);
    Route::patch('/ekskul/branches/{id}/coach', [EkskulWorkspaceController::class, 'updateBranchCoach']);

    Route::get('/ekskul/members', [EkskulWorkspaceController::class, 'indexMembers']);
    Route::post('/ekskul/members', [EkskulWorkspaceController::class, 'storeMember']);
    Route::patch('/ekskul/members/{id}', [EkskulWorkspaceController::class, 'updateMember']);
    Route::delete('/ekskul/members/{id}', [EkskulWorkspaceController::class, 'destroyMember']);

    Route::get('/ekskul/journals', [EkskulWorkspaceController::class, 'indexJournals']);
    Route::post('/ekskul/journals', [EkskulWorkspaceController::class, 'storeJournal']);
    Route::patch('/ekskul/journals/{id}', [EkskulWorkspaceController::class, 'updateJournal']);
    Route::delete('/ekskul/journals/{id}', [EkskulWorkspaceController::class, 'destroyJournal']);

    Route::get('/ekskul/achievements', [EkskulWorkspaceController::class, 'indexAchievements']);
    Route::post('/ekskul/achievements', [EkskulWorkspaceController::class, 'storeAchievement']);
    Route::patch('/ekskul/achievements/{id}', [EkskulWorkspaceController::class, 'updateAchievement']);
    Route::delete('/ekskul/achievements/{id}', [EkskulWorkspaceController::class, 'destroyAchievement']);
});
