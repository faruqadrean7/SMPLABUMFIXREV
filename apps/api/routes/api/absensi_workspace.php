<?php

use App\Http\Controllers\Api\V1\AbsensiWorkspaceController;
use Illuminate\Support\Facades\Route;

// =========================================================================
// MODUL 06: ABSENSI (QR Code, Fingerprint, Kegiatan, Keterlambatan, Rekap, Notif Ortu)
// =========================================================================
Route::middleware(['auth:sanctum', 'permission:academic.attendance.read,academic.attendance.write'])->group(function () {
    Route::get('/absensi/recap', [AbsensiWorkspaceController::class, 'recap']);
    Route::get('/absensi/qr-sessions', [AbsensiWorkspaceController::class, 'indexQrSessions']);
    Route::get('/absensi/scan-logs', [AbsensiWorkspaceController::class, 'indexScanLogs']);
    Route::get('/absensi/event-logs', [AbsensiWorkspaceController::class, 'indexEventLogs']);
    Route::get('/absensi/parent-notifications', [AbsensiWorkspaceController::class, 'indexParentNotifications']);
});

Route::middleware(['auth:sanctum', 'permission:academic.attendance.write,academic.attendance.read'])->group(function () {
    Route::post('/absensi/qr-sessions', [AbsensiWorkspaceController::class, 'storeQrSession']);
    Route::post('/absensi/scan-logs', [AbsensiWorkspaceController::class, 'storeScanLog']);
    Route::post('/absensi/event-logs', [AbsensiWorkspaceController::class, 'storeEventLog']);
    Route::post('/absensi/parent-notifications', [AbsensiWorkspaceController::class, 'storeParentNotification']);
});
