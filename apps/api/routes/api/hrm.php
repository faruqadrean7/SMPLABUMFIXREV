<?php

use App\Http\Controllers\Api\V1\HrmController;
use Illuminate\Support\Facades\Route;

// =========================================================================
// MODUL 02: KEPEGAWAIAN (HRM)
// =========================================================================
Route::middleware(['auth:sanctum', 'permission:kepegawaian.manage,master.teacher.manage'])->group(function () {
    Route::get('/hrm/summary', [HrmController::class, 'summary']);
    Route::get('/hrm/workload-recap', [HrmController::class, 'workloadRecap']);

    Route::get('/hrm/employees-lookup', [HrmController::class, 'employeesLookup']);
    Route::patch('/hrm/employees/{id}/status', [HrmController::class, 'updateEmployeeStatus']);

    Route::get('/hrm/educations', [HrmController::class, 'educations']);
    Route::post('/hrm/educations', [HrmController::class, 'storeEducation']);
    Route::patch('/hrm/educations/{id}', [HrmController::class, 'updateEducation']);
    Route::delete('/hrm/educations/{id}', [HrmController::class, 'destroyEducation']);

    Route::get('/hrm/careers', [HrmController::class, 'careers']);
    Route::post('/hrm/careers', [HrmController::class, 'storeCareer']);
    Route::patch('/hrm/careers/{id}', [HrmController::class, 'updateCareer']);
    Route::delete('/hrm/careers/{id}', [HrmController::class, 'destroyCareer']);

    Route::get('/hrm/certifications', [HrmController::class, 'certifications']);
    Route::post('/hrm/certifications', [HrmController::class, 'storeCertification']);
    Route::patch('/hrm/certifications/{id}', [HrmController::class, 'updateCertification']);
    Route::delete('/hrm/certifications/{id}', [HrmController::class, 'destroyCertification']);

    Route::get('/hrm/contracts', [HrmController::class, 'indexContracts']);
    Route::post('/hrm/contracts', [HrmController::class, 'storeContract']);
    Route::patch('/hrm/contracts/{id}', [HrmController::class, 'updateContract']);
    Route::delete('/hrm/contracts/{id}', [HrmController::class, 'destroyContract']);

    Route::get('/hrm/assignments', [HrmController::class, 'indexAssignments']);
    Route::post('/hrm/assignments', [HrmController::class, 'storeAssignment']);
    Route::patch('/hrm/assignments/{id}', [HrmController::class, 'updateAssignment']);
    Route::delete('/hrm/assignments/{id}', [HrmController::class, 'destroyAssignment']);

    Route::get('/hrm/performance-reviews', [HrmController::class, 'indexPerformanceReviews']);
    Route::post('/hrm/performance-reviews', [HrmController::class, 'storePerformanceReview']);
    Route::patch('/hrm/performance-reviews/{id}', [HrmController::class, 'updatePerformanceReview']);
    Route::delete('/hrm/performance-reviews/{id}', [HrmController::class, 'destroyPerformanceReview']);

    Route::get('/hrm/payrolls', [HrmController::class, 'indexPayrolls']);
    Route::post('/hrm/payrolls', [HrmController::class, 'storePayroll']);
    Route::patch('/hrm/payrolls/{id}', [HrmController::class, 'updatePayroll']);
    Route::delete('/hrm/payrolls/{id}', [HrmController::class, 'destroyPayroll']);
    Route::get('/hrm/payrolls/{id}/pdf', [HrmController::class, 'downloadPayrollPdf']);

    Route::get('/hrm/offboardings', [HrmController::class, 'indexOffboardings']);
    Route::post('/hrm/offboardings', [HrmController::class, 'storeOffboarding']);
    Route::patch('/hrm/offboardings/{id}', [HrmController::class, 'updateOffboarding']);
    Route::delete('/hrm/offboardings/{id}', [HrmController::class, 'destroyOffboarding']);

    Route::get('/hrm/families', [HrmController::class, 'indexFamilies']);
    Route::post('/hrm/families', [HrmController::class, 'storeFamily']);
    Route::patch('/hrm/families/{id}', [HrmController::class, 'updateFamily']);
    Route::delete('/hrm/families/{id}', [HrmController::class, 'destroyFamily']);
});
