<?php

namespace Tests\Feature;

use App\Models\CmsPage;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\Client\Request;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Http;
use Tests\Support\SeedsHomepageFixtures;
use Tests\TestCase;

/**
 * Corporate pages, counters, city photos and dropdown options are read from
 * Reonix and cached (#3040). Local seeded rows are only a read fallback.
 */
class ReonixSiteRecordsTest extends TestCase
{
    use RefreshDatabase;
    use SeedsHomepageFixtures;

    protected function setUp(): void
    {
        parent::setUp();
        Cache::flush();
        config(['reonix.base_url' => 'https://portal.test', 'reonix.portal_key' => 'test-key']);
    }

    public function test_a_corporate_page_is_read_from_reonix_and_cached(): void
    {
        Http::fake(function (Request $request) {
            if (str_ends_with((string) parse_url($request->url(), PHP_URL_PATH), '/integrations/portal/content/pages')) {
                return Http::response(['data' => [[
                    'id' => 3,
                    'key' => 'about',
                    'position' => 0,
                    'locales' => [
                        'tr' => ['url_path' => '/tr/sayfa/hakkimizda', 'heading' => 'Reonix Hakkımızda', 'body_html' => '<p>r</p>', 'breadcrumb' => null, 'meta' => ['title' => 'Hakkımızda'], 'payload' => null],
                        'en' => ['url_path' => '/en/page/about-us', 'heading' => 'About', 'body_html' => '<p>e</p>', 'breadcrumb' => null, 'meta' => null, 'payload' => null],
                    ],
                ]]]);
            }

            return Http::response(['data' => []]);
        });

        // A stale local row with the same path must not win.
        $local = CmsPage::query()->create(['key' => 'about', 'published' => true, 'position' => 0]);
        $local->translations()->create(['locale' => 'tr', 'url_path' => '/tr/sayfa/hakkimizda', 'heading' => 'YEREL', 'body_html' => '']);

        $this->getJson('/api/v1/corporate?locale=tr&path=/tr/sayfa/hakkimizda')
            ->assertOk()
            ->assertJsonPath('data.kind', 'cms-page')
            ->assertJsonPath('data.key', 'about')
            ->assertJsonPath('data.heading', 'Reonix Hakkımızda')
            ->assertJsonPath('data.alternates.en', '/en/page/about-us');

        $sent = $this->pageReads();
        $this->getJson('/api/v1/corporate?locale=en&path=/en/page/about-us')
            ->assertOk()
            ->assertJsonPath('data.heading', 'About');
        $this->assertSame($sent, $this->pageReads(), 'the page list is served from cache');
    }

    public function test_a_failed_reonix_read_does_not_fall_back_to_local_rows_and_is_not_cached(): void
    {
        Http::fake(['*' => Http::response(['message' => 'down'], 500)]);
        $local = CmsPage::query()->create(['key' => 'about', 'published' => true, 'position' => 0]);
        $local->translations()->create(['locale' => 'tr', 'url_path' => '/tr/sayfa/hakkimizda', 'heading' => 'YEREL', 'body_html' => '']);

        // Corporate pages are read only from Reonix; the local row is never served.
        $this->getJson('/api/v1/corporate?locale=tr&path=/tr/sayfa/hakkimizda')
            ->assertNotFound();
        $this->assertNull(Cache::get('reonix-records:pages'));
    }

    public function test_dropdown_options_are_read_from_reonix(): void
    {
        Http::fake(function (Request $request) {
            if (str_contains($request->url(), '/integrations/portal/site/lookups')) {
                return Http::response(['data' => ['version' => 2, 'items' => [
                    ['group' => 'currencies', 'id' => '2', 'parent' => null, 'position' => 2, 'labels' => ['tr' => 'Dolar', 'en' => 'Dollar']],
                    ['group' => 'currencies', 'id' => '1', 'parent' => null, 'position' => 1, 'labels' => ['tr' => 'TL']],
                    ['group' => 'counties', 'id' => '10', 'parent' => '35', 'position' => 1, 'labels' => ['tr' => 'Konak']],
                    ['group' => 'counties', 'id' => '11', 'parent' => '34', 'position' => 2, 'labels' => ['tr' => 'Kadıköy']],
                ]]]);
            }

            return Http::response(['data' => []]);
        });

        $this->getJson('/api/v1/lookups/Currencies?locale=en')
            ->assertOk()
            ->assertJsonPath('items.1.id', '1')
            ->assertJsonPath('items.1.text', 'TL')
            ->assertJsonPath('items.2.text', 'Dollar');

        $this->getJson('/api/v1/lookups/Counties?locale=tr&cityId=35')
            ->assertOk()
            ->assertJsonCount(2, 'items')
            ->assertJsonPath('items.1.text', 'Konak');

        $reads = collect(Http::recorded())->filter(fn ($pair) => str_contains($pair[0]->url(), '/site/lookups'))->count();
        $this->assertSame(1, $reads, 'lookups are cached');
    }

    public function test_homepage_counters_and_city_photos_are_read_from_reonix(): void
    {
        $this->seedHomepageFixtures();
        Http::fake(function (Request $request) {
            $path = (string) parse_url($request->url(), PHP_URL_PATH);
            if (str_ends_with($path, '/site/settings')) {
                return Http::response(['data' => ['version' => 1, 'blocks' => [
                    'stats' => ['items' => [
                        ['key' => 'years', 'icon' => '', 'value' => 25, 'suffix' => '+', 'label' => 'Yıllık deneyim'],
                    ]],
                    'cities' => ['items' => [
                        ['plate' => '35', 'image' => 'izmir.jpg', 'position' => 1, 'names' => ['tr' => 'İzmir', 'en' => 'Izmir', 'de' => 'Izmir']],
                    ]],
                ]]]);
            }

            if (str_ends_with($path, '/catalogue/portfolios')) {
                return Http::response(['data' => [
                    ['id' => 9, 'city_id' => 35, 'city' => 'İzmir', 'plate_code' => '35', 'image_count' => 1],
                ]]);
            }

            return Http::response(['message' => 'down'], 500);
        });

        $this->getJson('/api/v1/homepage?locale=tr')
            ->assertOk()
            ->assertJsonPath('data.stats.0.value', 25)
            ->assertJsonPath('data.stats.0.suffix', '+')
            ->assertJsonPath('data.stats.0.label', 'Yıllık deneyim')
            ->assertJsonPath('data.popularCities.0.name', 'İzmir')
            ->assertJsonCount(1, 'data.popularCities');
        $this->assertStringEndsWith('izmir.jpg', (string) $this->getJson('/api/v1/homepage?locale=tr')->json('data.popularCities.0.image'));
    }

    private function pageReads(): int
    {
        return collect(Http::recorded())->filter(fn ($pair) => str_contains($pair[0]->url(), '/content/pages'))->count();
    }
}
