<?php

use App\Http\Controllers\Api\V1\KesiswaanController;
use Illuminate\Support\Facades\Route;

// =========================================================================
// MODUL 03: KESISWAAN (Mutasi, Kenaikan Kelas, Kelulusan, Beasiswa, OSIS, Alumni)
// =========================================================================
Route::middleware(['auth:sanctum', 'permission:student.point.read,master.student.read'])->group(function () {
    Route::get('/kesiswaan/students-lookup', [KesiswaanController::class, 'studentsLookup']);
    Route::get('/kesiswaan/classes-lookup', [KesiswaanController::class, 'classesLookup']);
    Route::get('/kesiswaan/class-histories', [KesiswaanController::class, 'classHistories']);
    Route::get('/kesiswaan/alumni', [KesiswaanController::class, 'alumni']);
    Route::get('/kesiswaan/mutations', [KesiswaanController::class, 'indexMutations']);
    Route::get('/kesiswaan/scholarships', [KesiswaanController::class, 'indexScholarships']);
    Route::get('/kesiswaan/organizations', [KesiswaanController::class, 'indexOrganizations']);
    Route::get('/kesiswaan/families', [KesiswaanController::class, 'indexFamilies']);
});

Route::middleware(['auth:sanctum', 'permission:student.point.write,master.student.write'])->group(function () {
    Route::post('/kesiswaan/promote', [KesiswaanController::class, 'promote']);
    Route::post('/kesiswaan/graduate', [KesiswaanController::class, 'graduate']);
    Route::post('/kesiswaan/mutations', [KesiswaanController::class, 'storeMutation']);
    Route::post('/kesiswaan/scholarships', [KesiswaanController::class, 'storeScholarship']);
    Route::post('/kesiswaan/organizations', [KesiswaanController::class, 'storeOrganization']);
    Route::post('/kesiswaan/families', [KesiswaanController::class, 'storeFamily']);
    Route::delete('/kesiswaan/families/{studentId}/guardians/{guardianId}', [KesiswaanController::class, 'destroyFamilyGuardian']);
});
