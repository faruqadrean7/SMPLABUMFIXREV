<?php

use App\Http\Controllers\Api\V1\TataUsahaController;
use Illuminate\Support\Facades\Route;

// =========================================================================
// MODUL 01: TATA USAHA (TU)
// =========================================================================
Route::middleware(['auth:sanctum', 'permission:tata_usaha.manage,master.student.read'])->group(function () {
    Route::get('/tata-usaha/dashboard', [TataUsahaController::class, 'dashboard']);
    Route::get('/tata-usaha/letters', [TataUsahaController::class, 'indexLetters']);
    Route::get('/tata-usaha/documents', [TataUsahaController::class, 'indexDocuments']);
    Route::get('/tata-usaha/service-requests', [TataUsahaController::class, 'indexServiceRequests']);
    Route::get('/tata-usaha/agendas', [TataUsahaController::class, 'indexAgendas']);
});

Route::middleware(['auth:sanctum', 'permission:tata_usaha.manage'])->group(function () {
    Route::put('/tata-usaha/numbering-config', [TataUsahaController::class, 'updateNumberingConfig']);

    Route::post('/tata-usaha/letters', [TataUsahaController::class, 'storeLetter']);
    Route::patch('/tata-usaha/letters/{id}/dispose', [TataUsahaController::class, 'disposeLetter']);
    Route::delete('/tata-usaha/letters/{id}', [TataUsahaController::class, 'destroyLetter']);

    Route::post('/tata-usaha/documents', [TataUsahaController::class, 'storeDocument']);
    Route::delete('/tata-usaha/documents/{id}', [TataUsahaController::class, 'destroyDocument']);

    Route::post('/tata-usaha/service-requests', [TataUsahaController::class, 'storeServiceRequest']);
    Route::patch('/tata-usaha/service-requests/{id}/process', [TataUsahaController::class, 'processServiceRequest']);

    Route::post('/tata-usaha/agendas', [TataUsahaController::class, 'storeAgenda']);
    Route::patch('/tata-usaha/agendas/{id}', [TataUsahaController::class, 'updateAgenda']);
    Route::delete('/tata-usaha/agendas/{id}', [TataUsahaController::class, 'destroyAgenda']);
});
