<?php

namespace App\Http\Controllers\Api\V1\Finance;

use App\Http\Controllers\Controller;
use App\Services\Finance\PaymentWebhookService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class PaymentWebhookController extends Controller
{
    public function __construct(private PaymentWebhookService $service) {}

    public function __invoke(Request $request, string $provider): JsonResponse
    {
        $secret = (string) config('services.payments.webhook_secret');
        $signature = (string) $request->header('X-Payment-Signature');
        $expected = hash_hmac('sha256', $request->getContent(), $secret);

        if ($secret === '' || $signature === '' || ! hash_equals($expected, $signature)) {
            return response()->json(['error' => ['code' => 'UNAUTHENTICATED', 'message' => 'Signature webhook tidak valid.']], 401);
        }

        return response()->json([
            'data' => $this->service->process(strtolower($provider), $request->json()->all()),
        ], 200);
    }
}
