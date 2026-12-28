<?php

use App\Http\Controllers\Api\V1\HelpdeskController;
use Illuminate\Support\Facades\Route;

// =========================================================================
// INT-18: HELPDESK / LAYANAN LINTAS UNIT
// =========================================================================
Route::middleware('auth:sanctum')->group(function () {
    Route::get('/helpdesk/catalog', [HelpdeskController::class, 'catalog']);
    Route::get('/helpdesk/summary', [HelpdeskController::class, 'summary']);
    Route::get('/helpdesk/tickets', [HelpdeskController::class, 'index']);
    Route::post('/helpdesk/tickets', [HelpdeskController::class, 'store']);
    Route::get('/helpdesk/tickets/{id}', [HelpdeskController::class, 'show']);
    Route::post('/helpdesk/tickets/{id}/assign', [HelpdeskController::class, 'assign']);
    Route::post('/helpdesk/tickets/{id}/transfer', [HelpdeskController::class, 'transfer']);
    Route::post('/helpdesk/tickets/{id}/return', [HelpdeskController::class, 'returnTicket']);
    Route::post('/helpdesk/tickets/{id}/resolve', [HelpdeskController::class, 'resolve']);
});
