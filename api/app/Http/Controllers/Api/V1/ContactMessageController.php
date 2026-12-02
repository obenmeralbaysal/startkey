<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Requests\ContactMessageRequest;
use App\Services\CaptchaVerifier;
use App\Services\ReonixException;
use App\Services\ReonixInboxRelay;
use Illuminate\Http\JsonResponse;

class ContactMessageController extends Controller
{
    public function __construct(
        private readonly CaptchaVerifier $captcha,
        private readonly ReonixInboxRelay $relay,
    ) {
    }

    /**
     * Validates the public contact form and relays it. No local row is stored.
     */
    public function store(ContactMessageRequest $request): JsonResponse
    {
        if (! $this->captcha->verify($request->input('captcha_token'), $request->ip(), null, 'contact')) {
            $message = __('messages.captcha_failed');

            return response()->json([
                'message' => $message,
                'errors' => ['captcha_token' => [$message]],
            ], 422);
        }

        $name = trim($request->string('name')->value());
        $surname = trim($request->string('surname')->value());
        $phone = trim($request->string('phone')->value());
        $subject = trim($request->string('subject')->value());

        try {
            $remote = $this->relay->deliver('inbox/contact', [
                'full_name' => trim($name.' '.$surname),
                'email' => mb_strtolower(trim($request->string('email')->value())),
                'phone' => $phone !== '' ? $phone : null,
                'subject' => $subject !== '' ? $subject : null,
                'message' => trim($request->string('message')->value()),
                'payload' => ['locale' => $request->string('locale')->value()],
                'source_site' => 'startkey',
            ], $request->ip());
        } catch (ReonixException $exception) {
            return $this->relay->failed($exception);
        }

        return $this->relay->created($remote);
    }
}
