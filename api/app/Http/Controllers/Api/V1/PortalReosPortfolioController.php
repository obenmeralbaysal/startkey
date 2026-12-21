<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Support\PortalNetworkAccess;
use App\Support\PortalPayload;
use Illuminate\Http\Client\Response;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Http;

class PortalReosPortfolioController extends Controller
{
    /** @var list<string> */
    private const LIST_KEYS = [
        'q', 'id', 'category_root', 'transaction_type', 'category_id', 'status', 'uavt_code',
        'owner_contact_id', 'country_id', 'city_id', 'district_id', 'neighborhood_id', 'street',
        'site_name', 'floor', 'building_age_min', 'building_age_max', 'rooms', 'area_min', 'area_max',
        'price_min', 'price_max', 'currency', 'installment', 'swap', 'luxury', 'has_tenant',
        'office_id', 'user_id', 'eids_authorized', 'eids_state', 'eids_expiring', 'eids_expires_before',
        'eids_expires_after', 'contract_type', 'wet_signed', 'stale',
        'auto_passived', 'sort', 'page', 'per_page', 'export',
    ];

    /** @var list<string> */
    private const MAP_KEYS = [
        'q', 'id', 'category_root', 'transaction_type', 'category_id', 'status', 'uavt_code',
        'owner_contact_id', 'country_id', 'city_id', 'district_id', 'neighborhood_id', 'street',
        'site_name', 'floor', 'building_age_min', 'building_age_max', 'rooms', 'area_min', 'area_max',
        'price_min', 'price_max', 'currency', 'installment', 'swap', 'luxury', 'has_tenant',
        'office_id', 'user_id', 'eids_authorized', 'eids_state', 'eids_expiring', 'eids_expires_before',
        'eids_expires_after', 'contract_type', 'wet_signed', 'stale',
        'auto_passived', 'sort', 'page', 'per_page', 'export', 'limit',
    ];

    /** @var list<string> */
    private const EIDS_BODY = [
        'eids_tapu_durumu', 'eids_owner_edevlet_access', 'eids_brand_site_publish',
        'eids_authority_contract_upload', 'eids_code', 'tasinmaz_kimlik_no',
        'zemin_sistem_no', 'yevmiye_no', 'yapi_kayit_belge_no', 'uavt_code',
        'eids_expires_at',
    ];

    /** @var list<string> */
    private const RESTART_BODY = ['reason'];

    /** @var list<string> */
    private const CONTRACT_KEYS = [
        'tab', 'contract_type', 'wet_signed', 'office_id', 'user_id', 'q', 'starts_from', 'ends_to',
        'active_only', 'page', 'per_page', 'export',
    ];

    /** @var list<string> */
    private const PAGE_KEYS = ['page', 'per_page'];

    /** @var list<string> */
    private const CONTRACT_BODY = ['contract_type', 'wet_signed', 'starts_at', 'ends_at', 'party'];

    /** @var list<string> */
    private const SETTINGS_BODY = ['enabled', 'days', 'warn_days_before'];

    /** @var list<string> */
    private const PASS_KEYS = ['data', 'meta', 'counts', 'error', 'message', 'errors'];

    public function portfolios(Request $request): JsonResponse
    {
        return $this->read($request, 'portfolios', self::LIST_KEYS);
    }

    public function map(Request $request): JsonResponse
    {
        return $this->read($request, 'portfolios/map', self::MAP_KEYS);
    }

    public function contracts(Request $request): JsonResponse
    {
        return $this->read($request, 'contracts', self::CONTRACT_KEYS);
    }

    public function staleSettings(Request $request): JsonResponse
    {
        return $this->read($request, 'stale-settings', []);
    }

    public function staleSummary(Request $request): JsonResponse
    {
        return $this->read($request, 'stale-summary', []);
    }

    public function importTemplate(Request $request): JsonResponse
    {
        return $this->read($request, 'import/template', []);
    }

    public function importBatches(Request $request): JsonResponse
    {
        return $this->read($request, 'import/batches', self::PAGE_KEYS);
    }

    public function importShow(Request $request, string $batchId): JsonResponse
    {
        return $this->read($request, 'import/'.$batchId, []);
    }

    public function reactivate(Request $request, int $id): JsonResponse
    {
        return $this->send($request, 'post', 'portfolios/'.$id.'/reactivate', []);
    }

    public function showEids(Request $request, int $id): JsonResponse
    {
        return $this->read($request, 'portfolios/'.$id.'/eids', []);
    }

    public function updateEids(Request $request, int $id): JsonResponse
    {
        return $this->send($request, 'put', 'portfolios/'.$id.'/eids', $this->body($request, self::EIDS_BODY));
    }

    public function restartEids(Request $request, int $id): JsonResponse
    {
        return $this->send($request, 'post', 'portfolios/'.$id.'/eids/restart', $this->body($request, self::RESTART_BODY));
    }

    public function updateContract(Request $request, string $contractId): JsonResponse
    {
        $gate = $this->gate($request);
        if ($gate instanceof JsonResponse) {
            return $gate;
        }

        return $this->call(
            $gate['token'],
            'patch',
            'contracts/'.$contractId,
            [],
            $this->body($request, self::CONTRACT_BODY),
        );
    }

    public function updateStaleSettings(Request $request): JsonResponse
    {
        return $this->send($request, 'put', 'stale-settings', $this->body($request, self::SETTINGS_BODY));
    }

    public function importApply(Request $request, string $batchId): JsonResponse
    {
        return $this->send($request, 'post', 'import/'.$batchId.'/apply', []);
    }

    public function importRollback(Request $request, string $batchId): JsonResponse
    {
        return $this->send($request, 'post', 'import/'.$batchId.'/rollback', []);
    }

    public function importPreview(Request $request): JsonResponse
    {
        $gate = $this->gate($request);
        if ($gate instanceof JsonResponse) {
            return $gate;
        }

        $file = $request->file('file');
        if (! $file instanceof UploadedFile || ! $file->isValid()) {
            return response()->json([
                'error' => 'file_required',
                'message' => 'Dosya gerekli.',
            ], 422);
        }

        $extension = strtolower($file->getClientOriginalExtension());
        if (! in_array($extension, ['xlsx', 'csv'], true)) {
            return response()->json([
                'error' => 'file_type',
                'message' => 'Yalnız .xlsx veya .csv yükleyin.',
            ], 422);
        }

        if ($file->getSize() > 5 * 1024 * 1024) {
            return response()->json([
                'error' => 'file_too_large',
                'message' => 'Dosya 5 MB sınırını aşıyor.',
            ], 422);
        }

        $path = $file->getRealPath();
        $contents = is_string($path) ? file_get_contents($path) : false;
        if ($contents === false) {
            return response()->json([
                'error' => 'file_required',
                'message' => 'Dosya okunamadı.',
            ], 422);
        }

        return $this->call(
            $gate['token'],
            'post',
            'import/preview',
            [],
            null,
            $contents,
            $file->getClientOriginalName(),
            $file->getMimeType() ?: 'application/octet-stream',
        );
    }

    /**
     * @param  list<string>  $keys
     */
    private function read(Request $request, string $path, array $keys): JsonResponse
    {
        $gate = $this->gate($request);
        if ($gate instanceof JsonResponse) {
            return $gate;
        }

        return $this->call($gate['token'], 'get', $path, $this->query($request, $keys));
    }

    /**
     * @param  array<string, mixed>  $json
     */
    private function send(Request $request, string $method, string $path, array $json): JsonResponse
    {
        $gate = $this->gate($request);
        if ($gate instanceof JsonResponse) {
            return $gate;
        }

        return $this->call($gate['token'], $method, $path, [], $json);
    }

    /**
     * @param  array<string, string>  $query
     * @param  array<string, mixed>|null  $json
     */
    private function call(string $token, string $method, string $path, array $query = [], ?array $json = null, ?string $file = null, ?string $fileName = null, ?string $fileType = null): JsonResponse
    {
        $base = (string) config('reonix.base_url');
        $key = (string) config('reonix.portal_key');
        if ($base === '' || $key === '') {
            return $this->unavailable();
        }

        $url = $base.'/api/v1/integrations/portal/desk/reos/'.ltrim($path, '/');
        $pending = Http::acceptJson()
            ->connectTimeout(3)
            ->timeout($file !== null ? 60 : 20)
            ->withHeaders(['X-Portal-Key' => $key])
            ->withToken($token);

        try {
            if ($file !== null) {
                $response = $pending->attach(
                    'file',
                    $file,
                    $fileName ?? 'upload',
                    ['Content-Type' => $fileType ?: 'application/octet-stream'],
                )->post($url);
            } else {
                $payload = $method === 'get' ? $query : ($json ?? []);
                $response = match ($method) {
                    'get' => $pending->asJson()->get($url, $payload),
                    'post' => $pending->asJson()->post($url, $payload),
                    'put' => $pending->asJson()->put($url, $payload),
                    'patch' => $pending->asJson()->patch($url, $payload),
                    default => null,
                };
            }
        } catch (\Throwable) {
            return $this->unavailable();
        }

        if (! $response instanceof Response) {
            return $this->unavailable();
        }

        return $this->pass($response);
    }

    /**
     * @return array{token: string, user: array<string, mixed>}|JsonResponse
     */
    private function gate(Request $request): array|JsonResponse
    {
        $session = $this->session($request);
        if ($session === null) {
            return response()->json([
                'error' => 'forbidden',
                'message' => __('messages.portal.forbidden'),
            ], 401);
        }
        if (! $this->allowsHq($session['user'])) {
            return response()->json([
                'error' => 'forbidden',
                'message' => __('messages.portal.forbidden'),
            ], 403);
        }

        return $session;
    }

    /**
     * @param  array<string, mixed>  $user
     */
    private function allowsHq(array $user): bool
    {
        if (($user['is_admin'] ?? false) === true) {
            return true;
        }
        if (PortalNetworkAccess::isReader($user)) {
            return true;
        }

        return ($user['context'] ?? null) === 'desk';
    }

    /**
     * @param  list<string>  $keys
     * @return array<string, string>
     */
    private function query(Request $request, array $keys): array
    {
        $query = [];
        foreach ($keys as $key) {
            $value = $request->query($key);
            if (! is_scalar($value)) {
                continue;
            }
            $value = trim((string) $value);
            if ($value === '') {
                continue;
            }
            $query[$key] = $value;
        }

        return $query;
    }

    /**
     * @param  list<string>  $keys
     * @return array<string, mixed>
     */
    private function body(Request $request, array $keys): array
    {
        $input = $request->json()->all();
        if ($input === []) {
            $decoded = json_decode($request->getContent(), true);
            $input = is_array($decoded) ? $decoded : $request->all();
        }
        $out = [];
        foreach ($keys as $key) {
            if (array_key_exists($key, $input)) {
                $out[$key] = $input[$key];
            }
        }

        return $out;
    }

    private function unavailable(): JsonResponse
    {
        return response()->json([
            'message' => __('messages.portal.unavailable'),
        ], 422);
    }

    private function pass(Response $upstream): JsonResponse
    {
        $status = $upstream->status();
        $pass = ($status >= 200 && $status < 300) || in_array($status, [403, 404, 409, 422], true);
        if (! $pass) {
            return $this->unavailable();
        }

        $payload = $upstream->json();
        if (! is_array($payload)) {
            return $this->unavailable();
        }
        $clean = PortalPayload::scrub($payload);
        if (! is_array($clean)) {
            return $this->unavailable();
        }

        $body = [];
        foreach (self::PASS_KEYS as $key) {
            if (array_key_exists($key, $clean)) {
                $body[$key] = $clean[$key];
            }
        }

        return response()->json($body, $status);
    }

    /**
     * @return array{token: string, user: array<string, mixed>}|null
     */
    private function session(Request $request): ?array
    {
        $sessionId = $request->cookie('startkey_portal');
        if (! is_string($sessionId) || $sessionId === '') {
            return null;
        }
        $session = Cache::get('portal-session:'.$sessionId);
        if (! is_array($session) || ! is_string($session['token'] ?? null) || ! is_array($session['user'] ?? null)) {
            return null;
        }

        return $session;
    }
}
