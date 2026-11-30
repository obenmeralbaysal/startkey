<?php

namespace App\Support;

final class CmsContentAccess
{
    /** @var list<string> */
    public const LOCALES = ['tr', 'en', 'de'];

    /** @var list<string> */
    public const ARTICLE_TYPES = ['news', 'announcement', 'blog'];

    public const PANEL_EXTERNAL_ID_FLOOR = 1_000_000;

    /**
     * @param  array<string, mixed>|null  $user
     */
    public static function canRead(?array $user): bool
    {
        if ($user === null) {
            return false;
        }
        if (($user['is_admin'] ?? false) === true) {
            return true;
        }

        $role = $user['role'] ?? null;

        return is_string($role) && in_array($role, ['franchise_admin', 'franchise_staff'], true);
    }

    /**
     * @param  array<string, mixed>|null  $user
     */
    public static function canWrite(?array $user): bool
    {
        if ($user === null) {
            return false;
        }
        if (($user['is_admin'] ?? false) === true) {
            return true;
        }

        return ($user['role'] ?? null) === 'franchise_admin';
    }

    public static function nextExternalId(int $currentMax): int
    {
        return max($currentMax + 1, self::PANEL_EXTERNAL_ID_FLOOR);
    }

    public static function normalizePath(?string $path): string
    {
        $path = trim((string) $path);
        if ($path === '') {
            return '';
        }
        if (! str_starts_with($path, '/')) {
            $path = '/'.$path;
        }

        return $path;
    }
}
