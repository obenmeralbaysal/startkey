<?php

namespace App\Services;

use Illuminate\Support\Facades\Cache;

/**
 * Site records that live in Reonix (#3040): corporate pages, homepage counter
 * labels, popular city photos and dropdown options.
 *
 * Reads go through the default cache store (Redis in production). A failed
 * Reonix read is not cached, so an outage is not pinned. Writes are sent to
 * Reonix at once by the callers; StartKey keeps no copy.
 */
class ReonixSiteRecords
{
    private const PAGES_KEY = 'reonix-records:pages';

    private const PAGES_TTL = 300;

    private const SETTINGS_TTL = 120;

    private const LOOKUPS_KEY = 'reonix-records:lookups';

    private const LOOKUPS_TTL = 600;

    private const TEAM_TTL = 120;

    public function __construct(private readonly ReonixClient $client) {}

    public function configured(): bool
    {
        return (string) config('reonix.base_url') !== '' && (string) config('reonix.portal_key') !== '';
    }

    /**
     * Published corporate pages with every locale, or null when Reonix cannot be read.
     *
     * @return list<array{id: int, key: string, position: int, locales: array<string, array<string, mixed>>}>|null
     */
    public function pages(): ?array
    {
        $cached = Cache::get(self::PAGES_KEY);
        if (is_array($cached)) {
            return $cached;
        }
        if (! $this->configured()) {
            return null;
        }

        try {
            $body = $this->client->get('content/pages');
        } catch (ReonixException) {
            return null;
        }
        $data = $body['data'] ?? null;
        if (! is_array($data) || ! array_is_list($data)) {
            return null;
        }
        $pages = array_values(array_filter($data, fn ($row) => is_array($row) && is_array($row['locales'] ?? null)));
        Cache::put(self::PAGES_KEY, $pages, self::PAGES_TTL);

        return $pages;
    }

    public function forgetPages(): void
    {
        Cache::forget(self::PAGES_KEY);
    }


    /**
     * Ekip / kişi grupları (Reonix site/team), seçilen dilde profil alanlarıyla.
     * Reonix okunamazsa null döner.
     *
     * @return list<array<string, mixed>>|null
     */
    public function team(string $locale): ?array
    {
        $key = 'reonix-records:team:'.$locale;
        $cached = Cache::get($key);
        if (is_array($cached)) {
            return is_array($cached['items'] ?? null) ? $cached['items'] : null;
        }
        if (! $this->configured()) {
            return null;
        }
        try {
            $body = $this->client->get('site/team', ['locale' => $locale]);
        } catch (ReonixException) {
            return null;
        }
        $items = $body['data']['items'] ?? null;
        if (! is_array($items) || ! array_is_list($items)) {
            return null;
        }
        $items = array_values(array_filter($items, fn ($row) => is_array($row)));
        Cache::put($key, ['items' => $items], self::TEAM_TTL);

        return $items;
    }

    /**
     * One block from the Reonix site settings, or null when it is not stored
     * or Reonix cannot be read.
     *
     * @return array<string, mixed>|null
     */
    public function block(string $block, string $locale): ?array
    {
        $key = 'reonix-records:settings:'.$locale;
        $blocks = Cache::get($key);
        if (! is_array($blocks)) {
            if (! $this->configured()) {
                return null;
            }
            try {
                $body = $this->client->get('site/settings', ['locale' => $locale]);
            } catch (ReonixException) {
                return null;
            }
            $blocks = $body['data']['blocks'] ?? null;
            if (! is_array($blocks)) {
                return null;
            }
            Cache::put($key, $blocks, self::SETTINGS_TTL);
        }
        $value = $blocks[$block] ?? null;

        return is_array($value) ? $value : null;
    }

    /**
     * Dropdown options stored in Reonix, or null when none are stored yet or
     * Reonix cannot be read.
     *
     * @return list<array{group: string, id: string, parent: ?string, position: int, labels: array<string, string>}>|null
     */
    public function lookups(): ?array
    {
        $cached = Cache::get(self::LOOKUPS_KEY);
        if (is_array($cached)) {
            return is_array($cached['items'] ?? null) ? $cached['items'] : null;
        }
        if (! $this->configured()) {
            return null;
        }
        try {
            $body = $this->client->get('site/lookups');
        } catch (ReonixException) {
            return null;
        }
        $data = $body['data'] ?? null;
        if (! is_array($data)) {
            return null;
        }
        $items = is_array($data['items'] ?? null) && array_is_list($data['items']) ? $data['items'] : null;
        Cache::put(self::LOOKUPS_KEY, ['items' => $items], self::LOOKUPS_TTL);

        return $items;
    }

    /**
     * Options of one group, ordered by position, optionally under parent ids.
     *
     * @param  list<string>|null  $parents
     * @return list<array{id: string, text: string}>|null
     */
    public function lookupOptions(string $group, string $locale, ?array $parents = null): ?array
    {
        $items = $this->lookups();
        if ($items === null) {
            return null;
        }
        $rows = array_values(array_filter($items, function ($item) use ($group, $parents) {
            if (! is_array($item) || ($item['group'] ?? null) !== $group) {
                return false;
            }
            if ($parents === null) {
                return true;
            }

            return in_array((string) ($item['parent'] ?? ''), $parents, true);
        }));
        if ($rows === [] && ! $this->hasGroup($items, $group)) {
            return null;
        }
        usort($rows, fn (array $a, array $b) => ((int) ($a['position'] ?? 0)) <=> ((int) ($b['position'] ?? 0)));

        return array_map(fn (array $row) => [
            'id' => (string) ($row['id'] ?? ''),
            'text' => $this->label($row, $locale),
        ], $rows);
    }

    /**
     * Label of one option, or null when the group is not stored in Reonix.
     * An empty string means the group is stored but the option is unknown.
     */
    public function lookupLabel(string $group, string $id, string $locale): ?string
    {
        $items = $this->lookups();
        if ($items === null || ! $this->hasGroup($items, $group)) {
            return null;
        }
        foreach ($items as $item) {
            if (is_array($item) && ($item['group'] ?? null) === $group && (string) ($item['id'] ?? '') === $id) {
                return $this->label($item, $locale);
            }
        }

        return '';
    }

    /**
     * @param  list<mixed>  $items
     */
    private function hasGroup(array $items, string $group): bool
    {
        foreach ($items as $item) {
            if (is_array($item) && ($item['group'] ?? null) === $group) {
                return true;
            }
        }

        return false;
    }

    /**
     * @param  array<string, mixed>  $row
     */
    private function label(array $row, string $locale): string
    {
        $labels = is_array($row['labels'] ?? null) ? $row['labels'] : [];
        $label = $labels[$locale] ?? ($labels['tr'] ?? '');

        return is_string($label) ? $label : '';
    }
}
