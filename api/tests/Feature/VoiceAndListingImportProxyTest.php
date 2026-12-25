<?php

namespace Tests\Feature;

use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Http;
use Symfony\Component\HttpFoundation\Cookie;
use Tests\TestCase;

class VoiceAndListingImportProxyTest extends TestCase
{
    public function test_voice_recording_is_forwarded_as_a_file(): void
    {
        $cookie = $this->login('owner');
        Http::fake(['http://reonix.test/*' => Http::response(['status' => 'success', 'data' => ['transcript' => 'Satılık daire']])]);

        foreach (['portfolios', 'demands'] as $kind) {
            $this->callWith($cookie)
                ->post("/api/v1/portal/office/{$kind}/voice-draft", [
                    'audio' => UploadedFile::fake()->createWithContent('kayit.m4a', 'ses-verisi')->mimeType('audio/mp4'),
                ], ['Accept' => 'application/json', 'X-Portal-Office' => '7'])
                ->assertOk()
                ->assertJsonPath('data.transcript', 'Satılık daire');

            Http::assertSent(fn ($request) => str_ends_with($request->url(), "/api/v1/{$kind}/voice-draft")
                && $request->isMultipart()
                && str_contains($request->body(), 'name="audio"')
                && str_contains($request->body(), 'ses-verisi')
                && $request->hasHeader('X-Office-Id', '7'));
        }
    }

    public function test_heard_text_reaches_the_screen_when_the_fields_cannot_be_read(): void
    {
        $cookie = $this->login('owner');
        Http::fake(['http://reonix.test/*' => Http::response([
            'status' => 'error', 'message' => 'Alanlar okunamadı.', 'data' => ['transcript' => 'Satılık daire'],
        ], 422)]);

        foreach (['portfolios', 'demands'] as $kind) {
            $this->callWith($cookie)
                ->post("/api/v1/portal/office/{$kind}/voice-draft", [
                    'audio' => UploadedFile::fake()->createWithContent('kayit.m4a', 'ses-verisi')->mimeType('audio/mp4'),
                ], ['Accept' => 'application/json', 'X-Portal-Office' => '7'])
                ->assertStatus(422)
                ->assertJsonPath('message', 'Alanlar okunamadı.')
                ->assertJsonPath('data.transcript', 'Satılık daire');
        }
    }

    public function test_running_import_is_started_polled_and_passed_through_without_caching(): void
    {
        $token = '7f0c3c1e-6a53-4b2e-9a55-0f2f0c1f5a10';
        $cookie = $this->login('owner');
        Http::fake([
            'http://reonix.test/api/v1/portfolios/import/sahibinden' => Http::response(['data' => ['state' => 'running', 'import_token' => $token]], 202),
            "http://reonix.test/api/v1/portfolios/import/sahibinden/{$token}" => Http::sequence()
                ->push(['data' => ['state' => 'running']], 202)
                ->push(['data' => ['title' => 'Gerçek ilan', 'image_urls' => ['https://i0.shbdn.com/photos/a.jpg']]]),
        ]);
        $office = ['X-Portal-Office' => '7'];

        $this->callWith($cookie)->postJson('/api/v1/portal/office/portfolios/import/sahibinden', ['url' => '1284417753', 'async' => true], $office)
            ->assertStatus(202)->assertJsonPath('data.import_token', $token);
        $path = "/api/v1/portal/office/portfolios/import/sahibinden/{$token}";
        $this->callWith($cookie)->getJson($path, $office)->assertStatus(202)->assertJsonPath('data.state', 'running');
        $this->callWith($cookie)->getJson($path, $office)->assertOk()
            ->assertJsonPath('data.title', 'Gerçek ilan')
            ->assertJsonPath('data.image_urls.0', 'https://i0.shbdn.com/photos/a.jpg');
    }

    public function test_unconfigured_import_keeps_its_status_so_the_screen_can_explain_it(): void
    {
        $cookie = $this->login('owner');
        Http::fake(['http://reonix.test/*' => Http::response(['status' => 'error', 'message' => 'Sahibinden içe aktarma yapılandırılmamış.'], 503)]);

        $this->callWith($cookie)
            ->postJson('/api/v1/portal/office/portfolios/import/sahibinden', ['url' => '1284417753'], ['X-Portal-Office' => '7'])
            ->assertStatus(503)
            ->assertJsonMissingPath('data');
    }

    private function callWith(Cookie $cookie): self
    {
        return $this->withCredentials()->withUnencryptedCookie($cookie->getName(), $cookie->getValue());
    }

    private function login(string $role): Cookie
    {
        config(['reonix.base_url' => 'http://reonix.test', 'reonix.portal_key' => 'test-key']);
        Http::fake([
            'http://reonix.test/api/v1/integrations/portal/session' => Http::response([
                'data' => [
                    'token' => 'secret-token-'.$role,
                    'user' => [
                        'id' => 4,
                        'first_name' => 'Ada',
                        'is_admin' => false,
                        'offices' => in_array($role, ['franchise_admin', 'franchise_staff'], true) ? [] : [[
                            'id' => 7,
                            'name' => 'Ofis A',
                            'role' => $role,
                            'role_slug' => $role,
                        ]],
                        'context' => in_array($role, ['franchise_admin', 'franchise_staff'], true) ? 'network' : 'office',
                        'role' => in_array($role, ['franchise_admin', 'franchise_staff'], true) ? $role : null,
                    ],
                ],
            ], 200),
        ]);

        $cookie = $this->postJson('/api/v1/portal/session', [
            'email' => $role.'@example.com',
            'password' => 'secret',
        ])->assertOk()->getCookie('startkey_portal', false);
        $this->assertNotNull($cookie);

        return $cookie;
    }
}
