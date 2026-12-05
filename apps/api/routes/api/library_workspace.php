<?php

use App\Http\Controllers\Api\V1\LibraryWorkspaceController;
use Illuminate\Support\Facades\Route;

// =========================================================================
// MODUL 08: PERPUSTAKAAN (Kategori, Anggota, Denda, Riwayat, E-Book, Literasi)
// =========================================================================
Route::middleware(['auth:sanctum', 'permission:library.book.manage,facility.asset.manage'])->group(function () {
    Route::get('/perpustakaan/literacy-report', [LibraryWorkspaceController::class, 'literacyReport']);
    Route::get('/perpustakaan/loan-history', [LibraryWorkspaceController::class, 'loanHistory']);
    Route::get('/perpustakaan/categories', [LibraryWorkspaceController::class, 'indexCategories']);
    Route::post('/perpustakaan/categories', [LibraryWorkspaceController::class, 'storeCategory']);
    Route::get('/perpustakaan/members', [LibraryWorkspaceController::class, 'indexMembers']);
    Route::post('/perpustakaan/members', [LibraryWorkspaceController::class, 'storeMember']);
    Route::get('/perpustakaan/ebooks', [LibraryWorkspaceController::class, 'indexEbooks']);
    Route::post('/perpustakaan/ebooks', [LibraryWorkspaceController::class, 'storeEbook']);
});
