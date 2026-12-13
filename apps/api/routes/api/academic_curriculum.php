<?php

use App\Http\Controllers\Api\V1\AcademicCurriculumController;
use Illuminate\Support\Facades\Route;

// =========================================================================
// MODUL 04: AKADEMIK & KURIKULUM
// =========================================================================
Route::middleware(['auth:sanctum', 'permission:academic.schedule.read,academic.grade.read,academic.journal.read,master.subject.manage,master.class.manage,master.academic_year.manage'])->group(function () {
    Route::get('/akademik/summary', [AcademicCurriculumController::class, 'summary']);
    Route::get('/akademik/subjects-lookup', [AcademicCurriculumController::class, 'subjectsLookup']);
    Route::get('/akademik/teachers-lookup', [AcademicCurriculumController::class, 'teachersLookup']);
    Route::get('/akademik/classes-lookup', [AcademicCurriculumController::class, 'classesLookup']);
    Route::get('/akademik/teaching-assignments', [AcademicCurriculumController::class, 'teachingAssignments']);
    Route::get('/akademik/homerooms', [AcademicCurriculumController::class, 'homerooms']);
    Route::get('/akademik/curriculums', [AcademicCurriculumController::class, 'indexCurriculums']);
    Route::get('/akademik/learning-outcomes', [AcademicCurriculumController::class, 'indexLearningOutcomes']);
    Route::get('/akademik/calendar-events', [AcademicCurriculumController::class, 'indexCalendarEvents']);
    Route::get('/akademik/lesson-modules', [AcademicCurriculumController::class, 'indexLessonModules']);
    Route::get('/akademik/assessments', [AcademicCurriculumController::class, 'indexAssessments']);
});

Route::middleware(['auth:sanctum', 'permission:academic.schedule.manage,academic.grade.write,master.subject.manage,master.class.manage,master.academic_year.manage'])->group(function () {
    Route::patch('/akademik/homerooms/{id}', [AcademicCurriculumController::class, 'assignHomeroom']);

    Route::post('/akademik/curriculums', [AcademicCurriculumController::class, 'storeCurriculum']);
    Route::patch('/akademik/curriculums/{id}', [AcademicCurriculumController::class, 'updateCurriculum']);
    Route::delete('/akademik/curriculums/{id}', [AcademicCurriculumController::class, 'destroyCurriculum']);

    Route::post('/akademik/learning-outcomes', [AcademicCurriculumController::class, 'storeLearningOutcome']);
    Route::patch('/akademik/learning-outcomes/{id}', [AcademicCurriculumController::class, 'updateLearningOutcome']);
    Route::delete('/akademik/learning-outcomes/{id}', [AcademicCurriculumController::class, 'destroyLearningOutcome']);

    Route::post('/akademik/calendar-events', [AcademicCurriculumController::class, 'storeCalendarEvent']);
    Route::patch('/akademik/calendar-events/{id}', [AcademicCurriculumController::class, 'updateCalendarEvent']);
    Route::delete('/akademik/calendar-events/{id}', [AcademicCurriculumController::class, 'destroyCalendarEvent']);

    Route::post('/akademik/lesson-modules', [AcademicCurriculumController::class, 'storeLessonModule']);
    Route::patch('/akademik/lesson-modules/{id}', [AcademicCurriculumController::class, 'updateLessonModule']);
    Route::delete('/akademik/lesson-modules/{id}', [AcademicCurriculumController::class, 'destroyLessonModule']);

    Route::post('/akademik/assessments', [AcademicCurriculumController::class, 'storeAssessment']);
    Route::patch('/akademik/assessments/{id}', [AcademicCurriculumController::class, 'updateAssessment']);
    Route::delete('/akademik/assessments/{id}', [AcademicCurriculumController::class, 'destroyAssessment']);
});
