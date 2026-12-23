<?php

namespace Tests\Feature;

use Illuminate\Support\Facades\Http;
use Tests\Support\SeedsHomepageFixtures;
use Tests\TestCase;

class HomepageApiTest extends TestCase
{
    use SeedsHomepageFixtures;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seedHomepageFixtures();
    }

    public function test_it_returns_the_turkish_homepage_payload(): void
    {
        $response = $this->getJson('/api/v1/homepage?locale=tr');

        $response->assertOk()
            ->assertJsonCount(0, 'data.stats')
            ->assertJsonPath('data.featuredProperties.0.externalId', 479134)
            ->assertJsonPath('data.featuredProperties.0.title', 'Soğucak Mahallesi')
            ->assertJsonPath('data.popularCities.0.name', 'Aydın');
    }

    public function test_it_returns_localised_labels_for_english_and_german(): void
    {
        $this->getJson('/api/v1/homepage?locale=en')
            ->assertOk()
            ->assertJsonPath('data.featuredProperties.0.detailLabel', 'Detail')
            ->assertJsonPath('data.popularCities.0.name', 'Aydın');

        $this->getJson('/api/v1/homepage?locale=de')
            ->assertOk()
            ->assertJsonPath('data.featuredProperties.0.processType', 'Zum Verkauf');
    }

    public function test_counters_show_live_catalogue_counts_and_never_a_static_number(): void
    {
        config(['reonix.base_url' => 'https://portal.test', 'reonix.portal_key' => 'test-key']);
        foreach (['tr', 'en', 'de'] as $fixtureLocale) {
            \Tests\Support\ReonixMirror::$blocks[$fixtureLocale]['stats']['items'] = array_merge(\Tests\Support\ReonixMirror::$blocks[$fixtureLocale]['stats']['items'] ?? [], [['key' => 'stat-3', 'icon' => '/c3.png', 'value' => 1082, 'suffix' => '+', 'label' => 'Berater'], ['key' => 'stat-4', 'icon' => '/c4.png', 'value' => 35, 'suffix' => '+', 'label' => 'Länder']]);
        }
        Http::fake([
            'https://portal.test/api/v1/integrations/portal/catalogue/offices' => Http::response(['data' => [['id' => 1], ['id' => 2], ['id' => 3]]]),
            'https://portal.test/api/v1/integrations/portal/catalogue/portfolios' => Http::response(['data' => []]),
            'https://portal.test/api/v1/integrations/portal/catalogue/consultants' => Http::response(['data' => [
                ['id' => 7, 'name' => 'A'], ['id' => 8, 'name' => 'B'], ['type' => 'office', 'office_id' => 1, 'name' => 'Ofis'],
            ]]),
        ]);

        $this->getJson('/api/v1/homepage?locale=de')
            ->assertOk()
            ->assertJsonCount(3, 'data.stats')
            ->assertJsonPath('data.stats.0.label', 'Startkey-Franchise')
            ->assertJsonPath('data.stats.0.value', 3)
            ->assertJsonPath('data.stats.0.suffix', '')
            ->assertJsonPath('data.stats.1.value', 2)
            ->assertJsonPath('data.stats.2.value', 35);
    }

    public function test_counters_hide_when_the_catalogue_fails(): void
    {
        config(['reonix.base_url' => 'https://portal.test', 'reonix.portal_key' => 'test-key']);
        Http::fake(['https://portal.test/*' => Http::response([], 500)]);

        $this->getJson('/api/v1/homepage?locale=tr')->assertOk()->assertJsonCount(0, 'data.stats');
    }

    public function test_it_defaults_to_turkish_when_locale_is_omitted(): void
    {
        $this->getJson('/api/v1/homepage')
            ->assertOk()
            ->assertJsonPath('data.featuredProperties.0.title', 'Soğucak Mahallesi');
    }

    public function test_it_rejects_an_unsupported_locale(): void
    {
        $this->getJson('/api/v1/homepage?locale=fr')
            ->assertStatus(400)
            ->assertJsonPath('message', 'Desteklenmeyen dil.');
    }

    public function test_featured_cards_and_search_lists_read_the_portal_catalogue(): void
    {
        config([
            'reonix.base_url' => 'https://portal.test',
            'reonix.portal_key' => 'test-key',
        ]);
        Http::fake([
            'https://portal.test/api/v1/integrations/portal/catalogue/portfolios' => Http::response(['data' => [[
                'id' => 9,
                'title' => 'Moda daire',
                'price' => 2500000,
                'currency' => 'TRY',
                'type' => 'sale',
                'property_type' => 'Konut',
                'category' => 'Daire',
                'address' => 'Kadikoy',
                'city_id' => 100,
                'city' => 'İzmir',
                'plate_code' => '35',
                'district' => 'Konak',
                'rooms' => '3+1',
                'area' => '120 m²',
                'image_count' => 1,
            ], [
                'id' => 10,
                'title' => 'Manisa daire',
                'price' => 900000,
                'currency' => 'TRY',
                'type' => 'rent',
                'property_type' => 'Konut',
                'city_id' => 45,
                'city' => 'Manisa',
                'plate_code' => '45',
                'district' => 'Şehzadeler',
                'image_count' => 0,
            ]]]),
            'https://portal.test/api/v1/integrations/portal/catalogue/offices' => Http::response(['data' => [[
                'id' => 7,
                'name' => 'Kadikoy',
                'city' => 'İstanbul',
                'district' => 'Kadıköy',
                'latitude' => '41',
                'longitude' => '29',
            ], [
                'id' => 8,
                'name' => 'No coordinates',
            ], [
                'id' => 9,
                'name' => 'Baytu',
                'latitude' => '25.2',
                'longitude' => '55.3',
                'location_needs_review' => true,
            ], [
                'id' => 11,
                'name' => 'Pearl',
                'latitude' => '35,3302379',
                'longitude' => '33,3486544',
            ]]]),
            'https://portal.test/api/v1/integrations/portal/catalogue/consultants' => Http::response(['data' => [[
                'id' => 3,
                'name' => 'Ayse Demir',
                'office_id' => 7,
            ], [
                'id' => 4,
                'name' => 'Mehmet Kaya',
                'office_id' => 7,
            ], [
                'id' => 70,
                'name' => 'Kadikoy',
                'type' => 'office',
                'office_id' => 7,
            ]]]),
        ]);

        $this->getJson('/api/v1/homepage?locale=tr')
            ->assertOk()
            ->assertJsonPath('data.featuredProperties.0.externalId', 9)
            ->assertJsonPath('data.featuredProperties.0.title', 'Moda daire')
            ->assertJsonPath('data.featuredProperties.0.detailLabel', 'Detay')
            ->assertJsonPath('data.featuredProperties.0.image', '/api/v1/catalogue/media/portfolios/9')
            ->assertJsonPath('data.featuredProperties.0.rooms', '3+1')
            ->assertJsonPath('data.featuredProperties.0.area', '120 m²')
            ->assertJsonPath('data.featuredProperties.0.location', 'Konak / İzmir')
            ->assertJsonPath('data.featuredProperties.0.adSubType', 'Daire')
            ->assertJsonCount(3, 'data.offices')
            ->assertJsonPath('data.offices.2.name', 'Pearl')
            ->assertJsonPath('data.offices.2.latitude', 35.3302379)
            ->assertJsonPath('data.offices.2.longitude', 33.3486544)
            ->assertJsonPath('data.offices.0.name', 'Kadikoy')
            ->assertJsonPath('data.offices.0.latitude', 41)
            ->assertJsonPath('data.offices.0.locationNeedsReview', false)
            ->assertJsonPath('data.offices.0.city', 'İstanbul')
            ->assertJsonPath('data.offices.0.district', 'Kadıköy')
            ->assertJsonPath('data.offices.0.consultantCount', 2)
            ->assertJsonPath('data.offices.1.city', '')
            ->assertJsonPath('data.offices.1.consultantCount', 0)
            ->assertJsonPath('data.offices.1.name', 'Baytu')
            ->assertJsonPath('data.offices.1.locationNeedsReview', true)
            ->assertJsonCount(2, 'data.popularCities')
            ->assertJsonFragment([
                'cityCode' => '35',
                'name' => 'İzmir',
                'image' => '/media/micrositecontent/izmir.jpg',
                'urlPath' => '/tr/portfoy?FilterDTO.CityId=35',
            ])
            ->assertJsonFragment([
                'cityCode' => '45',
                'name' => 'Manisa',
                'image' => '/img/catalogue-mark.svg',
                'urlPath' => '/tr/portfoy?FilterDTO.CityId=45',
            ]);

        $this->getJson('/api/v1/corporate?locale=tr&path=/tr/portfoy&FilterDTO.CityId=45')
            ->assertOk()
            ->assertJsonCount(1, 'data.items')
            ->assertJsonPath('data.items.0.externalId', 10);

        $this->getJson('/api/v1/lookups/GetAllOffices?locale=tr')
            ->assertOk()
            ->assertJsonPath('items.1.text', 'Kadikoy');

        $this->getJson('/api/v1/lookups/users?locale=tr&officeId=7')
            ->assertOk()
            ->assertJsonPath('items.1.text', 'Ayse Demir');

        config([
            'reonix.base_url' => '',
            'reonix.portal_key' => '',
        ]);
    }

    public function test_consultant_counter_counts_people_and_the_office_filter_ignores_case_and_space(): void
    {
        config(['reonix.base_url' => 'https://portal.test', 'reonix.portal_key' => 'test-key']);
        foreach (['tr', 'en', 'de'] as $fixtureLocale) {
            \Tests\Support\ReonixMirror::$blocks[$fixtureLocale]['stats']['items'] = array_merge(\Tests\Support\ReonixMirror::$blocks[$fixtureLocale]['stats']['items'] ?? [], [['key' => 'stat-3', 'icon' => '/c3.png', 'value' => 1082, 'suffix' => '+', 'label' => 'Danışman']]);
        }
        $consultants = [
            ['type' => 'consultant', 'id' => '4-1', 'user_id' => 4, 'name' => 'Ada Yılmaz', 'role' => 'agent', 'office_id' => ' AB ', 'office_name' => ' Office '],
            ['type' => 'consultant', 'id' => '4-2', 'user_id' => 4, 'name' => 'Ada Yılmaz', 'role' => 'agent', 'office_id' => 13, 'office_name' => 'Zirve'],
            ['type' => 'consultant', 'id' => '4-3', 'user_id' => 4, 'name' => 'Ada Yılmaz', 'role' => 'agent', 'office_id' => 14, 'office_name' => 'Burak'],
            ['type' => 'consultant', 'id' => '9-13', 'name' => 'Cevdet Kömürcüoğlu', 'role' => 'agent', 'office_id' => 13, 'office_name' => 'Zirve'],
            ['type' => 'consultant', 'id' => '9-14', 'name' => 'Cevdet Kömürcüoğlu', 'role' => 'agent', 'office_id' => 14, 'office_name' => 'Burak'],
            ['type' => 'office', 'id' => 'office-1', 'office_id' => 12, 'name' => 'Ofis Kartı'],
            ['type' => 'Office', 'id' => 'office-2', 'office_id' => 13, 'name' => 'İkinci Ofis'],
            ['type' => ' office ', 'id' => 'office-3', 'office_id' => 14, 'name' => 'Üçüncü Ofis'],
        ];
        Http::fake([
            'https://portal.test/api/v1/integrations/portal/catalogue/offices' => Http::response(['data' => [['id' => 12, 'name' => 'Office']]]),
            'https://portal.test/api/v1/integrations/portal/catalogue/portfolios' => Http::response(['data' => [['id' => 1, 'title' => 'Daire', 'type' => 'sale']]]),
            'https://portal.test/api/v1/integrations/portal/catalogue/consultants*' => Http::response(['data' => $consultants]),
        ]);

        $home = $this->getJson('/api/v1/homepage?locale=tr')->assertOk();
        $home->assertJsonPath('data.stats.1.value', 2);
        $this->assertSame(2, \Illuminate\Support\Facades\Cache::get('homepage:live-counts')['consultants'] ?? null);

        $list = $this->getJson('/api/v1/corporate?locale=tr&path=/tr/danismanlar')->assertOk();
        $list->assertJsonPath('data.pagination.total', 2);
        $this->assertSame($home->json('data.stats.1.value'), $list->json('data.pagination.total'));
        $this->assertSame(['Ada Yılmaz', 'Cevdet Kömürcüoğlu'], array_column($list->json('data.items'), 'name'));
        $this->assertNotContains('Ofis Kartı', array_column($list->json('data.items'), 'name'));
        $this->assertNotContains('İkinci Ofis', array_column($list->json('data.items'), 'name'));
        $this->assertNotContains('Üçüncü Ofis', array_column($list->json('data.items'), 'name'));

        foreach (['AB', ' ab ', 'Office', ' office ', 'OFFICE'] as $ofis) {
            $filtered = $this->getJson('/api/v1/corporate?locale=tr&path=/tr/danismanlar&ofis='.rawurlencode($ofis))->assertOk();
            $filtered->assertJsonPath('data.pagination.total', 1);
            $this->assertSame(['Ada Yılmaz'], array_column($filtered->json('data.items'), 'name'));
        }
        foreach (['Zirve', 'ZİRVE', ' zirve '] as $ofis) {
            $filtered = $this->getJson('/api/v1/corporate?locale=tr&path=/tr/danismanlar&ofis='.rawurlencode($ofis))->assertOk();
            $filtered->assertJsonPath('data.pagination.total', 2);
        }
    }

    public function test_unexpected_consultant_types_stay_on_the_homepage_and_the_lists(): void
    {
        config(['reonix.base_url' => 'https://portal.test', 'reonix.portal_key' => 'test-key']);
        foreach (['tr', 'en', 'de'] as $fixtureLocale) {
            \Tests\Support\ReonixMirror::$blocks[$fixtureLocale]['stats']['items'] = array_merge(\Tests\Support\ReonixMirror::$blocks[$fixtureLocale]['stats']['items'] ?? [], [['key' => 'stat-3', 'icon' => '/c3.png', 'value' => 1082, 'suffix' => '+', 'label' => 'Danışman']]);
        }
        $people = ['Agent', 'Null Tip', 'Sayi', 'Bos Dizi'];
        $offices = ['Ofis Dizi', 'Ofis Bosluk', 'Ofis Ic Ice'];
        Http::fake([
            'https://portal.test/api/v1/integrations/portal/catalogue/offices' => Http::response(['data' => [['id' => 12, 'name' => 'Zirve']]]),
            'https://portal.test/api/v1/integrations/portal/catalogue/portfolios' => Http::response(['data' => [[
                'id' => 1,
                'title' => 'Daire',
                'type' => ['sale'],
            ]]]),
            'https://portal.test/api/v1/integrations/portal/catalogue/consultants*' => Http::response(['data' => [
                ['id' => 1, 'name' => 'Agent', 'type' => ['agent']],
                ['id' => 2, 'name' => 'Null Tip', 'type' => null],
                ['id' => 3, 'name' => 'Sayi', 'type' => 5],
                ['id' => 4, 'name' => 'Bos Dizi', 'type' => []],
                ['id' => 'office-a', 'name' => 'Ofis Dizi', 'type' => ['office']],
                ['id' => 'office-b', 'name' => 'Ofis Bosluk', 'type' => [' Office ']],
                ['id' => 'office-c', 'name' => 'Ofis Ic Ice', 'type' => [['office']]],
            ]]),
        ]);

        $home = $this->getJson('/api/v1/homepage?locale=tr')->assertOk();
        $home->assertJsonPath('data.stats.1.value', 4);
        $home->assertJsonPath('data.featuredProperties.0.processType', '');

        foreach (['/tr/danismanlar' => 'tr', '/en/agents' => 'en'] as $path => $locale) {
            $list = $this->getJson('/api/v1/corporate?locale='.$locale.'&path='.$path)->assertOk();
            $list->assertJsonPath('data.pagination.total', 4);
            $names = array_column($list->json('data.items'), 'name');
            $this->assertEqualsCanonicalizing($people, $names);
            foreach ($offices as $office) {
                $this->assertNotContains($office, $names);
            }
        }

        $this->getJson('/api/v1/corporate?locale=tr&path=/tr/portfoy&FilterDTO.ProcessTypeId=84')
            ->assertOk()
            ->assertJsonPath('data.pagination.total', 0);
    }

    public function test_it_returns_only_the_featured_set_for_each_locale(): void
    {
        // The featured carousel is the Reonix catalogue list (no local featured flag).
        $this->getJson('/api/v1/homepage?locale=tr')
            ->assertOk()
            ->assertJsonCount(2, 'data.featuredProperties')
            ->assertJsonPath('data.featuredProperties.0.externalId', 479134);

        $this->getJson('/api/v1/homepage?locale=en')
            ->assertOk()
            ->assertJsonCount(2, 'data.featuredProperties')
            ->assertJsonPath('data.featuredProperties.1.externalId', 463056);
    }
}
