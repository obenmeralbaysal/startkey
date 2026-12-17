<?php

use App\Http\Controllers\Api\V1\PortalReportController;
use Illuminate\Support\Facades\Route;

Route::get('portal/desk/reports/{report}/export', [PortalReportController::class, 'export'])->where('report', '[a-z-]+');
Route::get('portal/desk/reports/{report}', [PortalReportController::class, 'show'])->where('report', '[a-z-]+');
