<?php

namespace Tests\Support;

use Illuminate\Http\Client\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Http;

/**
 * Test double for Reonix. Older fixtures seed the local tables that used to be
 * read as a fallback; this serves the same rows through the Reonix endpoints,
 * so tests exercise the Reonix-only read path.
 */
class ReonixMirror
{
    public const HOST = 'https://reonix-mirror.test';

    public static bool $booted = false;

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
            if (! str_contains($request->url(), '/integrations/portal/')) {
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

        if ($tail === 'content/pages') {
            return Http::response(['data' => self::pages()]);
        }
        if ($tail === 'site/lookups') {
            return Http::response(['data' => ['items' => self::lookups()]]);
        }
        if ($tail === 'site/settings') {
            $locale = (string) ($request->data()['locale'] ?? 'tr');

            return Http::response(['data' => ['blocks' => self::blocks($locale)]]);
        }
        if (str_starts_with((string) $tail, 'content/')) {
            return FakePortalContent::respond($request);
        }
        if ($tail === 'catalogue/portfolios') {
            return Http::response(['data' => self::portfolios()]);
        }
        if (preg_match('#^catalogue/portfolios/(\d+)$#', (string) $tail, $m)) {
            foreach (self::portfolios() as $row) {
                if ((int) $row['id'] === (int) $m[1]) {
                    return Http::response(['data' => ['portfolio' => $row, 'office' => $row['_office'], 'agent' => $row['_agent']]]);
                }
            }

            return Http::response(['error' => 'not_found'], 404);
        }
        if ($tail === 'catalogue/offices') {
            return Http::response(['data' => self::offices(), 'places' => []]);
        }
        if (preg_match('#^catalogue/offices/(\d+)$#', (string) $tail, $m)) {
            foreach (self::offices() as $row) {
                if ((int) $row['id'] === (int) $m[1]) {
                    $consultants = array_values(array_filter(self::consultants(), fn ($c) => (int) $c['office_id'] === (int) $m[1]));

                    return Http::response(['data' => ['office' => $row, 'consultants' => $consultants, 'portfolios' => []]]);
                }
            }

            return Http::response(['error' => 'not_found'], 404);
        }
        if ($tail === 'catalogue/consultants') {
            $offices = array_map(fn ($o) => ['id' => (string) $o['id'], 'name' => (string) $o['name']], self::offices());

            return Http::response(['data' => self::consultants(), 'places' => [], 'offices' => $offices]);
        }
        if (preg_match('#^catalogue/consultants/([0-9-]+)$#', (string) $tail, $m)) {
            $id = (int) explode('-', $m[1])[0];
            foreach (self::consultants() as $row) {
                if ((int) $row['user_id'] === $id) {
                    $row['reviews'] = [];

                    return Http::response(['data' => ['consultant' => $row, 'portfolios' => []]]);
                }
            }

            return Http::response(['error' => 'not_found'], 404);
        }

        return null;
    }

    private static function table(string $name): bool
    {
        try {
            return DB::getSchemaBuilder()->hasTable($name);
        } catch (\Throwable) {
            return false;
        }
    }

    private static function pages(): array
    {
        if (! self::table('cms_pages')) {
            return [];
        }
        $out = [];
        foreach (DB::table('cms_pages')->where('published', true)->orderBy('position')->orderBy('id')->get() as $page) {
            $locales = [];
            foreach (DB::table('cms_page_translations')->where('cms_page_id', $page->id)->get() as $t) {
                $locales[$t->locale] = [
                    'url_path' => (string) $t->url_path,
                    'heading' => (string) $t->heading,
                    'body_html' => $t->body_html,
                    'breadcrumb' => $t->breadcrumb ? json_decode($t->breadcrumb, true) : null,
                    'meta' => $t->meta ? json_decode($t->meta, true) : null,
                    'payload' => $t->payload ? json_decode($t->payload, true) : null,
                ];
            }
            $out[] = ['id' => $page->id, 'key' => $page->key, 'position' => $page->position, 'locales' => $locales];
        }

        return $out;
    }

    private static function lookups(): ?array
    {
        if (! self::table('lookup_items')) {
            return null;
        }
        $items = DB::table('lookup_items')->orderBy('group')->orderBy('position')->get();
        if ($items->isEmpty()) {
            return null;
        }
        $out = [];
        foreach ($items as $item) {
            $labels = [];
            foreach (DB::table('lookup_item_translations')->where('lookup_item_id', $item->id)->get() as $t) {
                $labels[$t->locale] = (string) $t->label;
            }
            $out[] = [
                'group' => (string) $item->group,
                'id' => (string) $item->external_id,
                'parent' => $item->parent_external_id !== null ? (string) $item->parent_external_id : null,
                'position' => (int) $item->position,
                'labels' => $labels,
            ];
        }

        return $out;
    }

    private static function blocks(string $locale): array
    {
        $blocks = [];
        if (self::table('site_stats')) {
            $items = [];
            foreach (DB::table('site_stats')->orderBy('position')->get() as $s) {
                $label = DB::table('site_stat_translations')->where('site_stat_id', $s->id)->where('locale', $locale)->value('label');
                $items[] = ['key' => (string) $s->key, 'icon' => $s->icon, 'value' => (int) $s->value, 'suffix' => (string) $s->suffix, 'label' => (string) ($label ?? '')];
            }
            if ($items !== []) {
                $blocks['stats'] = ['items' => $items];
            }
        }
        if (self::table('popular_cities')) {
            $items = [];
            foreach (DB::table('popular_cities')->orderBy('position')->get() as $c) {
                $names = [];
                foreach (DB::table('popular_city_translations')->where('popular_city_id', $c->id)->get() as $t) {
                    $names[$t->locale] = (string) $t->name;
                }
                $items[] = ['plate' => (string) $c->city_code, 'image' => $c->image, 'position' => (int) $c->position, 'names' => $names];
            }
            if ($items !== []) {
                $blocks['cities'] = ['items' => $items];
            }
        }

        return $blocks;
    }

    private static function portfolios(): array
    {
        $rows = [];
        if (self::table('cms_listings')) {
            foreach (DB::table('cms_listings')->where('published', true)->orderBy('list_rank')->orderBy('id')->get() as $l) {
                $t = DB::table('cms_listing_translations')->where('cms_listing_id', $l->id)->where('locale', 'tr')->first()
                    ?? DB::table('cms_listing_translations')->where('cms_listing_id', $l->id)->first();
                $card = $t && $t->card ? json_decode($t->card, true) : [];
                $detail = $t && $t->detail ? json_decode($t->detail, true) : [];
                $loc = $detail['locationIds'] ?? [];
                $agent = $detail['agent'] ?? [];
                $process = (string) ($card['processType'] ?? '');
                $rows[] = [
                    'id' => (int) $l->external_id,
                    'title' => (string) ($t->title ?? ''),
                    'price' => (float) $l->price_amount,
                    'currency' => 'TRY',
                    'type' => str_contains(mb_strtolower($process), 'kiral') ? 'rent' : 'sale',
                    'property_type' => (string) ($card['adType'] ?? ''),
                    'category' => (string) ($card['adSubType'] ?? ''),
                    'address' => (string) ($card['location'] ?? ''),
                    'city_id' => null,
                    'city' => (string) ($loc['cityLabel'] ?? ''),
                    'plate_code' => (string) $l->city_id,
                    'district' => (string) ($loc['countyLabel'] ?? ''),
                    'rooms' => '',
                    'area' => $l->clean_area ? $l->clean_area.' m²' : '',
                    'description' => strip_tags((string) ($detail['descriptionHtml'] ?? '')),
                    'latitude' => $l->latitude,
                    'longitude' => $l->longitude,
                    'office_id' => (int) $l->office_id,
                    'office_name' => (string) ($agent['officeName'] ?? ''),
                    'user_id' => (int) $l->consultant_id,
                    'published_at' => $l->updated_on,
                    'image_count' => 1,
                    '_office' => ['id' => (int) $l->office_id, 'name' => (string) ($agent['officeName'] ?? '')],
                    '_agent' => [
                        'id' => (int) $l->consultant_id,
                        'name' => (string) ($agent['name'] ?? ''),
                        'email' => (string) ($agent['emailLabel'] ?? ''),
                        'phone' => (string) ($agent['phones'][0]['label'] ?? ''),
                    ],
                ];
            }
        }
        if ($rows === [] && self::table('properties')) {
            foreach (DB::table('properties')->orderBy('position')->get() as $p) {
                $t = DB::table('property_translations')->where('property_id', $p->id)->where('locale', 'tr')->first()
                    ?? DB::table('property_translations')->where('property_id', $p->id)->first();
                $parts = array_map('trim', explode(',', (string) ($t->location ?? '')));
                $rows[] = [
                    'id' => (int) $p->external_id,
                    'title' => (string) ($t->title ?? ''),
                    'price' => 0,
                    'currency' => 'TRY',
                    'type' => 'sale',
                    'property_type' => (string) ($t->ad_type ?? ''),
                    'category' => (string) ($t->ad_sub_type ?? ''),
                    'address' => (string) ($t->location ?? ''),
                    'city' => $parts[0] ?? '',
                    'plate_code' => (string) ($p->city_code ?? ''),
                    'district' => $parts[1] ?? '',
                    'rooms' => (string) $p->rooms,
                    'area' => (string) $p->area,
                    'image_count' => 1,
                    '_office' => [],
                    '_agent' => [],
                ];
            }
        }

        return $rows;
    }

    private static function offices(): array
    {
        if (! self::table('cms_offices')) {
            return [];
        }
        $rows = [];
        if (DB::table('cms_offices')->count() === 0 && self::table('lookup_items')) {
            foreach (DB::table('lookup_items')->where('group', 'offices')->orderBy('position')->get() as $o) {
                $rows[] = ['id' => (int) $o->external_id, 'name' => (string) DB::table('lookup_item_translations')->where('lookup_item_id', $o->id)->where('locale', 'tr')->value('label'), 'city' => '', 'district' => ''];
            }

            return $rows;
        }
        foreach (DB::table('cms_offices')->where('published', true)->orderBy('list_rank')->get() as $o) {
            $t = DB::table('cms_office_translations')->where('cms_office_id', $o->id)->where('locale', 'tr')->first();
            $detail = $t && $t->detail ? json_decode($t->detail, true) : [];
            $rows[] = [
                'id' => (int) $o->external_id,
                'name' => (string) ($t->name ?? ''),
                'phone' => '',
                'email' => (string) ($detail['email'] ?? ''),
                'address' => (string) ($detail['address'] ?? ''),
                'city' => (string) $o->city_label,
                'district' => (string) ($o->county_label ?? ''),
                'latitude' => $o->latitude,
                'longitude' => $o->longitude,
                'has_image' => false,
                'social' => [],
            ];
        }

        return $rows;
    }

    private static function consultants(): array
    {
        if (! self::table('cms_consultants')) {
            return [];
        }
        $rows = [];
        foreach (DB::table('cms_consultants')->where('published', true)->orderBy('list_rank')->get() as $c) {
            $t = DB::table('cms_consultant_translations')->where('cms_consultant_id', $c->id)->where('locale', 'tr')->first();
            $office = DB::table('cms_offices')->where('external_id', $c->office_id)->first();
            $officeName = $office ? (string) DB::table('cms_office_translations')->where('cms_office_id', $office->id)->where('locale', 'tr')->value('name') : '';
            $rows[] = [
                'type' => 'consultant',
                'id' => (int) $c->external_id,
                'user_id' => (int) $c->external_id,
                'name' => (string) ($t->name ?? trim($c->first_name.' '.$c->last_name)),
                'role' => (string) ($t->role ?? ''),
                'phone' => '',
                'email' => '',
                'office_id' => (int) $c->office_id,
                'office_name' => $officeName,
                'city' => $office ? (string) $office->city_label : '',
                'has_image' => false,
            ];
        }

        return $rows;
    }
}
