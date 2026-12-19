<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Services\ReonixClient;
use App\Services\ReonixException;
use App\Support\PortalPayload;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cache;
use Symfony\Component\HttpFoundation\Response;

class PortalDeskDemandsController extends Controller
{
    /** @var list<string> */
    private const QUERY = [
        'demand_no', 'purpose', 'roi_max', 'contact', 'type', 'transaction',
        'min_price', 'max_price', 'currency', 'min_size', 'max_size', 'max_building_age',
        'pets', 'status', 'office_id', 'city_id', 'district_id', 'neighborhood_id',
        'include_expired', 'page', 'per_page',
    ];

    public function __construct(private readonly ReonixClient $reonix) {}

    public function index(Request $request): Response
    {
        return $this->forward($request, 'desk/demands');
    }

    public function show(Request $request, int $id): Response
    {
        return $this->forward($request, 'desk/demands/'.$id, false);
    }

    public function matches(Request $request, int $id): Response
    {
        return $this->forward($request, 'desk/demands/'.$id.'/matches', false);
    }

    public function export(Request $request): Response
    {
        return $this->forward($request, 'desk/demands/export');
    }

    private function forward(Request $request, string $path, bool $withQuery = true): Response
    {
        $session = $this->session($request);
        if ($session === null) {
            return response()->json(['message' => __('messages.portal.forbidden')], 401);
        }
        if (! $this->hq($session['user'])) {
            return response()->json(['message' => __('messages.portal.forbidden')], 403);
        }

        $query = [];
        if ($withQuery) {
            $built = $this->query($request);
            if ($built instanceof Response) {
                return $built;
            }
            $query = $built;
        }

        try {
            $upstream = $this->reonix->portalRaw('get', $path, $query, $session['token'], [
                'Accept' => str_ends_with($path, '/export')
                    ? 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
                    : 'application/json',
            ]);
        } catch (ReonixException) {
            return response()->json(['message' => __('messages.portal.unavailable')], 422);
        }

        return $this->upstream($upstream);
    }

    /**
     * @return array<string, string>|Response
     */
    private function query(Request $request): array|Response
    {
        $out = [];
        foreach (self::QUERY as $key) {
            $value = $request->query($key);
            if (! is_scalar($value)) {
                continue;
            }
            $text = trim((string) $value);
            if ($text === '') {
                continue;
            }
            if ($key === 'include_expired' && ! in_array($text, ['0', '1'], true)) {
                continue;
            }
            if ($key === 'per_page') {
                if (! ctype_digit($text) || (int) $text < 1 || (int) $text > 100) {
                    return response()->json([
                        'status' => 'error',
                        'message' => 'Sayfa boyutu en fazla 100 olabilir.',
                        'error' => 'per_page',
                    ], 422);
                }
            }
            $out[$key] = $text;
        }

        return $out;
    }

    /**
     * @param  array<string, mixed>  $user
     */
    private function hq(array $user): bool
    {
        if (($user['is_admin'] ?? false) === true) {
            return true;
        }
        $role = $user['role'] ?? null;

        return is_string($role) && in_array($role, ['franchise_admin', 'franchise_staff'], true);
    }

    private function upstream(\Illuminate\Http\Client\Response $upstream): Response
    {
        $type = strtolower(trim(strtok((string) $upstream->header('Content-Type'), ';') ?: ''));
        $binary = $type === 'application/octet-stream'
            || $type === 'application/vnd.ms-excel'
            || $type === 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
        if ($binary) {
            return response($upstream->body(), $upstream->status(), array_filter([
                'Content-Type' => $type,
                'Content-Disposition' => $this->disposition((string) $upstream->header('Content-Disposition')),
            ]));
        }
        $json = $upstream->json();
        if (! is_array($json)) {
            return response()->json(['message' => __('messages.portal.unavailable')], $upstream->status() >= 400 ? $upstream->status() : 422);
        }
        $body = PortalPayload::scrub($json);

        return response()->json(is_array($body) ? $body : ['message' => __('messages.portal.unavailable')], $upstream->status());
    }

    private function disposition(string $value): ?string
    {
        if ($value === '' || preg_match('/[\r\n]/', $value) === 1) {
            return null;
        }

        return $value;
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
