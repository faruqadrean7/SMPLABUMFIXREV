<?php

use App\Http\Controllers\Api\V1\IntegrationStatusController;
use Illuminate\Support\Facades\Route;

Route::middleware(['auth:sanctum', 'permission:master.student.read'])->group(function () {
    Route::get('/integrations/status', IntegrationStatusController::class);
});
