<?php

namespace App\Support;

class SiteDocumentTitle
{
    public const BRAND = 'Startkey Türkiye';

    /**
     * Document titles use the Turkish homepage form. A title that already
     * starts with the site name is left as it is. Turkish bare headings stay
     * bare. English and German bare headings, and any "| Page" title, gain
     * the site name.
     */
    public static function apply(?string $title, ?string $locale = null): string
    {
        $title = trim((string) $title);
        if ($title === '' || str_starts_with($title, self::BRAND)) {
            return $title;
        }
        if (str_starts_with($title, '|')) {
            return self::BRAND.' '.$title;
        }
        if ($locale === 'en' || $locale === 'de') {
            return self::BRAND.' | '.$title;
        }

        return $title;
    }

    /**
     * @param  array<string, mixed>  $payload
     * @return array<string, mixed>
     */
    public static function applyToPayload(array $payload, string $locale): array
    {
        $meta = $payload['meta'] ?? null;
        if (! is_array($meta) || ! isset($meta['title']) || ! is_string($meta['title'])) {
            return $payload;
        }
        $meta['title'] = self::apply($meta['title'], $locale);
        $payload['meta'] = $meta;

        return $payload;
    }
}
