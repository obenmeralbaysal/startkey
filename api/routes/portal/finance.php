<?php

use App\Http\Controllers\Api\V1\PortalFinanceController;
use Illuminate\Support\Facades\Route;

Route::get('portal/desk/finance/invoices', [PortalFinanceController::class, 'invoices']);
Route::get('portal/desk/finance/invoices/{id}', [PortalFinanceController::class, 'invoice'])->whereNumber('id');
Route::get('portal/desk/finance/cari', [PortalFinanceController::class, 'cari']);
Route::get('portal/desk/finance/cari/{officeId}/statement', [PortalFinanceController::class, 'statement'])->whereNumber('officeId');
Route::get('portal/desk/finance/bank-accounts', [PortalFinanceController::class, 'bankAccounts']);
Route::post('portal/desk/finance/bank-accounts', [PortalFinanceController::class, 'storeBankAccount']);
Route::put('portal/desk/finance/bank-accounts/{id}', [PortalFinanceController::class, 'updateBankAccount'])->whereNumber('id');
Route::post('portal/desk/finance/bank-accounts/{id}/toggle', [PortalFinanceController::class, 'toggleBankAccount'])->whereNumber('id');
Route::delete('portal/desk/finance/bank-accounts/{id}', [PortalFinanceController::class, 'destroyBankAccount'])->whereNumber('id');
Route::get('portal/desk/finance/instruments', [PortalFinanceController::class, 'instruments']);
Route::post('portal/desk/finance/instruments', [PortalFinanceController::class, 'storeInstrument']);
Route::put('portal/desk/finance/instruments/{id}', [PortalFinanceController::class, 'updateInstrument'])->whereNumber('id');
Route::get('portal/desk/finance/instruments/{id}/events', [PortalFinanceController::class, 'instrumentEvents'])->whereNumber('id');
Route::post('portal/desk/finance/offices/{id}/collections', [PortalFinanceController::class, 'collect'])->whereNumber('id');
