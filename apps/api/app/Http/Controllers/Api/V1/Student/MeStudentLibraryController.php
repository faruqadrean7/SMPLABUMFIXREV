<?php

namespace App\Http\Controllers\Api\V1\Student;

use App\Http\Controllers\Controller;
use App\Models\LibraryBook;
use App\Models\LibraryEbook;
use App\Models\LibraryLoanRequest;
use App\Models\Loan;
use App\Traits\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class MeStudentLibraryController extends Controller
{
    use ApiResponse;

    /**
     * GET /api/v1/me/library/books
     */
    public function books(Request $request): JsonResponse
    {
        $student = $request->user()?->student;
        if (! $student) {
            return $this->errorResponse('Akses ditolak: Profil siswa tidak ditemukan.', 'FORBIDDEN', 403);
        }

        $q = trim((string) $request->input('q', ''));
        $cat = trim((string) $request->input('category', ''));

        $physicalBooks = LibraryBook::query()
            ->when($student->school_id, fn ($query) => $query->where(fn ($sub) => $sub->where('school_id', $student->school_id)->orWhereNull('school_id')))
            ->when($q !== '', fn ($query) => $query->where(fn ($sub) => $sub->where('title', 'ilike', "%{$q}%")->orWhere('author', 'ilike', "%{$q}%")))
            ->when($cat !== '' && $cat !== 'Semua', fn ($query) => $query->where('category', $cat))
            ->limit(50)
            ->get()
            ->map(fn (LibraryBook $b) => [
                'id' => (string) $b->id,
                'title' => $b->title,
                'author' => $b->author,
                'category' => $b->category ?: 'Pelajaran',
                'format' => $b->book_type === 'digital' ? 'E-Book' : 'Cetak',
                'available' => $b->available_stock > 0,
                'recommended' => false,
                'fileUrl' => $b->file?->url,
            ]);

        $ebooks = LibraryEbook::query()
            ->where('status', 'aktif')
            ->when($student->school_id, fn ($query) => $query->where(fn ($sub) => $sub->where('school_id', $student->school_id)->orWhereNull('school_id')))
            ->when($q !== '', fn ($query) => $query->where(fn ($sub) => $sub->where('title', 'ilike', "%{$q}%")->orWhere('author', 'ilike', "%{$q}%")))
            ->when($cat !== '' && $cat !== 'Semua', fn ($query) => $query->where('category', $cat))
            ->limit(50)
            ->get()
            ->map(fn (LibraryEbook $e) => [
                'id' => (string) $e->id,
                'title' => $e->title,
                'author' => $e->author ?: 'Tim Literasi Sekolah',
                'category' => $e->category ?: 'Referensi',
                'format' => 'E-Book',
                'available' => true,
                'recommended' => $e->read_count >= 10,
                'fileUrl' => $e->file_url,
                'readCount' => (int) $e->read_count,
            ]);

        return $this->successResponse($physicalBooks->concat($ebooks)->values()->all());
    }

    /**
     * GET /api/v1/me/library/loans
     */
    public function loans(Request $request): JsonResponse
    {
        $student = $request->user()?->student;
        if (! $student) {
            return $this->errorResponse('Akses ditolak: Profil siswa tidak ditemukan.', 'FORBIDDEN', 403);
        }

        $loans = Loan::with('book')
            ->where('borrower_id', $request->user()->id)
            ->orderByDesc('loan_date')
            ->get()
            ->map(function (Loan $ln) {
                $isLate = $ln->returned_at === null && $ln->due_date && $ln->due_date->isPast();
                $statusLabel = $ln->returned_at
                    ? 'Dikembalikan'
                    : ($isLate ? 'Terlambat' : 'Sedang Dipinjam');

                return [
                    'id' => (string) $ln->id,
                    'title' => $ln->book?->title ?? 'Buku Perpustakaan',
                    'borrowDate' => $ln->loan_date?->format('d M Y') ?? '-',
                    'dueDate' => $ln->due_date?->format('d M Y') ?? '-',
                    'status' => $statusLabel,
                    'fineNote' => $ln->fine_amount > 0
                        ? 'Denda Rp'.number_format($ln->fine_amount, 0, ',', '.')
                        : ($isLate ? 'Segera kembalikan ke perpustakaan' : 'Tidak ada denda'),
                ];
            });

        $requests = LibraryLoanRequest::with('book')
            ->where('student_id', $student->id)
            ->whereIn('status', ['menunggu', 'ditolak'])
            ->orderByDesc('created_at')
            ->get()
            ->map(fn (LibraryLoanRequest $r) => [
                'id' => (string) $r->id,
                'title' => $r->book?->title ?? 'Buku Perpustakaan',
                'borrowDate' => $r->created_at?->format('d M Y') ?? '-',
                'dueDate' => '-',
                'status' => 'Pengajuan: '.ucfirst($r->status),
                'fineNote' => $r->status === 'ditolak'
                    ? ($r->notes ?: 'Pengajuan ditolak pustakawan')
                    : 'Menunggu verifikasi pustakawan',
            ]);

        return $this->successResponse($requests->concat($loans)->values()->all());
    }

    /**
     * POST /api/v1/me/library/loan-requests
     */
    public function storeLoanRequest(Request $request): JsonResponse
    {
        $student = $request->user()?->student;
        if (! $student) {
            return $this->errorResponse('Akses ditolak: Profil siswa tidak ditemukan.', 'FORBIDDEN', 403);
        }

        $validated = $request->validate([
            'book_id' => ['required', 'uuid', 'exists:library_books,id'],
            'notes' => ['nullable', 'string', 'max:300'],
        ]);

        $book = LibraryBook::findOrFail($validated['book_id']);
        if ($book->school_id && $student->school_id && (string) $book->school_id !== (string) $student->school_id) {
            return $this->errorResponse('Buku tidak tersedia di perpustakaan sekolah Anda.', 'FORBIDDEN', 403);
        }

        $loanReq = LibraryLoanRequest::create([
            'school_id' => $student->school_id,
            'book_id' => $book->id,
            'student_id' => $student->id,
            'status' => 'menunggu',
            'notes' => $validated['notes'] ?? null,
        ]);

        return $this->successResponse($loanReq, 201, ['message' => 'Permintaan pinjam buku berhasil dikirim ke pustakawan.']);
    }

    /**
     * POST /api/v1/me/library/ebooks/{id}/read
     */
    public function recordEbookRead(string $id, Request $request): JsonResponse
    {
        $student = $request->user()?->student;
        if (! $student) {
            return $this->errorResponse('Akses ditolak: Profil siswa tidak ditemukan.', 'FORBIDDEN', 403);
        }

        $ebook = LibraryEbook::find($id);
        if ($ebook) {
            $ebook->increment('read_count');
        }

        return $this->successResponse(['recorded' => (bool) $ebook]);
    }
}
