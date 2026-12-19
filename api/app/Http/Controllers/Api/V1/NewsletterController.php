<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Requests\NewsletterSubscriptionRequest;
use App\Services\CaptchaVerifier;
use App\Services\ReonixException;
use App\Services\ReonixInboxRelay;
use Illuminate\Http\JsonResponse;

class NewsletterController extends Controller
{
    public function __construct(
        private readonly CaptchaVerifier $captcha,
        private readonly ReonixInboxRelay $relay,
    ) {
    }

    /**
     * Relays a newsletter signup. A duplicate address comes back from Reonix as 200 with the same id. Any 2xx is success.
     */
    public function store(NewsletterSubscriptionRequest $request): JsonResponse
    {
        if (! $this->captcha->verify(
            $request->input('captcha_token'),
            $request->ip(),
            (string) config('site.recaptcha_v3_secret'),
            'newsletter',
        )) {
            $message = __('messages.captcha_failed');

            return response()->json([
                'message' => $message,
                'errors' => ['captcha_token' => [$message]],
            ], 422);
        }

        $name = trim($request->string('first_name')->value().' '.$request->string('last_name')->value());

        try {
            $remote = $this->relay->deliver('inbox/newsletter', [
                'full_name' => $name !== '' ? $name : null,
                'email' => mb_strtolower(trim($request->string('email')->value())),
                'payload' => ['locale' => $request->string('locale')->value()],
                'source_site' => 'startkey',
            ], $request->ip());
        } catch (ReonixException $exception) {
            return $this->relay->failed($exception);
        }

        return $this->relay->created($remote);
    }
}
