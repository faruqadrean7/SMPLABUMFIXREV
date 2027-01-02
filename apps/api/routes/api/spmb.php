<?php

use App\Http\Controllers\Api\V1\PPDBAccountController;
use App\Http\Controllers\Api\V1\PPDBApplicationController;
use App\Http\Controllers\Api\V1\PPDBDocumentController;
use App\Http\Controllers\Api\V1\PPDBEnrollmentController;
use App\Http\Controllers\Api\V1\PPDBInitialFlowController;
use App\Http\Controllers\Api\V1\PPDBReceiptAndStatsController;
use App\Http\Controllers\Api\V1\PPDBRequirementController;
use App\Http\Controllers\Api\V1\PPDBResultController;
use App\Http\Controllers\Api\V1\PPDBScheduleController;
use App\Http\Controllers\Api\V1\PPDBSelectionController;
use App\Http\Controllers\Api\V1\PPDBTrackController;
use App\Http\Controllers\Api\V1\PPDBUniformController;
use App\Http\Controllers\Api\V1\PPDBVerificationController;
use App\Http\Controllers\Api\V1\PPDBWaveController;
use Illuminate\Support\Facades\Route;

// =========================================================================
// BE-PPDB-01: PPDB - Konfigurasi Gelombang, Jalur & Syarat Publik
// =========================================================================
Route::middleware('throttle:120,1')->group(function () {
    Route::get('/public/spmb/waves', [PPDBWaveController::class, 'publicIndex']);
    Route::get('/public/spmb/waves/active', [PPDBWaveController::class, 'active']);
    Route::get('/public/spmb/waves/{id}', [PPDBWaveController::class, 'publicShow']);
    Route::get('/public/spmb/tracks', [PPDBTrackController::class, 'publicIndex']);
    Route::get('/public/spmb/tracks/{id}', [PPDBTrackController::class, 'publicShow']);

    // Jadwal PPDB global (tampil di landing publik & dashboard calon siswa)
    Route::get('/public/spmb/schedule', [PPDBScheduleController::class, 'publicShow']);
});

// =========================================================================
// BE-PPDB-07: PPDB - Pengumuman Hasil Seleksi Publik
// =========================================================================
Route::post('/public/spmb/results/check', [PPDBResultController::class, 'check'])->middleware('throttle:30,5');
Route::get('/public/spmb/stats', [PPDBReceiptAndStatsController::class, 'stats']);

Route::middleware(['auth:sanctum', 'permission:ppdb.wave.manage,ppdb.applicant.read,ppdb.applicant.verify,ppdb.selection.run'])->group(function () {
    Route::get('/spmb/waves', [PPDBWaveController::class, 'index']);
    Route::get('/spmb/waves/{id}', [PPDBWaveController::class, 'show']);
    Route::get('/spmb/tracks', [PPDBTrackController::class, 'index']);
    Route::get('/spmb/tracks/{id}', [PPDBTrackController::class, 'show']);
});

Route::middleware(['auth:sanctum', 'permission:ppdb.wave.manage'])->group(function () {
    // Waves
    Route::post('/spmb/waves', [PPDBWaveController::class, 'store']);
    Route::put('/spmb/waves/{id}', [PPDBWaveController::class, 'update']);
    Route::delete('/spmb/waves/{id}', [PPDBWaveController::class, 'destroy']);

    // Tracks
    Route::post('/spmb/tracks', [PPDBTrackController::class, 'store']);
    Route::put('/spmb/tracks/{id}', [PPDBTrackController::class, 'update']);
    Route::delete('/spmb/tracks/{id}', [PPDBTrackController::class, 'destroy']);

    // Jadwal PPDB global
    Route::get('/spmb/schedule', [PPDBScheduleController::class, 'show']);
    Route::put('/spmb/schedule', [PPDBScheduleController::class, 'update']);

    // Requirements
    Route::get('/spmb/requirements', [PPDBRequirementController::class, 'index']);
    Route::post('/spmb/requirements', [PPDBRequirementController::class, 'store']);
    Route::get('/spmb/requirements/{id}', [PPDBRequirementController::class, 'show']);
    Route::put('/spmb/requirements/{id}', [PPDBRequirementController::class, 'update']);
    Route::delete('/spmb/requirements/{id}', [PPDBRequirementController::class, 'destroy']);
});

// =========================================================================
// BE-PPDB-02: PPDB - Akun Calon Siswa & Verifikasi OTP
// =========================================================================
Route::post('/spmb/register', [PPDBAccountController::class, 'register'])->middleware('throttle:20,5');
Route::post('/spmb/verify-otp', [PPDBAccountController::class, 'verifyOtp'])->middleware('throttle:15,5');
Route::post('/spmb/resend-otp', [PPDBAccountController::class, 'resendOtp'])->middleware('throttle:10,5');
Route::post('/spmb/check-nik', [PPDBAccountController::class, 'checkNik'])->middleware('throttle:15,5');
Route::post('/spmb/login', [PPDBAccountController::class, 'login'])->middleware('throttle:20,5');

Route::middleware('auth:sanctum')->group(function () {
    Route::get('/spmb/me', [PPDBAccountController::class, 'me']);

    // =====================================================================
    // BE-PPDB-03: PPDB - Form Pendaftaran Bertahap
    // =====================================================================
    Route::get('/spmb/applications', [PPDBApplicationController::class, 'index']);
    Route::post('/spmb/applications', [PPDBApplicationController::class, 'store']);
    Route::get('/spmb/applications/{id}', [PPDBApplicationController::class, 'show']);
    Route::patch('/spmb/applications/{id}/steps/{step}', [PPDBApplicationController::class, 'updateStep']);
    Route::post('/spmb/applications/{id}/submit', [PPDBApplicationController::class, 'submit']);

    // =====================================================================
    // BE-PPDB-04: PPDB - Upload Berkas Pendaftar
    // =====================================================================
    Route::get('/spmb/applications/{id}/documents', [PPDBDocumentController::class, 'index']);
    Route::post('/spmb/applications/{id}/documents', [PPDBDocumentController::class, 'store']);
    Route::delete('/spmb/applications/{id}/documents/{documentId}', [PPDBDocumentController::class, 'destroy']);
    Route::get('/spmb/applications/{id}/documents/{documentId}/download', [PPDBDocumentController::class, 'download']);

    // =====================================================================
    // BE-PPDB-05: PPDB - Verifikasi Berkas & Aplikasi
    // =====================================================================
    Route::middleware('permission:ppdb.applicant.verify')->group(function () {
        Route::patch('/spmb/documents/{id}/verify', [PPDBVerificationController::class, 'verifyDocument']);
        Route::patch('/spmb/applications/{id}/verify', [PPDBVerificationController::class, 'verifyApplication']);
    });

    // =====================================================================
    // BE-PPDB-06: PPDB - Seleksi & Ranking
    // =====================================================================
    Route::middleware('permission:ppdb.selection.run')->group(function () {
        Route::post('/spmb/waves/{id}/rank', [PPDBSelectionController::class, 'rank']);
        Route::get('/spmb/waves/{id}/rankings', [PPDBSelectionController::class, 'rankings']);
        Route::patch('/spmb/applications/{id}/decision', [PPDBSelectionController::class, 'overrideDecision']);
        Route::post('/spmb/waves/{id}/publish-results', [PPDBSelectionController::class, 'publishResults']);
        Route::post('/spmb/waves/{id}/escalate-waitlist', [PPDBSelectionController::class, 'escalateWaitlist']);
    });

    // =====================================================================
    // BE-PPDB-08: PPDB - Daftar Ulang & Konversi ke Siswa
    // =====================================================================
    Route::post('/spmb/applications/{id}/re-register', [PPDBEnrollmentController::class, 'reRegister']);
    Route::post('/spmb/applications/bulk-enroll', [PPDBEnrollmentController::class, 'bulkEnroll'])
        ->middleware('permission:ppdb.applicant.verify');
    Route::post('/spmb/applications/{id}/enroll', [PPDBEnrollmentController::class, 'enroll'])
        ->middleware('permission:ppdb.applicant.verify');
    Route::post('/spmb/applications/{id}/send-portal-accounts', [PPDBEnrollmentController::class, 'sendPortalAccounts'])
        ->middleware('permission:ppdb.applicant.verify');

    // =====================================================================
    // BE-PPDB-09: PPDB - Bukti Pendaftaran & Statistik
    // =====================================================================
    Route::get('/spmb/applications/{id}/receipt', [PPDBReceiptAndStatsController::class, 'receipt']);
    Route::get('/spmb/stats', [PPDBReceiptAndStatsController::class, 'stats']);

    // =====================================================================
    // PPDB Flow Baru 4 Tahap: Pendaftaran Awal, Seleksi, Daftar Ulang, & Bukti Bayar
    // =====================================================================
    Route::get('/spmb/student/selection-dashboard', [PPDBInitialFlowController::class, 'studentSelectionDashboard']);
    Route::post('/spmb/applications/{id}/re-registration-data', [PPDBInitialFlowController::class, 'submitReRegistrationData']);
    Route::get('/spmb/applications/{id}/payment-proof/{type}', [PPDBInitialFlowController::class, 'downloadPaymentProof'])
        ->whereIn('type', ['initial', 're-registration', 'dpp', 'uniform']);
    Route::get('/spmb/applications/{id}/digital-receipt/{kind}', [PPDBInitialFlowController::class, 'downloadDigitalReceipt'])
        ->whereIn('kind', ['dpp', 'uniform']);

    Route::post('/spmb/applications/classify-wave-stage', [PPDBInitialFlowController::class, 'classifyWaveStage'])
        ->middleware('permission:ppdb.applicant.verify,ppdb.selection.run,ppdb.wave.manage');
    Route::post('/spmb/applications/bulk-issue-account', [PPDBInitialFlowController::class, 'bulkIssueAccount'])
        ->middleware('permission:ppdb.applicant.verify');
    Route::post('/spmb/applications/{id}/issue-account', [PPDBInitialFlowController::class, 'adminIssueAccount'])
        ->middleware('permission:ppdb.applicant.verify');
    Route::patch('/spmb/applications/{id}/document-deadline/extend', [PPDBInitialFlowController::class, 'extendDocumentDeadline'])
        ->middleware('permission:ppdb.applicant.verify');
    Route::get('/spmb/selection-stage/template', [PPDBInitialFlowController::class, 'exportSelectionTemplate'])
        ->middleware('permission:ppdb.selection.run');
    Route::get('/spmb/re-registration/export', [PPDBInitialFlowController::class, 'exportReRegistration'])
        ->middleware('permission:ppdb.applicant.read,ppdb.applicant.verify');
    Route::get('/spmb/exports/applications', [PPDBInitialFlowController::class, 'exportStage'])
        ->middleware('permission:ppdb.applicant.read,ppdb.applicant.verify');
    Route::post('/spmb/selection-stage/import-preview', [PPDBInitialFlowController::class, 'previewSelectionImport'])
        ->middleware('permission:ppdb.selection.run');
    Route::post('/spmb/selection-stage/bulk', [PPDBInitialFlowController::class, 'bulkUpdateSelection'])
        ->middleware('permission:ppdb.selection.run');
    Route::patch('/spmb/applications/{id}/selection-stage', [PPDBInitialFlowController::class, 'adminUpdateSelection'])
        ->middleware('permission:ppdb.selection.run');
    Route::post('/spmb/applications/bulk-reregistration-verify', [PPDBInitialFlowController::class, 'bulkVerifyReRegistration'])
        ->middleware('permission:ppdb.applicant.verify');
    Route::post('/spmb/applications/bulk-va-blast', [PPDBInitialFlowController::class, 'bulkVaBlast'])
        ->middleware('permission:ppdb.applicant.verify');
    Route::patch('/spmb/applications/{id}/re-registration/verify', [PPDBInitialFlowController::class, 'adminVerifyReRegistration'])
        ->middleware('permission:ppdb.applicant.verify');
    Route::patch('/spmb/applications/{id}/re-registration-payments', [PPDBInitialFlowController::class, 'adminVerifyPayments'])
        ->middleware('permission:ppdb.applicant.verify');

    // =====================================================================
    // SPMB Sub-Menu Seragam: Master Item, Checklist Penyerahan & Rekap
    // =====================================================================
    Route::get('/spmb/uniform-items', [PPDBUniformController::class, 'itemsIndex']);
    Route::post('/spmb/uniform-items', [PPDBUniformController::class, 'storeItem'])
        ->middleware('permission:ppdb.applicant.verify,ppdb.wave.manage');
    Route::patch('/spmb/uniform-items/{id}', [PPDBUniformController::class, 'updateItem'])
        ->middleware('permission:ppdb.applicant.verify,ppdb.wave.manage');
    Route::delete('/spmb/uniform-items/{id}', [PPDBUniformController::class, 'destroyItem'])
        ->middleware('permission:ppdb.applicant.verify,ppdb.wave.manage');
    Route::get('/spmb/uniform-distributions', [PPDBUniformController::class, 'distributions'])
        ->middleware('permission:ppdb.applicant.read,ppdb.applicant.verify,ppdb.wave.manage');
    Route::patch('/spmb/applications/{id}/uniforms', [PPDBUniformController::class, 'updateApplicantUniforms'])
        ->middleware('permission:ppdb.applicant.verify,ppdb.wave.manage');
});

// Pendaftaran Awal Publik (tanpa login) & Daftar Program Tetap
Route::get('/public/spmb/programs', [PPDBInitialFlowController::class, 'fixedPrograms']);
Route::post('/public/spmb/initial-register', [PPDBInitialFlowController::class, 'publicRegister'])->middleware('throttle:20,5');
