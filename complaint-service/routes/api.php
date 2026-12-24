<?php

use Illuminate\Support\Facades\Route;
use App\Http\Controllers\Api\ComplaintController;

Route::post('/complaints', [ComplaintController::class, 'store']);
Route::get('/complaints', [ComplaintController::class, 'index']);
Route::get('/complaints/{id}', [ComplaintController::class, 'show']);