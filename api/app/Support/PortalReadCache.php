<?php

namespace App\Support;

use Illuminate\Support\Facades\Cache;

final class PortalReadCache
{
    /**
     * @param  array<string, mixed>  $query
     * @return array<string, mixed>|null
     */
    public static function get(string $sessionId, ?string $officeId, string $path, array $query): ?array
    {
        $key = self::key($sessionId, $officeId, $path, $query);
        if ($key === null) {
            return null;
        }
        $hit = Cache::get($key);
        if (! is_array($hit)) {
            return null;
        }

        return $hit;
    }

    /**
     * @param  array<string, mixed>  $query
     * @param  array<string, mixed>  $body
     */
    public static function put(string $sessionId, ?string $officeId, string $path, array $query, array $body): void
    {
        $key = self::key($sessionId, $officeId, $path, $query);
        $ttl = self::ttl($path);
        if ($key === null || $ttl === null || $ttl <= 0) {
            return;
        }
        Cache::put($key, $body, $ttl);
    }

    public static function bump(string $sessionId): void
    {
        $key = self::generationKey($sessionId);
        Cache::put($key, ((int) Cache::get($key, 0)) + 1, 12 * 3600);
    }

    public static function seconds(string $path): ?int
    {
        return self::ttl($path);
    }

    /**
     * @param  array<string, mixed>  $query
     */
    private static function key(string $sessionId, ?string $officeId, string $path, array $query): ?string
    {
        $ttl = self::ttl($path);
        if ($ttl === null || $ttl <= 0 || $sessionId === '') {
            return null;
        }
        foreach (['_', 't', 'ts', 'timestamp', 'nonce', 'request_id'] as $volatile) {
            unset($query[$volatile]);
        }
        ksort($query);
        $encoded = md5((string) json_encode($query));
        if (self::shared($path)) {
            $scope = str_starts_with($path, 'locations/')
                ? $path.':'.$encoded
                : ($officeId ?? '0').':'.$path.':'.$encoded;

            return 'portal-read:shared:'.$scope;
        }

        return 'portal-read:'.$sessionId.':'.self::generation($sessionId).':'.($officeId ?? '0').':'.$path.':'.$encoded;
    }

    private static function ttl(string $path): ?int
    {
        if (self::volatile($path)) {
            return 0;
        }

        return match (true) {
            $path === 'me' => 20,
            $path === 'categories' || str_starts_with($path, 'categories/') => 300,
            $path === 'locations/cities', $path === 'locations/districts', $path === 'locations/neighborhoods' => 600,
            $path === 'dashboard/stats',
            $path === 'dashboard/agent-stats',
            $path === 'dashboard/pending-approvals',
            $path === 'dashboard/my-revisions',
            str_starts_with($path, 'dashboard/visuals'),
            $path === 'duty-roster/today',
            $path === 'office/settings',
            $path === 'settings/office' => 15,
            $path === 'portfolios' => 20,
            str_starts_with($path, 'portal-publications') => 0,
            default => null,
        };
    }

    private static function volatile(string $path): bool
    {
        foreach ([
            'notifications',
            'bulk-notifications',
            'conversations',
            'messaging',
            'outbound-emails',
            'email-settings',
            'notification-preferences',
        ] as $prefix) {
            if ($path === $prefix || str_starts_with($path, $prefix.'/')) {
                return true;
            }
        }

        return false;
    }

    private static function shared(string $path): bool
    {
        return str_starts_with($path, 'locations/')
            || $path === 'categories'
            || str_starts_with($path, 'categories/');
    }

    private static function generation(string $sessionId): int
    {
        return (int) Cache::get(self::generationKey($sessionId), 0);
    }

    private static function generationKey(string $sessionId): string
    {
        return 'portal-read-gen:'.$sessionId;
    }
}
