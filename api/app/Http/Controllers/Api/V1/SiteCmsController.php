<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Services\ReonixClient;
use App\Services\ReonixException;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Http;
use Symfony\Component\HttpFoundation\Response;

class SiteCmsController extends Controller
{
    public function __construct(private readonly ReonixClient $reonix) {}

    public function show(Request $request): JsonResponse
    {
        $locale = (string) $request->query('locale', 'tr');
        if (! in_array($locale, ['tr', 'en', 'de'], true)) {
            return response()->json(['message' => 'Geçersiz dil.'], 422);
        }

        $payload = Cache::remember('site-cms:public:'.$locale, 60, function () use ($locale) {
            return [
                'settings' => $this->part('site/settings', ['locale' => $locale]),
                'popups' => $this->part('site/popup', ['locale' => $locale]),
                'team' => $this->part('site/team', ['locale' => $locale]),
                'testimonials' => $this->part('site/testimonials', ['locale' => $locale]),
                'successLists' => $this->part('site/success-lists', ['locale' => $locale]),
                'documents' => $this->part('site/documents', ['locale' => $locale]),
            ];
        });

        return response()->json($payload);
    }

    public function download(int $id): Response
    {
        $base = rtrim((string) config('reonix.base_url'), '/');
        $key = (string) config('reonix.portal_key');
        if ($base === '' || $key === '') {
            return response()->json(['message' => 'Not Found'], 404);
        }

        try {
            $upstream = Http::withHeaders(['X-Portal-Key' => $key, 'Accept' => 'application/json'])
                ->connectTimeout(3)
                ->timeout(20)
                ->get($base.'/api/v1/integrations/portal/site/documents/'.$id.'/download');
        } catch (\Throwable) {
            return response()->json(['message' => 'Not Found'], 404);
        }

        $type = strtolower((string) $upstream->header('Content-Type'));
        if ($upstream->failed() || str_contains($type, 'json') || $type === '') {
            return response()->json(['message' => 'Not Found'], 404);
        }

        $disposition = (string) $upstream->header('Content-Disposition');

        return response($upstream->body(), $upstream->status(), array_filter([
            'Content-Type' => strtok($type, ';') ?: 'application/octet-stream',
            'Content-Disposition' => $disposition !== '' && preg_match('/[\r\n]/', $disposition) !== 1 ? $disposition : null,
        ]));
    }

    /**
     * @param  array<string, mixed>  $query
     * @return array<string, mixed>|null
     */
    private function part(string $path, array $query): ?array
    {
        try {
            $body = $this->reonix->get($path, $query);
        } catch (ReonixException) {
            return null;
        }
        $data = $body['data'] ?? null;

        return is_array($data) ? $data : null;
    }
}
