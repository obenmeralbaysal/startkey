<?php

use App\Http\Controllers\Api\V1\P4HqProxyController;
use Illuminate\Support\Facades\Route;

Route::match(['get', 'post', 'put', 'patch', 'delete'], 'portal/p4/{path}', P4HqProxyController::class)
    ->where('path', '.*');
