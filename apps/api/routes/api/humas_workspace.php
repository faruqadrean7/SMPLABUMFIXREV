<?php

use App\Http\Controllers\Api\V1\HumasWorkspaceController;
use Illuminate\Support\Facades\Route;

// =========================================================================
// MODUL 11: HUMAS (Media Sosial, Dokumentasi Kegiatan, Komunikasi Ortu, Mitra)
// =========================================================================
Route::middleware(['auth:sanctum', 'permission:cms.site.manage,cms.post.manage,guest.book.read'])->group(function () {
    Route::get('/humas/social-posts', [HumasWorkspaceController::class, 'indexSocialPosts']);
    Route::get('/humas/activity-docs', [HumasWorkspaceController::class, 'indexActivityDocs']);
    Route::get('/humas/parent-broadcasts', [HumasWorkspaceController::class, 'indexParentBroadcasts']);
    Route::get('/humas/partnerships', [HumasWorkspaceController::class, 'indexPartnerships']);
});

Route::middleware(['auth:sanctum', 'permission:cms.site.manage,cms.post.manage,guest.book.manage'])->group(function () {
    Route::post('/humas/social-posts', [HumasWorkspaceController::class, 'storeSocialPost']);
    Route::post('/humas/activity-docs', [HumasWorkspaceController::class, 'storeActivityDoc']);
    Route::post('/humas/parent-broadcasts', [HumasWorkspaceController::class, 'storeParentBroadcast']);
    Route::post('/humas/partnerships', [HumasWorkspaceController::class, 'storePartnership']);
});
