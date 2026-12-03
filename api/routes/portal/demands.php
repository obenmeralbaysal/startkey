<?php

use App\Http\Controllers\Api\V1\PortalDeskDemandsController;
use Illuminate\Support\Facades\Route;

Route::get('portal/desk/demands/export', [PortalDeskDemandsController::class, 'export']);
Route::get('portal/desk/demands/{id}/matches', [PortalDeskDemandsController::class, 'matches'])->whereNumber('id');
Route::get('portal/desk/demands/{id}', [PortalDeskDemandsController::class, 'show'])->whereNumber('id');
Route::get('portal/desk/demands', [PortalDeskDemandsController::class, 'index']);
