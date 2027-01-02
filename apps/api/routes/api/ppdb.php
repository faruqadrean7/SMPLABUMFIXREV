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
    Route::get('/public/ppdb/waves', [PPDBWaveController::class, 'publicIndex']);
    Route::get('/public/ppdb/waves/active', [PPDBWaveController::class, 'active']);
    Route::get('/public/ppdb/waves/{id}', [PPDBWaveController::class, 'publicShow']);
    Route::get('/public/ppdb/tracks', [PPDBTrackController::class, 'publicIndex']);
    Route::get('/public/ppdb/tracks/{id}', [PPDBTrackController::class, 'publicShow']);

    // Jadwal PPDB global (tampil di landing publik & dashboard calon siswa)
    Route::get('/public/ppdb/schedule', [PPDBScheduleController::class, 'publicShow']);
});

// =========================================================================
// BE-PPDB-07: PPDB - Pengumuman Hasil Seleksi Publik
// =========================================================================
Route::post('/public/ppdb/results/check', [PPDBResultController::class, 'check'])->middleware('throttle:30,5');
Route::get('/public/ppdb/stats', [PPDBReceiptAndStatsController::class, 'stats']);

Route::middleware(['auth:sanctum', 'permission:ppdb.wave.manage,ppdb.applicant.read,ppdb.applicant.verify,ppdb.selection.run'])->group(function () {
    Route::get('/ppdb/waves', [PPDBWaveController::class, 'index']);
    Route::get('/ppdb/waves/{id}', [PPDBWaveController::class, 'show']);
    Route::get('/ppdb/tracks', [PPDBTrackController::class, 'index']);
    Route::get('/ppdb/tracks/{id}', [PPDBTrackController::class, 'show']);
});

Route::middleware(['auth:sanctum', 'permission:ppdb.wave.manage'])->group(function () {
    // Waves
    Route::post('/ppdb/waves', [PPDBWaveController::class, 'store']);
    Route::put('/ppdb/waves/{id}', [PPDBWaveController::class, 'update']);
    Route::delete('/ppdb/waves/{id}', [PPDBWaveController::class, 'destroy']);

    // Tracks
    Route::post('/ppdb/tracks', [PPDBTrackController::class, 'store']);
    Route::put('/ppdb/tracks/{id}', [PPDBTrackController::class, 'update']);
    Route::delete('/ppdb/tracks/{id}', [PPDBTrackController::class, 'destroy']);

    // Jadwal PPDB global
    Route::get('/ppdb/schedule', [PPDBScheduleController::class, 'show']);
    Route::put('/ppdb/schedule', [PPDBScheduleController::class, 'update']);

    // Requirements
    Route::get('/ppdb/requirements', [PPDBRequirementController::class, 'index']);
    Route::post('/ppdb/requirements', [PPDBRequirementController::class, 'store']);
    Route::get('/ppdb/requirements/{id}', [PPDBRequirementController::class, 'show']);
    Route::put('/ppdb/requirements/{id}', [PPDBRequirementController::class, 'update']);
    Route::delete('/ppdb/requirements/{id}', [PPDBRequirementController::class, 'destroy']);
});

// =========================================================================
// BE-PPDB-02: PPDB - Akun Calon Siswa & Verifikasi OTP
// =========================================================================
Route::post('/ppdb/register', [PPDBAccountController::class, 'register'])->middleware('throttle:20,5');
Route::post('/ppdb/verify-otp', [PPDBAccountController::class, 'verifyOtp'])->middleware('throttle:15,5');
Route::post('/ppdb/resend-otp', [PPDBAccountController::class, 'resendOtp'])->middleware('throttle:10,5');
Route::post('/ppdb/check-nik', [PPDBAccountController::class, 'checkNik'])->middleware('throttle:15,5');
Route::post('/ppdb/login', [PPDBAccountController::class, 'login'])->middleware('throttle:20,5');

Route::middleware('auth:sanctum')->group(function () {
    Route::get('/ppdb/me', [PPDBAccountController::class, 'me']);

    // =====================================================================
    // BE-PPDB-03: PPDB - Form Pendaftaran Bertahap
    // =====================================================================
    Route::get('/ppdb/applications', [PPDBApplicationController::class, 'index']);
    Route::post('/ppdb/applications', [PPDBApplicationController::class, 'store']);
    Route::get('/ppdb/applications/{id}', [PPDBApplicationController::class, 'show']);
    Route::patch('/ppdb/applications/{id}/steps/{step}', [PPDBApplicationController::class, 'updateStep']);
    Route::post('/ppdb/applications/{id}/submit', [PPDBApplicationController::class, 'submit']);

    // =====================================================================
    // BE-PPDB-04: PPDB - Upload Berkas Pendaftar
    // =====================================================================
    Route::get('/ppdb/applications/{id}/documents', [PPDBDocumentController::class, 'index']);
    Route::post('/ppdb/applications/{id}/documents', [PPDBDocumentController::class, 'store']);
    Route::delete('/ppdb/applications/{id}/documents/{documentId}', [PPDBDocumentController::class, 'destroy']);
    Route::get('/ppdb/applications/{id}/documents/{documentId}/download', [PPDBDocumentController::class, 'download']);

    // =====================================================================
    // BE-PPDB-05: PPDB - Verifikasi Berkas & Aplikasi
    // =====================================================================
    Route::middleware('permission:ppdb.applicant.verify')->group(function () {
        Route::patch('/ppdb/documents/{id}/verify', [PPDBVerificationController::class, 'verifyDocument']);
        Route::patch('/ppdb/applications/{id}/verify', [PPDBVerificationController::class, 'verifyApplication']);
    });

    // =====================================================================
    // BE-PPDB-06: PPDB - Seleksi & Ranking
    // =====================================================================
    Route::middleware('permission:ppdb.selection.run')->group(function () {
        Route::post('/ppdb/waves/{id}/rank', [PPDBSelectionController::class, 'rank']);
        Route::get('/ppdb/waves/{id}/rankings', [PPDBSelectionController::class, 'rankings']);
        Route::patch('/ppdb/applications/{id}/decision', [PPDBSelectionController::class, 'overrideDecision']);
        Route::post('/ppdb/waves/{id}/publish-results', [PPDBSelectionController::class, 'publishResults']);
        Route::post('/ppdb/waves/{id}/escalate-waitlist', [PPDBSelectionController::class, 'escalateWaitlist']);
    });

    // =====================================================================
    // BE-PPDB-08: PPDB - Daftar Ulang & Konversi ke Siswa
    // =====================================================================
    Route::post('/ppdb/applications/{id}/re-register', [PPDBEnrollmentController::class, 'reRegister']);
    Route::post('/ppdb/applications/bulk-enroll', [PPDBEnrollmentController::class, 'bulkEnroll'])
        ->middleware('permission:ppdb.applicant.verify');
    Route::post('/ppdb/applications/{id}/enroll', [PPDBEnrollmentController::class, 'enroll'])
        ->middleware('permission:ppdb.applicant.verify');
    Route::post('/ppdb/applications/{id}/send-portal-accounts', [PPDBEnrollmentController::class, 'sendPortalAccounts'])
        ->middleware('permission:ppdb.applicant.verify');

    // =====================================================================
    // BE-PPDB-09: PPDB - Bukti Pendaftaran & Statistik
    // =====================================================================
    Route::get('/ppdb/applications/{id}/receipt', [PPDBReceiptAndStatsController::class, 'receipt']);
    Route::get('/ppdb/stats', [PPDBReceiptAndStatsController::class, 'stats']);

    // =====================================================================
    // PPDB Flow Baru 4 Tahap: Pendaftaran Awal, Seleksi, Daftar Ulang, & Bukti Bayar
    // =====================================================================
    Route::get('/ppdb/student/selection-dashboard', [PPDBInitialFlowController::class, 'studentSelectionDashboard']);
    Route::post('/ppdb/applications/{id}/re-registration-data', [PPDBInitialFlowController::class, 'submitReRegistrationData']);
    Route::get('/ppdb/applications/{id}/payment-proof/{type}', [PPDBInitialFlowController::class, 'downloadPaymentProof'])
        ->whereIn('type', ['initial', 're-registration', 'dpp', 'uniform']);
    Route::get('/ppdb/applications/{id}/digital-receipt/{kind}', [PPDBInitialFlowController::class, 'downloadDigitalReceipt'])
        ->whereIn('kind', ['dpp', 'uniform']);

    Route::post('/ppdb/applications/classify-wave-stage', [PPDBInitialFlowController::class, 'classifyWaveStage'])
        ->middleware('permission:ppdb.applicant.verify,ppdb.selection.run,ppdb.wave.manage');
    Route::post('/ppdb/applications/bulk-issue-account', [PPDBInitialFlowController::class, 'bulkIssueAccount'])
        ->middleware('permission:ppdb.applicant.verify');
    Route::post('/ppdb/applications/{id}/issue-account', [PPDBInitialFlowController::class, 'adminIssueAccount'])
        ->middleware('permission:ppdb.applicant.verify');
    Route::patch('/ppdb/applications/{id}/document-deadline/extend', [PPDBInitialFlowController::class, 'extendDocumentDeadline'])
        ->middleware('permission:ppdb.applicant.verify');
    Route::get('/ppdb/selection-stage/template', [PPDBInitialFlowController::class, 'exportSelectionTemplate'])
        ->middleware('permission:ppdb.selection.run');
    Route::get('/ppdb/re-registration/export', [PPDBInitialFlowController::class, 'exportReRegistration'])
        ->middleware('permission:ppdb.applicant.read,ppdb.applicant.verify');
    Route::get('/ppdb/exports/applications', [PPDBInitialFlowController::class, 'exportStage'])
        ->middleware('permission:ppdb.applicant.read,ppdb.applicant.verify');
    Route::post('/ppdb/selection-stage/import-preview', [PPDBInitialFlowController::class, 'previewSelectionImport'])
        ->middleware('permission:ppdb.selection.run');
    Route::post('/ppdb/selection-stage/bulk', [PPDBInitialFlowController::class, 'bulkUpdateSelection'])
        ->middleware('permission:ppdb.selection.run');
    Route::patch('/ppdb/applications/{id}/selection-stage', [PPDBInitialFlowController::class, 'adminUpdateSelection'])
        ->middleware('permission:ppdb.selection.run');
    Route::post('/ppdb/applications/bulk-reregistration-verify', [PPDBInitialFlowController::class, 'bulkVerifyReRegistration'])
        ->middleware('permission:ppdb.applicant.verify');
    Route::post('/ppdb/applications/bulk-va-blast', [PPDBInitialFlowController::class, 'bulkVaBlast'])
        ->middleware('permission:ppdb.applicant.verify');
    Route::patch('/ppdb/applications/{id}/re-registration/verify', [PPDBInitialFlowController::class, 'adminVerifyReRegistration'])
        ->middleware('permission:ppdb.applicant.verify');
    Route::patch('/ppdb/applications/{id}/re-registration-payments', [PPDBInitialFlowController::class, 'adminVerifyPayments'])
        ->middleware('permission:ppdb.applicant.verify');

    // =====================================================================
    // SPMB Sub-Menu Seragam: Master Item, Checklist Penyerahan & Rekap
    // =====================================================================
    Route::get('/ppdb/uniform-items', [PPDBUniformController::class, 'itemsIndex']);
    Route::post('/ppdb/uniform-items', [PPDBUniformController::class, 'storeItem'])
        ->middleware('permission:ppdb.applicant.verify,ppdb.wave.manage');
    Route::patch('/ppdb/uniform-items/{id}', [PPDBUniformController::class, 'updateItem'])
        ->middleware('permission:ppdb.applicant.verify,ppdb.wave.manage');
    Route::delete('/ppdb/uniform-items/{id}', [PPDBUniformController::class, 'destroyItem'])
        ->middleware('permission:ppdb.applicant.verify,ppdb.wave.manage');
    Route::get('/ppdb/uniform-distributions', [PPDBUniformController::class, 'distributions'])
        ->middleware('permission:ppdb.applicant.read,ppdb.applicant.verify,ppdb.wave.manage');
    Route::patch('/ppdb/applications/{id}/uniforms', [PPDBUniformController::class, 'updateApplicantUniforms'])
        ->middleware('permission:ppdb.applicant.verify,ppdb.wave.manage');
});

// Pendaftaran Awal Publik (tanpa login) & Daftar Program Tetap
Route::get('/public/ppdb/programs', [PPDBInitialFlowController::class, 'fixedPrograms']);
Route::post('/public/ppdb/initial-register', [PPDBInitialFlowController::class, 'publicRegister'])->middleware('throttle:20,5');
