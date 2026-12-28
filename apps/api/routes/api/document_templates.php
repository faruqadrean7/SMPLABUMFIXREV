<?php

use App\Http\Controllers\Api\V1\DocumentTemplateController;
use Illuminate\Support\Facades\Route;

// =========================================================================
// TPL-00 / TPL-01 / TPL-02: TEMPLATE RAPOR & SURAT TU
// =========================================================================
Route::middleware([
    'auth:sanctum',
    'permission:academic.report.manage,tata_usaha.manage,executive.approval.manage',
])->group(function () {
    Route::get('/document-templates/variables', [DocumentTemplateController::class, 'variables']);
    Route::get('/document-templates', [DocumentTemplateController::class, 'index']);
    Route::post('/document-templates', [DocumentTemplateController::class, 'store']);
    Route::get('/document-templates/{id}', [DocumentTemplateController::class, 'show']);
    Route::post('/document-templates/{id}/clone', [DocumentTemplateController::class, 'cloneVersion']);

    Route::patch('/document-template-versions/{versionId}', [DocumentTemplateController::class, 'updateDraft']);
    Route::post('/document-template-versions/{versionId}/validate', [DocumentTemplateController::class, 'validateVersion']);
    Route::post('/document-template-versions/{versionId}/preview', [DocumentTemplateController::class, 'previewVersion']);
    Route::post('/document-template-versions/{versionId}/submit', [DocumentTemplateController::class, 'submitVersion']);
    Route::post('/document-template-versions/{versionId}/review', [DocumentTemplateController::class, 'reviewVersion']);
    Route::post('/document-template-versions/{versionId}/activate', [DocumentTemplateController::class, 'activateVersion']);
});
