<?php

namespace App\Console\Commands;

use App\Models\CmsArticle;
use App\Models\CmsPage;
use App\Models\LookupItem;
use App\Models\PopularCity;
use App\Models\SiteStat;
use App\Support\CmsContentAccess;
use Illuminate\Console\Command;

/**
 * Writes the records StartKey still keeps locally into one JSON bundle for
 * Reonix `startkey:import-content --bundle=...` (#3040): corporate pages,
 * articles written in the old content desk, homepage counters, popular city
 * photos and dropdown options. Read only: nothing is changed or deleted here.
 */
class ExportReonixBundle extends Command
{
    protected $signature = 'startkey:export-reonix-bundle
        {path : Where to write the bundle JSON}
        {--without-lookups : Leave the dropdown options out}';

    protected $description = 'Export local StartKey pages, desk articles, counters, cities and lookups as a Reonix import bundle';

    public function handle(): int
    {
        $path = (string) $this->argument('path');
        $bundle = [
            'source' => 'startkey-local-records',
            'generated_at' => now()->toIso8601String(),
            'media_dir_absolute' => storage_path('app/public'),
            'pages' => $this->pages(),
            'articles' => $this->articles(),
            'site_blocks' => array_filter([
                'stats' => $this->stats(),
                'cities' => $this->cities(),
                'lookups' => $this->option('without-lookups') ? null : $this->lookups(),
            ], fn ($value) => $value !== null),
        ];

        $json = json_encode($bundle, JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
        if ($json === false || @file_put_contents($path, $json) === false) {
            $this->error('The bundle could not be written.');

            return self::FAILURE;
        }

        $this->info(sprintf(
            'Wrote %s: %d pages, %d articles, %d counter locales, %d cities, %d lookup options.',
            $path,
            count($bundle['pages']),
            array_sum(array_map('count', $bundle['articles'])),
            count($bundle['site_blocks']['stats'] ?? []),
            count($bundle['site_blocks']['cities']['items'] ?? []),
            count($bundle['site_blocks']['lookups']['items'] ?? []),
        ));

        return self::SUCCESS;
    }

    /**
     * @return list<array<string, mixed>>
     */
    private function pages(): array
    {
        return CmsPage::query()->with('translations')->orderBy('position')->orderBy('id')->get()
            ->map(fn (CmsPage $page) => [
                'external_key' => $page->key,
                'position' => (int) $page->position,
                'published' => (bool) $page->published,
                'translations' => $page->translations->mapWithKeys(fn ($row) => [$row->locale => array_filter([
                    'url_path' => $row->url_path,
                    'heading' => $row->heading,
                    'body_html' => $row->body_html,
                    'breadcrumb' => $row->breadcrumb,
                    'meta' => $row->meta,
                    'payload' => $row->payload,
                ], fn ($value) => $value !== null)])->all(),
            ])->values()->all();
    }

    /**
     * Only articles written in the content desk. Seeded articles were already
     * moved by the P4 content import and are read from Reonix.
     *
     * @return array<string, list<array<string, mixed>>>
     */
    private function articles(): array
    {
        $out = array_fill_keys(CmsContentAccess::ARTICLE_TYPES, []);
        CmsArticle::query()
            ->with('translations')
            ->where('external_id', '>=', CmsContentAccess::PANEL_EXTERNAL_ID_FLOOR)
            ->orderBy('position')
            ->orderBy('id')
            ->get()
            ->each(function (CmsArticle $article) use (&$out) {
                if (! isset($out[$article->type])) {
                    return;
                }
                $out[$article->type][] = [
                    'external_key' => 'panel-'.$article->external_id,
                    'position' => (int) $article->position,
                    'published' => (bool) $article->published,
                    'translations' => $article->translations->mapWithKeys(fn ($row) => [$row->locale => array_filter([
                        'url_path' => $row->url_path,
                        'title' => $row->title,
                        'body_html' => $row->body_html,
                        'date_label' => $row->date_label,
                        'category' => $row->category,
                        'image' => $row->image,
                        'image_webp' => $row->image_webp,
                        'list_image' => $row->list_image,
                        'list_image_webp' => $row->list_image_webp,
                        'list_width' => $row->list_width,
                        'list_height' => $row->list_height,
                        'breadcrumb' => $row->breadcrumb,
                        'meta' => $row->meta,
                    ], fn ($value) => $value !== null && $value !== '')])->all(),
                ];
            });

        return $out;
    }

    /**
     * @return array<string, array{items: list<array<string, mixed>>}>|null
     */
    private function stats(): ?array
    {
        $stats = SiteStat::query()->with('translations')->orderBy('position')->get();
        if ($stats->isEmpty()) {
            return null;
        }
        $out = [];
        foreach (CmsContentAccess::LOCALES as $locale) {
            $out[$locale] = ['items' => $stats->map(fn (SiteStat $stat) => [
                'key' => (string) $stat->key,
                'icon' => $stat->icon,
                'value' => (int) $stat->value,
                'suffix' => (string) $stat->suffix,
                'label' => (string) ($stat->translations->firstWhere('locale', $locale)?->label ?? ''),
            ])->values()->all()];
        }

        return $out;
    }

    /**
     * @return array{items: list<array<string, mixed>>}|null
     */
    private function cities(): ?array
    {
        $cities = PopularCity::query()->with('translations')->orderBy('position')->get();
        if ($cities->isEmpty()) {
            return null;
        }

        return ['items' => $cities->map(fn (PopularCity $city) => [
            'plate' => (string) $city->city_code,
            'image' => $city->image,
            'position' => (int) $city->position,
            'names' => $city->translations->mapWithKeys(fn ($row) => [$row->locale => (string) $row->name])->all(),
        ])->values()->all()];
    }

    /**
     * @return array{items: list<array<string, mixed>>}|null
     */
    private function lookups(): ?array
    {
        $items = LookupItem::query()->with('translations')->orderBy('group')->orderBy('position')->get();
        if ($items->isEmpty()) {
            return null;
        }

        return ['items' => $items->map(fn (LookupItem $item) => [
            'group' => (string) $item->group,
            'id' => (string) $item->external_id,
            'parent' => $item->parent_external_id !== null ? (string) $item->parent_external_id : null,
            'position' => (int) $item->position,
            'labels' => $item->translations->mapWithKeys(fn ($row) => [$row->locale => (string) $row->label])->all(),
        ])->values()->all()];
    }
}
