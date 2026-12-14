<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Requests\FranchiseApplicationRequest;
use App\Services\CaptchaVerifier;
use App\Services\LookupLabel;
use App\Services\ReonixClient;
use App\Services\ReonixException;
use Illuminate\Http\JsonResponse;

class FranchiseApplicationController extends Controller
{
    public function __construct(
        private readonly CaptchaVerifier $captcha,
        private readonly ReonixClient $reonix,
        private readonly LookupLabel $labels,
    ) {}

    /**
     * Sends a public Franchise application to Reonix at once. No local row is stored.
     */
    public function store(FranchiseApplicationRequest $request): JsonResponse
    {
        if (! $this->captcha->verify($request->input('captcha_token'), $request->ip(), null, 'franchise')) {
            $message = __('messages.captcha_failed');

            return response()->json([
                'message' => $message,
                'errors' => ['captcha_token' => [$message]],
            ], 422);
        }

        $locale = $request->string('locale')->value();
        $city = $this->labels->find('cities', $request->integer('city_id'), $locale);
        $district = $this->labels->find('counties', $request->integer('county_id'), $locale);
        if ($city === null || $district === null) {
            $message = __('messages.portal.unavailable');

            return response()->json(['message' => $message], 422);
        }

        $first = trim($request->string('first_name')->value());
        $last = trim($request->string('last_name')->value());
        $email = mb_strtolower(trim($request->string('email')->value()));

        try {
            $remote = $this->reonix->post('applications', [
                'applicant_name' => trim($first.' '.$last),
                'phone' => trim($request->string('phone')->value()),
                'email' => $email,
                'city' => $city,
                'district' => $district,
                'notes' => $request->input('notes') ?: null,
            ]);
        } catch (ReonixException $e) {
            return $this->rejected($e->error);
        }

        // Reonix is the only store (#3040). StartKey keeps no local copy.
        $id = is_array($remote['data'] ?? null) ? ($remote['data']['id'] ?? null) : null;

        return response()->json(['data' => (is_int($id) || is_string($id)) ? ['id' => $id] : new \stdClass], 201);
    }

    private function rejected(string $error): JsonResponse
    {
        $message = $this->message($error);
        $body = ['message' => $message, 'code' => $error];
        if ($error === 'duplicate_email') {
            $body['errors'] = ['email' => [$message]];
        }

        return response()->json($body, 422);
    }

    private function message(string $error): string
    {
        $key = 'messages.portal.'.$error;
        $translated = __($key);

        return $translated === $key ? __('messages.portal.unavailable') : $translated;
    }
}
