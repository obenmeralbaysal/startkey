<?php

use App\Http\Controllers\Api\V1\P5SiteProxyController;
use Illuminate\Support\Facades\Route;

Route::match(['get', 'post', 'put', 'patch', 'delete'], 'portal/p5/{path}', P5SiteProxyController::class)
    ->where('path', '.*');
