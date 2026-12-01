<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Models\AppraisalRequest;
use App\Services\CaptchaVerifier;
use App\Services\ReonixInboxRelay;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Log;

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

        $record = AppraisalRequest::query()->create([
            'full_name' => trim($data['full_name']),
            'phone' => trim($data['phone']),
            'email' => isset($data['email']) ? mb_strtolower(trim($data['email'])) : null,
            'ada' => trim($data['ada']),
            'pafta' => trim($data['pafta']),
            'parsel' => trim($data['parsel']),
            'address' => trim($data['address']),
            'requested_at' => $data['requested_at'] ?? now(),
            'ip_address' => $request->ip(),
        ]);

        Log::info('Appraisal request stored.', ['appraisal_request_id' => $record->id]);

        $this->relay->appraisal($record, [
            'full_name' => $record->full_name,
            'phone' => $record->phone,
            'email' => $record->email,
            'ada' => $record->ada,
            'pafta' => $record->pafta,
            'parsel' => $record->parsel,
            'address' => $record->address,
            'requested_at' => $record->requested_at?->toIso8601String(),
        ]);

        return response()->json(['data' => ['id' => $record->id]], 201);
    }
}
