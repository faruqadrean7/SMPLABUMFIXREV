<?php

use App\Http\Controllers\Api\V1\LibraryWorkspaceController;
use Illuminate\Support\Facades\Route;

// =========================================================================
// MODUL 08: PERPUSTAKAAN (Kategori, Anggota, Peminjaman, Denda, Riwayat, E-Book, Literasi)
// =========================================================================
Route::middleware(['auth:sanctum', 'permission:library.book.manage,facility.asset.manage'])->group(function () {
    Route::get('/perpustakaan/literacy-report', [LibraryWorkspaceController::class, 'literacyReport']);
    Route::get('/perpustakaan/loan-history', [LibraryWorkspaceController::class, 'loanHistory']);
    Route::get('/perpustakaan/books', [LibraryWorkspaceController::class, 'indexBooks']);
    Route::get('/perpustakaan/borrowers', [LibraryWorkspaceController::class, 'indexBorrowers']);
    Route::get('/perpustakaan/categories', [LibraryWorkspaceController::class, 'indexCategories']);
    Route::get('/perpustakaan/members', [LibraryWorkspaceController::class, 'indexMembers']);
    Route::get('/perpustakaan/ebooks', [LibraryWorkspaceController::class, 'indexEbooks']);
    Route::get('/perpustakaan/loan-requests', [LibraryWorkspaceController::class, 'indexLoanRequests']);
});

Route::middleware(['auth:sanctum', 'permission:library.book.manage'])->group(function () {
    Route::post('/perpustakaan/categories', [LibraryWorkspaceController::class, 'storeCategory']);
    Route::patch('/perpustakaan/categories/{id}', [LibraryWorkspaceController::class, 'updateCategory']);
    Route::delete('/perpustakaan/categories/{id}', [LibraryWorkspaceController::class, 'destroyCategory']);

    Route::post('/perpustakaan/members', [LibraryWorkspaceController::class, 'storeMember']);
    Route::patch('/perpustakaan/members/{id}', [LibraryWorkspaceController::class, 'updateMember']);
    Route::delete('/perpustakaan/members/{id}', [LibraryWorkspaceController::class, 'destroyMember']);

    Route::post('/perpustakaan/ebooks', [LibraryWorkspaceController::class, 'storeEbook']);
    Route::patch('/perpustakaan/ebooks/{id}', [LibraryWorkspaceController::class, 'updateEbook']);
    Route::delete('/perpustakaan/ebooks/{id}', [LibraryWorkspaceController::class, 'destroyEbook']);
    Route::post('/perpustakaan/ebooks/{id}/read', [LibraryWorkspaceController::class, 'recordEbookRead']);

    Route::post('/perpustakaan/loans', [LibraryWorkspaceController::class, 'storeLoan']);
    Route::patch('/perpustakaan/loan-requests/{id}/decision', [LibraryWorkspaceController::class, 'decideLoanRequest']);
    Route::patch('/perpustakaan/loans/{id}/return', [LibraryWorkspaceController::class, 'returnLoan']);
    Route::patch('/perpustakaan/loans/{id}/pay-fine', [LibraryWorkspaceController::class, 'payFine']);
});
