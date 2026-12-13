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

    public function masterRooms(Request $request): JsonResponse
    {
        return response()->json(['data' => $this->service->listMasterRooms($request->user())]);
    }

    public function assets(Request $request): JsonResponse
    {
        return response()->json([
            'data' => $this->service->listAssetsByCategory(
                $request->user(),
                $request->query('category'),
                $request->query('search'),
                $request->query('condition')
            ),
        ]);
    }

    public function storeAsset(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'room_id' => ['nullable', 'uuid'],
            'asset_code' => ['nullable', 'string', 'max:100', 'unique:assets,asset_code'],
            'name' => ['required', 'string', 'max:200'],
            'category' => ['required', 'string', 'max:100'],
            'brand' => ['nullable', 'string', 'max:100'],
            'model' => ['nullable', 'string', 'max:100'],
            'serial_number' => ['nullable', 'string', 'max:100'],
            'asset_condition' => ['nullable', 'in:baik,rusak_ringan,rusak_berat'],
            'acquired_at' => ['nullable', 'date'],
            'notes' => ['nullable', 'string', 'max:1000'],
        ]);

        return response()->json([
            'message' => 'Aset inventaris berhasil ditambahkan.',
            'data' => $this->service->createAsset($request->user(), $validated, $request),
        ], 201);
    }

    public function updateAsset(Request $request, string $id): JsonResponse
    {
        $validated = $request->validate([
            'room_id' => ['sometimes', 'nullable', 'uuid'],
            'asset_code' => ['sometimes', 'required', 'string', 'max:100', 'unique:assets,asset_code,'.$id.',id'],
            'name' => ['sometimes', 'required', 'string', 'max:200'],
            'category' => ['sometimes', 'required', 'string', 'max:100'],
            'brand' => ['sometimes', 'nullable', 'string', 'max:100'],
            'model' => ['sometimes', 'nullable', 'string', 'max:100'],
            'serial_number' => ['sometimes', 'nullable', 'string', 'max:100'],
            'asset_condition' => ['sometimes', 'in:baik,rusak_ringan,rusak_berat'],
            'acquired_at' => ['sometimes', 'nullable', 'date'],
            'notes' => ['sometimes', 'nullable', 'string', 'max:1000'],
        ]);

        return response()->json([
            'message' => 'Data aset inventaris berhasil diperbarui.',
            'data' => $this->service->updateAsset($request->user(), $id, $validated, $request),
        ]);
    }

    public function destroyAsset(Request $request, string $id): JsonResponse
    {
        $this->service->deleteAsset($request->user(), $id, $request);

        return response()->json([
            'message' => 'Aset inventaris berhasil dihapus.',
        ]);
    }

    public function indexRooms(Request $request): JsonResponse
    {
        return response()->json([
            'data' => $this->service->listRooms(
                $request->user(),
                $request->query('room_type'),
                $request->query('search'),
                $request->query('condition')
            ),
        ]);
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

    public function updateRoom(Request $request, string $id): JsonResponse
    {
        $validated = $request->validate([
            'code' => ['sometimes', 'required', 'string', 'max:50'],
            'name' => ['sometimes', 'required', 'string', 'max:200'],
            'room_type' => ['sometimes', 'in:gedung,ruangan,kelas,laboratorium'],
            'building_name' => ['sometimes', 'nullable', 'string', 'max:150'],
            'capacity' => ['sometimes', 'integer', 'min:1'],
            'condition' => ['sometimes', 'in:baik,rusak_ringan,rusak_berat'],
            'pic_name' => ['sometimes', 'nullable', 'string', 'max:150'],
        ]);

        return response()->json([
            'message' => 'Data ruangan / gedung berhasil diperbarui.',
            'data' => $this->service->updateRoom($request->user(), $id, $validated, $request),
        ]);
    }

    public function destroyRoom(Request $request, string $id): JsonResponse
    {
        $this->service->deleteRoom($request->user(), $id, $request);

        return response()->json([
            'message' => 'Data ruangan / gedung berhasil dihapus.',
        ]);
    }

    public function indexLoans(Request $request): JsonResponse
    {
        return response()->json(
            $this->service->listLoans(
                $request->user(),
                $request->query('search'),
                $request->query('status')
            )
        );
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

    public function destroyLoan(Request $request, string $id): JsonResponse
    {
        $this->service->deleteLoan($request->user(), $id, $request);

        return response()->json([
            'message' => 'Data peminjaman berhasil dihapus.',
        ]);
    }

    public function indexMovements(Request $request): JsonResponse
    {
        return response()->json(
            $this->service->listMovements(
                $request->user(),
                $request->query('search')
            )
        );
    }

    public function storeMovement(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'asset_code' => ['nullable', 'string', 'max:80'],
            'asset_name' => ['required', 'string', 'max:200'],
            'from_location' => ['required', 'string', 'max:200'],
            'to_location' => ['required', 'string', 'max:200'],
            'to_room_id' => ['nullable', 'uuid'],
            'moved_date' => ['required', 'date'],
            'pic_name' => ['nullable', 'string', 'max:150'],
        ]);

        return response()->json([
            'message' => 'Pemindahan aset berhasil dicatat.',
            'data' => $this->service->createMovement($request->user(), $validated, $request),
        ], 201);
    }

    public function destroyMovement(Request $request, string $id): JsonResponse
    {
        $this->service->deleteMovement($request->user(), $id, $request);

        return response()->json([
            'message' => 'Riwayat pemindahan aset berhasil dihapus.',
        ]);
    }

    public function indexProcurements(Request $request): JsonResponse
    {
        return response()->json(
            $this->service->listProcurements(
                $request->user(),
                $request->query('search'),
                $request->query('status')
            )
        );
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

    public function updateProcurement(Request $request, string $id): JsonResponse
    {
        $validated = $request->validate([
            'item_name' => ['sometimes', 'required', 'string', 'max:200'],
            'category' => ['sometimes', 'string', 'max:80'],
            'quantity' => ['sometimes', 'integer', 'min:1'],
            'estimated_cost' => ['sometimes', 'numeric', 'min:0'],
            'status' => ['sometimes', 'in:diajukan,disetujui,dibeli,selesai'],
        ]);

        return response()->json([
            'message' => 'Pengajuan pengadaan barang berhasil diperbarui.',
            'data' => $this->service->updateProcurement($request->user(), $id, $validated, $request),
        ]);
    }

    public function destroyProcurement(Request $request, string $id): JsonResponse
    {
        $this->service->deleteProcurement($request->user(), $id, $request);

        return response()->json([
            'message' => 'Usulan pengadaan berhasil dihapus.',
        ]);
    }

    public function indexDisposals(Request $request): JsonResponse
    {
        return response()->json(
            $this->service->listDisposals(
                $request->user(),
                $request->query('search'),
                $request->query('action_type')
            )
        );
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

    public function destroyDisposal(Request $request, string $id): JsonResponse
    {
        $this->service->deleteDisposal($request->user(), $id, $request);

        return response()->json([
            'message' => 'Catatan penghapusan/penyusutan berhasil dihapus.',
        ]);
    }
}
