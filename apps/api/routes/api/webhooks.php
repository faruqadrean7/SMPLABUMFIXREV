<?php

use App\Http\Controllers\Api\V1\Finance\PaymentWebhookController;
use Illuminate\Support\Facades\Route;

Route::post('/webhooks/payments/{provider}', PaymentWebhookController::class)
    ->middleware('throttle:60,1');
