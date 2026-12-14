<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Requests\ConsultantCommentRequest;
use App\Services\CaptchaVerifier;
use App\Services\ReonixCatalogue;
use App\Services\ReonixClient;
use App\Services\ReonixException;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\Log;
use Symfony\Component\HttpKernel\Exception\NotFoundHttpException;

class ConsultantCommentController extends Controller
{
    public function __construct(private readonly CaptchaVerifier $captcha)
    {
    }

    /**
     * Stores a public consultant-detail comment. Reonix keeps a new review
     * pending until a super admin approves it.
     */
    public function store(ConsultantCommentRequest $request, int $externalId): JsonResponse
    {
        if (! $this->captcha->verify($request->input('captcha_token'), $request->ip(), null, 'comment')) {
            $message = __('messages.captcha_failed');

            return response()->json([
                'message' => $message,
                'errors' => ['captcha_token' => [$message]],
            ], 422);
        }

        // Reviews are stored in Reonix only (#3040) and stay pending until a
        // super admin approves them. StartKey keeps no local copy.
        if (! app(ReonixCatalogue::class)->configured()) {
            return response()->json(['message' => __('messages.portal.unavailable')], 503);
        }
        try {
            app(ReonixClient::class)->post('catalogue/consultants/'.$externalId.'/reviews', [
                'firstName' => trim($request->string('first_name')->value()),
                'lastName' => trim($request->string('last_name')->value()),
                'text' => trim($request->string('comment')->value()),
                'rating' => is_numeric($request->input('rating')) ? (int) $request->input('rating') : null,
            ]);
        } catch (ReonixException $exception) {
            if ($exception->status === 404) {
                throw new NotFoundHttpException;
            }
            Log::warning('Consultant comment was not stored.', ['status' => $exception->status]);

            return response()->json(['message' => __('messages.portal.unavailable')], 503);
        }

        return response()->json(['data' => ['stored' => true]], 201);
    }
}
