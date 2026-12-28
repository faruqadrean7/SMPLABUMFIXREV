<?php

use App\Http\Controllers\Api\V1\TataUsahaController;
use App\Http\Controllers\Api\V1\UnifiedCalendarController;
use Illuminate\Support\Facades\Route;

// =========================================================================
// MODUL 01: TATA USAHA (TU)
// =========================================================================
Route::middleware(['auth:sanctum', 'permission:tata_usaha.manage,master.student.read,executive.approval.manage'])->group(function () {
    Route::get('/tata-usaha/dashboard', [TataUsahaController::class, 'dashboard']);
    Route::get('/tata-usaha/letters', [TataUsahaController::class, 'indexLetters']);
    Route::get('/tata-usaha/documents', [TataUsahaController::class, 'indexDocuments']);
    Route::get('/tata-usaha/service-requests', [TataUsahaController::class, 'indexServiceRequests']);
    Route::get('/tata-usaha/agendas', [TataUsahaController::class, 'indexAgendas']);
    Route::get('/calendar/unified', [UnifiedCalendarController::class, 'index']);
});

// Disposisi surat masuk: dapat dilakukan admin TU maupun Kepala Sekolah (executive.approval.manage)
Route::middleware(['auth:sanctum', 'permission:tata_usaha.manage,executive.approval.manage'])->group(function () {
    Route::patch('/tata-usaha/letters/{id}/dispose', [TataUsahaController::class, 'disposeLetter']);
    Route::get('/tata-usaha/letters/{id}/disposition-pdf', [TataUsahaController::class, 'dispositionPdf']);
});

Route::middleware(['auth:sanctum', 'permission:tata_usaha.manage'])->group(function () {
    Route::put('/tata-usaha/numbering-config', [TataUsahaController::class, 'updateNumberingConfig']);

    Route::post('/tata-usaha/letters', [TataUsahaController::class, 'storeLetter']);
    Route::put('/tata-usaha/letters/{id}', [TataUsahaController::class, 'updateLetter']);
    Route::patch('/tata-usaha/letters/{id}', [TataUsahaController::class, 'updateLetter']);
    Route::delete('/tata-usaha/letters/{id}', [TataUsahaController::class, 'destroyLetter']);

    Route::post('/tata-usaha/documents', [TataUsahaController::class, 'storeDocument']);
    Route::put('/tata-usaha/documents/{id}', [TataUsahaController::class, 'updateDocument']);
    Route::patch('/tata-usaha/documents/{id}', [TataUsahaController::class, 'updateDocument']);
    Route::delete('/tata-usaha/documents/{id}', [TataUsahaController::class, 'destroyDocument']);

    Route::post('/tata-usaha/service-requests', [TataUsahaController::class, 'storeServiceRequest']);
    Route::patch('/tata-usaha/service-requests/{id}/process', [TataUsahaController::class, 'processServiceRequest']);

    Route::post('/tata-usaha/agendas', [TataUsahaController::class, 'storeAgenda']);
    Route::patch('/tata-usaha/agendas/{id}', [TataUsahaController::class, 'updateAgenda']);
    Route::delete('/tata-usaha/agendas/{id}', [TataUsahaController::class, 'destroyAgenda']);
});

Route::middleware('auth:sanctum')->get('/tata-usaha/service-requests/{id}/pdf', [TataUsahaController::class, 'serviceRequestPdf']);
