<?php

namespace Tests\Feature;

use App\Models\ConsultantComment;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\Support\SeedsOfficesFixtures;
use Tests\TestCase;

class OfficesApiTest extends TestCase
{
    use RefreshDatabase;
    use SeedsOfficesFixtures;

    protected function setUp(): void
    {
        parent::setUp();
        \Illuminate\Support\Facades\Cache::flush();
        $this->seedOfficesFixtures();
    }

    public function test_it_lists_offices_and_resolves_pager_alias(): void
    {
        $this->getJson('/api/v1/corporate?locale=tr&path=/tr/ofisler')
            ->assertOk()
            ->assertJsonPath('data.kind', 'office-list')
            ->assertJsonPath('data.items.0.externalId', 16369)
            ->assertJsonPath('data.items.0.urlPath', '/tr/ofisler/16369/1872')
            ->assertJsonPath('data.foundLabel', '2 Ofis Bulundu')
            ->assertJsonPath('data.alternates.en', '/en/offices');

        $this->getJson('/api/v1/corporate?locale=tr&path=/tr/ofislerimiz&pageIndex=1')
            ->assertOk()
            ->assertJsonPath('data.kind', 'office-list');
    }

    public function test_it_filters_offices_by_name_and_city(): void
    {
        $this->getJson('/api/v1/corporate?locale=tr&path=/tr/ofisler&SearchText=Zeta')
            ->assertOk()
            ->assertJsonPath('data.pagination.total', 1)
            ->assertJsonPath('data.items.0.externalId', 18824);

        $this->getJson('/api/v1/corporate?locale=tr&path=/tr/ofisler&SearchText=zzzz-none')
            ->assertOk()
            ->assertJsonPath('data.hasResults', false);
    }

    public function test_it_resolves_office_short_slug_and_id_prefix(): void
    {
        // Short office slugs lived only in the local copy; office pages resolve by Reonix id.
        $this->getJson('/api/v1/corporate?locale=tr&path=/tr/1872')->assertNotFound();

        $this->getJson('/api/v1/corporate?locale=tr&path=/tr/ofisler/18824/other-slug')
            ->assertOk()
            ->assertJsonPath('data.kind', 'office-detail')
            ->assertJsonPath('data.name', 'Zeta 2');

        $this->getJson('/api/v1/corporate?locale=en&path=/en/1872')->assertNotFound();

        $this->getJson('/api/v1/corporate?locale=en&path=/en/offices/16369/1872')
            ->assertOk()
            ->assertJsonPath('data.kind', 'office-detail')
            ->assertJsonPath('data.externalId', 16369);
    }

    public function test_it_lists_and_filters_consultants(): void
    {
        $this->getJson('/api/v1/corporate?locale=tr&path=/tr/danismanlar')
            ->assertOk()
            ->assertJsonPath('data.kind', 'consultant-list')
            ->assertJsonPath('data.items.0.externalId', 41507)
            ->assertJsonPath('data.foundLabel', '2 Danışman Bulundu');

        $this->getJson('/api/v1/corporate?locale=tr&path=/tr/danisman-liste')
            ->assertOk()
            ->assertJsonPath('data.kind', 'consultant-list');

        $this->getJson('/api/v1/corporate?locale=tr&path=/tr/danismanlar&FilterDTO.Firstname=Arşın')
            ->assertOk()
            ->assertJsonPath('data.pagination.total', 1)
            ->assertJsonPath('data.items.0.externalId', 41507);

        $officeFilter = $this->getJson('/api/v1/corporate?locale=tr&path=/tr/danismanlar&FilterDTO.OfficeId=16369')
            ->assertOk()
            ->assertJsonPath('data.pagination.total', 1)
            ->assertJsonPath('data.items.0.externalId', 32579)
            ->json('data.filter');
        $this->assertSame('16369', $officeFilter['values']['FilterDTO.OfficeId'] ?? null);
        $this->assertSame('1872', $officeFilter['selectedLabels']['FilterDTO.OfficeId'] ?? null);

        $cityFilter = $this->getJson('/api/v1/corporate?locale=tr&path=/tr/danismanlar&FilterDTO.CityId=9')
            ->assertOk()
            ->json('data.filter');
        $this->assertSame('9', $cityFilter['values']['FilterDTO.CityId'] ?? null);
        $this->assertSame('İzmir', $cityFilter['selectedLabels']['FilterDTO.CityId'] ?? null);
    }

    public function test_it_returns_consultant_detail_and_stores_a_comment(): void
    {
        $this->getJson('/api/v1/corporate?locale=tr&path=/tr/danismanlar/41507/other-slug')
            ->assertOk()
            ->assertJsonPath('data.kind', 'consultant-detail')
            ->assertJsonPath('data.name', 'Arşın Yayman')
            ->assertJsonPath('data.officeName', 'Zeta 2')
            ->assertJsonPath('data.ratingLabel', 'Yıldız');

        $form = [
            'first_name' => 'Test',
            'last_name' => 'User',
            'email' => 'test@example.com',
            'phone' => '5551112233',
            'rating' => 5,
            'comment' => 'Merhaba',
            'locale' => 'tr',
        ];

        // Without Reonix nothing is stored locally (#3040).
        $this->postJson('/api/v1/consultants/41507/comments', $form)->assertStatus(503);
        $this->assertSame(0, ConsultantComment::query()->count());
    }

    public function test_a_consultant_comment_is_sent_to_reonix_only(): void
    {
        config(['reonix.base_url' => 'https://portal.test', 'reonix.portal_key' => 'test-key']);
        \Illuminate\Support\Facades\Http::fake([
            'https://portal.test/api/v1/integrations/portal/catalogue/consultants/41507/reviews' => \Illuminate\Support\Facades\Http::response(['data' => ['id' => 5]], 201),
            'https://portal.test/api/v1/integrations/portal/catalogue/consultants/1/reviews' => \Illuminate\Support\Facades\Http::response(['error' => 'not_found'], 404),
        ]);
        $form = [
            'first_name' => 'Test',
            'last_name' => 'User',
            'email' => 'test@example.com',
            'phone' => '5551112233',
            'rating' => 5,
            'comment' => 'Merhaba',
            'locale' => 'tr',
        ];

        $this->postJson('/api/v1/consultants/41507/comments', $form)->assertCreated();
        $this->postJson('/api/v1/consultants/1/comments', $form)->assertNotFound();
        $this->assertSame(0, ConsultantComment::query()->count());
        \Illuminate\Support\Facades\Http::assertSent(fn ($request) => str_ends_with($request->url(), '/consultants/41507/reviews')
            && $request['text'] === 'Merhaba' && $request['rating'] === 5);
    }

    public function test_cities_lookup_is_available(): void
    {
        $this->getJson('/api/v1/lookups/Cities?locale=tr')
            ->assertOk()
            ->assertJsonPath('items.1.id', '9')
            ->assertJsonPath('items.1.text', 'İzmir');
    }
}
