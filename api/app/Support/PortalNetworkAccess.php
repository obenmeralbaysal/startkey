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

    /**
     * #3172: a franchise admin uploads turnover invoices directly from the desk panel.
     * Only POST portal/office/hq-requests with type turnover_invoice is forwarded;
     * franchise_staff stays blocked. Reonix authorizes the upload again.
     *
     * @param  array<string, mixed>  $user
     */
    public static function canUploadTurnoverInvoice(array $user, string $method, string $path, mixed $type): bool
    {
        if (($user['role'] ?? null) !== 'franchise_admin' || strtoupper($method) !== 'POST') {
            return false;
        }

        return ltrim($path, '/') === 'api/v1/portal/office/hq-requests' && $type === 'turnover_invoice';
    }

    /**
     * HQ desk writes a franchise admin performs from the StartKey desk. The
     * request is forwarded to Reonix, which authorizes it again.
     * franchise_staff and other network readers stay blocked. Office-level
     * paths under portal/office/ (except bulk notifications), office reports,
     * closings, expense ledger, advisor dues and advisor KVKK are not listed.
     *
     * @var list<string>
     */
    private const HQ_WRITE_PATTERNS = [
        '#^api/v1/portal/p5/hq/site(?:/|$)#',
        '#^api/v1/portal/desk/education(?:/|$)#',
        '#^api/v1/portal/hq/(?:regions|titles|users|offices)(?:/|$)#',
        '#^api/v1/portal/hq/reos/(?:portfolios|contracts|stale-settings|import)(?:/|$)#',
        '#^api/v1/portal/(?:desk/)?consultant-applications/\d+/(?:accept|reject)$#',
        '#^api/v1/portal/applications/\d+/open-office$#',
        '#^api/v1/portal/desk/(?:offices|consultants|roles|titles)$#',
        '#^api/v1/portal/offices/\d+/(?:package|presence|currency|location|logo|brokers|agents|invoices|limit-requests)$#',
        '#^api/v1/portal/offices/\d+/users/\d+(?:/password|/photo)?$#',
        '#^api/v1/portal/portfolios/\d+/catalogue$#',
        '#^api/v1/portal/desk/portfolios/\d+/approve$#',
        '#^api/v1/portal/invoices/\d+/payments$#',
    ];

    /**
     * @param  array<string, mixed>  $user
     */
    public static function canWriteHqDesk(array $user, string $path): bool
    {
        if (($user['role'] ?? null) !== 'franchise_admin') {
            return false;
        }

        $path = ltrim($path, '/');
        foreach (self::HQ_WRITE_PATTERNS as $pattern) {
            if (preg_match($pattern, $path) === 1) {
                return true;
            }
        }

        return false;
    }
}
