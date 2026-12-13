<?php

use App\Http\Controllers\Api\V1\KesiswaanController;
use Illuminate\Support\Facades\Route;

// =========================================================================
// MODUL 03: KESISWAAN (Mutasi, Kenaikan Kelas, Kelulusan, Beasiswa, OSIS, Alumni, Kartu Pelajar)
// =========================================================================
Route::middleware(['auth:sanctum', 'permission:student.point.read,master.student.read'])->group(function () {
    Route::get('/kesiswaan/summary', [KesiswaanController::class, 'summary']);
    Route::get('/kesiswaan/academic-years-lookup', [KesiswaanController::class, 'academicYearsLookup']);
    Route::get('/kesiswaan/students-lookup', [KesiswaanController::class, 'studentsLookup']);
    Route::get('/kesiswaan/classes-lookup', [KesiswaanController::class, 'classesLookup']);
    Route::get('/kesiswaan/class-histories', [KesiswaanController::class, 'classHistories']);
    Route::get('/kesiswaan/alumni', [KesiswaanController::class, 'alumni']);
    Route::get('/kesiswaan/mutations', [KesiswaanController::class, 'indexMutations']);
    Route::get('/kesiswaan/scholarships', [KesiswaanController::class, 'indexScholarships']);
    Route::get('/kesiswaan/organizations', [KesiswaanController::class, 'indexOrganizations']);
    Route::get('/kesiswaan/families', [KesiswaanController::class, 'indexFamilies']);
    Route::get('/kesiswaan/students/{id}/card-pdf', [KesiswaanController::class, 'downloadStudentCardPdf']);
});

Route::middleware(['auth:sanctum', 'permission:student.point.write,master.student.write'])->group(function () {
    Route::patch('/kesiswaan/students/{id}/profile', [KesiswaanController::class, 'updateStudentProfile']);

    Route::post('/kesiswaan/promote', [KesiswaanController::class, 'promote']);
    Route::post('/kesiswaan/graduate', [KesiswaanController::class, 'graduate']);

    Route::patch('/kesiswaan/alumni/{id}', [KesiswaanController::class, 'updateAlumni']);
    Route::delete('/kesiswaan/alumni/{id}', [KesiswaanController::class, 'destroyAlumni']);

    Route::post('/kesiswaan/mutations', [KesiswaanController::class, 'storeMutation']);
    Route::patch('/kesiswaan/mutations/{id}', [KesiswaanController::class, 'updateMutation']);
    Route::delete('/kesiswaan/mutations/{id}', [KesiswaanController::class, 'destroyMutation']);

    Route::post('/kesiswaan/scholarships', [KesiswaanController::class, 'storeScholarship']);
    Route::patch('/kesiswaan/scholarships/{id}', [KesiswaanController::class, 'updateScholarship']);
    Route::delete('/kesiswaan/scholarships/{id}', [KesiswaanController::class, 'destroyScholarship']);

    Route::post('/kesiswaan/organizations', [KesiswaanController::class, 'storeOrganization']);
    Route::patch('/kesiswaan/organizations/{id}', [KesiswaanController::class, 'updateOrganization']);
    Route::delete('/kesiswaan/organizations/{id}', [KesiswaanController::class, 'destroyOrganization']);

    Route::post('/kesiswaan/families', [KesiswaanController::class, 'storeFamily']);
    Route::patch('/kesiswaan/families/{studentId}/guardians/{guardianId}', [KesiswaanController::class, 'updateFamily']);
    Route::delete('/kesiswaan/families/{studentId}/guardians/{guardianId}', [KesiswaanController::class, 'destroyFamilyGuardian']);
});
