<?php

namespace App\Http\Controllers\Api\V1\Cbt;

use App\Http\Controllers\Controller;
use App\Services\Cbt\CbtIntegrationService;
use App\Traits\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Symfony\Component\HttpKernel\Exception\HttpExceptionInterface;
use Throwable;

class CbtIntegrationController extends Controller
{
    use ApiResponse;

    public function __construct(protected CbtIntegrationService $service) {}

    public function accessLocks(Request $request): JsonResponse
    {
        $validated = $request->validate(['updated_after' => ['nullable', 'date']]);

        return $this->successResponse($this->service->accessLocks($validated['updated_after'] ?? null));
    }

    public function receiveGrades(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'job_id' => ['required', 'uuid'], 'exam_id' => ['required', 'uuid'], 'school_id' => ['required', 'uuid'],
            'result_version' => ['required', 'integer', 'min:1'], 'items' => ['required', 'array', 'min:1', 'max:5000'],
            'items.*.result_id' => ['required', 'uuid'], 'items.*.student_external_id' => ['required', 'uuid'],
            'items.*.value' => ['required', 'numeric', 'between:0,100'], 'items.*.max_value' => ['nullable', 'numeric', 'gt:0'],
        ]);
        $key = trim((string) $request->header('Idempotency-Key'));
        if ($key === '' || strlen($key) > 180) {
            return $this->errorResponse('Idempotency-Key wajib dikirim.', 'VALIDATION_FAILED', 422);
        }

        try {
            return $this->successResponse($this->service->receiveGrades($validated, $key));
        } catch (HttpExceptionInterface $e) {
            return $this->handleHttpException($e);
        } catch (Throwable $e) {
            report($e);

            return $this->errorResponse('Sinkronisasi nilai CBT gagal diproses.', 'INTERNAL_ERROR', 500);
        }
    }
}
