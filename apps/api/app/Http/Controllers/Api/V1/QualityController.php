<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Services\QualityService;
use App\Traits\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class QualityController extends Controller
{
    use ApiResponse;

    public function __construct(
        protected QualityService $service
    ) {}

    public function index(Request $request): JsonResponse
    {
        return $this->paginatedResponse(
            $this->service->listIndicators($request->user(), $request->only(['instrument_version', 'status', 'per_page']))
        );
    }

    public function storeIndicator(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'school_id' => ['nullable', 'uuid'],
            'instrument_version' => ['required', 'string', 'max:40'],
            'code' => ['required', 'string', 'max:60'],
            'title' => ['required', 'string', 'max:200'],
            'standard_group' => ['nullable', 'string', 'max:80'],
            'owner_name' => ['nullable', 'string', 'max:120'],
        ]);

        return $this->successResponse(
            $this->service->createIndicator($request->user(), $validated, $request),
            201
        );
    }

    public function storeEvidence(string $indicatorId, Request $request): JsonResponse
    {
        $validated = $request->validate([
            'title' => ['required', 'string', 'max:180'],
            'source_type' => ['required', 'string', 'max:60'],
            'source_id' => ['nullable', 'uuid'],
            'source_revision' => ['nullable', 'string', 'max:40'],
            'expires_at' => ['nullable', 'date'],
            'is_sensitive' => ['nullable', 'boolean'],
        ]);

        return $this->successResponse(
            $this->service->submitEvidence($request->user(), $indicatorId, $validated, $request),
            201
        );
    }

    public function verifyEvidence(string $evidenceId, Request $request): JsonResponse
    {
        $validated = $request->validate([
            'decision' => ['required', 'string', 'in:verified,rejected'],
            'review_note' => ['nullable', 'string', 'max:1000'],
        ]);

        return $this->successResponse(
            $this->service->verifyEvidence($request->user(), $evidenceId, $validated['decision'], $validated['review_note'] ?? null, $request)
        );
    }

    public function storeFinding(string $indicatorId, Request $request): JsonResponse
    {
        $validated = $request->validate([
            'program_id' => ['nullable', 'uuid'],
            'title' => ['required', 'string', 'max:180'],
            'description' => ['required', 'string', 'max:3000'],
            'severity' => ['nullable', 'string', 'in:rendah,sedang,tinggi'],
            'action_plan' => ['nullable', 'string', 'max:2000'],
            'due_date' => ['nullable', 'date'],
        ]);

        return $this->successResponse(
            $this->service->createFinding($request->user(), $indicatorId, $validated, $request),
            201
        );
    }

    public function updateFinding(string $findingId, Request $request): JsonResponse
    {
        $validated = $request->validate([
            'status' => ['required', 'string', 'in:open,in_progress,closed'],
            'action_plan' => ['nullable', 'string', 'max:2000'],
        ]);

        return $this->successResponse(
            $this->service->updateFindingStatus($request->user(), $findingId, $validated['status'], $validated['action_plan'] ?? null, $request)
        );
    }
}
