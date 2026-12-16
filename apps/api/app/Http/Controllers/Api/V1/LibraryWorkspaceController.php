<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Services\Facilities\LibraryWorkspaceService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class LibraryWorkspaceController extends Controller
{
    public function __construct(private readonly LibraryWorkspaceService $service) {}

    public function literacyReport(Request $request): JsonResponse
    {
        return response()->json(['data' => $this->service->getLiteracyReport($request->user())]);
    }

    public function indexBooks(Request $request): JsonResponse
    {
        return response()->json([
            'data' => $this->service->listBooksForCirculation(
                $request->user(),
                $request->query('search')
            ),
        ]);
    }

    public function indexBorrowers(Request $request): JsonResponse
    {
        return response()->json([
            'data' => $this->service->listBorrowersForLookup(
                $request->user(),
                $request->query('search')
            ),
        ]);
    }

    public function loanHistory(Request $request): JsonResponse
    {
        return response()->json([
            'data' => $this->service->listLoanHistory(
                $request->user(),
                (bool) $request->boolean('fines_only'),
                (bool) $request->boolean('active_only'),
                $request->query('search'),
                $request->query('status')
            ),
        ]);
    }

    public function storeLoan(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'book_id' => ['required', 'uuid'],
            'borrower_id' => ['required', 'uuid'],
            'loan_date' => ['nullable', 'date'],
            'due_date' => ['required', 'date'],
            'notes' => ['nullable', 'string', 'max:500'],
        ]);

        return response()->json([
            'message' => 'Peminjaman buku berhasil dicatat.',
            'data' => $this->service->createWorkspaceLoan($request->user(), $validated, $request),
        ], 201);
    }

    public function returnLoan(Request $request, string $id): JsonResponse
    {
        $validated = $request->validate([
            'returned_at' => ['nullable', 'date'],
            'fine_paid' => ['nullable', 'boolean'],
            'notes' => ['nullable', 'string', 'max:500'],
        ]);

        return response()->json([
            'message' => 'Pengembalian buku berhasil diproses.',
            'data' => $this->service->returnWorkspaceLoan($request->user(), $id, $validated, $request),
        ]);
    }

    public function payFine(Request $request, string $id): JsonResponse
    {
        return response()->json([
            'message' => 'Denda keterlambatan berhasil ditandai lunas.',
            'data' => $this->service->payLoanFine($request->user(), $id, $request),
        ]);
    }

    public function indexCategories(Request $request): JsonResponse
    {
        return response()->json([
            'data' => $this->service->listCategories(
                $request->user(),
                $request->query('search')
            ),
        ]);
    }

    public function storeCategory(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'ddc_code' => ['required', 'string', 'max:30'],
            'name' => ['required', 'string', 'max:150'],
            'description' => ['nullable', 'string', 'max:1000'],
        ]);

        return response()->json([
            'message' => 'Kategori buku berhasil disimpan.',
            'data' => $this->service->createCategory($request->user(), $validated, $request),
        ], 201);
    }

    public function updateCategory(Request $request, string $id): JsonResponse
    {
        $validated = $request->validate([
            'ddc_code' => ['sometimes', 'required', 'string', 'max:30'],
            'name' => ['sometimes', 'required', 'string', 'max:150'],
            'description' => ['sometimes', 'nullable', 'string', 'max:1000'],
        ]);

        return response()->json([
            'message' => 'Kategori buku berhasil diperbarui.',
            'data' => $this->service->updateCategory($request->user(), $id, $validated, $request),
        ]);
    }

    public function destroyCategory(Request $request, string $id): JsonResponse
    {
        $this->service->deleteCategory($request->user(), $id, $request);

        return response()->json([
            'message' => 'Kategori buku berhasil dihapus.',
        ]);
    }

    public function indexMembers(Request $request): JsonResponse
    {
        return response()->json(
            $this->service->listMembers(
                $request->user(),
                $request->query('search'),
                $request->query('member_type'),
                $request->query('status')
            )
        );
    }

    public function storeMember(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'student_id' => ['nullable', 'uuid'],
            'full_name' => ['required_without:student_id', 'nullable', 'string', 'max:200'],
            'member_type' => ['nullable', 'in:siswa,guru,staf'],
        ]);

        return response()->json([
            'message' => 'Anggota perpustakaan berhasil didaftarkan.',
            'data' => $this->service->createMember($request->user(), $validated, $request),
        ], 201);
    }

    public function updateMember(Request $request, string $id): JsonResponse
    {
        $validated = $request->validate([
            'full_name' => ['sometimes', 'required', 'string', 'max:200'],
            'member_type' => ['sometimes', 'in:siswa,guru,staf'],
            'status' => ['sometimes', 'in:aktif,nonaktif'],
        ]);

        return response()->json([
            'message' => 'Data anggota perpustakaan berhasil diperbarui.',
            'data' => $this->service->updateMember($request->user(), $id, $validated, $request),
        ]);
    }

    public function destroyMember(Request $request, string $id): JsonResponse
    {
        $this->service->deleteMember($request->user(), $id, $request);

        return response()->json([
            'message' => 'Anggota perpustakaan berhasil dihapus.',
        ]);
    }

    public function indexEbooks(Request $request): JsonResponse
    {
        return response()->json(
            $this->service->listEbooks(
                $request->user(),
                $request->query('search'),
                $request->query('category'),
                $request->query('status')
            )
        );
    }

    public function storeEbook(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'title' => ['required', 'string', 'max:255'],
            'author' => ['nullable', 'string', 'max:200'],
            'category' => ['nullable', 'string', 'max:100'],
            'file_url' => ['nullable', 'string', 'max:500'],
        ]);

        return response()->json([
            'message' => 'E-Book berhasil ditambahkan.',
            'data' => $this->service->createEbook($request->user(), $validated, $request),
        ], 201);
    }

    public function updateEbook(Request $request, string $id): JsonResponse
    {
        $validated = $request->validate([
            'title' => ['sometimes', 'required', 'string', 'max:255'],
            'author' => ['sometimes', 'nullable', 'string', 'max:200'],
            'category' => ['sometimes', 'string', 'max:100'],
            'file_url' => ['sometimes', 'nullable', 'string', 'max:500'],
            'status' => ['sometimes', 'in:aktif,arsip'],
        ]);

        return response()->json([
            'message' => 'E-Book berhasil diperbarui.',
            'data' => $this->service->updateEbook($request->user(), $id, $validated, $request),
        ]);
    }

    public function destroyEbook(Request $request, string $id): JsonResponse
    {
        $this->service->deleteEbook($request->user(), $id, $request);

        return response()->json([
            'message' => 'E-Book berhasil dihapus.',
        ]);
    }

    public function recordEbookRead(Request $request, string $id): JsonResponse
    {
        return response()->json([
            'message' => 'Pembacaan E-Book tercatat.',
            'data' => $this->service->recordEbookRead($request->user(), $id, $request),
        ]);
    }

    public function indexLoanRequests(Request $request): JsonResponse
    {
        return response()->json([
            'data' => $this->service->listLoanRequests(
                $request->user(),
                $request->query('status'),
                $request->query('search')
            ),
        ]);
    }

    public function decideLoanRequest(Request $request, string $id): JsonResponse
    {
        $validated = $request->validate([
            'decision' => ['required', 'in:disetujui,ditolak'],
            'due_date' => ['nullable', 'date'],
            'notes' => ['nullable', 'string', 'max:500'],
        ]);

        return response()->json([
            'message' => $validated['decision'] === 'disetujui'
                ? 'Pengajuan pinjam disetujui & peminjaman dicatat.'
                : 'Pengajuan pinjam ditolak.',
            'data' => $this->service->decideLoanRequest($request->user(), $id, $validated, $request),
        ]);
    }
}
