<?php

namespace Tests\Feature;

use App\Models\FranchiseApplication;
use App\Models\LookupItem;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Http;
use Tests\Support\SeedsFooterFixtures;
use Tests\TestCase;

class FooterApiTest extends TestCase
{
    use RefreshDatabase;
    use SeedsFooterFixtures;

    protected function setUp(): void
    {
        parent::setUp();
        Cache::flush();
        $this->seedFooterFixtures();
    }

    public function test_it_returns_the_franchise_form_page(): void
    {
        $this->getJson('/api/v1/corporate?locale=tr&path=/tr/franchise-basvuru')
            ->assertOk()
            ->assertJsonPath('data.kind', 'franchise')
            ->assertJsonPath('data.formHeading', 'Franchise Başvurusu')
            ->assertJsonPath('data.submitLabel', 'Başvuruyu Gönder')
            ->assertJsonPath('data.countyBindUrl', '/tr/Lookup/Counties')
            ->assertJsonPath('data.alternates.en', '/en/franchise-form');
    }

    public function test_it_resolves_english_and_german_franchise_aliases(): void
    {
        $this->getJson('/api/v1/corporate?locale=en&path=/en/franchise-basvuru')
            ->assertOk()
            ->assertJsonPath('data.kind', 'franchise')
            ->assertJsonPath('data.formHeading', 'Franchise Application');

        $this->getJson('/api/v1/corporate?locale=de&path=/de/franchise-basvuru')
            ->assertOk()
            ->assertJsonPath('data.kind', 'franchise')
            ->assertJsonPath('data.formHeading', 'Franchise-Antrag');
    }

    public function test_it_returns_turkish_kvkk_and_not_english(): void
    {
        $this->getJson('/api/v1/corporate?locale=tr&path=/tr/sayfa/kvkk')
            ->assertOk()
            ->assertJsonPath('data.kind', 'cms-page')
            ->assertJsonPath('data.key', 'kvkk')
            ->assertJsonPath('data.heading', 'KVKK');

        $this->getJson('/api/v1/corporate?locale=en&path=/en/page/kvkk')
            ->assertNotFound();
    }

    public function test_it_returns_terms_in_three_languages_and_the_sayfa_alias(): void
    {
        $this->getJson('/api/v1/corporate?locale=tr&path=/tr/sayfa/hizmet-sozlesmesi')
            ->assertOk()
            ->assertJsonPath('data.kind', 'cms-page')
            ->assertJsonPath('data.key', 'terms')
            ->assertJsonPath('data.heading', 'Hizmet Sözleşmesi');

        $this->getJson('/api/v1/corporate?locale=en&path=/en/page/hizmet-sozlesmesi')
            ->assertOk()
            ->assertJsonPath('data.heading', 'Terms Of Service');

        $this->getJson('/api/v1/corporate?locale=en&path=/en/sayfa/hizmet-sozlesmesi')
            ->assertOk()
            ->assertJsonPath('data.heading', 'Terms Of Service');

        $this->getJson('/api/v1/corporate?locale=de&path=/de/page/hizmet-sozlesmesi')
            ->assertOk()
            ->assertJsonPath('data.heading', 'Dienstleistungs');
    }

    public function test_language_switch_from_kvkk_falls_back_to_the_homepage(): void
    {
        $this->getJson('/api/v1/corporate/alternate?locale=en&path=/tr/sayfa/kvkk')
            ->assertOk()
            ->assertJsonPath('data.urlPath', '/en');
    }

    public function test_it_stores_a_franchise_application(): void
    {
        $this->fakeReonix();
        $this->postJson('/api/v1/franchise/applications', [
            'first_name' => 'Ayşe',
            'last_name' => 'Yılmaz',
            'email' => 'ayse@example.com',
            'phone' => '+90 232 330 5330',
            'city_id' => 35,
            'county_id' => 1,
            'notes' => 'Deneyim',
            'locale' => 'tr',
        ])
            ->assertCreated()
            ->assertJsonPath('data.id', 9);

        // Reonix keeps the application; StartKey writes no local copy (#3040).
        $this->assertDatabaseCount('franchise_applications', 0);
        Http::assertSent(fn ($request) => str_contains($request->url(), '/integrations/portal/applications')
            && $request['district'] === 'Konak');
    }

    public function test_franchise_rejects_invalid_input_in_the_requested_locale(): void
    {
        $this->postJson('/api/v1/franchise/applications', [
            'first_name' => '',
            'last_name' => '',
            'email' => 'not-an-email',
            'phone' => '',
            'city_id' => '',
            'county_id' => '',
            'locale' => 'tr',
        ])
            ->assertStatus(422)
            ->assertJsonValidationErrors(['first_name', 'last_name', 'email', 'phone', 'city_id', 'county_id'])
            ->assertJsonPath('errors.first_name.0', 'Ad alanı zorunludur.');
    }

    public function test_franchise_throttles_repeated_submissions_from_the_same_client(): void
    {
        $this->fakeReonix();
        for ($i = 0; $i < 5; $i++) {
            $this->postJson('/api/v1/franchise/applications', [
                'first_name' => 'Ayşe',
                'last_name' => 'Yılmaz',
                'email' => "user{$i}@example.com",
                'phone' => '+90 232 330 5330',
                'city_id' => 35,
                'county_id' => 1,
                'locale' => 'tr',
            ])->assertCreated();
        }

        $this->postJson('/api/v1/franchise/applications', [
            'first_name' => 'Ayşe',
            'last_name' => 'Yılmaz',
            'email' => 'user5@example.com',
            'phone' => '+90 232 330 5330',
            'city_id' => 35,
            'county_id' => 1,
            'locale' => 'tr',
        ])->assertStatus(429);

        $this->assertSame(0, FranchiseApplication::query()->count());
        Http::assertSentCount(6); // five applications plus one cached lookup read
    }

    public function test_franchise_duplicate_email_from_reonix_is_a_turkish_422(): void
    {
        $this->seedFranchiseLookups();
        Http::fake([
            'http://reonix.test/*' => function ($request) {
                if (str_contains($request->url(), '/site/lookups')) {
                    return \Tests\Support\ReonixMirror::serve($request);
                }

                return Http::response(['error' => 'duplicate_email'], 422);
            },
        ]);

        $this->postJson('/api/v1/franchise/applications', $this->franchisePayload('ada@example.com'))
            ->assertStatus(422)
            ->assertJsonPath('code', 'duplicate_email')
            ->assertJsonPath('message', 'Bu e-posta adresiyle daha önce başvuru yapılmış.')
            ->assertJsonPath('errors.email.0', 'Bu e-posta adresiyle daha önce başvuru yapılmış.');

        $this->assertDatabaseCount('franchise_applications', 0);
    }

    public function test_franchise_unknown_reonix_error_falls_back_to_the_generic_message(): void
    {
        $this->seedFranchiseLookups();
        Http::fake([
            'http://reonix.test/*' => function ($request) {
                if (str_contains($request->url(), '/site/lookups')) {
                    return \Tests\Support\ReonixMirror::serve($request);
                }

                return Http::response(['error' => 'not_a_known_code'], 422);
            },
        ]);

        $this->postJson('/api/v1/franchise/applications', $this->franchisePayload('ada@example.com'))
            ->assertStatus(422)
            ->assertJsonPath('message', 'İşlem şu anda tamamlanamadı. Lütfen yeniden deneyin.')
            ->assertJsonPath('code', 'not_a_known_code');
    }

    public function test_a_repeated_franchise_email_is_rejected_when_reonix_returns_duplicate_email(): void
    {
        $this->seedFranchiseLookups();
        $posts = 0;
        Http::fake([
            'http://reonix.test/*' => function ($request) use (&$posts) {
                if (str_contains($request->url(), '/integrations/portal/site/')) {
                    return \Tests\Support\ReonixMirror::serve($request);
                }
                $posts++;
                if ($posts > 1) {
                    return Http::response(['error' => 'duplicate_email'], 422);
                }

                return Http::response(['data' => ['id' => 9]], 201);
            },
        ]);

        $this->postJson('/api/v1/franchise/applications', $this->franchisePayload('ada@example.com'))
            ->assertCreated()
            ->assertJsonPath('data.id', 9);

        $this->postJson('/api/v1/franchise/applications', $this->franchisePayload('Ada@Example.com'))
            ->assertStatus(422)
            ->assertJsonPath('code', 'duplicate_email')
            ->assertJsonPath('message', 'Bu e-posta adresiyle daha önce başvuru yapılmış.');

        $this->assertDatabaseCount('franchise_applications', 0);
        $this->assertSame(2, $posts);
    }

    /**
     * @return array<string, mixed>
     */
    private function franchisePayload(string $email): array
    {
        return [
            'first_name' => 'Ada',
            'last_name' => 'Yilmaz',
            'email' => $email,
            'phone' => '+905550000000',
            'city_id' => 35,
            'county_id' => 1,
            'locale' => 'tr',
        ];
    }

    private function fakeReonix(): void
    {
        $this->seedFranchiseLookups();
        $reonixId = 8;
        Http::fake([
            'http://reonix.test/*' => function ($request) use (&$reonixId) {
                if (str_contains($request->url(), '/integrations/portal/site/')) {
                    return \Tests\Support\ReonixMirror::serve($request);
                }
                $reonixId++;

                return Http::response(['data' => ['id' => $reonixId]], 201);
            },
        ]);
    }

    private function seedFranchiseLookups(): void
    {
        config(['reonix.base_url' => 'http://reonix.test', 'reonix.portal_key' => 'test-key']);
        $city = LookupItem::query()->create(['group' => 'cities', 'external_id' => '35', 'position' => 1]);
        $city->translations()->create(['locale' => 'tr', 'label' => 'İzmir']);
        $county = LookupItem::query()->create(['group' => 'counties', 'external_id' => '1', 'position' => 1]);
        $county->translations()->create(['locale' => 'tr', 'label' => 'Konak']);
    }
}
