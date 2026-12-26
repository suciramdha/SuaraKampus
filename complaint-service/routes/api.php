<?php

use Illuminate\Support\Facades\Route;
use App\Http\Controllers\Api\AuthController;
use App\Http\Controllers\Api\ComplaintController;

// ==============================
// AUTENTIKASI (TANPA TOKEN)
// ==============================

Route::post('/register', [AuthController::class, 'register']);
Route::post('/login', [AuthController::class, 'login']);

// ==============================
// COMPLAINT SERVICE (WAJIB JWT)
// ==============================

Route::middleware('gateway.auth')->group(function () {

    Route::post('/complaints', [ComplaintController::class, 'store']);
    Route::get('/complaints', [ComplaintController::class, 'index']);
    Route::get('/complaints/{id}', [ComplaintController::class, 'show']);

    Route::put(
        '/complaints/{id}/status',
        [ComplaintController::class, 'updateStatus']
    );

});
