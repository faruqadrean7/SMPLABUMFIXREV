<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Services\Facilities\SarprasWorkspaceService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class SarprasWorkspaceController extends Controller
{
    public function __construct(private readonly SarprasWorkspaceService $service) {}

    public function conditionReport(Request $request): JsonResponse
    {
        return response()->json(['data' => $this->service->getConditionReport($request->user())]);
    }

    public function assets(Request $request): JsonResponse
    {
        return response()->json(['data' => $this->service->listAssetsByCategory($request->user(), $request->query('category'))]);
    }

    public function indexRooms(Request $request): JsonResponse
    {
        return response()->json(['data' => $this->service->listRooms($request->user(), $request->query('room_type'))]);
    }

    public function storeRoom(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'code' => ['required', 'string', 'max:50'],
            'name' => ['required', 'string', 'max:200'],
            'room_type' => ['required', 'in:gedung,ruangan,kelas,laboratorium'],
            'building_name' => ['nullable', 'string', 'max:150'],
            'capacity' => ['nullable', 'integer', 'min:1'],
            'condition' => ['nullable', 'in:baik,rusak_ringan,rusak_berat'],
            'pic_name' => ['nullable', 'string', 'max:150'],
        ]);

        return response()->json([
            'message' => 'Data ruangan / gedung berhasil disimpan.',
            'data' => $this->service->createRoom($request->user(), $validated, $request),
        ], 201);
    }

    public function indexLoans(Request $request): JsonResponse
    {
        return response()->json($this->service->listLoans($request->user()));
    }

    public function storeLoan(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'asset_name' => ['required', 'string', 'max:200'],
            'borrower_name' => ['required', 'string', 'max:200'],
            'quantity' => ['nullable', 'integer', 'min:1'],
            'loan_date' => ['required', 'date'],
        ]);

        return response()->json([
            'message' => 'Peminjaman barang berhasil dicatat.',
            'data' => $this->service->createLoan($request->user(), $validated, $request),
        ], 201);
    }

    public function returnLoan(Request $request, string $id): JsonResponse
    {
        return response()->json([
            'message' => 'Barang telah dikembalikan.',
            'data' => $this->service->returnLoan($request->user(), $id, $request),
        ]);
    }

    public function indexMovements(Request $request): JsonResponse
    {
        return response()->json($this->service->listMovements($request->user()));
    }

    public function storeMovement(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'asset_code' => ['nullable', 'string', 'max:80'],
            'asset_name' => ['required', 'string', 'max:200'],
            'from_location' => ['required', 'string', 'max:200'],
            'to_location' => ['required', 'string', 'max:200'],
            'moved_date' => ['required', 'date'],
            'pic_name' => ['nullable', 'string', 'max:150'],
        ]);

        return response()->json([
            'message' => 'Pemindahan aset berhasil dicatat.',
            'data' => $this->service->createMovement($request->user(), $validated, $request),
        ], 201);
    }

    public function indexProcurements(Request $request): JsonResponse
    {
        return response()->json($this->service->listProcurements($request->user()));
    }

    public function storeProcurement(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'item_name' => ['required', 'string', 'max:200'],
            'category' => ['nullable', 'string', 'max:80'],
            'quantity' => ['nullable', 'integer', 'min:1'],
            'estimated_cost' => ['nullable', 'numeric', 'min:0'],
        ]);

        return response()->json([
            'message' => 'Pengajuan pengadaan barang berhasil disimpan.',
            'data' => $this->service->createProcurement($request->user(), $validated, $request),
        ], 201);
    }

    public function indexDisposals(Request $request): JsonResponse
    {
        return response()->json($this->service->listDisposals($request->user()));
    }

    public function storeDisposal(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'asset_code' => ['nullable', 'string', 'max:80'],
            'asset_name' => ['required', 'string', 'max:200'],
            'action_type' => ['required', 'in:penyusutan,penghapusan'],
            'acquisition_value' => ['nullable', 'numeric', 'min:0'],
            'book_value' => ['nullable', 'numeric', 'min:0'],
            'effective_date' => ['required', 'date'],
            'reason' => ['nullable', 'string', 'max:1000'],
        ]);

        return response()->json([
            'message' => 'Catatan penyusutan / penghapusan aset berhasil disimpan.',
            'data' => $this->service->createDisposal($request->user(), $validated, $request),
        ], 201);
    }
}
