<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Requests\ConsultantApplicationRequest;
use App\Models\ConsultantApplication;
use App\Services\CaptchaVerifier;
use App\Services\LookupLabel;
use App\Services\ReonixClient;
use App\Services\ReonixException;
use Illuminate\Http\JsonResponse;

class ConsultantApplicationController extends Controller
{
    public function __construct(
        private readonly CaptchaVerifier $captcha,
        private readonly ReonixClient $reonix,
        private readonly LookupLabel $labels,
    ) {}

    public function offices(): JsonResponse
    {
        try {
            $remote = $this->reonix->get('offices');
        } catch (ReonixException) {
            return response()->json(['data' => []]);
        }

        $rows = $remote['data'] ?? [];

        return response()->json(['data' => $this->openOffices(is_array($rows) ? $rows : [])]);
    }

    public function store(ConsultantApplicationRequest $request): JsonResponse
    {
        if (! $this->captcha->verify($request->input('captcha_token'), $request->ip(), null, 'consultant')) {
            $message = __('messages.captcha_failed');

            return response()->json([
                'message' => $message,
                'errors' => ['captcha_token' => [$message]],
            ], 422);
        }

        $locale = $request->string('locale')->value();
        $city = $this->labels->find('cities', $request->integer('city_id'), $locale);
        if ($city === null) {
            return response()->json(['message' => __('messages.portal.unavailable')], 422);
        }
        $district = $request->filled('county_id')
            ? $this->labels->find('counties', $request->integer('county_id'), $locale)
            : null;

        $officeId = $request->filled('office_id') ? $request->integer('office_id') : null;
        $email = mb_strtolower(trim($request->string('email')->value()));

        if (ConsultantApplication::query()->whereRaw('lower(email) = ?', [$email])->exists()) {
            return $this->rejected('duplicate_email');
        }

        $remoteBody = [
            'first_name' => trim($request->string('first_name')->value()),
            'last_name' => trim($request->string('last_name')->value()),
            'email' => $email,
            'phone' => trim($request->string('phone')->value()),
            'city' => $city,
            'district' => $district,
            'office_id' => $officeId,
            'position' => $request->integer('position'),
            'notes' => $request->input('notes') ?: null,
        ];
        if ($request->exists('nationwide')) {
            $remoteBody['nationwide'] = $request->boolean('nationwide');
        }

        try {
            $remote = $this->reonix->post('consultant-applications', $remoteBody);
        } catch (ReonixException $e) {
            return $this->rejected($e->error);
        }

        $record = ConsultantApplication::query()->create([
            'external_id' => $remote['data']['id'] ?? null,
            'locale' => $locale,
            'first_name' => trim($request->string('first_name')->value()),
            'last_name' => trim($request->string('last_name')->value()),
            'email' => $email,
            'phone' => trim($request->string('phone')->value()),
            'city_id' => $request->integer('city_id'),
            'county_id' => $request->filled('county_id') ? $request->integer('county_id') : null,
            'office_id' => $officeId,
            'position' => $request->integer('position'),
            'notes' => $request->input('notes') ?: null,
            'ip_address' => $request->ip(),
        ]);

        return response()->json(['data' => ['id' => $record->id]], 201);
    }

    private function rejected(string $error): JsonResponse
    {
        $message = $this->message($error);
        $body = ['message' => $message, 'code' => $error];
        if ($error === 'duplicate_email') {
            $body['errors'] = ['email' => [$message]];
        }
        if ($error === 'office_outside_network') {
            $body['errors'] = ['office_id' => [$message]];
        }

        return response()->json($body, 422);
    }

    /**
     * Reonix already returns active offices. When a row still carries
     * portal_presence or active, drop the closed ones. A row with neither field stays.
     *
     * @param  list<mixed>  $rows
     * @return list<mixed>
     */
    private function openOffices(array $rows): array
    {
        $open = [];
        foreach ($rows as $row) {
            if (! is_array($row)) {
                continue;
            }
            if (array_key_exists('portal_presence', $row) && $row['portal_presence'] !== 'active') {
                continue;
            }
            if (array_key_exists('active', $row) && $row['active'] !== true && $row['active'] !== 1) {
                continue;
            }
            $open[] = $row;
        }

        return $open;
    }

    private function message(string $error): string
    {
        $key = 'messages.portal.'.$error;
        $translated = __($key);

        return $translated === $key ? __('messages.portal.unavailable') : $translated;
    }
}
