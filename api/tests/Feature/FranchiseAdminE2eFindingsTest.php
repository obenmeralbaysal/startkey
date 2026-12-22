<?php

namespace Tests\Feature;

use App\Models\LookupItem;
use App\Support\ApplicationPhone;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Http;
use Tests\TestCase;

class FranchiseAdminE2eFindingsTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        config(['reonix.base_url' => 'http://reonix.test', 'reonix.portal_key' => 'test-key']);
        $city = LookupItem::query()->create(['group' => 'cities', 'external_id' => '35', 'position' => 1]);
        $city->translations()->create(['locale' => 'tr', 'label' => 'İzmir']);
    }

    public function test_phone_rule_accepts_callable_numbers_and_rejects_short_ones(): void
    {
        foreach (['0532 123 45 67', '5321234567', '+90 532 123 45 67', '0212 345 67 89', '+49 30 12345678'] as $good) {
            $this->assertTrue(ApplicationPhone::isValid($good), $good);
        }
        foreach (['123', '+90123', '12345', 'abc', '1234567890'] as $bad) {
            $this->assertFalse(ApplicationPhone::isValid($bad), $bad);
        }
    }

    public function test_consultant_application_rejects_an_invalid_phone_in_turkish(): void
    {
        Http::fake(['http://reonix.test/*' => Http::response(['data' => ['id' => 1]], 201)]);

        $this->postJson('/api/v1/consultant-applications', [
            'first_name' => 'Ada',
            'last_name' => 'Yilmaz',
            'email' => 'ada@example.com',
            'phone' => '123',
            'city_id' => 35,
            'position' => 2,
            'locale' => 'tr',
        ])
            ->assertStatus(422)
            ->assertJsonValidationErrors(['phone'])
            ->assertJsonPath('errors.phone.0', ApplicationPhone::MESSAGE);

        Http::assertNothingSent();
    }

    public function test_franchise_application_rejects_an_invalid_phone_in_turkish(): void
    {
        Http::fake(['http://reonix.test/*' => Http::response(['data' => ['id' => 1]], 201)]);

        $this->postJson('/api/v1/franchise/applications', [
            'first_name' => 'Ada',
            'last_name' => 'Yilmaz',
            'email' => 'ada@example.com',
            'phone' => '123',
            'city_id' => 35,
            'county_id' => 1,
            'locale' => 'tr',
        ])
            ->assertStatus(422)
            ->assertJsonValidationErrors(['phone'])
            ->assertJsonPath('errors.phone.0', ApplicationPhone::MESSAGE);

        Http::assertNothingSent();
    }

    public function test_multiple_validation_errors_do_not_leak_the_english_suffix(): void
    {
        $long = str_repeat('a', 350);
        $response = $this->postJson('/api/v1/consultant-applications', [
            'first_name' => $long,
            'last_name' => $long,
            'email' => 'ada@example.com',
            'phone' => '05321234567',
            'city_id' => 35,
            'position' => 2,
            'locale' => 'tr',
        ])->assertStatus(422);

        $message = (string) $response->json('message');
        $this->assertStringNotContainsString('more error', $message);
        $this->assertStringContainsString('hata daha', $message);
    }

    public function test_franchise_admin_can_preview_and_send_bulk_notifications(): void
    {
        $cookie = $this->login('franchise_admin');
        Http::fake(['http://reonix.test/*' => Http::response(['data' => ['count' => 3]], 200)]);

        foreach (['bulk-notifications/preview', 'bulk-notifications'] as $path) {
            $this->withCredentials()
                ->withUnencryptedCookie($cookie->getName(), $cookie->getValue())
                ->postJson('/api/v1/portal/office/'.$path, ['audience' => 'all'])
                ->assertOk();
        }
    }

    public function test_franchise_staff_still_cannot_send_bulk_notifications(): void
    {
        $cookie = $this->login('franchise_staff');
        Http::fake();

        $this->withCredentials()
            ->withUnencryptedCookie($cookie->getName(), $cookie->getValue())
            ->postJson('/api/v1/portal/office/bulk-notifications/preview', ['audience' => 'all'])
            ->assertForbidden();
    }

    private function login(string $role): \Symfony\Component\HttpFoundation\Cookie
    {
        Http::fake([
            'http://reonix.test/api/v1/integrations/portal/session' => Http::response([
                'data' => [
                    'token' => 'secret-token',
                    'user' => [
                        'id' => 4,
                        'first_name' => 'Ada',
                        'is_admin' => false,
                        'offices' => [],
                        'context' => 'network',
                        'role' => $role,
                    ],
                ],
            ]),
        ]);

        $login = $this->postJson('/api/v1/portal/session', [
            'email' => 'ada@example.com',
            'password' => 'secret',
        ])->assertOk();
        $cookie = $login->getCookie('startkey_portal', false);
        $this->assertNotNull($cookie);

        return $cookie;
    }
}
