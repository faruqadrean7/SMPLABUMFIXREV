<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Services\PlanningService;
use App\Traits\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class PlanningController extends Controller
{
    use ApiResponse;

    public function __construct(
        protected PlanningService $service
    ) {}

    public function index(Request $request): JsonResponse
    {
        return $this->paginatedResponse(
            $this->service->list($request->user(), $request->only(['plan_type', 'period_label', 'status', 'per_page']))
        );
    }

    public function show(string $id, Request $request): JsonResponse
    {
        return $this->successResponse($this->service->show($request->user(), $id));
    }

    public function store(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'school_id' => ['nullable', 'uuid'],
            'plan_type' => ['required', 'string', 'in:rkjm,rkt'],
            'period_label' => ['required', 'string', 'max:40'],
            'strategic_goal' => ['required', 'string', 'max:200'],
            'code' => ['required', 'string', 'max:60'],
            'name' => ['required', 'string', 'max:180'],
            'pic_name' => ['nullable', 'string', 'max:120'],
            'indicator' => ['nullable', 'string', 'max:200'],
            'target_value' => ['nullable', 'numeric', 'min:0'],
            'achieved_value' => ['nullable', 'numeric', 'min:0'],
            'status' => ['nullable', 'string', 'in:draft,active,evaluated,archived'],
            'evaluation_note' => ['nullable', 'string'],
        ]);

        return $this->successResponse(
            $this->service->createProgram($request->user(), $validated, $request),
            201
        );
    }

    public function update(string $id, Request $request): JsonResponse
    {
        $validated = $request->validate([
            'strategic_goal' => ['sometimes', 'required', 'string', 'max:200'],
            'name' => ['sometimes', 'required', 'string', 'max:180'],
            'pic_name' => ['nullable', 'string', 'max:120'],
            'indicator' => ['nullable', 'string', 'max:200'],
            'target_value' => ['nullable', 'numeric', 'min:0'],
            'achieved_value' => ['nullable', 'numeric', 'min:0'],
            'status' => ['nullable', 'string', 'in:draft,active,evaluated,archived'],
            'evaluation_note' => ['nullable', 'string'],
        ]);

        return $this->successResponse(
            $this->service->updateProgram($request->user(), $id, $validated, $request)
        );
    }

    public function storeActivity(string $programId, Request $request): JsonResponse
    {
        $validated = $request->validate([
            'name' => ['required', 'string', 'max:180'],
            'pic_name' => ['nullable', 'string', 'max:120'],
            'rkas_code' => ['nullable', 'string', 'max:80'],
            'rkas_amount' => ['nullable', 'numeric', 'min:0'],
            'realized_amount' => ['nullable', 'numeric', 'min:0'],
            'status' => ['nullable', 'string', 'in:planned,running,completed,cancelled'],
            'start_date' => ['nullable', 'date'],
            'end_date' => ['nullable', 'date', 'after_or_equal:start_date'],
            'notes' => ['nullable', 'string'],
        ]);

        return $this->successResponse(
            $this->service->addActivity($request->user(), $programId, $validated, $request),
            201
        );
    }

    public function budgetSummary(Request $request): JsonResponse
    {
        $periodLabel = $request->query('period_label');

        return $this->successResponse(
            $this->service->budgetSummary($request->user(), is_string($periodLabel) && $periodLabel !== '' ? $periodLabel : null)
        );
    }
}
