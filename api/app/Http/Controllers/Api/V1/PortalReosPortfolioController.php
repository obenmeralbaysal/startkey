<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Services\ReonixClient;
use App\Services\ReonixException;
use App\Support\PortalNetworkAccess;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Cache;

class PortalReosPortfolioController extends Controller
{
    /** @var list<string> */
    private const LIST_KEYS = [
        'q', 'id', 'category_root', 'transaction_type', 'category_id', 'status', 'uavt_code',
        'owner_contact_id', 'country_id', 'city_id', 'district_id', 'neighborhood_id', 'street',
        'site_name', 'floor', 'building_age_min', 'building_age_max', 'rooms', 'area_min', 'area_max',
        'price_min', 'price_max', 'currency', 'installment', 'swap', 'luxury', 'has_tenant',
        'office_id', 'user_id', 'eids_authorized', 'contract_type', 'wet_signed', 'stale',
        'auto_passived', 'sort', 'page', 'per_page', 'export',
    ];

    /** @var list<string> */
    private const MAP_KEYS = [
        'q', 'id', 'category_root', 'transaction_type', 'category_id', 'status', 'uavt_code',
        'owner_contact_id', 'country_id', 'city_id', 'district_id', 'neighborhood_id', 'street',
        'site_name', 'floor', 'building_age_min', 'building_age_max', 'rooms', 'area_min', 'area_max',
        'price_min', 'price_max', 'currency', 'installment', 'swap', 'luxury', 'has_tenant',
        'office_id', 'user_id', 'eids_authorized', 'contract_type', 'wet_signed', 'stale',
        'auto_passived', 'sort', 'page', 'per_page', 'export', 'limit',
    ];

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

    public function __construct(private readonly ReonixClient $reonix) {}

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

    public function updateContract(Request $request, string $contractId): JsonResponse
    {
        $gate = $this->gate($request);
        if ($gate instanceof JsonResponse) {
            return $gate;
        }

        try {
            $upstream = $this->reonix->exchange(
                'patch',
                'integrations/portal/desk/reos/contracts/'.$contractId,
                [],
                $this->body($request, self::CONTRACT_BODY),
                [],
                $gate['token'],
            );
        } catch (ReonixException) {
            return $this->unavailable();
        }

        return $this->pass($upstream);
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

        try {
            $upstream = $this->reonix->exchange(
                'post',
                'integrations/portal/desk/reos/import/preview',
                [],
                null,
                [
                    'file' => [
                        'contents' => $contents,
                        'filename' => $file->getClientOriginalName(),
                        'type' => $file->getMimeType() ?: 'application/octet-stream',
                    ],
                ],
                $gate['token'],
            );
        } catch (ReonixException) {
            return $this->unavailable();
        }

        return $this->pass($upstream);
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

        try {
            $remote = $this->reonix->get('desk/reos/'.$path, $this->query($request, $keys), $gate['token']);
        } catch (ReonixException $e) {
            return $this->fromException($e);
        }

        return response()->json($remote);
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

        try {
            $remote = $this->reonix->{$method}('desk/reos/'.$path, $json, $gate['token']);
        } catch (ReonixException $e) {
            return $this->fromException($e);
        }

        return response()->json($remote);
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

    private function fromException(ReonixException $e): JsonResponse
    {
        if ($e->error === 'unavailable') {
            return $this->unavailable();
        }
        $status = $e->status >= 400 && $e->status < 600 ? $e->status : 422;

        return response()->json([
            'error' => $e->error,
            'message' => $this->message($e->error),
        ], $status);
    }

    private function unavailable(): JsonResponse
    {
        return response()->json([
            'error' => 'unavailable',
            'message' => __('messages.portal.unavailable'),
        ], 422);
    }

    private function pass(\Illuminate\Http\Client\Response $upstream): JsonResponse
    {
        $payload = $upstream->json();
        if (! is_array($payload)) {
            return $this->unavailable();
        }
        $status = $upstream->status();
        if ($status < 200 || $status >= 300) {
            $error = is_string($payload['error'] ?? null) ? $payload['error'] : 'unavailable';
            $message = is_string($payload['message'] ?? null) ? $payload['message'] : $this->message($error);
            $body = ['error' => $error, 'message' => $message];
            if (isset($payload['errors']) && is_array($payload['errors'])) {
                $body['errors'] = $payload['errors'];
            }
            $code = $status >= 400 && $status < 600 ? $status : 422;

            return response()->json($body, $code);
        }

        return response()->json($payload, $status);
    }

    private function message(string $error): string
    {
        $key = 'messages.portal.'.$error;
        $translated = __($key);

        return $translated === $key ? __('messages.portal.unavailable') : $translated;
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
