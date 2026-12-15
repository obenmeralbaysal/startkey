<?php

namespace App\Support;

final class PortalNetworkAccess
{
    /** @var list<string> */
    public const ROLES = ['franchise_admin', 'franchise_staff'];

    /**
     * @param  array<string, mixed>  $user
     */
    public static function role(array $user): ?string
    {
        $role = $user['role'] ?? null;

        return is_string($role) && in_array($role, self::ROLES, true) ? $role : null;
    }

    /**
     * @param  array<string, mixed>  $user
     */
    public static function isReader(array $user): bool
    {
        return self::role($user) !== null || ($user['context'] ?? null) === 'network';
    }

    /**
     * Own-network finance writes. franchise_staff and any other network reader stay blocked.
     *
     * @param  array<string, mixed>  $user
     */
    public static function canWriteFinance(array $user, string $path): bool
    {
        if (($user['role'] ?? null) !== 'franchise_admin') {
            return false;
        }

        return str_starts_with(ltrim($path, '/'), 'api/v1/portal/desk/finance/');
    }
}
