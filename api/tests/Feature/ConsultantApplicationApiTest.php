<?php

namespace Tests\Feature;

use App\Models\LookupItem;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Http;
use Tests\TestCase;

class ConsultantApplicationApiTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        config(['reonix.base_url' => 'http://reonix.test', 'reonix.portal_key' => 'test-key']);
        $city = LookupItem::query()->create(['group' => 'cities', 'external_id' => '35', 'position' => 1]);
        $city->translations()->create(['locale' => 'tr', 'label' => 'İzmir']);
    }

    public function test_office_is_optional_and_a_chosen_office_is_forwarded(): void
    {
        $remoteId = 3;
        Http::fake([
            'http://reonix.test/*' => function ($request) use (&$remoteId) {
                if (str_contains($request->url(), '/site/lookups')) {
                    return \Tests\Support\ReonixMirror::serve($request);
                }
                $remoteId++;

                return Http::response(['data' => ['id' => $remoteId]], 201);
            },
        ]);

        $this->postJson('/api/v1/consultant-applications', $this->payload())
            ->assertCreated();

        $this->assertDatabaseCount('consultant_applications', 0);
        Http::assertSent(fn ($request) => str_contains($request->url(), '/consultant-applications')
            && $request['office_id'] === null
            && $request['position'] === 2);

        $this->postJson('/api/v1/consultant-applications', $this->payload(['office_id' => 9, 'email' => 'ada2@example.com']))
            ->assertCreated();

        $this->assertDatabaseCount('consultant_applications', 0);
        Http::assertSent(fn ($request) => str_contains($request->url(), '/consultant-applications')
            && $request['email'] === 'ada2@example.com'
            && $request['office_id'] === 9);
    }

    public function test_office_is_not_required_by_validation_and_an_invalid_position_is(): void
    {
        $this->postJson('/api/v1/consultant-applications', $this->payload(['position' => 3]))
            ->assertStatus(422)
            ->assertJsonValidationErrors(['position'])
            ->assertJsonMissingValidationErrors(['office_id']);
    }

    public function test_consultant_duplicate_email_uses_the_server_message(): void
    {
        Http::fake([
            'http://reonix.test/*' => function ($request) {
                if (str_contains($request->url(), '/site/lookups')) {
                    return \Tests\Support\ReonixMirror::serve($request);
                }

                return Http::response(['error' => 'duplicate_email'], 422);
            },
        ]);

        $this->postJson('/api/v1/consultant-applications', $this->payload())
            ->assertStatus(422)
            ->assertJsonPath('code', 'duplicate_email')
            ->assertJsonPath('message', 'Bu e-posta adresiyle daha önce başvuru yapılmış.')
            ->assertJsonPath('errors.email.0', 'Bu e-posta adresiyle daha önce başvuru yapılmış.');
    }

    public function test_the_consultant_form_copy_does_not_require_an_office(): void
    {
        $page = $this->getJson('/api/v1/corporate?locale=tr&path=/tr/danisman-basvuru')
            ->assertOk()
            ->assertJsonPath('data.officeOptional', 'Seçiniz (isteğe bağlı)');

        $this->assertArrayNotHasKey('OfficeId', $page->json('data.required'));

        $this->getJson('/api/v1/corporate?locale=en&path=/en/consultant-form')
            ->assertOk()
            ->assertJsonPath('data.officeOptional', 'Select (optional)');

        $this->getJson('/api/v1/corporate?locale=de&path=/de/consultant-form')
            ->assertOk()
            ->assertJsonPath('data.officeOptional', 'Auswählen (optional)')
            ->assertJsonPath('data.nationwide', 'Ganz Türkei');

        $this->getJson('/api/v1/corporate?locale=tr&path=/tr/danisman-basvuru')
            ->assertOk()
            ->assertJsonPath('data.nationwide', 'Tüm Türkiye');

        $this->getJson('/api/v1/corporate?locale=en&path=/en/consultant-form')
            ->assertOk()
            ->assertJsonPath('data.nationwide', 'All of Turkey');
    }

    public function test_a_repeated_consultant_email_is_rejected_when_reonix_returns_duplicate_email(): void
    {
        $posts = 0;
        Http::fake([
            'http://reonix.test/*' => function ($request) use (&$posts) {
                if (str_contains($request->url(), '/site/lookups')) {
                    return \Tests\Support\ReonixMirror::serve($request);
                }
                if (! str_contains($request->url(), '/consultant-applications')) {
                    return Http::response(['data' => ['items' => null]]);
                }
                $posts++;
                if ($posts > 1) {
                    return Http::response(['error' => 'duplicate_email'], 422);
                }

                return Http::response(['data' => ['id' => 8]], 201);
            },
        ]);

        $this->postJson('/api/v1/consultant-applications', $this->payload())
            ->assertCreated();

        $this->postJson('/api/v1/consultant-applications', $this->payload(['email' => 'Ada@Example.com']))
            ->assertStatus(422)
            ->assertJsonPath('code', 'duplicate_email')
            ->assertJsonPath('message', 'Bu e-posta adresiyle daha önce başvuru yapılmış.')
            ->assertJsonPath('errors.email.0', 'Bu e-posta adresiyle daha önce başvuru yapılmış.');

        $this->assertDatabaseCount('consultant_applications', 0);
        $this->assertSame(2, $posts);
    }

    public function test_nationwide_true_and_false_are_forwarded(): void
    {
        $remoteId = 10;
        Http::fake([
            'http://reonix.test/*' => function ($request) use (&$remoteId) {
                if (str_contains($request->url(), '/site/lookups')) {
                    return \Tests\Support\ReonixMirror::serve($request);
                }
                $remoteId++;

                return Http::response(['data' => ['id' => $remoteId]], 201);
            },
        ]);

        $this->postJson('/api/v1/consultant-applications', $this->payload(['nationwide' => true]))
            ->assertCreated();

        Http::assertSent(fn ($request) => str_contains($request->url(), '/consultant-applications')
            && $request['nationwide'] === true
            && $request['office_id'] === null);

        $this->postJson('/api/v1/consultant-applications', $this->payload([
            'email' => 'ada2@example.com',
            'office_id' => 9,
            'nationwide' => false,
        ]))->assertCreated();

        Http::assertSent(fn ($request) => str_contains($request->url(), '/consultant-applications')
            && ($request->data()['email'] ?? null) === 'ada2@example.com'
            && ($request->data()['nationwide'] ?? null) === false
            && ($request->data()['office_id'] ?? null) === 9);
    }

    public function test_an_absent_nationwide_flag_is_not_sent(): void
    {
        Http::fake([
            'http://reonix.test/*' => function ($request) {
                if (str_contains($request->url(), '/site/lookups')) {
                    return \Tests\Support\ReonixMirror::serve($request);
                }

                return Http::response(['data' => ['id' => 12]], 201);
            },
        ]);

        $this->postJson('/api/v1/consultant-applications', $this->payload())
            ->assertCreated();

        Http::assertSent(fn ($request) => str_contains($request->url(), '/consultant-applications')
            && ! array_key_exists('nationwide', $request->data()));
    }

    public function test_office_outside_network_is_a_visible_turkish_422(): void
    {
        Http::fake([
            'http://reonix.test/*' => function ($request) {
                if (str_contains($request->url(), '/site/lookups')) {
                    return \Tests\Support\ReonixMirror::serve($request);
                }

                return Http::response(['error' => 'office_outside_network'], 422);
            },
        ]);

        $this->postJson('/api/v1/consultant-applications', $this->payload(['office_id' => 9]))
            ->assertStatus(422)
            ->assertJsonPath('code', 'office_outside_network')
            ->assertJsonPath('message', 'Seçilen ofis başvuruya açık değil.')
            ->assertJsonPath('errors.office_id.0', 'Seçilen ofis başvuruya açık değil.');

        $this->assertDatabaseCount('consultant_applications', 0);
    }

    public function test_the_office_list_drops_rows_marked_closed_and_keeps_rows_without_a_flag(): void
    {
        Http::fake([
            'http://reonix.test/*' => Http::response(['data' => [
                ['id' => 1, 'name' => 'Open'],
                ['id' => 2, 'name' => 'Passive', 'portal_presence' => 'passive'],
                ['id' => 3, 'name' => 'Active', 'portal_presence' => 'active'],
                ['id' => 4, 'name' => 'Off', 'active' => false],
                ['id' => 5, 'name' => 'On', 'active' => true],
            ]]),
        ]);

        $ids = array_column(
            $this->getJson('/api/v1/consultant-applications/offices')->assertOk()->json('data'),
            'id',
        );

        $this->assertSame([1, 3, 5], $ids);
    }

    /**
     * @param  array<string, mixed>  $overrides
     * @return array<string, mixed>
     */
    private function payload(array $overrides = []): array
    {
        return $overrides + [
            'first_name' => 'Ada',
            'last_name' => 'Yilmaz',
            'email' => 'ada@example.com',
            'phone' => '+905550000000',
            'city_id' => 35,
            'position' => 2,
            'locale' => 'tr',
        ];
    }
}
