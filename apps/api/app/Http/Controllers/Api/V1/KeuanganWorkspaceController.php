<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Services\Finance\KeuanganWorkspaceService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class KeuanganWorkspaceController extends Controller
{
    public function __construct(private readonly KeuanganWorkspaceService $service) {}

    public function feeTypes(Request $request): JsonResponse
    {
        return response()->json(['data' => $this->service->listFeeTypes($request->user())]);
    }

    public function payrolls(Request $request): JsonResponse
    {
        return response()->json(['data' => $this->service->listPayrolls($request->user())]);
    }

    public function paymentProofs(Request $request): JsonResponse
    {
        return response()->json(['data' => $this->service->listPaymentProofs($request->user())]);
    }

    public function indexCash(Request $request): JsonResponse
    {
        return response()->json($this->service->listCashTransactions($request->user(), $request->query('type')));
    }

    public function storeCash(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'transaction_type' => ['required', 'in:masuk,keluar'],
            'category' => ['required', 'string', 'max:100'],
            'description' => ['required', 'string', 'max:255'],
            'amount' => ['required', 'numeric', 'min:1'],
            'transaction_date' => ['required', 'date'],
        ]);

        return response()->json([
            'message' => 'Transaksi kas berhasil dicatat.',
            'data' => $this->service->createCashTransaction($request->user(), $validated, $request),
        ], 201);
    }

    public function indexBudgets(Request $request): JsonResponse
    {
        return response()->json($this->service->listBudgets($request->user(), $request->query('budget_type')));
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
        ]);

        return response()->json([
            'message' => 'Anggaran / RAPBS berhasil disimpan.',
            'data' => $this->service->createBudget($request->user(), $validated, $request),
        ], 201);
    }

    public function indexHonorariums(Request $request): JsonResponse
    {
        return response()->json($this->service->listHonorariums($request->user()));
    }

    public function storeHonorarium(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'recipient_name' => ['required', 'string', 'max:200'],
            'activity_name' => ['required', 'string', 'max:200'],
            'payment_date' => ['required', 'date'],
            'amount' => ['required', 'numeric', 'min:1'],
            'notes' => ['nullable', 'string', 'max:1000'],
        ]);

        return response()->json([
            'message' => 'Honorarium berhasil disimpan.',
            'data' => $this->service->createHonorarium($request->user(), $validated, $request),
        ], 201);
    }

    public function indexReconciliations(Request $request): JsonResponse
    {
        return response()->json($this->service->listReconciliations($request->user()));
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
}
