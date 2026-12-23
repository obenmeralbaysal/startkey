<?php

namespace Tests\Feature;

use App\Services\ReonixContent;
use Illuminate\Support\Facades\Http;
use Tests\TestCase;

class PublicParityTest extends TestCase
{
    protected function setUp(): void
    {
        parent::setUp();
        config(['reonix.base_url' => 'https://portal.test', 'reonix.portal_key' => 'test-key']);
    }

    private function fakeCatalogue(): void
    {
        Http::fake([
            'https://portal.test/api/v1/integrations/portal/catalogue/offices/174' => Http::response(['data' => [
                'office' => ['id' => 174, 'name' => 'A Plus', 'slug' => 'a-plus', 'phone' => '2325033500', 'address' => 'İzmir / Konak'],
                'consultants' => [
                    ['id' => 1, 'name' => 'Ali Hökenek', 'role' => 'owner', 'title' => 'Broker/Owner', 'phone' => '5062606414', 'office_id' => 174],
                    ['id' => 2, 'name' => 'Bahar Şeviktürk', 'role' => 'office_manager', 'title' => 'Ofis Direktörü', 'phone' => '5352329378', 'office_id' => 174],
                    ['id' => 3, 'name' => 'Adile Demirdelen', 'role' => 'agent', 'title' => '', 'phone' => '5077627894', 'office_id' => 174],
                    ['id' => 4, 'name' => 'Aykut Karaca', 'role' => 'agent', 'title' => 'Saha Brokerı', 'phone' => '', 'office_id' => 174],
                    ['id' => 5, 'name' => 'Begüm Alp', 'role' => 'agent', 'title' => 'Ofis Asistanı', 'phone' => '', 'office_id' => 174],
                    ['type' => 'office', 'id' => 'office-174', 'office_id' => 174, 'name' => 'A Plus Gayrimenkul', 'phone' => '2325033500'],
                ],
                'portfolios' => [],
            ]]),
            'https://portal.test/api/v1/integrations/portal/catalogue/offices/175' => Http::response(['data' => [
                'office' => ['id' => 175, 'name' => 'A Plus 2', 'slug' => 'a-plus-2', 'phone' => '', 'address' => 'İzmir'],
                'consultants' => [],
                'portfolios' => [],
            ]]),
            'https://portal.test/api/v1/integrations/portal/catalogue/offices/190' => Http::response(['data' => [
                'office' => ['id' => 190, 'name' => 'Eliza Real Estate', 'slug' => 'eliza-real-estate', 'phone' => '', 'address' => 'Ankara'],
                'consultants' => [],
                'portfolios' => [],
            ]]),
            'https://portal.test/api/v1/integrations/portal/catalogue/offices*' => Http::response(['data' => [
                ['id' => 174, 'name' => 'A Plus', 'slug' => 'a-plus', 'phone' => '', 'address' => 'İzmir / Konak', 'city' => 'İzmir', 'district' => 'Konak'],
                ['id' => 175, 'name' => 'A Plus 2', 'slug' => 'a-plus-2', 'phone' => '', 'address' => 'İzmir / Karşıyaka', 'city' => 'İzmir', 'district' => 'Karşıyaka'],
                ['id' => 185, 'name' => 'Baytu Realty', 'slug' => 'baytu-realty', 'phone' => '', 'address' => 'London', 'city' => 'London', 'district' => ''],
                ['id' => 190, 'name' => 'Eliza Real Estate', 'slug' => 'eliza-real-estate', 'phone' => '', 'address' => 'Ankara / Çankaya', 'city' => 'Ankara', 'district' => 'Çankaya'],
            ]]),
            'https://portal.test/api/v1/integrations/portal/catalogue/consultants*' => Http::response(['data' => [
                ['type' => 'consultant', 'id' => 11, 'name' => 'Ayşe Yılmaz', 'role' => 'agent', 'office_id' => 174, 'office_name' => 'A Plus', 'city' => 'İzmir', 'district' => 'Konak'],
                ['type' => 'consultant', 'id' => 12, 'name' => 'Mehmet Yılmaz', 'role' => 'agent', 'office_id' => 175, 'office_name' => 'A Plus 2', 'city' => 'İzmir', 'district' => 'Karşıyaka'],
                ['type' => 'consultant', 'id' => 13, 'name' => 'Ayşe Kaya', 'role' => 'agent', 'office_id' => 190, 'office_name' => 'Eliza Real Estate', 'city' => 'Ankara', 'district' => 'Çankaya'],
            ], 'offices' => [['id' => '174', 'name' => 'A Plus'], ['id' => '175', 'name' => 'A Plus 2'], ['id' => '190', 'name' => 'Eliza Real Estate']]]),
        ]);
    }

    public function test_office_list_filters_by_name_country_city_and_district(): void
    {
        $this->fakeCatalogue();
        $names = fn ($query) => array_column($this->getJson('/api/v1/corporate?locale=tr&path=/tr/ofisler'.$query)->assertOk()->json('data.items'), 'name');

        $this->assertEqualsCanonicalizing(['A Plus', 'A Plus 2'], $names('&SearchText=plus'));
        $this->assertSame(['Baytu Realty'], $names('&FilterDTO.CountryId=220'));
        $this->assertCount(3, $names('&FilterDTO.CountryId=212'));
        $this->assertEqualsCanonicalizing(['A Plus', 'A Plus 2'], $names('&il=%C4%B0zmir'));
        $this->assertSame(['A Plus'], $names('&il=%C4%B0zmir&ilce=Konak'));

        $payload = $this->getJson('/api/v1/corporate?locale=tr&path=/tr/ofisler&SearchText=plus&FilterDTO.CountryId=212')->json('data');
        $this->assertSame('plus', $payload['filter']['values']['SearchText']);
        $this->assertStringContainsString('SearchText=plus', $payload['pagination']['searchQuery']);
        $this->assertCount(3, $payload['filter']['countries']);
    }

    public function test_consultant_list_filters_by_first_last_name_office_and_city(): void
    {
        $this->fakeCatalogue();
        $names = fn ($query) => array_column($this->getJson('/api/v1/corporate?locale=tr&path=/tr/danismanlar'.$query)->assertOk()->json('data.items'), 'name');

        $this->assertEqualsCanonicalizing(['Ayşe Yılmaz', 'Ayşe Kaya'], $names('&FilterDTO.Firstname=ay%C5%9Fe'));
        $this->assertEqualsCanonicalizing(['Ayşe Yılmaz', 'Mehmet Yılmaz'], $names('&FilterDTO.Lastname=y%C4%B1lmaz'));
        $this->assertSame(['Ayşe Yılmaz'], $names('&FilterDTO.Firstname=ay%C5%9Fe&FilterDTO.Lastname=y%C4%B1lmaz'));
        $this->assertSame(['Mehmet Yılmaz'], $names('&FilterDTO.OfficeId=175'));
        $this->assertSame(['Ayşe Kaya'], $names('&FilterDTO.CityId=6'));
    }

    public function test_short_office_slugs_resolve_to_the_office_detail(): void
    {
        $this->fakeCatalogue();
        foreach (['/tr/aplus', '/tr/a-plus', '/en/aplus'] as $path) {
            $locale = substr($path, 1, 2);
            $this->getJson('/api/v1/corporate?locale='.$locale.'&path='.$path)
                ->assertOk()
                ->assertJsonPath('data.kind', 'office-detail')
                ->assertJsonPath('data.externalId', 174);
        }
        $this->getJson('/api/v1/corporate?locale=tr&path=/tr/aplus2')
            ->assertOk()
            ->assertJsonPath('data.externalId', 175);
        $this->getJson('/api/v1/corporate?locale=tr&path=/tr/eliza')
            ->assertOk()
            ->assertJsonPath('data.externalId', 190);
        $this->getJson('/api/v1/corporate?locale=tr&path=/tr/boyle-bir-ofis-yok')->assertNotFound();
        $this->getJson('/api/v1/corporate?locale=tr&path=/tr/ofisler/174/a-plus')
            ->assertOk()
            ->assertJsonPath('data.externalId', 174);
    }

    public function test_office_team_is_grouped_by_title_like_the_reference(): void
    {
        $this->fakeCatalogue();
        $groups = $this->getJson('/api/v1/corporate?locale=tr&path=/tr/ofisler/174/a-plus')->assertOk()->json('data.teamGroups');
        $this->assertSame(['BROKER/OWNER', 'YÖNETİM', 'PROFESYONELLER', 'KOORDİNASYON'], array_column($groups, 'heading'));
        $this->assertSame(['Ali Hökenek'], array_column($groups[0]['members'], 'name'));
        $this->assertSame(['Bahar Şeviktürk'], array_column($groups[1]['members'], 'name'));
        $this->assertEqualsCanonicalizing(['A Plus Gayrimenkul', 'Adile Demirdelen', 'Aykut Karaca'], array_column($groups[2]['members'], 'name'));
        $this->assertSame(['Begüm Alp'], array_column($groups[3]['members'], 'name'));
        $this->assertSame('+90 (506) 260-6414', $groups[0]['members'][0]['phoneLabel']);
        $this->assertSame('5062606414', $groups[0]['members'][0]['phoneHref'] === '' ? '' : preg_replace('/\D+/', '', $groups[0]['members'][0]['phoneHref']));
    }

    public function test_dates_are_padded_to_dd_mm_yyyy(): void
    {
        $this->assertSame('03.12.2026', ReonixContent::paddedDateLabel('3.12.2026'));
        $this->assertSame('19.06.2023', ReonixContent::paddedDateLabel('19.6.2023'));
        $this->assertSame('18.12.2026', ReonixContent::paddedDateLabel('18.12.2026'));
        $this->assertSame('Aralık 2026', ReonixContent::paddedDateLabel('Aralık 2026'));
    }
}
