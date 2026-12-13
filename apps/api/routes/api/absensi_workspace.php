<?php

use App\Http\Controllers\Api\V1\AbsensiWorkspaceController;
use Illuminate\Support\Facades\Route;

// =========================================================================
// MODUL 06: ABSENSI (QR Code, Fingerprint, Kegiatan, Keterlambatan, Rekap, Notif Ortu)
// =========================================================================
Route::middleware(['auth:sanctum', 'permission:academic.attendance.read,academic.attendance.write'])->group(function () {
    Route::get('/absensi/recap', [AbsensiWorkspaceController::class, 'recap']);
    Route::get('/absensi/students', [AbsensiWorkspaceController::class, 'indexStudents']);
    Route::get('/absensi/qr-sessions', [AbsensiWorkspaceController::class, 'indexQrSessions']);
    Route::get('/absensi/scan-logs', [AbsensiWorkspaceController::class, 'indexScanLogs']);
    Route::get('/absensi/event-logs', [AbsensiWorkspaceController::class, 'indexEventLogs']);
    Route::get('/absensi/parent-notifications', [AbsensiWorkspaceController::class, 'indexParentNotifications']);
});

Route::middleware(['auth:sanctum', 'permission:academic.attendance.write'])->group(function () {
    Route::post('/absensi/qr-sessions', [AbsensiWorkspaceController::class, 'storeQrSession']);
    Route::patch('/absensi/qr-sessions/{id}', [AbsensiWorkspaceController::class, 'updateQrSession']);
    Route::delete('/absensi/qr-sessions/{id}', [AbsensiWorkspaceController::class, 'destroyQrSession']);
    Route::post('/absensi/qr-check-in', [AbsensiWorkspaceController::class, 'checkInQr']);

    Route::post('/absensi/scan-logs', [AbsensiWorkspaceController::class, 'storeScanLog']);
    Route::patch('/absensi/scan-logs/{id}', [AbsensiWorkspaceController::class, 'updateScanLog']);
    Route::delete('/absensi/scan-logs/{id}', [AbsensiWorkspaceController::class, 'destroyScanLog']);

    Route::post('/absensi/event-logs', [AbsensiWorkspaceController::class, 'storeEventLog']);
    Route::patch('/absensi/event-logs/{id}', [AbsensiWorkspaceController::class, 'updateEventLog']);
    Route::delete('/absensi/event-logs/{id}', [AbsensiWorkspaceController::class, 'destroyEventLog']);

    Route::post('/absensi/parent-notifications', [AbsensiWorkspaceController::class, 'storeParentNotification']);
    Route::delete('/absensi/parent-notifications/{id}', [AbsensiWorkspaceController::class, 'destroyParentNotification']);
});
