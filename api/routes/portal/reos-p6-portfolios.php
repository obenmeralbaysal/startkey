<?php

use App\Http\Controllers\Api\V1\PortalReosPortfolioController;
use Illuminate\Support\Facades\Route;

Route::get('portal/hq/reos/portfolios', [PortalReosPortfolioController::class, 'portfolios']);
Route::get('portal/hq/reos/portfolios/map', [PortalReosPortfolioController::class, 'map']);
Route::post('portal/hq/reos/portfolios/{id}/reactivate', [PortalReosPortfolioController::class, 'reactivate'])->whereNumber('id');
Route::get('portal/hq/reos/portfolios/{id}/eids', [PortalReosPortfolioController::class, 'showEids'])->whereNumber('id');
Route::put('portal/hq/reos/portfolios/{id}/eids', [PortalReosPortfolioController::class, 'updateEids'])->whereNumber('id');
Route::post('portal/hq/reos/portfolios/{id}/eids/restart', [PortalReosPortfolioController::class, 'restartEids'])->whereNumber('id');
Route::get('portal/hq/reos/contracts', [PortalReosPortfolioController::class, 'contracts']);
Route::patch('portal/hq/reos/contracts/{contractId}', [PortalReosPortfolioController::class, 'updateContract'])->where('contractId', '[A-Za-z0-9\-]+');
Route::get('portal/hq/reos/stale-settings', [PortalReosPortfolioController::class, 'staleSettings']);
Route::put('portal/hq/reos/stale-settings', [PortalReosPortfolioController::class, 'updateStaleSettings']);
Route::get('portal/hq/reos/stale-summary', [PortalReosPortfolioController::class, 'staleSummary']);
Route::get('portal/hq/reos/import/template', [PortalReosPortfolioController::class, 'importTemplate']);
Route::post('portal/hq/reos/import/preview', [PortalReosPortfolioController::class, 'importPreview']);
Route::get('portal/hq/reos/import/batches', [PortalReosPortfolioController::class, 'importBatches']);
Route::get('portal/hq/reos/import/{batchId}', [PortalReosPortfolioController::class, 'importShow'])->where('batchId', '[A-Za-z0-9\-]+');
Route::post('portal/hq/reos/import/{batchId}/apply', [PortalReosPortfolioController::class, 'importApply'])->where('batchId', '[A-Za-z0-9\-]+');
Route::post('portal/hq/reos/import/{batchId}/rollback', [PortalReosPortfolioController::class, 'importRollback'])->where('batchId', '[A-Za-z0-9\-]+');
