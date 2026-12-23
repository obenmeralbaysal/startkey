<?php

namespace Tests\Feature;

use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Http;
use Tests\TestCase;

class NoLocalFallbackTest extends TestCase
{

    protected function setUp(): void
    {
        parent::setUp();
        Cache::flush();
        config(['reonix.base_url' => 'https://portal.test', 'reonix.portal_key' => 'test-key']);
        // This test fakes Reonix itself; keep the fixture mirror off.
        \Tests\Support\ReonixMirror::$booted = true;
    }

    public function test_public_reads_use_reonix_and_never_query_local_domain_tables(): void
    {
        Http::fake(function ($request) {
            $path = (string) parse_url($request->url(), PHP_URL_PATH);
            if (str_ends_with($path, '/content/pages')) {
                return Http::response(['data' => [[
                    'id' => 3, 'key' => 'about', 'position' => 0,
                    'locales' => ['tr' => ['url_path' => '/tr/sayfa/hakkimizda', 'heading' => 'Reonix Hakkımızda', 'body_html' => '<p>r</p>', 'breadcrumb' => null, 'meta' => null, 'payload' => null]],
                ]]]);
            }
            if (str_contains($path, '/site/lookups')) {
                return Http::response(['data' => ['items' => [
                    ['group' => 'property_cities', 'id' => '35', 'parent' => '212', 'position' => 1, 'labels' => ['tr' => 'İzmir']],
                ]]]);
            }

            return Http::response(['data' => []]);
        });

        // StartKey has no database connection in tests (phpunit.xml: DB_CONNECTION=none).
        $this->getJson('/api/v1/corporate?locale=tr&path=/tr/sayfa/hakkimizda')
            ->assertOk()
            ->assertJsonPath('data.heading', 'Reonix Hakkımızda');
        $this->getJson('/api/v1/lookups/EnteredCitiesByCountryId?locale=tr&countryId=212')
            ->assertOk()
            ->assertJsonPath('items.1.text', 'İzmir');
        $this->getJson('/api/v1/corporate?locale=tr&path=/tr/portfoy')->assertOk();
        $this->getJson('/api/v1/corporate?locale=tr&path=/tr/ofisler')->assertOk();
        $this->getJson('/api/v1/corporate?locale=tr&path=/tr/danismanlar')->assertOk();
        $this->getJson('/api/v1/homepage?locale=tr')->assertOk();

        $this->assertSame('none', config('database.default'));
        $this->assertDirectoryDoesNotExist(database_path('migrations'));
        $this->assertDirectoryDoesNotExist(app_path('Models'));
    }

    public function test_when_reonix_has_no_data_local_rows_are_not_served(): void
    {
        Http::fake(['*' => Http::response(['message' => 'down'], 500)]);

        $this->getJson('/api/v1/corporate?locale=tr&path=/tr/sayfa/hakkimizda')->assertNotFound();
        $this->getJson('/api/v1/lookups/EnteredCitiesByCountryId?locale=tr&countryId=212')
            ->assertOk()
            ->assertJsonCount(1, 'items');
        $this->getJson('/api/v1/corporate?locale=tr&path=/tr/portfoy')
            ->assertOk()
            ->assertJsonCount(0, 'data.items');
    }
}
