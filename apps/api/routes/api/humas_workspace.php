<?php

use App\Http\Controllers\Api\V1\HumasWorkspaceController;
use Illuminate\Support\Facades\Route;

// =========================================================================
// MODUL 11: HUMAS (Media Sosial, Dokumentasi Kegiatan, Komunikasi Ortu, Mitra)
// =========================================================================
Route::middleware(['auth:sanctum', 'permission:cms.site.manage,cms.post.manage,guest.book.read'])->group(function () {
    Route::get('/humas/summary', [HumasWorkspaceController::class, 'summary']);
    Route::get('/humas/social-posts', [HumasWorkspaceController::class, 'indexSocialPosts']);
    Route::get('/humas/activity-docs', [HumasWorkspaceController::class, 'indexActivityDocs']);
    Route::get('/humas/parent-broadcasts', [HumasWorkspaceController::class, 'indexParentBroadcasts']);
    Route::get('/humas/partnerships', [HumasWorkspaceController::class, 'indexPartnerships']);
});

Route::middleware(['auth:sanctum', 'permission:cms.site.manage,cms.post.manage'])->group(function () {
    Route::post('/humas/social-posts', [HumasWorkspaceController::class, 'storeSocialPost']);
    Route::patch('/humas/social-posts/{id}', [HumasWorkspaceController::class, 'updateSocialPost']);
    Route::delete('/humas/social-posts/{id}', [HumasWorkspaceController::class, 'destroySocialPost']);

    Route::post('/humas/activity-docs', [HumasWorkspaceController::class, 'storeActivityDoc']);
    Route::patch('/humas/activity-docs/{id}', [HumasWorkspaceController::class, 'updateActivityDoc']);
    Route::delete('/humas/activity-docs/{id}', [HumasWorkspaceController::class, 'destroyActivityDoc']);

    Route::post('/humas/parent-broadcasts', [HumasWorkspaceController::class, 'storeParentBroadcast']);
    Route::patch('/humas/parent-broadcasts/{id}', [HumasWorkspaceController::class, 'updateParentBroadcast']);
    Route::delete('/humas/parent-broadcasts/{id}', [HumasWorkspaceController::class, 'destroyParentBroadcast']);

    Route::post('/humas/partnerships', [HumasWorkspaceController::class, 'storePartnership']);
    Route::patch('/humas/partnerships/{id}', [HumasWorkspaceController::class, 'updatePartnership']);
    Route::delete('/humas/partnerships/{id}', [HumasWorkspaceController::class, 'destroyPartnership']);
});
