<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Services\ReonixClient;
use App\Services\ReonixException;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cache;
use Symfony\Component\HttpFoundation\Response;

class PortalReportController extends Controller
{
    /** @var list<string> */
    private const QUERY_KEYS = [
        'page',
        'per_page',
        'date_from',
        'date_to',
        'office_id',
        'portfolio_type',
        'report_type',
        'status',
        'closing_type',
        'type',
        'period',
        'listing_type',
        'city_id',
        'stage',
    ];

    public function __construct(private readonly ReonixClient $reonix) {}

    public function show(Request $request, string $report): JsonResponse
    {
        $session = $this->session($request);
        if ($session instanceof JsonResponse) {
            return $session;
        }

        try {
            $upstream = $this->reonix->exchange(
                'get',
                'integrations/portal/desk/reports/'.$report,
                $this->filters($request),
                null,
                [],
                $session['token'],
            );
        } catch (ReonixException) {
            return response()->json(['message' => __('messages.portal.unavailable')], 422);
        }

        return $this->json($upstream);
    }

    public function export(Request $request, string $report): Response
    {
        $session = $this->session($request);
        if ($session instanceof JsonResponse) {
            return $session;
        }

        try {
            $upstream = $this->reonix->exchange(
                'get',
                'integrations/portal/desk/reports/'.$report.'/export',
                $this->filters($request),
                null,
                [],
                $session['token'],
            );
        } catch (ReonixException) {
            return response()->json(['message' => __('messages.portal.unavailable')], 422);
        }

        $status = $upstream->status();
        $type = strtolower((string) $upstream->header('Content-Type'));
        if ($status >= 400 || str_contains($type, 'json') || str_contains($type, 'text')) {
            return $this->json($upstream);
        }

        $disposition = $this->disposition($upstream->header('Content-Disposition'));
        if ($disposition === null) {
            $disposition = 'attachment; filename="'.$report.'-'.$this->istanbulStamp().'.xlsx"';
        }

        return response($upstream->body(), $status, array_filter([
            'Content-Type' => strtok($type, ';') ?: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
            'Content-Disposition' => $disposition,
        ]));
    }

    private function json(\Illuminate\Http\Client\Response $upstream): JsonResponse
    {
        $status = $upstream->status();
        $body = $upstream->json();
        $payload = is_array($body) ? $body : null;
        if ($status >= 400 || $payload === null) {
            $mapped = in_array($status, [401, 403, 404, 422], true) ? $status : 422;

            return response()->json(['message' => $this->turkish($mapped, $payload)], $mapped);
        }

        return response()->json(['data' => $payload['data'] ?? null]);
    }

    /**
     * @param  array<string, mixed>|null  $body
     */
    private function turkish(int $status, ?array $body): string
    {
        $message = is_string($body['message'] ?? null) ? trim($body['message']) : '';
        if ($message !== '' && preg_match('/^[A-Za-z0-9_.]+$/', $message) !== 1) {
            return $message;
        }
        if ($message !== '') {
            $key = 'messages.portal.'.$message;
            $translated = __($key);
            if ($translated !== $key) {
                return $translated;
            }
        }

        return match ($status) {
            401, 403 => __('messages.portal.forbidden'),
            404 => 'Rapor bulunamadı.',
            default => __('messages.portal.unavailable'),
        };
    }

    /**
     * @return array<string, string>
     */
    private function filters(Request $request): array
    {
        $out = [];
        foreach (self::QUERY_KEYS as $key) {
            $value = $request->query($key);
            if (! is_scalar($value)) {
                continue;
            }
            $text = trim((string) $value);
            if ($text === '') {
                continue;
            }
            $out[$key] = $text;
        }

        return $out;
    }

    /**
     * Same readers as HQ finance (PortalFinanceController::gate): an HQ admin
     * or a franchise_admin. franchise_staff and every other reader get 403.
     *
     * @return array{token: string, user: array<string, mixed>}|JsonResponse
     */
    private function session(Request $request): array|JsonResponse
    {
        $sessionId = $request->cookie('startkey_portal');
        $session = is_string($sessionId) && $sessionId !== '' ? Cache::get('portal-session:'.$sessionId) : null;
        if (! is_array($session) || ! is_string($session['token'] ?? null)) {
            return response()->json(['message' => __('messages.portal.forbidden')], 401);
        }
        $user = is_array($session['user'] ?? null) ? $session['user'] : [];
        if (! $this->hqAdmin($user)) {
            return response()->json(['message' => __('messages.portal.forbidden')], 403);
        }
        $session['user'] = $user;

        return $session;
    }

    /**
     * @param  array<string, mixed>  $user
     */
    private function hqAdmin(array $user): bool
    {
        $admin = $user['is_admin'] ?? false;
        if ($admin === true || $admin === 1 || $admin === '1') {
            return true;
        }

        return ($user['role'] ?? null) === 'franchise_admin';
    }

    private function disposition(string $value): ?string
    {
        if ($value === '' || preg_match('/[\r\n]/', $value) === 1) {
            return null;
        }

        return $value;
    }

    private function istanbulStamp(): string
    {
        return (new \DateTimeImmutable('now', new \DateTimeZone('Europe/Istanbul')))->format('Ymd');
    }
}
