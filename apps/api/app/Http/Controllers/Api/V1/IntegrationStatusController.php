<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Services\Integration\IntegrationStatusService;
use App\Traits\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class IntegrationStatusController extends Controller
{
    use ApiResponse;

    public function __construct(private IntegrationStatusService $service) {}

    public function __invoke(Request $request): JsonResponse
    {
        return $this->successResponse($this->service->summary($request));
    }
}
