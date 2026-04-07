<?php

use Illuminate\Http\Request;
use Illuminate\Support\Facades\Route;
use App\Http\Controllers\AuthController;
use App\Http\Controllers\ChatController;
use App\Http\Controllers\StudyMaterialController;

Route::get('/user', [AuthController::class, 'user'])->middleware('auth:sanctum');
Route::patch('/user', [AuthController::class, 'updateProfile'])->middleware('auth:sanctum');
Route::get('/auth/google/redirect', [AuthController::class, 'redirectToGoogle']);
Route::get('/auth/google/callback', [AuthController::class, 'handleGoogleCallback']);
Route::post('/register', [AuthController::class, 'register']);
Route::post('/login', [AuthController::class, 'login']);
Route::post('/password/forgot/send-code', [AuthController::class, 'sendPasswordResetCode']);
Route::post('/password/forgot/verify-code', [AuthController::class, 'verifyPasswordResetCode']);
Route::post('/password/forgot/reset', [AuthController::class, 'resetPasswordWithCode']);
Route::post('/logout', [AuthController::class, 'logout'])->middleware('auth:sanctum');

Route::post('/chat', [ChatController::class, 'chat'])->middleware('auth:sanctum');
Route::middleware('auth:sanctum')->group(function () {
	Route::get('/materials', [StudyMaterialController::class, 'index']);
	Route::get('/materials/recent', [StudyMaterialController::class, 'recent']);
	Route::post('/materials', [StudyMaterialController::class, 'store']);
	Route::post('/materials/generate', [StudyMaterialController::class, 'generate']);
	Route::post('/materials/{studyMaterial}/share', [StudyMaterialController::class, 'share']);
	Route::patch('/materials/{studyMaterial}/progress', [StudyMaterialController::class, 'updateProgress']);
	Route::get('/materials/{studyMaterial}', [StudyMaterialController::class, 'show']);
	Route::put('/materials/{studyMaterial}', [StudyMaterialController::class, 'update']);
	Route::delete('/materials/{studyMaterial}', [StudyMaterialController::class, 'destroy']);
});
Route::get('/materials/shared/{shareToken}', [StudyMaterialController::class, 'sharedView']);