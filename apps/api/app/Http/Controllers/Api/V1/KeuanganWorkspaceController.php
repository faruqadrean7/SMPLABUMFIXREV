<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Services\Finance\KeuanganWorkspaceService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class KeuanganWorkspaceController extends Controller
{
    public function __construct(private readonly KeuanganWorkspaceService $service) {}

    public function summary(Request $request): JsonResponse
    {
        return response()->json(['data' => $this->service->getSummary($request->user())]);
    }

    public function feeTypes(Request $request): JsonResponse
    {
        return response()->json([
            'data' => $this->service->listFeeTypes($request->user(), $request->query('category'), $request->query('search')),
        ]);
    }

    public function payrolls(Request $request): JsonResponse
    {
        return response()->json([
            'data' => $this->service->listPayrolls($request->user(), $request->query('search'), $request->query('status')),
        ]);
    }

    public function updatePayrollStatus(Request $request, string $id): JsonResponse
    {
        $validated = $request->validate([
            'status' => ['required', 'in:draft,disetujui,dibayar'],
            'record_cash_out' => ['nullable', 'boolean'],
        ]);

        return response()->json([
            'message' => 'Status pencairan penggajian berhasil diperbarui.',
            'data' => $this->service->updatePayrollStatus(
                $request->user(),
                $id,
                $validated['status'],
                (bool) ($validated['record_cash_out'] ?? false),
                $request
            ),
        ]);
    }

    public function paymentProofs(Request $request): JsonResponse
    {
        return response()->json([
            'data' => $this->service->listPaymentProofs($request->user(), $request->query('search'), $request->query('status')),
        ]);
    }

    public function indexCash(Request $request): JsonResponse
    {
        return response()->json(
            $this->service->listCashTransactions($request->user(), $request->query('type'), $request->query('search'), $request->query('status'))
        );
    }

    public function storeCash(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'transaction_type' => ['required', 'in:masuk,keluar'],
            'category' => ['required', 'string', 'max:100'],
            'description' => ['required', 'string', 'max:255'],
            'amount' => ['required', 'numeric', 'min:1'],
            'transaction_date' => ['required', 'date'],
            'status' => ['nullable', 'in:tercatat,terverifikasi,dibatalkan'],
        ]);

        return response()->json([
            'message' => 'Transaksi kas berhasil dicatat.',
            'data' => $this->service->createCashTransaction($request->user(), $validated, $request),
        ], 201);
    }

    public function updateCash(Request $request, string $id): JsonResponse
    {
        $validated = $request->validate([
            'category' => ['sometimes', 'required', 'string', 'max:100'],
            'description' => ['sometimes', 'required', 'string', 'max:255'],
            'amount' => ['sometimes', 'required', 'numeric', 'min:1'],
            'transaction_date' => ['sometimes', 'required', 'date'],
            'status' => ['nullable', 'in:tercatat,terverifikasi,dibatalkan'],
        ]);

        return response()->json([
            'message' => 'Transaksi kas berhasil diperbarui.',
            'data' => $this->service->updateCashTransaction($request->user(), $id, $validated, $request),
        ]);
    }

    public function destroyCash(Request $request, string $id): JsonResponse
    {
        $this->service->deleteCashTransaction($request->user(), $id, $request);

        return response()->json(['message' => 'Transaksi kas dihapus.']);
    }

    public function indexBudgets(Request $request): JsonResponse
    {
        return response()->json(
            $this->service->listBudgets($request->user(), $request->query('budget_type'), $request->query('search'), $request->query('budget_year'))
        );
    }

    public function storeBudget(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'budget_year' => ['nullable', 'string', 'max:20'],
            'budget_type' => ['required', 'in:anggaran,rapbs_rkas'],
            'code' => ['required', 'string', 'max:50'],
            'program_name' => ['required', 'string', 'max:200'],
            'funding_source' => ['nullable', 'string', 'max:100'],
            'planned_amount' => ['required', 'numeric', 'min:0'],
            'realized_amount' => ['nullable', 'numeric', 'min:0'],
            'status' => ['nullable', 'in:draft,disetujui,berjalan'],
        ]);

        return response()->json([
            'message' => 'Anggaran / RAPBS berhasil disimpan.',
            'data' => $this->service->createBudget($request->user(), $validated, $request),
        ], 201);
    }

    public function updateBudget(Request $request, string $id): JsonResponse
    {
        $validated = $request->validate([
            'budget_year' => ['nullable', 'string', 'max:20'],
            'budget_type' => ['nullable', 'in:anggaran,rapbs_rkas'],
            'code' => ['sometimes', 'required', 'string', 'max:50'],
            'program_name' => ['sometimes', 'required', 'string', 'max:200'],
            'funding_source' => ['nullable', 'string', 'max:100'],
            'planned_amount' => ['sometimes', 'required', 'numeric', 'min:0'],
            'realized_amount' => ['nullable', 'numeric', 'min:0'],
            'status' => ['nullable', 'in:draft,disetujui,berjalan'],
        ]);

        return response()->json([
            'message' => 'Anggaran / RAPBS berhasil diperbarui.',
            'data' => $this->service->updateBudget($request->user(), $id, $validated, $request),
        ]);
    }

    public function destroyBudget(Request $request, string $id): JsonResponse
    {
        $this->service->deleteBudget($request->user(), $id, $request);

        return response()->json(['message' => 'Data anggaran / RAPBS dihapus.']);
    }

    public function indexHonorariums(Request $request): JsonResponse
    {
        return response()->json(
            $this->service->listHonorariums($request->user(), $request->query('search'), $request->query('status'))
        );
    }

    public function storeHonorarium(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'recipient_name' => ['required', 'string', 'max:200'],
            'activity_name' => ['required', 'string', 'max:200'],
            'payment_date' => ['required', 'date'],
            'amount' => ['required', 'numeric', 'min:1'],
            'status' => ['nullable', 'in:diajukan,dibayar'],
            'notes' => ['nullable', 'string', 'max:1000'],
        ]);

        return response()->json([
            'message' => 'Honorarium berhasil disimpan.',
            'data' => $this->service->createHonorarium($request->user(), $validated, $request),
        ], 201);
    }

    public function updateHonorarium(Request $request, string $id): JsonResponse
    {
        $validated = $request->validate([
            'recipient_name' => ['sometimes', 'required', 'string', 'max:200'],
            'activity_name' => ['sometimes', 'required', 'string', 'max:200'],
            'payment_date' => ['sometimes', 'required', 'date'],
            'amount' => ['sometimes', 'required', 'numeric', 'min:1'],
            'status' => ['nullable', 'in:diajukan,dibayar'],
            'notes' => ['nullable', 'string', 'max:1000'],
            'record_cash_out' => ['nullable', 'boolean'],
        ]);

        return response()->json([
            'message' => 'Data honorarium berhasil diperbarui.',
            'data' => $this->service->updateHonorarium($request->user(), $id, $validated, $request),
        ]);
    }

    public function destroyHonorarium(Request $request, string $id): JsonResponse
    {
        $this->service->deleteHonorarium($request->user(), $id, $request);

        return response()->json(['message' => 'Data honorarium dihapus.']);
    }

    public function indexReconciliations(Request $request): JsonResponse
    {
        return response()->json(
            $this->service->listReconciliations($request->user(), $request->query('search'), $request->query('status'))
        );
    }

    public function storeReconciliation(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'reconciliation_date' => ['required', 'date'],
            'bank_reference' => ['required', 'string', 'max:100'],
            'bank_amount' => ['required', 'numeric', 'min:0'],
            'system_amount' => ['required', 'numeric', 'min:0'],
            'notes' => ['nullable', 'string', 'max:1000'],
        ]);

        return response()->json([
            'message' => 'Rekonsiliasi transaksi berhasil dicatat.',
            'data' => $this->service->createReconciliation($request->user(), $validated, $request),
        ], 201);
    }

    public function updateReconciliation(Request $request, string $id): JsonResponse
    {
        $validated = $request->validate([
            'reconciliation_date' => ['sometimes', 'required', 'date'],
            'bank_reference' => ['sometimes', 'required', 'string', 'max:100'],
            'bank_amount' => ['sometimes', 'required', 'numeric', 'min:0'],
            'system_amount' => ['sometimes', 'required', 'numeric', 'min:0'],
            'notes' => ['nullable', 'string', 'max:1000'],
        ]);

        return response()->json([
            'message' => 'Rekonsiliasi transaksi berhasil diperbarui.',
            'data' => $this->service->updateReconciliation($request->user(), $id, $validated, $request),
        ]);
    }

    public function destroyReconciliation(Request $request, string $id): JsonResponse
    {
        $this->service->deleteReconciliation($request->user(), $id, $request);

        return response()->json(['message' => 'Data rekonsiliasi dihapus.']);
    }
}
