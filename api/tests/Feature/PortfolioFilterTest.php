<?php

namespace Tests\Feature;

use App\Models\LookupItem;
use App\Models\LookupItemTranslation;
use App\Support\CatalogueListingFilters;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Http;
use Tests\TestCase;

class PortfolioFilterTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        Cache::flush();
        config([
            'reonix.base_url' => 'https://portal.test',
            'reonix.portal_key' => 'test-key',
        ]);
    }

    protected function tearDown(): void
    {
        config([
            'reonix.base_url' => '',
            'reonix.portal_key' => '',
        ]);
        parent::tearDown();
    }

    public function test_remote_catalogue_filters_sort_and_empty_state(): void
    {
        $county = LookupItem::query()->create([
            'group' => 'counties',
            'external_id' => '2048',
            'parent_external_id' => '35',
            'position' => 1,
        ]);
        LookupItemTranslation::query()->create([
            'lookup_item_id' => $county->id,
            'locale' => 'tr',
            'label' => 'Bornova',
        ]);
        $otherCounty = LookupItem::query()->create([
            'group' => 'counties',
            'external_id' => '1203',
            'parent_external_id' => '35',
            'position' => 2,
        ]);
        LookupItemTranslation::query()->create([
            'lookup_item_id' => $otherCounty->id,
            'locale' => 'tr',
            'label' => 'Karşıyaka',
        ]);

        $rows = [
            [
                'id' => 101,
                'title' => 'Bornova daire',
                'price' => 5000000,
                'currency' => 'TRY',
                'type' => 'sale',
                'property_type' => 'Konut',
                'category' => 'Daire',
                'address' => 'İzmir / Bornova / Erzene',
                'city' => '',
                'city_id' => null,
                'plate_code' => '',
                'district' => '',
                'area' => '120 m²',
                'office_id' => 7,
                'user_id' => 3,
                'published_at' => '2024-01-02T10:00:00+03:00',
            ],
            [
                'id' => 202,
                'title' => 'Ankara arsa',
                'price' => 100000,
                'currency' => 'USD',
                'type' => 'rent',
                'property_type' => 'Arsa',
                'address' => 'Ankara / Çankaya',
                'area' => '40 m²',
                'office_id' => 8,
                'user_id' => 4,
                'published_at' => '2024-06-01T10:00:00+03:00',
            ],
            [
                'id' => 303,
                'title' => 'Karsiyaka ofis',
                'price' => 250000,
                'currency' => 'EUR',
                'type' => 'sale',
                'property_type' => 'Ticari',
                'category' => 'Ofis',
                'address' => 'İzmir / Karşıyaka',
                'area' => '80 m²',
                'office_id' => 7,
                'user_id' => 9,
                'published_at' => '2024-03-01T10:00:00+03:00',
            ],
        ];
        Http::fake([
            'https://portal.test/api/v1/integrations/portal/site/*' => fn ($request) => \Tests\Support\ReonixMirror::serve($request),
            'https://portal.test/api/v1/integrations/portal/catalogue/portfolios*' => Http::response(['data' => $rows]),
            'https://portal.test/api/v1/integrations/portal/catalogue/offices*' => Http::response(['data' => [
                ['id' => 7, 'name' => 'Ege', 'address' => 'İzmir / Bornova'],
                ['id' => 8, 'name' => 'Bas', 'address' => 'Ankara / Çankaya'],
            ]]),
            'https://portal.test/api/v1/integrations/portal/catalogue/consultants*' => Http::response(['data' => [
                ['id' => 3, 'name' => 'Ali Demir', 'office_id' => 7, 'office_name' => 'Ege', 'city' => 'İzmir', 'district' => 'Bornova'],
                ['id' => 4, 'name' => 'Ayse Kaya', 'office_id' => 8, 'office_name' => 'Bas', 'city' => 'Ankara', 'district' => 'Çankaya'],
            ]]),
        ]);

        $this->getJson('/api/v1/corporate?locale=tr&path=/tr/portfoy')
            ->assertOk()
            ->assertJsonPath('data.pagination.total', 3)
            ->assertJsonPath('data.filteredEmpty', false)
            ->assertJsonPath('data.emptyLabel', 'Henüz eklenmiş portföy yok.')
            ->assertJsonPath('data.filter.clearLabel', 'Tümünü temizle')
            ->assertJsonPath('data.filter.showDistricts', true);

        $this->getJson('/api/v1/corporate?locale=tr&path=/tr/portfoy&FilterDTO.CityId=35')
            ->assertOk()
            ->assertJsonPath('data.pagination.total', 2)
            ->assertJsonPath('data.items.0.externalId', 101);

        $this->getJson('/api/v1/corporate?locale=tr&path=/tr/portfoy&FilterDTO.AdTypeId=1')
            ->assertOk()
            ->assertJsonPath('data.pagination.total', 1)
            ->assertJsonPath('data.items.0.externalId', 202);

        $this->getJson('/api/v1/corporate?locale=tr&path=/tr/portfoy&FilterDTO.AdTypeId=2')
            ->assertOk()
            ->assertJsonPath('data.pagination.total', 1)
            ->assertJsonPath('data.items.0.externalId', 101);

        $this->getJson('/api/v1/corporate?locale=tr&path=/tr/portfoy&FilterDTO.ProcessTypeId=85')
            ->assertOk()
            ->assertJsonPath('data.pagination.total', 1)
            ->assertJsonPath('data.items.0.externalId', 202);

        $this->getJson('/api/v1/corporate?locale=tr&path=/tr/portfoy&FilterDTO.ProcessTypeId=84')
            ->assertOk()
            ->assertJsonPath('data.pagination.total', 2);

        $this->getJson('/api/v1/corporate?locale=tr&path=/tr/portfoy&FilterDTO.MinPrice=1000000')
            ->assertOk()
            ->assertJsonPath('data.pagination.total', 1)
            ->assertJsonPath('data.items.0.externalId', 101);

        $this->getJson('/api/v1/corporate?locale=tr&path=/tr/portfoy&FilterDTO.MaxPrice=200000')
            ->assertOk()
            ->assertJsonPath('data.pagination.total', 1)
            ->assertJsonPath('data.items.0.externalId', 202);

        $this->getJson('/api/v1/corporate?locale=tr&path=/tr/portfoy&FilterDTO.MinCleanArea=100')
            ->assertOk()
            ->assertJsonPath('data.pagination.total', 1)
            ->assertJsonPath('data.items.0.externalId', 101);

        $this->getJson('/api/v1/corporate?locale=tr&path=/tr/portfoy&FilterDTO.MaxCleanArea=50')
            ->assertOk()
            ->assertJsonPath('data.pagination.total', 1)
            ->assertJsonPath('data.items.0.externalId', 202);

        $this->getJson('/api/v1/corporate?locale=tr&path=/tr/portfoy&FilterDTO.CountyIds=2048')
            ->assertOk()
            ->assertJsonPath('data.pagination.total', 1)
            ->assertJsonPath('data.items.0.externalId', 101);

        $this->getJson('/api/v1/corporate?locale=tr&path=/tr/portfoy&FilterDTO.CountyIds=2048&FilterDTO.CountyIds=1203')
            ->assertOk()
            ->assertJsonPath('data.pagination.total', 2);

        $districtId = CatalogueListingFilters::neighborhoodId('Bornova', 'Erzene');
        $this->getJson('/api/v1/corporate?locale=tr&path=/tr/portfoy&FilterDTO.CountyIds=2048&FilterDTO.DistrictIds='.$districtId)
            ->assertOk()
            ->assertJsonPath('data.pagination.total', 1)
            ->assertJsonPath('data.items.0.externalId', 101);

        $this->getJson('/api/v1/corporate?locale=tr&path=/tr/portfoy&FilterDTO.OfficeId=7')
            ->assertOk()
            ->assertJsonPath('data.pagination.total', 2);

        $this->getJson('/api/v1/corporate?locale=tr&path=/tr/portfoy&FilterDTO.UserId=3')
            ->assertOk()
            ->assertJsonPath('data.pagination.total', 1)
            ->assertJsonPath('data.items.0.externalId', 101);

        $this->getJson('/api/v1/corporate?locale=tr&path=/tr/portfoy&FilterDTO.CurrencyId=1')
            ->assertOk()
            ->assertJsonPath('data.pagination.total', 1)
            ->assertJsonPath('data.items.0.externalId', 101);

        $this->getJson('/api/v1/corporate?locale=tr&path=/tr/portfoy&FilterDTO.CityId=35&FilterDTO.ProcessTypeId=84&FilterDTO.AdTypeId=2')
            ->assertOk()
            ->assertJsonPath('data.pagination.total', 1)
            ->assertJsonPath('data.items.0.externalId', 101);

        $this->getJson('/api/v1/corporate?locale=tr&path=/tr/portfoy&SortingType=3')
            ->assertOk()
            ->assertJsonPath('data.items.0.externalId', 101)
            ->assertJsonPath('data.items.1.externalId', 303)
            ->assertJsonPath('data.items.2.externalId', 202);

        $this->getJson('/api/v1/corporate?locale=tr&path=/tr/portfoy&SortingType=4')
            ->assertOk()
            ->assertJsonPath('data.items.0.externalId', 202);

        $this->getJson('/api/v1/corporate?locale=tr&path=/tr/portfoy&FilterDTO.Keyword=101')
            ->assertOk()
            ->assertJsonPath('data.pagination.total', 1)
            ->assertJsonPath('data.items.0.externalId', 101);

        $this->getJson('/api/v1/corporate?locale=tr&path=/tr/portfoy&FilterDTO.Keyword=zzzyyyxxx')
            ->assertOk()
            ->assertJsonPath('data.pagination.total', 0)
            ->assertJsonPath('data.filteredEmpty', true)
            ->assertJsonPath('data.emptyLabel', 'Aramanızla eşleşen portföy bulunamadı.')
            ->assertJsonPath('data.clearFiltersLabel', 'Filtreleri temizle');

        $this->getJson('/api/v1/corporate?locale=en&path=/en/portfoy&FilterDTO.Keyword=zzzyyyxxx')
            ->assertOk()
            ->assertJsonPath('data.emptyLabel', 'No portfolios match your search.');

        $this->getJson('/api/v1/homepage?locale=tr')
            ->assertOk()
            ->assertJsonFragment([
                'cityCode' => '35',
                'name' => 'İzmir',
                'urlPath' => '/tr/portfoy?FilterDTO.CityId=35',
            ]);

        $this->getJson('/api/v1/corporate?locale=tr&path=/tr/ofisler&FilterDTO.CityId=35')
            ->assertOk()
            ->assertJsonPath('data.pagination.total', 1)
            ->assertJsonPath('data.items.0.externalId', 7)
            ->assertJsonPath('data.filter.values.il', 'İzmir');

        $this->getJson('/api/v1/corporate?locale=tr&path=/tr/ofisler&FilterDTO.CountryId=212&FilterDTO.CityId=34')
            ->assertOk()
            ->assertJsonPath('data.pagination.total', 0);

        $this->getJson('/api/v1/corporate?locale=tr&path=/tr/ofisler&ofis=7')
            ->assertOk()
            ->assertJsonPath('data.pagination.total', 1)
            ->assertJsonPath('data.items.0.externalId', 7);

        $this->getJson('/api/v1/corporate?locale=tr&path=/tr/danismanlar&FilterDTO.CityId=35&FilterDTO.CountyId=2048')
            ->assertOk()
            ->assertJsonPath('data.pagination.total', 1)
            ->assertJsonPath('data.items.0.externalId', 3)
            ->assertJsonPath('data.filter.values.il', 'İzmir')
            ->assertJsonPath('data.filter.values.ilce', 'Bornova');

        $currencies = $this->getJson('/api/v1/lookups/Currencies?locale=tr')
            ->assertOk()
            ->json('items');
        $this->assertTrue(collect($currencies)->contains(fn (array $item) => $item['id'] === '1' && $item['text'] === 'TRY'));

        $districts = $this->getJson('/api/v1/lookups/Districts?locale=tr&countyIds=2048&countyIds=1203')
            ->assertOk()
            ->json('items');
        $this->assertTrue(collect($districts)->contains(fn (array $item) => $item['text'] === 'Erzene'));
    }

    public function test_currencies_fall_back_to_try_when_the_catalogue_has_no_code(): void
    {
        Http::fake([
            'https://portal.test/api/v1/integrations/portal/site/*' => fn ($request) => \Tests\Support\ReonixMirror::serve($request),
            'https://portal.test/api/v1/integrations/portal/catalogue/portfolios*' => Http::response(['data' => [[
                'id' => 1,
                'title' => 'Adsiz',
                'price' => 10,
                'currency' => '',
                'type' => 'sale',
                'property_type' => 'Konut',
                'address' => 'İzmir / Konak',
            ]]]),
        ]);

        $items = $this->getJson('/api/v1/lookups/Currencies?locale=tr')->assertOk()->json('items');
        $this->assertTrue(collect($items)->contains(fn (array $item) => $item['text'] === 'TRY' && $item['id'] === '1'));

        $districts = $this->getJson('/api/v1/lookups/Districts?locale=tr&countyIds=1')->assertOk()->json('items');
        $this->assertSame([['id' => '', 'text' => 'Seçiniz']], $districts);
    }

    public function test_province_reads_the_first_place_token(): void
    {
        $this->assertSame('35', CatalogueListingFilters::province(['city' => 'İzmir , Konak', 'plate_code' => '', 'city_id' => null])['plate']);
        $this->assertSame('İzmir', CatalogueListingFilters::province(['city' => 'İzmir , Konak'])['name']);
        $this->assertSame('34', CatalogueListingFilters::province(['city' => 'İSTANBUL, Kadıköy'])['plate']);
        $this->assertSame('6', CatalogueListingFilters::province(['city' => 'Ankara'])['plate']);
        $this->assertSame('35', CatalogueListingFilters::province(['city' => 'izmir/Bornova'])['plate']);
        $this->assertSame('6', CatalogueListingFilters::province(['city' => 'ANKARA , Çankaya'])['plate']);
        $this->assertSame('', CatalogueListingFilters::province(['city' => ''])['plate']);
        $this->assertSame('', CatalogueListingFilters::province(['city' => 'Atlantis , Merkez'])['plate']);
        $this->assertSame('34', CatalogueListingFilters::province(['city' => 'İzmir , Konak', 'plate_code' => '34'])['plate']);
        $this->assertSame('6', CatalogueListingFilters::province(['city' => '', 'city_id' => '6'])['plate']);
        $this->assertSame('35', CatalogueListingFilters::province(['address_detail' => 'İzmir / Konak / Alsancak'])['plate']);
        $this->assertSame('bir', CatalogueListingFilters::keyword([
            'FilterDTO.Keyword' => 'bir',
            'FilterDTO.keyword' => 'dto',
            'SearchText' => 'iki',
            'keyword' => 'uc',
            'q' => 'dort',
        ]));
        $this->assertSame('dto', CatalogueListingFilters::keyword(['FilterDTO.keyword' => 'dto', 'SearchText' => 'iki']));
        $this->assertSame('iki', CatalogueListingFilters::keyword(['searchText' => 'iki', 'keyword' => 'uc', 'q' => 'dort']));
        $this->assertSame('uc', CatalogueListingFilters::keyword(['Keyword' => 'uc', 'q' => 'dort']));
        $this->assertSame('dort', CatalogueListingFilters::keyword(['q' => 'dort']));
    }

    public function test_combined_city_and_keyword_aliases_narrow_the_catalogue(): void
    {
        foreach (['9001' => 'Konak', '2048' => 'Bornova'] as $id => $label) {
            $county = LookupItem::query()->create([
                'group' => 'counties',
                'external_id' => $id,
                'parent_external_id' => '35',
                'position' => 1,
            ]);
            LookupItemTranslation::query()->create([
                'lookup_item_id' => $county->id,
                'locale' => 'tr',
                'label' => $label,
            ]);
        }

        Http::fake([
            'https://portal.test/api/v1/integrations/portal/site/*' => fn ($request) => \Tests\Support\ReonixMirror::serve($request),
            'https://portal.test/api/v1/integrations/portal/catalogue/portfolios*' => Http::response(['data' => [
                ['id' => 11, 'title' => 'Sahil', 'city' => 'İzmir , Konak', 'plate_code' => '', 'city_id' => null, 'district' => ''],
                ['id' => 22, 'title' => 'Moda', 'city' => 'İSTANBUL, Kadıköy', 'plate_code' => '', 'city_id' => null],
                ['id' => 33, 'title' => 'Cankaya konut', 'city' => 'ANKARA , Çankaya', 'plate_code' => '', 'city_id' => null],
                ['id' => 44, 'title' => 'Deniz manzara', 'city' => '', 'address_detail' => 'Konak kıyı', 'property_type' => 'Villa', 'category' => 'Konut'],
                ['id' => 55, 'title' => 'Plaka', 'city' => 'İzmir , Konak', 'plate_code' => '34', 'city_id' => null],
                ['id' => 77, 'title' => 'Acik ilce', 'city' => 'İzmir , Konak', 'district' => 'Bornova'],
                ['id' => 88, 'title' => 'Numara', 'city' => 'İzmir'],
            ]]),
        ]);

        $ids = function (string $query): array {
            $response = $this->getJson('/api/v1/corporate?locale=tr&path=/tr/portfoy'.$query)->assertOk();

            return collect($response->json('data.items'))->pluck('externalId')->all();
        };

        $this->assertSame([11, 77, 88], $ids('&FilterDTO.CityId=35'));
        $this->assertSame([22, 55], $ids('&FilterDTO.CityId=34'));
        $this->assertSame([33], $ids('&FilterDTO.CityId=6'));
        $this->assertSame([11, 55], $ids('&FilterDTO.CountyIds=9001'));
        $this->assertSame([77], $ids('&FilterDTO.CountyIds=2048'));

        $konak = [11, 44, 55, 77];
        foreach (['keyword', 'Keyword', 'FilterDTO.Keyword', 'FilterDTO.keyword', 'q', 'searchText'] as $name) {
            $this->assertSame($konak, $ids('&'.$name.'=konak'), $name);
        }

        $matched = $this->getJson('/api/v1/corporate?locale=tr&path=/tr/portfoy&keyword=konak')->assertOk();
        $matched->assertJsonPath('data.filteredEmpty', false);
        $this->assertSame('konak', $matched->json('data.filter.values')['FilterDTO.Keyword'] ?? null);
        $this->assertSame('&FilterDTO.Keyword=konak', $matched->json('data.pagination.searchQuery'));

        $this->assertSame([44], $ids('&keyword=konak%20villa'));
        $this->assertSame([88], $ids('&keyword=88'));
        $this->assertSame([], $ids('&keyword=8'));

        $empty = $this->getJson('/api/v1/corporate?locale=tr&path=/tr/portfoy&q=yokboylekelime')->assertOk();
        $empty->assertJsonPath('data.pagination.total', 0)
            ->assertJsonPath('data.filteredEmpty', true);
        $this->assertSame('yokboylekelime', $empty->json('data.filter.values')['FilterDTO.Keyword'] ?? null);
        $this->assertSame('&FilterDTO.Keyword=yokboylekelime', $empty->json('data.pagination.searchQuery'));
    }
}
