<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Services\ReonixClient;
use App\Services\ReonixException;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cache;
use Symfony\Component\HttpFoundation\Response;

class P4HqProxyController extends Controller
{
    public function __construct(private readonly ReonixClient $reonix) {}

    public function __invoke(Request $request, string $path): Response
    {
        $session = $this->session($request->cookie('startkey_portal'));
        if ($session === null) {
            return response()->json(['message' => __('messages.portal.forbidden')], 401);
        }
        if (! $this->canSeeHq($session['user'])) {
            return response()->json(['message' => __('messages.portal.forbidden')], 403);
        }

        $remotePath = $this->allow($path);
        if ($remotePath === null || ! in_array(strtoupper($request->method()), ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'], true)) {
            return response()->json(['message' => __('messages.portal.forbidden')], 404);
        }

        $json = null;
        if (! in_array($request->method(), ['GET', 'HEAD', 'DELETE'], true)) {
            $decoded = json_decode($request->getContent(), true);
            $json = is_array($decoded) ? $decoded : [];
        }

        try {
            $upstream = $this->reonix->exchange(
                strtolower($request->method()),
                $remotePath,
                $request->query(),
                $json,
                [],
                $session['token'],
            );
        } catch (ReonixException) {
            return response()->json(['message' => __('messages.portal.unavailable')], 422);
        }

        $type = strtolower((string) $upstream->header('Content-Type'));
        if ($this->binary($type)) {
            return response($upstream->body(), $upstream->status(), array_filter([
                'Content-Type' => strtok($type, ';') ?: 'application/octet-stream',
                'Content-Disposition' => $this->disposition($upstream->header('Content-Disposition')),
            ]));
        }

        $raw = $upstream->json();
        if (! is_array($raw)) {
            return response()->json(['message' => __('messages.portal.unavailable')], $upstream->status() >= 400 ? $upstream->status() : 422);
        }

        return response()->json($raw, $upstream->status());
    }

    private function allow(string $path): ?string
    {
        $path = trim($path, '/');
        if ($path === '' || str_contains($path, '..') || str_contains($path, '\\') || str_contains($path, "\0")) {
            return null;
        }
        if ($path === 'hq/p4/options') {
            return $path;
        }
        if (preg_match('#^hq/(applications|pipeline-steps|career-applications|appraisal-requests|inbox|consultant-applications|consultant-reviews)(/[A-Za-z0-9_./-]*)?$#', $path) !== 1) {
            return null;
        }

        return $path;
    }

    private function binary(string $type): bool
    {
        foreach ([
            'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
            'application/vnd.ms-excel',
            'application/pdf',
            'application/msword',
            'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
            'application/octet-stream',
        ] as $allowed) {
            if (str_starts_with($type, $allowed)) {
                return true;
            }
        }

        return false;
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
    private function session(mixed $sessionId): ?array
    {
        if (! is_string($sessionId) || $sessionId === '') {
            return null;
        }
        $session = Cache::get('portal-session:'.$sessionId);
        if (! is_array($session) || ! is_string($session['token'] ?? null) || ! is_array($session['user'] ?? null)) {
            return null;
        }

        return $session;
    }

    /**
     * @param  array<string, mixed>  $user
     */
    private function canSeeHq(array $user): bool
    {
        $admin = $user['is_admin'] ?? false;
        if ($admin === true || $admin === 1 || $admin === '1') {
            return true;
        }

        return ($user['role'] ?? null) === 'franchise_admin';
    }
}
