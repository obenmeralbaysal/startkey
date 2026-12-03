<?php

use App\Http\Controllers\Api\V1\PortalHqController;
use Illuminate\Support\Facades\Route;

Route::get('portal/hq/users', [PortalHqController::class, 'users']);
Route::get('portal/hq/users/{userId}/myk-document/download', [PortalHqController::class, 'downloadMyk'])->whereNumber('userId');
Route::get('portal/hq/users/{userId}/myk-document', [PortalHqController::class, 'showMyk'])->whereNumber('userId');
Route::post('portal/hq/users/{userId}/myk-document', [PortalHqController::class, 'storeMyk'])->whereNumber('userId');
Route::delete('portal/hq/users/{userId}/myk-document', [PortalHqController::class, 'destroyMyk'])->whereNumber('userId');

Route::get('portal/hq/titles', [PortalHqController::class, 'titles']);
Route::put('portal/hq/titles/order', [PortalHqController::class, 'orderTitles']);
Route::put('portal/hq/titles/{id}', [PortalHqController::class, 'updateTitle'])->whereNumber('id');

Route::get('portal/hq/regions', [PortalHqController::class, 'regions']);
Route::post('portal/hq/regions', [PortalHqController::class, 'storeRegion']);
Route::put('portal/hq/regions/{id}', [PortalHqController::class, 'updateRegion'])->whereNumber('id');
Route::delete('portal/hq/regions/{id}', [PortalHqController::class, 'destroyRegion'])->whereNumber('id');

Route::get('portal/hq/offices/{id}/profile', [PortalHqController::class, 'showProfile'])->whereNumber('id');
Route::put('portal/hq/offices/{id}/profile', [PortalHqController::class, 'updateProfile'])->whereNumber('id');
Route::put('portal/hq/offices/{officeId}/users/{userId}/membership', [PortalHqController::class, 'updateMembership'])->whereNumber('officeId')->whereNumber('userId');
Route::get('portal/hq/offices/{officeId}/users/{userId}/inventory', [PortalHqController::class, 'inventory'])->whereNumber('officeId')->whereNumber('userId');
Route::post('portal/hq/offices/{officeId}/users/{userId}/suspend', [PortalHqController::class, 'suspend'])->whereNumber('officeId')->whereNumber('userId');
Route::post('portal/hq/offices/{officeId}/users/{userId}/reactivate', [PortalHqController::class, 'reactivate'])->whereNumber('officeId')->whereNumber('userId');
Route::post('portal/hq/offices/{officeId}/users/{userId}/offboard', [PortalHqController::class, 'offboard'])->whereNumber('officeId')->whereNumber('userId');
Route::get('portal/hq/offices/{officeId}/portfolio-transfer/preview', [PortalHqController::class, 'transferPreview'])->whereNumber('officeId');
Route::get('portal/hq/offices/{officeId}/portfolio-transfer/portfolios', [PortalHqController::class, 'transferPortfolios'])->whereNumber('officeId');
Route::post('portal/hq/offices/{officeId}/portfolio-transfer', [PortalHqController::class, 'transfer'])->whereNumber('officeId');
