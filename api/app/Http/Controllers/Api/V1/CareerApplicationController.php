<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Services\CaptchaVerifier;
use App\Services\ReonixException;
use App\Services\ReonixInboxRelay;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\UploadedFile;
use Illuminate\Validation\Rule;

class CareerApplicationController extends Controller
{
    public function __construct(
        private readonly CaptchaVerifier $captcha,
        private readonly ReonixInboxRelay $relay,
    ) {
    }

    public function store(Request $request): JsonResponse
    {
        if ($request->input('gender') === '') {
            $request->merge(['gender' => null]);
        }

        $data = $request->validate([
            'full_name' => ['required', 'string', 'max:200'],
            'email' => ['required', 'email', 'max:200'],
            'mobile' => ['required', 'string', 'max:30'],
            'application_type' => ['required', 'string', Rule::in(config('p4.application_types'))],
            'birth_date' => ['nullable', 'date'],
            'gender' => ['nullable', 'string', Rule::in(config('p4.genders'))],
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

        $locale = $this->relay->localeOrTurkish($request);
        $file = $request->file('cv');
        if (! $file instanceof UploadedFile) {
            return $this->relay->unavailable($locale);
        }

        try {
            $contents = $file->get();
        } catch (\Throwable) {
            return $this->relay->unavailable($locale);
        }

        try {
            $remote = $this->relay->deliver('career-applications', [
                'full_name' => trim($data['full_name']),
                'email' => mb_strtolower(trim($data['email'])),
                'mobile' => trim($data['mobile']),
                'application_type' => trim($data['application_type']),
                'birth_date' => $data['birth_date'] ?? null,
                'gender' => isset($data['gender']) ? trim((string) $data['gender']) : null,
                'message' => isset($data['message']) ? trim((string) $data['message']) : null,
            ], $request->ip(), [
                'cv' => [
                    'contents' => $contents,
                    'filename' => $this->cvName($file),
                    'type' => $file->getMimeType() ?: 'application/octet-stream',
                ],
            ]);
        } catch (ReonixException $exception) {
            return $this->relay->failed($exception, $locale);
        }

        return $this->relay->created($remote);
    }

    private function cvName(UploadedFile $file): string
    {
        $base = basename(str_replace('\\', '/', $file->getClientOriginalName()));
        $clean = preg_replace('/[^\p{L}\p{N}._-]+/u', '_', $base) ?: '';
        if (! is_string($clean) || $clean === '' || $clean === '.' || $clean === '..') {
            return 'cv.pdf';
        }

        return mb_substr($clean, 0, 180);
    }
}
