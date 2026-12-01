<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Models\CareerApplication;
use App\Services\CaptchaVerifier;
use App\Services\ReonixInboxRelay;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Log;

class CareerApplicationController extends Controller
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
            'email' => ['required', 'email', 'max:200'],
            'mobile' => ['required', 'string', 'max:30'],
            'application_type' => ['required', 'string', 'max:80'],
            'birth_date' => ['nullable', 'date'],
            'gender' => ['nullable', 'string', 'max:20'],
            'message' => ['nullable', 'string', 'max:4000'],
            'cv' => ['required', 'file', 'max:5120', 'mimes:pdf,doc,docx'],
            'captcha_token' => ['nullable', 'string', 'max:5000'],
        ]);

        if (! $this->captcha->verify($request->input('captcha_token'), $request->ip(), null, 'career')) {
            $message = __('messages.captcha_failed');

            return response()->json([
                'message' => $message,
                'errors' => ['captcha_token' => [$message]],
            ], 422);
        }

        $file = $request->file('cv');
        $stored = $file?->store('career-cvs', 'local');
        $record = CareerApplication::query()->create([
            'full_name' => trim($data['full_name']),
            'email' => mb_strtolower(trim($data['email'])),
            'mobile' => trim($data['mobile']),
            'application_type' => trim($data['application_type']),
            'birth_date' => $data['birth_date'] ?? null,
            'gender' => isset($data['gender']) ? trim((string) $data['gender']) : null,
            'message' => isset($data['message']) ? trim((string) $data['message']) : null,
            'cv_path' => is_string($stored) ? $stored : null,
            'cv_original_name' => $file ? mb_substr(basename($file->getClientOriginalName()), 0, 180) : null,
            'ip_address' => $request->ip(),
        ]);

        Log::info('Career application stored.', ['career_application_id' => $record->id]);

        $this->relay->career($record, [
            'full_name' => $record->full_name,
            'email' => $record->email,
            'mobile' => $record->mobile,
            'application_type' => $record->application_type,
            'birth_date' => $record->birth_date?->toDateString(),
            'gender' => $record->gender,
            'message' => $record->message,
        ], $record->cv_path, $record->cv_original_name);

        return response()->json(['data' => ['id' => $record->id]], 201);
    }
}
