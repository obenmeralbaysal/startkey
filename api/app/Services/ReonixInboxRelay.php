<?php

namespace App\Services;

use App\Support\PiiMask;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Log;

/**
 * Sends a public form to Reonix and does not keep a local copy.
 */
class ReonixInboxRelay
{
    public function __construct(private readonly ReonixClient $reonix) {}

    /**
     * @param  array<string, mixed>  $payload
     * @param  array<string, array{contents: string, filename: string, type: string}>  $files
     * @return array{id?: int|string}
     */
    public function deliver(string $path, array $payload, ?string $clientIp = null, array $files = []): array
    {
        unset($payload['network_id'], $payload['network_slug']);
        if (is_string($clientIp) && $clientIp !== '') {
            $payload['client_ip'] = $clientIp;
        }

        try {
            $body = $this->reonix->post($path, $payload, null, $files);
        } catch (ReonixException $exception) {
            $this->logFailure($path, $payload, $exception->status);
            throw $exception;
        }

        $data = $body['data'] ?? null;
        $id = is_array($data) ? ($data['id'] ?? null) : null;
        if (is_int($id) || is_float($id) || (is_string($id) && $id !== '')) {
            return ['id' => is_float($id) ? (int) $id : $id];
        }

        return [];
    }

    /**
     * @param  array{id?: int|string}  $remote
     */
    public function created(array $remote): JsonResponse
    {
        $data = array_key_exists('id', $remote) ? ['id' => $remote['id']] : new \stdClass;

        return response()->json(['data' => $data], 201);
    }

    public function unavailable(?string $locale = null): JsonResponse
    {
        return $this->message('messages.portal.unavailable', 503, $locale);
    }

    /**
     * A portal 429 is returned as 429. Every other portal failure stays 503.
     * A null locale keeps the current application locale.
     */
    public function failed(ReonixException $exception, ?string $locale = null): JsonResponse
    {
        if ($exception->status === 429) {
            return $this->message('messages.portal.too_many', 429, $locale);
        }

        return $this->unavailable($locale);
    }

    /**
     * Career and appraisal have no required locale. An absent or unknown
     * value stays Turkish and does not follow APP_LOCALE.
     */
    public function localeOrTurkish(Request $request): string
    {
        $locale = $request->input('locale');
        $allowed = config('site.locales');
        if (is_string($locale) && is_array($allowed) && in_array($locale, $allowed, true)) {
            return $locale;
        }

        return 'tr';
    }

    private function message(string $key, int $status, ?string $locale): JsonResponse
    {
        $text = $locale === null ? __($key) : __($key, [], $locale);

        return response()->json(['message' => $text], $status);
    }

    /**
     * @param  array<string, mixed>  $json
     */
    private function logFailure(string $path, array $json, int $status): void
    {
        Log::warning('Public form was not stored.', [
            'path' => $path,
            'status' => $status,
            'email' => PiiMask::email(is_string($json['email'] ?? null) ? $json['email'] : null),
            'phone' => PiiMask::phone(is_string($json['phone'] ?? null) ? $json['phone'] : (is_string($json['mobile'] ?? null) ? $json['mobile'] : null)),
        ]);
    }
}
