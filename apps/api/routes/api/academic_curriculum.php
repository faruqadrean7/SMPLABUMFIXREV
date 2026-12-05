<?php

use App\Http\Controllers\Api\V1\AcademicCurriculumController;
use Illuminate\Support\Facades\Route;

// =========================================================================
// MODUL 04: AKADEMIK & KURIKULUM
// =========================================================================
Route::middleware(['auth:sanctum', 'permission:academic.schedule.read,academic.grade.read,master.subject.manage,master.class.manage,master.academic_year.manage'])->group(function () {
    Route::get('/akademik/subjects-lookup', [AcademicCurriculumController::class, 'subjectsLookup']);
    Route::get('/akademik/teaching-assignments', [AcademicCurriculumController::class, 'teachingAssignments']);
    Route::get('/akademik/homerooms', [AcademicCurriculumController::class, 'homerooms']);
    Route::get('/akademik/curriculums', [AcademicCurriculumController::class, 'indexCurriculums']);
    Route::get('/akademik/learning-outcomes', [AcademicCurriculumController::class, 'indexLearningOutcomes']);
    Route::get('/akademik/calendar-events', [AcademicCurriculumController::class, 'indexCalendarEvents']);
    Route::get('/akademik/lesson-modules', [AcademicCurriculumController::class, 'indexLessonModules']);
    Route::get('/akademik/assessments', [AcademicCurriculumController::class, 'indexAssessments']);
});

Route::middleware(['auth:sanctum', 'permission:academic.schedule.manage,academic.grade.write,master.subject.manage,master.academic_year.manage'])->group(function () {
    Route::post('/akademik/curriculums', [AcademicCurriculumController::class, 'storeCurriculum']);
    Route::post('/akademik/learning-outcomes', [AcademicCurriculumController::class, 'storeLearningOutcome']);
    Route::post('/akademik/calendar-events', [AcademicCurriculumController::class, 'storeCalendarEvent']);
    Route::post('/akademik/lesson-modules', [AcademicCurriculumController::class, 'storeLessonModule']);
    Route::post('/akademik/assessments', [AcademicCurriculumController::class, 'storeAssessment']);
});
