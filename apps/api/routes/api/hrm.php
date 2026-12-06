<?php

use App\Http\Controllers\Api\V1\HrmController;
use Illuminate\Support\Facades\Route;

// =========================================================================
// MODUL 02: KEPEGAWAIAN (HRM)
// =========================================================================
Route::middleware(['auth:sanctum', 'permission:kepegawaian.manage,master.teacher.manage'])->group(function () {
    Route::get('/hrm/employees-lookup', [HrmController::class, 'employeesLookup']);
    Route::get('/hrm/educations', [HrmController::class, 'educations']);
    Route::get('/hrm/careers', [HrmController::class, 'careers']);
    Route::get('/hrm/certifications', [HrmController::class, 'certifications']);

    Route::get('/hrm/contracts', [HrmController::class, 'indexContracts']);
    Route::post('/hrm/contracts', [HrmController::class, 'storeContract']);
    Route::delete('/hrm/contracts/{id}', [HrmController::class, 'destroyContract']);

    Route::get('/hrm/assignments', [HrmController::class, 'indexAssignments']);
    Route::post('/hrm/assignments', [HrmController::class, 'storeAssignment']);
    Route::delete('/hrm/assignments/{id}', [HrmController::class, 'destroyAssignment']);

    Route::get('/hrm/performance-reviews', [HrmController::class, 'indexPerformanceReviews']);
    Route::post('/hrm/performance-reviews', [HrmController::class, 'storePerformanceReview']);

    Route::get('/hrm/payrolls', [HrmController::class, 'indexPayrolls']);
    Route::post('/hrm/payrolls', [HrmController::class, 'storePayroll']);

    Route::get('/hrm/offboardings', [HrmController::class, 'indexOffboardings']);
    Route::post('/hrm/offboardings', [HrmController::class, 'storeOffboarding']);

    Route::get('/hrm/families', [HrmController::class, 'indexFamilies']);
    Route::post('/hrm/families', [HrmController::class, 'storeFamily']);
    Route::delete('/hrm/families/{id}', [HrmController::class, 'destroyFamily']);
});
