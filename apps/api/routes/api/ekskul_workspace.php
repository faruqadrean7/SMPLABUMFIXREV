<?php

use App\Http\Controllers\Api\V1\EkskulWorkspaceController;
use Illuminate\Support\Facades\Route;

// =========================================================================
// MODUL 13: EKSTRAKURIKULER (Anggota, Jadwal/Presensi, Penilaian/Sertifikat)
// =========================================================================
Route::middleware(['auth:sanctum', 'permission:ekstrakurikuler.manage,student.point.write'])->group(function () {
    Route::get('/ekskul/lookups', [EkskulWorkspaceController::class, 'lookups']);
    Route::get('/ekskul/members', [EkskulWorkspaceController::class, 'indexMembers']);
    Route::post('/ekskul/members', [EkskulWorkspaceController::class, 'storeMember']);
    Route::get('/ekskul/journals', [EkskulWorkspaceController::class, 'indexJournals']);
    Route::post('/ekskul/journals', [EkskulWorkspaceController::class, 'storeJournal']);
    Route::get('/ekskul/achievements', [EkskulWorkspaceController::class, 'indexAchievements']);
    Route::post('/ekskul/achievements', [EkskulWorkspaceController::class, 'storeAchievement']);
});
