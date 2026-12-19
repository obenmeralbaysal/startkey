<?php

use App\Http\Controllers\Api\V1\PortalCustomerImportController;
use Illuminate\Support\Facades\Route;

Route::post('portal/office/contacts/import/preview', [PortalCustomerImportController::class, 'preview']);
Route::get('portal/office/contacts/import/template', [PortalCustomerImportController::class, 'template']);
Route::get('portal/office/contacts/import/{batch}/errors', [PortalCustomerImportController::class, 'errors'])->whereNumber('batch');
Route::get('portal/office/contacts/export', [PortalCustomerImportController::class, 'export']);
