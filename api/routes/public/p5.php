<?php

use App\Http\Controllers\Api\V1\SiteCmsController;
use Illuminate\Support\Facades\Route;

Route::get('site/cms', [SiteCmsController::class, 'show'])->middleware('throttle:600,1');
Route::get('site/documents/{id}/download', [SiteCmsController::class, 'download'])
    ->whereNumber('id')
    ->middleware('throttle:60,1');
