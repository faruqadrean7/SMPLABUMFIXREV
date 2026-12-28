<?php

namespace App\Http\Controllers\Api\V1\Cbt;

use App\Http\Controllers\Controller;
use App\Services\Cbt\CbtAccessService;
use App\Traits\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Symfony\Component\HttpKernel\Exception\HttpExceptionInterface;
use Throwable;

class CbtAccessController extends Controller
{
    use ApiResponse;

    public function __construct(
        protected CbtAccessService $service
    ) {}

    public function show(Request $request): JsonResponse
    {
        return $this->successResponse($this->service->status($request->user()?->school_id));
    }

    public function update(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'is_locked' => ['required', 'boolean'],
            'reason' => [Rule::requiredIf((bool) $request->boolean('is_locked')), 'nullable', 'string', 'max:255'],
        ], [
            'is_locked.required' => 'Status penguncian wajib dipilih.',
            'reason.required' => 'Alasan penguncian wajib diisi.',
        ]);

        try {
            return $this->successResponse($this->service->update(
                (bool) $validated['is_locked'],
                isset($validated['reason']) ? trim((string) $validated['reason']) : null,
                $request
            ));
        } catch (HttpExceptionInterface $e) {
            return $this->errorResponse($e->getMessage(), 'FORBIDDEN', $e->getStatusCode());
        } catch (Throwable $e) {
            report($e);

            return $this->errorResponse('Pengaturan akses CBT gagal disimpan.', 'INTERNAL_ERROR', 500);
        }
    }
}
