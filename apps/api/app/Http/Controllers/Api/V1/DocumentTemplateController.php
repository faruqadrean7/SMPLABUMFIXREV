<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Services\DocumentTemplateService;
use App\Traits\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class DocumentTemplateController extends Controller
{
    use ApiResponse;

    public function __construct(
        protected DocumentTemplateService $service
    ) {}

    public function variables(Request $request): JsonResponse
    {
        $docType = $request->query('doc_type');

        return $this->successResponse(
            $this->service->variableCatalog(is_string($docType) && $docType !== '' ? $docType : null)
        );
    }

    public function index(Request $request): JsonResponse
    {
        $result = $this->service->list(
            $request->user(),
            $request->only(['domain', 'doc_type', 'status', 'per_page'])
        );

        return $this->paginatedResponse($result);
    }

    public function show(string $id, Request $request): JsonResponse
    {
        return $this->successResponse($this->service->findScoped($request->user(), $id));
    }

    public function store(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'school_id' => ['nullable', 'uuid'],
            'doc_type' => ['required', 'string', 'in:'.implode(',', array_keys(DocumentTemplateService::DOC_TYPE_DOMAIN))],
            'code' => ['required', 'string', 'max:80'],
            'name' => ['required', 'string', 'max:150'],
            'description' => ['nullable', 'string'],
            'paper_size' => ['nullable', 'string', 'in:a4,f4,letter'],
            'orientation' => ['nullable', 'string', 'in:portrait,landscape'],
            'layout_json' => ['nullable', 'array'],
            'body_template' => ['nullable', 'string'],
            'effective_from' => ['nullable', 'date'],
            'effective_until' => ['nullable', 'date', 'after_or_equal:effective_from'],
        ]);

        return $this->successResponse(
            $this->service->create($request->user(), $validated, $request),
            201
        );
    }

    public function cloneVersion(string $id, Request $request): JsonResponse
    {
        $validated = $request->validate([
            'source_version_id' => ['nullable', 'uuid'],
        ]);

        return $this->successResponse(
            $this->service->cloneVersion($request->user(), $id, $validated['source_version_id'] ?? null, $request),
            201
        );
    }

    public function updateDraft(string $versionId, Request $request): JsonResponse
    {
        $validated = $request->validate([
            'paper_size' => ['nullable', 'string', 'in:a4,f4,letter'],
            'orientation' => ['nullable', 'string', 'in:portrait,landscape'],
            'layout_json' => ['nullable', 'array'],
            'body_template' => ['nullable', 'string'],
            'effective_from' => ['nullable', 'date'],
            'effective_until' => ['nullable', 'date'],
        ]);

        return $this->successResponse(
            $this->service->updateDraft($request->user(), $versionId, $validated, $request)
        );
    }

    public function validateVersion(string $versionId, Request $request): JsonResponse
    {
        return $this->successResponse($this->service->validateVersion($request->user(), $versionId));
    }

    public function previewVersion(string $versionId, Request $request): JsonResponse
    {
        return $this->successResponse($this->service->previewVersion($request->user(), $versionId));
    }

    public function submitVersion(string $versionId, Request $request): JsonResponse
    {
        return $this->successResponse($this->service->submitForReview($request->user(), $versionId, $request));
    }

    public function reviewVersion(string $versionId, Request $request): JsonResponse
    {
        $validated = $request->validate([
            'decision' => ['required', 'string', 'in:approved,rejected'],
            'note' => ['nullable', 'string', 'max:1000'],
        ]);

        return $this->successResponse(
            $this->service->review($request->user(), $versionId, $validated['decision'], $validated['note'] ?? null, $request)
        );
    }

    public function activateVersion(string $versionId, Request $request): JsonResponse
    {
        return $this->successResponse($this->service->activate($request->user(), $versionId, $request));
    }
}
