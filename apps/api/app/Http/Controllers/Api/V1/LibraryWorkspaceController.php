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

    public function loanHistory(Request $request): JsonResponse
    {
        return response()->json([
            'data' => $this->service->listLoanHistory($request->user(), (bool) $request->boolean('fines_only')),
        ]);
    }

    public function indexCategories(Request $request): JsonResponse
    {
        return response()->json(['data' => $this->service->listCategories($request->user())]);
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

    public function indexMembers(Request $request): JsonResponse
    {
        return response()->json($this->service->listMembers($request->user()));
    }

    public function storeMember(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'student_id' => ['nullable', 'uuid'],
            'full_name' => ['required', 'string', 'max:200'],
            'member_type' => ['nullable', 'in:siswa,guru,staf'],
        ]);

        return response()->json([
            'message' => 'Anggota perpustakaan berhasil didaftarkan.',
            'data' => $this->service->createMember($request->user(), $validated, $request),
        ], 201);
    }

    public function indexEbooks(Request $request): JsonResponse
    {
        return response()->json($this->service->listEbooks($request->user()));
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
}
