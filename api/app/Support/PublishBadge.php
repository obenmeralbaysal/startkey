<?php

namespace App\Support;

/**
 * Public text for an upstream publish badge. Only two codes are shown.
 * Anything else, including a stored status, stays hidden.
 */
final class PublishBadge
{
    public const EXEMPT = 'Muaf';

    public const APPROVED = 'EİDS onaylı';

    /** @var list<string> */
    private const PRIVATE_KEYS = [
        'parcel_number',
        'document_path',
        'document_url',
        'internal_note',
        'owner_name',
        'owner_identity',
        'owner_phone',
        'owner_email',
        'contact_name',
        'owner',
        'contact',
        'facts',
        'checks',
        'reasons',
        'publish_decision',
        'eids_code',
    ];

    public static function label(mixed $value): ?string
    {
        return match ($value) {
            'exempt' => self::EXEMPT,
            'eids_approved' => self::APPROVED,
            default => null,
        };
    }

    /**
     * @param  array<mixed>  $payload
     * @return array<mixed>
     */
    public static function scrub(array $payload): array
    {
        $out = [];
        foreach ($payload as $key => $child) {
            if (is_string($key) && in_array($key, self::PRIVATE_KEYS, true)) {
                continue;
            }
            $out[$key] = is_array($child) ? self::scrub($child) : $child;
        }

        return $out;
    }
}
