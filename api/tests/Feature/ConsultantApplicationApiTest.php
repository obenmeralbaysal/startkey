<?php

namespace Tests\Feature;

use App\Models\ConsultantApplication;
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
            'http://reonix.test/*' => function () use (&$remoteId) {
                $remoteId++;

                return Http::response(['data' => ['id' => $remoteId]], 201);
            },
        ]);

        $this->postJson('/api/v1/consultant-applications', $this->payload())
            ->assertCreated();

        $this->assertNull(ConsultantApplication::query()->first()->office_id);
        Http::assertSent(fn ($request) => str_contains($request->url(), '/consultant-applications')
            && $request['office_id'] === null
            && $request['position'] === 2);

        $this->postJson('/api/v1/consultant-applications', $this->payload(['office_id' => 9, 'email' => 'ada2@example.com']))
            ->assertCreated();

        $this->assertSame(9, ConsultantApplication::query()->where('email', 'ada2@example.com')->value('office_id'));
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
            'http://reonix.test/*' => Http::response(['error' => 'duplicate_email'], 422),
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
            ->assertJsonPath('data.officeOptional', 'Auswählen (optional)');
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
