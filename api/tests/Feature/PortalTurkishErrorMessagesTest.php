<?php

namespace Tests\Feature;

use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Http;
use Symfony\Component\HttpFoundation\Cookie;
use Tests\TestCase;

class PortalTurkishErrorMessagesTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        // Production runs with APP_LOCALE=en; messages must stay Turkish anyway.
        app()->setLocale('en');
        config(['app.locale' => 'en', 'reonix.base_url' => 'http://reonix.test', 'reonix.portal_key' => 'test-key']);
    }

    private function login(): Cookie
    {
        Http::fake([
            'http://reonix.test/api/v1/integrations/portal/session' => Http::response([
                'data' => ['token' => 'secret-token', 'user' => ['id' => 1, 'first_name' => 'Ada', 'is_admin' => true]],
            ], 200),
            'http://reonix.test/api/v1/integrations/portal/*' => Http::response(['data' => []], 200),
        ]);
        $cookie = $this->postJson('/api/v1/portal/session', [
            'email' => 'ada@example.com',
            'password' => 'secret',
        ])->assertOk()->getCookie('startkey_portal', false);
        $this->assertNotNull($cookie);

        return $cookie;
    }

    private function callAs(Cookie $cookie): static
    {
        return $this->withCredentials()->withUnencryptedCookie($cookie->getName(), $cookie->getValue());
    }

    public function test_requests_without_a_session_get_a_turkish_401(): void
    {
        Http::fake();
        foreach ([
            $this->getJson('/api/v1/portal/desk/portfolios/import-reviews'),
            $this->getJson('/api/v1/portal/session'),
            $this->postJson('/api/v1/portal/desk/portfolios/8/import-review'),
            $this->postJson('/api/v1/portal/desk/portfolios/import-review-batch', ['ids' => [8]]),
        ] as $response) {
            $response->assertUnauthorized()
                ->assertJsonPath('message', 'Oturum bulunamadı. Lütfen yeniden giriş yapın.');
        }
    }

    public function test_batch_validation_errors_are_turkish(): void
    {
        $desk = $this->callAs($this->login());

        $desk->postJson('/api/v1/portal/desk/portfolios/import-review-batch', [])
            ->assertStatus(422)
            ->assertJsonPath('message', 'Kayıtlar alanı zorunludur.')
            ->assertJsonPath('errors.ids.0', 'Kayıtlar alanı zorunludur.');

        $desk->postJson('/api/v1/portal/desk/portfolios/import-review-batch', ['ids' => []])
            ->assertStatus(422)
            ->assertJsonPath('message', 'Kayıtlar alanı zorunludur.');

        $desk->postJson('/api/v1/portal/desk/portfolios/import-review-batch', ['ids' => ['abc']])
            ->assertStatus(422)
            ->assertJsonPath('errors', fn ($errors) => isset($errors['ids.0']));

        $desk->postJson('/api/v1/portal/desk/portfolios/import-review-batch', ['ids' => range(1, 201)])
            ->assertStatus(422)
            ->assertJsonPath('message', 'Kayıtlar en fazla 200 olabilir.');

        $desk->postJson('/api/v1/portal/desk/portfolios/import-review-batch', ['ids' => [8], 'dry_run' => 'belki'])
            ->assertStatus(422)
            ->assertJsonPath('message', 'Kuru çalışma doğru ya da yanlış olmalıdır.');

        $desk->postJson('/api/v1/portal/desk/portfolios/catalogue-batch', ['ids' => [8], 'action' => 'delete'])
            ->assertStatus(422)
            ->assertJsonPath('message', 'Seçilen İşlem geçersiz.');

        $desk->postJson('/api/v1/portal/desk/portfolios/catalogue-batch', ['ids' => [8]])
            ->assertStatus(422)
            ->assertJsonPath('message', 'İşlem alanı zorunludur.');
    }

    public function test_unknown_portal_routes_get_a_turkish_404(): void
    {
        $this->getJson('/api/v1/portal/desk/portfolios/olmayan-adres')
            ->assertNotFound()
            ->assertJsonPath('message', 'İstenen adres bulunamadı.');
        $this->postJson('/api/v1/portal/desk/portfolios/8/import-review/fazla')
            ->assertNotFound()
            ->assertJsonPath('message', 'İstenen adres bulunamadı.');
    }
}
