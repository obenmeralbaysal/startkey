<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Services\CaptchaVerifier;
use App\Services\ReonixException;
use App\Services\ReonixInboxRelay;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class AppraisalRequestController extends Controller
{
    public function __construct(
        private readonly CaptchaVerifier $captcha,
        private readonly ReonixInboxRelay $relay,
    ) {
    }

    public function store(Request $request): JsonResponse
    {
        $data = $request->validate([
            'full_name' => ['required', 'string', 'max:200'],
            'phone' => ['required', 'string', 'max:30'],
            'email' => ['nullable', 'email', 'max:200'],
            'ada' => ['required', 'string', 'max:50'],
            'pafta' => ['required', 'string', 'max:50'],
            'parsel' => ['required', 'string', 'max:50'],
            'address' => ['required', 'string', 'max:500'],
            'requested_at' => ['nullable', 'date'],
            'captcha_token' => ['nullable', 'string', 'max:5000'],
        ]);

        if (! $this->captcha->verify($request->input('captcha_token'), $request->ip(), null, 'appraisal')) {
            $message = __('messages.captcha_failed');

            return response()->json([
                'message' => $message,
                'errors' => ['captcha_token' => [$message]],
            ], 422);
        }

        $locale = $this->relay->localeOrTurkish($request);
        $requestedAt = $data['requested_at'] ?? now()->toIso8601String();

        try {
            $remote = $this->relay->deliver('appraisal-requests', [
                'full_name' => trim($data['full_name']),
                'phone' => trim($data['phone']),
                'email' => isset($data['email']) ? mb_strtolower(trim($data['email'])) : null,
                'ada' => trim($data['ada']),
                'pafta' => trim($data['pafta']),
                'parsel' => trim($data['parsel']),
                'address' => trim($data['address']),
                'requested_at' => $requestedAt,
            ], $request->ip());
        } catch (ReonixException $exception) {
            return $this->relay->failed($exception, $locale);
        }

        return $this->relay->created($remote);
    }
}
