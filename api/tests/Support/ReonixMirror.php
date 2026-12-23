<?php

namespace Tests\Support;

use Illuminate\Http\Client\Request;
use Illuminate\Support\Facades\Http;

/**
 * In-memory Reonix test double. Fixture traits load recorded Reonix responses
 * (tests/Support/reonix-fixtures.json) into this store; nothing is read from or
 * written to a local database. Responses registered by a test take precedence.
 */
class ReonixMirror
{
    public const HOST = 'https://reonix-mirror.test';

    public static bool $booted = false;

    public static bool $enabled = true;

    /** @var list<array<string, mixed>> */
    public static array $pages = [];

    /** @var list<array<string, mixed>>|null */
    public static ?array $lookups = null;

    /** @var array<string, array<string, mixed>> */
    public static array $blocks = [];

    /** @var list<array<string, mixed>> */
    public static array $portfolios = [];

    /** @var list<array<string, mixed>> */
    public static array $offices = [];

    /** @var list<array<string, mixed>> */
    public static array $consultants = [];

    /** @var array<string, list<array<string, mixed>>> */
    public static array $team = [];

    public static function reset(): void
    {
        self::$pages = [];
        self::$lookups = null;
        self::$blocks = [];
        self::$portfolios = [];
        self::$offices = [];
        self::$consultants = [];
        self::$team = [];
        self::$enabled = true;
    }

    public static function load(string $fixture): void
    {
        static $all = null;
        if ($all === null) {
            $all = json_decode((string) file_get_contents(__DIR__.'/reonix-fixtures.json'), true);
        }
        $data = $all[$fixture] ?? [];
        if (($data['pages'] ?? []) !== []) {
            self::$pages = array_merge(self::$pages, $data['pages']);
        }
        if (is_array($data['lookups'] ?? null)) {
            self::$lookups = array_merge(self::$lookups ?? [], $data['lookups']);
        }
        foreach ($data['blocks'] ?? [] as $locale => $blocks) {
            self::$blocks[$locale] = array_merge(self::$blocks[$locale] ?? [], $blocks);
        }
        foreach (['portfolios', 'offices', 'consultants'] as $key) {
            if (($data[$key] ?? []) !== []) {
                self::${$key} = array_merge(self::${$key}, $data[$key]);
            }
        }
        foreach ($data['team'] ?? [] as $locale => $groups) {
            self::$team[$locale] = $groups;
        }
    }

    public static function boot(): void
    {
        if (self::$booted) {
            return;
        }
        self::$booted = true;
        // Appended last, so fakes a test registers later still win.
        $factory = Http::getFacadeRoot();
        $property = new \ReflectionProperty($factory, 'stubCallbacks');
        $callbacks = $property->getValue($factory) ?? collect();
        $callbacks->push(function ($request) {
            if (! self::$enabled || ! str_contains($request->url(), '/integrations/portal/')) {
                return null;
            }

            return self::serve($request);
        });
        $property->setValue($factory, $callbacks);
    }

    public static function serve(Request $request)
    {
        $path = (string) parse_url($request->url(), PHP_URL_PATH);
        $tail = preg_replace('#^.*/integrations/portal/#', '', $path);
        parse_str((string) parse_url($request->url(), PHP_URL_QUERY), $query);
        $data = $request->data() + $query;
        $locale = (string) ($data['locale'] ?? 'tr');

        if ($tail === 'content/pages') {
            return Http::response(['data' => self::$pages]);
        }
        if ($tail === 'site/lookups') {
            return Http::response(['data' => ['items' => self::$lookups]]);
        }
        if ($tail === 'site/settings') {
            return Http::response(['data' => ['blocks' => self::$blocks[$locale] ?? []]]);
        }
        if ($tail === 'site/team') {
            return Http::response(['data' => ['items' => self::$team[$locale] ?? self::$team['tr'] ?? []]]);
        }
        if (str_starts_with((string) $tail, 'content/')) {
            return FakePortalContent::respond($request);
        }
        if ($tail === 'catalogue/portfolios') {
            return Http::response(['data' => self::$portfolios]);
        }
        if (preg_match('#^catalogue/portfolios/(\d+)$#', (string) $tail, $m)) {
            foreach (self::$portfolios as $row) {
                if ((int) $row['id'] === (int) $m[1]) {
                    return Http::response(['data' => ['portfolio' => $row, 'office' => $row['_office'] ?? [], 'agent' => $row['_agent'] ?? []]]);
                }
            }

            return Http::response(['error' => 'not_found'], 404);
        }
        if ($tail === 'catalogue/offices') {
            return Http::response(['data' => self::$offices, 'places' => []]);
        }
        if (preg_match('#^catalogue/offices/(\d+)$#', (string) $tail, $m)) {
            foreach (self::$offices as $row) {
                if ((int) $row['id'] === (int) $m[1]) {
                    $consultants = array_values(array_filter(self::$consultants, fn ($c) => (int) ($c['office_id'] ?? 0) === (int) $m[1]));

                    return Http::response(['data' => ['office' => $row, 'consultants' => $consultants, 'portfolios' => []]]);
                }
            }

            return Http::response(['error' => 'not_found'], 404);
        }
        if ($tail === 'catalogue/consultants') {
            $offices = array_map(fn ($o) => ['id' => (string) $o['id'], 'name' => (string) ($o['name'] ?? '')], self::$offices);

            return Http::response(['data' => self::$consultants, 'places' => [], 'offices' => $offices]);
        }
        if (preg_match('#^catalogue/consultants/([0-9-]+)$#', (string) $tail, $m)) {
            $id = (int) explode('-', $m[1])[0];
            foreach (self::$consultants as $row) {
                if ((int) ($row['user_id'] ?? $row['id']) === $id) {
                    $row['reviews'] = [];

                    return Http::response(['data' => ['consultant' => $row, 'portfolios' => []]]);
                }
            }

            return Http::response(['error' => 'not_found'], 404);
        }

        return null;
    }
}
