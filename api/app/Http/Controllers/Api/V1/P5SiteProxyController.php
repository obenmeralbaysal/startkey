<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Services\ReonixClient;
use App\Services\ReonixException;
use Illuminate\Http\Request;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Cache;
use Symfony\Component\HttpFoundation\Response;

class P5SiteProxyController extends Controller
{
    public function __construct(private readonly ReonixClient $reonix) {}

    public function __invoke(Request $request, string $path): Response
    {
        $session = $this->session($request->cookie('startkey_portal'));
        if ($session === null) {
            return response()->json(['message' => __('messages.portal.forbidden')], 401);
        }

        $remotePath = $this->allow($path);
        if ($remotePath === null || ! $this->methodAllowed($request->method(), $remotePath)) {
            return response()->json(['message' => __('messages.portal.forbidden')], 404);
        }
        if ($this->hqOnly($remotePath) && ! $this->canSeeHq($session['user'])) {
            return response()->json(['message' => __('messages.portal.forbidden')], 403);
        }

        $files = $this->files($request);
        $json = null;
        if ($files !== []) {
            $json = $request->request->all();
        } elseif (! in_array($request->method(), ['GET', 'HEAD', 'DELETE'], true)) {
            $decoded = json_decode($request->getContent(), true);
            $json = is_array($decoded) ? $decoded : [];
        }

        try {
            $upstream = $this->reonix->exchange(
                strtolower($request->method()),
                $remotePath,
                $request->query(),
                $json,
                $files,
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

        $hq = '#^(?:'
            .'hq/site/blocks(?:/[A-Za-z]+)?'
            .'|hq/site/media'
            .'|hq/site/popups(?:/\d+(?:/status)?)?'
            .'|hq/site/document-categories(?:/\d+)?'
            .'|hq/site/documents(?:/\d+(?:/download)?)?'
            .'|hq/site/team-groups(?:/\d+)?'
            .'|hq/site/team-members(?:/\d+(?:/(?:photo|detail-photo))?)?'
            .'|hq/site/team/reorder'
            .'|hq/site/testimonials(?:/\d+)?'
            .'|hq/site/success-lists(?:/\d+)?'
            .'|admin/network-content(?:/\d+)?'
            .')$#';
        $panel = '#^(?:site-popups/active|gm-documents(?:/\d+/download)?)$#';
        if (preg_match($hq, $path) === 1 || preg_match($panel, $path) === 1) {
            return $path;
        }

        return null;
    }

    private function methodAllowed(string $method, string $path): bool
    {
        $method = strtoupper($method);
        if ($this->hqOnly($path)) {
            return in_array($method, ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'], true);
        }

        return $method === 'GET';
    }

    private function hqOnly(string $path): bool
    {
        return str_starts_with($path, 'hq/') || str_starts_with($path, 'admin/');
    }

    /**
     * @return array<string, array{contents: string, filename: string, type: string}>
     */
    private function files(Request $request): array
    {
        $files = [];
        foreach ($request->allFiles() as $name => $file) {
            $uploaded = $file instanceof UploadedFile ? $file : (is_array($file) ? ($file[0] ?? null) : null);
            if (! $uploaded instanceof UploadedFile) {
                continue;
            }
            try {
                $contents = $uploaded->get();
            } catch (\Throwable) {
                continue;
            }
            $filename = basename(str_replace('\\', '/', $uploaded->getClientOriginalName()));
            $files[(string) $name] = [
                'contents' => $contents,
                'filename' => $filename !== '' ? $filename : 'upload',
                'type' => $uploaded->getMimeType() ?: 'application/octet-stream',
            ];
        }

        return $files;
    }

    private function binary(string $type): bool
    {
        if ($type === '' || str_contains($type, 'json')) {
            return false;
        }
        foreach ([
            'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
            'application/vnd.ms-excel',
            'application/pdf',
            'application/msword',
            'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
            'application/vnd.ms-powerpoint',
            'application/vnd.openxmlformats-officedocument.presentationml.presentation',
            'application/zip',
            'image/jpeg',
            'image/png',
            'image/webp',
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
