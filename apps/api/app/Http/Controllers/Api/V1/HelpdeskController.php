<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Services\HelpdeskService;
use App\Traits\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class HelpdeskController extends Controller
{
    use ApiResponse;

    public function __construct(
        protected HelpdeskService $service
    ) {}

    public function catalog(): JsonResponse
    {
        return $this->successResponse($this->service->catalog());
    }

    public function index(Request $request): JsonResponse
    {
        return $this->paginatedResponse(
            $this->service->list($request->user(), $request->only(['unit_code', 'status', 'per_page']))
        );
    }

    public function summary(Request $request): JsonResponse
    {
        return $this->successResponse($this->service->summary($request->user()));
    }

    public function show(string $id, Request $request): JsonResponse
    {
        return $this->successResponse($this->service->show($request->user(), $id));
    }

    public function store(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'unit_code' => ['required', 'string', 'max:40'],
            'ticket_no' => ['nullable', 'string', 'max:60'],
            'source_type' => ['nullable', 'string', 'max:60'],
            'source_id' => ['nullable', 'uuid'],
            'subject' => ['required', 'string', 'max:180'],
            'description' => ['required', 'string', 'max:5000'],
            'priority' => ['nullable', 'string', 'in:rendah,normal,tinggi,darurat'],
            'is_sensitive' => ['nullable', 'boolean'],
            'due_at' => ['nullable', 'date'],
        ]);

        return $this->successResponse(
            $this->service->create($request->user(), $validated, $request),
            201
        );
    }

    public function assign(string $id, Request $request): JsonResponse
    {
        $validated = $request->validate([
            'assignee_id' => ['required', 'uuid'],
            'note' => ['nullable', 'string', 'max:500'],
        ]);

        return $this->successResponse(
            $this->service->assign($request->user(), $id, $validated['assignee_id'], $validated['note'] ?? null, $request)
        );
    }

    public function transfer(string $id, Request $request): JsonResponse
    {
        $validated = $request->validate([
            'to_unit' => ['required', 'string', 'max:40'],
            'note' => ['nullable', 'string', 'max:500'],
        ]);

        return $this->successResponse(
            $this->service->transfer($request->user(), $id, $validated['to_unit'], $validated['note'] ?? null, $request)
        );
    }

    public function returnTicket(string $id, Request $request): JsonResponse
    {
        $validated = $request->validate([
            'note' => ['required', 'string', 'max:500'],
        ]);

        return $this->successResponse(
            $this->service->returnTicket($request->user(), $id, $validated['note'], $request)
        );
    }

    public function resolve(string $id, Request $request): JsonResponse
    {
        $validated = $request->validate([
            'resolution_note' => ['required', 'string', 'max:1000'],
        ]);

        return $this->successResponse(
            $this->service->resolve($request->user(), $id, $validated['resolution_note'], $request)
        );
    }
}
