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
     * HQ desk writes a franchise admin may forward: catalogue approval batch and
     * the HQ review of imported and exempt listings. Franchise staff and other
     * network readers stay blocked. Reonix still authorizes the request.
     *
     * @param  array<string, mixed>  $user
     */
    public static function canWriteHqReview(array $user, string $path): bool
    {
        if (($user['role'] ?? null) !== 'franchise_admin') {
            return false;
        }

        $path = ltrim($path, '/');

        return $path === 'api/v1/portal/desk/portfolios/catalogue-batch'
            || $path === 'api/v1/portal/desk/portfolios/import-review-batch'
            || (bool) preg_match('#^api/v1/portal/desk/portfolios/\d+/import-review$#', $path);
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

    /**
     * Bulk notifications (recipient preview and send) belong to the network
     * admin, who has no office of its own. franchise_staff stays blocked.
     * Reonix still authorizes the sender.
     *
     * @param  array<string, mixed>  $user
     */
    public static function canWriteBulkNotifications(array $user, string $path): bool
    {
        if (($user['role'] ?? null) !== 'franchise_admin') {
            return false;
        }

        $path = ltrim($path, '/');

        return $path === 'api/v1/portal/office/bulk-notifications'
            || $path === 'api/v1/portal/office/bulk-notifications/preview';
    }
}
