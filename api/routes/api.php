<?php

use App\Http\Controllers\Api\V1\CatalogueMediaController;
use App\Http\Controllers\Api\V1\CmsMediaController;
use App\Http\Controllers\Api\V1\ConsultantApplicationController;
use App\Http\Controllers\Api\V1\ConsultantCommentController;
use App\Http\Controllers\Api\V1\ContactMessageController;
use App\Http\Controllers\Api\V1\CorporateController;
use App\Http\Controllers\Api\V1\FranchiseApplicationController;
use App\Http\Controllers\Api\V1\HomepageController;
use App\Http\Controllers\Api\V1\ListingInquiryController;
use App\Http\Controllers\Api\V1\LookupController;
use App\Http\Controllers\Api\V1\NewsletterController;
use App\Http\Controllers\Api\V1\OfficeProxyController;
use App\Http\Controllers\Api\V1\PortalMediaController;
use App\Http\Controllers\Api\V1\PortalContentController;
use App\Http\Controllers\Api\V1\PortalNetworkController;
use App\Http\Controllers\Api\V1\PortalSessionController;
use App\Http\Controllers\Api\V1\PublicPortalController;
use App\Http\Controllers\Api\V1\SeminarCountController;
use App\Http\Controllers\Api\V1\TrainingApplicationController;
use App\Http\Middleware\AuthenticatePortalContent;
use App\Http\Middleware\AuthenticatePortalSession;
use Illuminate\Support\Facades\Route;

Route::prefix('v1')->group(function () {
    Route::get('homepage', HomepageController::class);
    Route::get('seminars/upcoming-count', SeminarCountController::class);

    Route::get('corporate', [CorporateController::class, 'show']);
    Route::get('catalogue/media/{kind}/{id}/{index?}', CatalogueMediaController::class)
        ->whereNumber('id')
        ->where('kind', 'offices|consultants|portfolios')
        ->where('index', '[0-9]+')
        ->middleware('throttle:600,1');
    Route::get('corporate/alternate', [CorporateController::class, 'alternate']);
    Route::get('cms-media/{file}', [CmsMediaController::class, 'show'])->where('file', '[A-Za-z0-9._-]+');

    Route::get('lookups/{endpoint}', LookupController::class);

    // Public write endpoints: throttled to keep the forms from being used for bulk writes.
    Route::post('newsletter', [NewsletterController::class, 'store'])
        ->middleware('throttle:newsletter');
    Route::post('contact', [ContactMessageController::class, 'store'])
        ->middleware('throttle:contact');
    Route::post('trainings/{externalId}/applications', [TrainingApplicationController::class, 'store'])
        ->middleware('throttle:training-application')
        ->whereNumber('externalId');
    Route::post('franchise/applications', [FranchiseApplicationController::class, 'store'])
        ->middleware('throttle:franchise-application');
    Route::post('career/applications', [\App\Http\Controllers\Api\V1\CareerApplicationController::class, 'store'])->middleware('throttle:contact');
    Route::post('appraisal-requests', [\App\Http\Controllers\Api\V1\AppraisalRequestController::class, 'store'])->middleware('throttle:contact');
    Route::get('consultant-applications/offices', [ConsultantApplicationController::class, 'offices']);
    Route::post('consultant-applications', [ConsultantApplicationController::class, 'store'])
        ->middleware('throttle:consultant-application');

    Route::post('portal/session', [PortalSessionController::class, 'store'])->middleware('throttle:portal-session');
    Route::post('portal/password/forgot', [PortalSessionController::class, 'forgotPassword'])->middleware('throttle:portal-password');
    Route::post('portal/password/reset', [PortalSessionController::class, 'resetPassword'])->middleware('throttle:portal-password');
    Route::delete('portal/session', [PortalSessionController::class, 'destroy']);
    Route::middleware(AuthenticatePortalSession::class)->group(function () {
        Route::get('portal/session', [PortalSessionController::class, 'show']);
        Route::get('portal/applications', [PortalSessionController::class, 'applications']);
        Route::post('portal/applications/{id}/open-office', [PortalSessionController::class, 'openOffice'])->whereNumber('id');
        Route::get('portal/packages', [PortalSessionController::class, 'packages']);
        Route::put('portal/offices/{id}/package', [PortalSessionController::class, 'updatePackage'])->whereNumber('id');
        Route::get('portal/consultant-applications', [PortalSessionController::class, 'consultantApplications']);
        Route::post('portal/consultant-applications/{id}/accept', [PortalSessionController::class, 'acceptConsultant'])->whereNumber('id');
        Route::post('portal/offices/{id}/brokers', [PortalSessionController::class, 'storeBroker'])->whereNumber('id');
        Route::post('portal/offices/{id}/agents', [PortalSessionController::class, 'storeAgent'])->whereNumber('id');
        Route::get('portal/offices/{id}/users', [PortalSessionController::class, 'officeUsers'])->whereNumber('id');
        Route::put('portal/offices/{officeId}/users/{userId}', [PortalSessionController::class, 'updateOfficeUser'])->whereNumber('officeId')->whereNumber('userId');
        Route::put('portal/offices/{officeId}/users/{userId}/password', [PortalSessionController::class, 'updateOfficeUserPassword'])->whereNumber('officeId')->whereNumber('userId');
        Route::get('portal/desk/offices', [PortalSessionController::class, 'deskOffices']);
        Route::post('portal/desk/offices', [PortalSessionController::class, 'deskStoreOffice']);
        Route::get('portal/desk/consultants', [PortalSessionController::class, 'deskConsultants']);
        Route::post('portal/desk/consultants', [PortalSessionController::class, 'deskStoreConsultant']);
        Route::get('portal/desk/roles', [PortalSessionController::class, 'deskRoles']);
        Route::get('portal/desk/role-permissions', [PortalSessionController::class, 'deskRolePermissions']);
        Route::post('portal/desk/roles', [PortalSessionController::class, 'deskStoreRole']);
        Route::get('portal/desk/titles', [PortalSessionController::class, 'deskTitles']);
        Route::post('portal/desk/titles', [PortalSessionController::class, 'deskStoreTitle']);
        Route::get('portal/desk/portfolios', [PortalSessionController::class, 'deskPortfolios']);
        Route::get('portal/desk/portfolios/counts', [PortalSessionController::class, 'deskPortfolioCounts']);
        Route::post('portal/desk/portfolios/catalogue-batch', [PortalSessionController::class, 'deskPortfolioCatalogueBatch']);
        Route::get('portal/desk/portfolios/import-reviews', [PortalSessionController::class, 'deskImportReviews']);
        Route::post('portal/desk/portfolios/import-review-batch', [PortalSessionController::class, 'deskPortfolioImportReviewBatch']);
        Route::post('portal/desk/portfolios/{id}/import-review', [PortalSessionController::class, 'deskPortfolioImportReview'])->whereNumber('id');
        Route::post('portal/desk/portfolios/{id}/approve', [PortalSessionController::class, 'deskPortfolioApprove'])->whereNumber('id');
        Route::get('portal/desk/stats', [PortalSessionController::class, 'deskStats']);
        Route::get('portal/network/summary', [PortalNetworkController::class, 'summary']);
        Route::get('portal/network/offices', [PortalNetworkController::class, 'offices']);
        Route::get('portal/network/consultants', [PortalNetworkController::class, 'consultants']);
        Route::put('portal/offices/{id}/presence', [PortalSessionController::class, 'officePresence'])->whereNumber('id');
        Route::put('portal/offices/{id}/currency', [PortalSessionController::class, 'officeCurrency'])->whereNumber('id');
        Route::put('portal/offices/{id}/location', [PortalSessionController::class, 'officeLocation'])->whereNumber('id');
        Route::post('portal/offices/{id}/logo', [PortalSessionController::class, 'officeLogo'])->whereNumber('id');
        Route::delete('portal/offices/{id}/logo', [PortalSessionController::class, 'deleteOfficeLogo'])->whereNumber('id');
        Route::post('portal/offices/{officeId}/users/{userId}/photo', [PortalSessionController::class, 'officeUserPhoto'])->whereNumber('officeId')->whereNumber('userId');
        Route::delete('portal/offices/{officeId}/users/{userId}/photo', [PortalSessionController::class, 'deleteOfficeUserPhoto'])->whereNumber('officeId')->whereNumber('userId');
        Route::post('portal/portfolios/{id}/catalogue', [PortalSessionController::class, 'portfolioCatalogue'])->whereNumber('id');
        Route::post('portal/offices/{id}/invoices', [PortalSessionController::class, 'storeInvoice'])->whereNumber('id');
        Route::post('portal/invoices/{id}/payments', [PortalSessionController::class, 'payInvoice'])->whereNumber('id');
        Route::get('portal/dues/settings', [PortalSessionController::class, 'duesSettings']);
        Route::put('portal/dues/settings', [PortalSessionController::class, 'updateDuesSettings']);
        Route::get('portal/dues/offices', [PortalSessionController::class, 'duesOffices']);
        Route::get('portal/dues/offices/{id}', [PortalSessionController::class, 'duesOffice'])->whereNumber('id');
        Route::put('portal/dues/offices/{id}', [PortalSessionController::class, 'updateDuesOfficeFee'])->whereNumber('id');
        Route::post('portal/dues/offices/{id}/charges', [PortalSessionController::class, 'duesCharge'])->whereNumber('id');
        Route::post('portal/dues/offices/{id}/collections', [PortalSessionController::class, 'duesCollect'])->whereNumber('id');
        Route::post('portal/dues/offices/{id}/adjustments', [PortalSessionController::class, 'duesAdjust'])->whereNumber('id');
        Route::post('portal/offices/{id}/limit-requests', [PortalSessionController::class, 'storeLimitRequest'])->whereNumber('id');
        $portalRouteFiles = glob(__DIR__.'/portal/*.php') ?: [];
        sort($portalRouteFiles);
        foreach ($portalRouteFiles as $portalRouteFile) {
            require $portalRouteFile;
        }
        Route::match(['get', 'post', 'put', 'patch', 'delete'], 'portal/office/{path}', OfficeProxyController::class)->where('path', '.*');
        Route::get('portal/media/{path}', PortalMediaController::class)->where('path', '.*');
    });
    Route::middleware(AuthenticatePortalContent::class)->group(function () {
        Route::get('portal/desk/content/pages', [PortalContentController::class, 'pages']);
        Route::get('portal/desk/content/pages/{id}', [PortalContentController::class, 'showPage'])->whereNumber('id');
        Route::post('portal/desk/content/pages', [PortalContentController::class, 'storePage']);
        Route::put('portal/desk/content/pages/{id}', [PortalContentController::class, 'updatePage'])->whereNumber('id');
        Route::delete('portal/desk/content/pages/{id}', [PortalContentController::class, 'destroyPage'])->whereNumber('id');
        Route::get('portal/desk/content/articles', [PortalContentController::class, 'articles']);
        Route::get('portal/desk/content/articles/{id}', [PortalContentController::class, 'showArticle'])->whereNumber('id');
        Route::post('portal/desk/content/articles', [PortalContentController::class, 'storeArticle']);
        Route::put('portal/desk/content/articles/{id}', [PortalContentController::class, 'updateArticle'])->whereNumber('id');
        Route::delete('portal/desk/content/articles/{id}', [PortalContentController::class, 'destroyArticle'])->whereNumber('id');
        Route::post('portal/desk/content/media', [PortalContentController::class, 'storeMedia']);
    });
    Route::match(['get', 'post'], 'portal/public/{path}', PublicPortalController::class)
        ->where('path', '.*')
        ->middleware('throttle:60,1');
    Route::post('listings/{externalId}/inquiries', [ListingInquiryController::class, 'store'])
        ->middleware('throttle:listing-inquiry')
        ->whereNumber('externalId');
    Route::post('consultants/{externalId}/comments', [ConsultantCommentController::class, 'store'])
        ->middleware('throttle:consultant-comment')
        ->whereNumber('externalId');
});
