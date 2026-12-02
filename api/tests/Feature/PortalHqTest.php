<?php

namespace Tests\Feature;

use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Http;
use Tests\TestCase;

class PortalHqTest extends TestCase
{
    use RefreshDatabase;

    public function test_profile_put_is_forwarded_and_validation_errors_pass_through(): void
    {
        $cookie = $this->login();
        Http::fake([
            'http://reonix.test/api/v1/integrations/portal/desk/offices/3/profile' => Http::response([
                'error' => 'validation',
                'errors' => ['office_code' => ['Bu kod kullanılıyor.']],
            ], 422),
        ]);

        $this->withCredentials()
            ->withUnencryptedCookie($cookie->getName(), $cookie->getValue())
            ->putJson('/api/v1/portal/hq/offices/3/profile', [
                'name' => 'Karşıyaka',
                'phone' => '0532 123 45 67',
                'office_code' => 'of1234',
            ])
            ->assertStatus(422)
            ->assertJsonPath('error', 'validation')
            ->assertJsonPath('errors.office_code.0', 'Bu kod kullanılıyor.');

        Http::assertSent(function ($request) {
            return $request->method() === 'PUT'
                && $request->url() === 'http://reonix.test/api/v1/integrations/portal/desk/offices/3/profile'
                && $request->hasHeader('Authorization', 'Bearer secret-token')
                && $request->hasHeader('X-Portal-Key', 'test-key')
                && $request['name'] === 'Karşıyaka'
                && $request['phone'] === '0532 123 45 67'
                && $request['office_code'] === 'OF1234';
        });
    }

    public function test_suspend_requires_portfolio_action_before_reonix(): void
    {
        $cookie = $this->login();
        Http::fake();

        $this->withCredentials()
            ->withUnencryptedCookie($cookie->getName(), $cookie->getValue())
            ->postJson('/api/v1/portal/hq/offices/3/users/9/suspend', ['reason' => 'Ayrıldı'])
            ->assertStatus(422)
            ->assertJsonPath('errors.portfolio_action.0', 'Portföyleri ne yapalım?');

        Http::assertNothingSent();
    }

    public function test_myk_upload_is_forwarded_as_multipart(): void
    {
        $cookie = $this->login();
        Http::fake([
            'http://reonix.test/api/v1/integrations/portal/desk/users/9/myk-document' => Http::response([
                'data' => [
                    'original_name' => 'belge.pdf',
                    'mime' => 'application/pdf',
                    'size' => 120,
                    'valid_until' => '2027-01-01',
                    'uploaded_at' => '2026-12-02',
                    'myk_no' => '123',
                ],
            ]),
        ]);

        $this->withCredentials()
            ->withUnencryptedCookie($cookie->getName(), $cookie->getValue())
            ->post('/api/v1/portal/hq/users/9/myk-document', [
                'file' => UploadedFile::fake()->create('belge.pdf', 12, 'application/pdf'),
                'valid_until' => '2027-01-01',
                'myk_no' => '123',
            ])
            ->assertOk()
            ->assertJsonPath('data.original_name', 'belge.pdf');

        Http::assertSent(function ($request) {
            return $request->method() === 'POST'
                && $request->url() === 'http://reonix.test/api/v1/integrations/portal/desk/users/9/myk-document'
                && $request->hasHeader('Authorization', 'Bearer secret-token')
                && str_contains($request->body(), 'belge.pdf');
        });
    }

    public function test_myk_download_streams_the_file(): void
    {
        $cookie = $this->login();
        Http::fake([
            'http://reonix.test/api/v1/integrations/portal/desk/users/9/myk-document/download' => Http::response('PDFDATA', 200, [
                'Content-Type' => 'application/pdf',
                'Content-Disposition' => 'attachment; filename="belge.pdf"',
            ]),
        ]);

        $response = $this->withCredentials()
            ->withUnencryptedCookie($cookie->getName(), $cookie->getValue())
            ->get('/api/v1/portal/hq/users/9/myk-document/download');

        $response->assertOk();
        $this->assertSame('PDFDATA', $response->getContent());
        $this->assertStringContainsString('attachment', (string) $response->headers->get('Content-Disposition'));
        $this->assertStringContainsString('application/pdf', (string) $response->headers->get('Content-Type'));
    }

    public function test_offboard_last_owner_message_is_the_reonix_sentence(): void
    {
        $cookie = $this->login();
        $sentence = 'Bu ofisin son aktif sahibi bu işlemle çıkarılamaz.';
        Http::fake([
            'http://reonix.test/api/v1/integrations/portal/desk/offices/3/users/9/offboard' => Http::response([
                'error' => 'last_owner',
                'errors' => ['user_id' => [$sentence]],
            ], 422),
        ]);

        $response = $this->withCredentials()
            ->withUnencryptedCookie($cookie->getName(), $cookie->getValue())
            ->postJson('/api/v1/portal/hq/offices/3/users/9/offboard', []);

        $response->assertStatus(422)
            ->assertJsonPath('error', 'last_owner')
            ->assertJsonPath('errors.user_id.0', $sentence)
            ->assertJsonPath('message', $sentence);
        $this->assertNotSame(__('messages.portal.unavailable'), $response->json('message'));
    }

    public function test_hq_routes_require_a_session(): void
    {
        $this->getJson('/api/v1/portal/hq/users')->assertUnauthorized();
        $this->putJson('/api/v1/portal/hq/offices/3/profile', ['name' => 'Karşıyaka'])->assertUnauthorized();
    }

    private function login(): \Symfony\Component\HttpFoundation\Cookie
    {
        config(['reonix.base_url' => 'http://reonix.test', 'reonix.portal_key' => 'test-key']);
        Http::fake([
            'http://reonix.test/api/v1/integrations/portal/session' => Http::response([
                'data' => [
                    'token' => 'secret-token',
                    'user' => [
                        'id' => 1,
                        'first_name' => 'Test',
                        'last_name' => 'Danışman',
                        'is_admin' => true,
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
