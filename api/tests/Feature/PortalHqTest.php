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

    public function test_portfolio_list_relays_query_and_meta(): void
    {
        $cookie = $this->login();
        Http::fake([
            'http://reonix.test/api/v1/integrations/portal/desk/offices/3/portfolio-transfer/portfolios*' => Http::response([
                'data' => [
                    ['id' => 11, 'title' => 'Ada'],
                ],
                'meta' => [
                    'current_page' => 2,
                    'per_page' => 50,
                    'total_items' => 51,
                    'total_pages' => 2,
                ],
            ]),
        ]);

        $this->withCredentials()
            ->withUnencryptedCookie($cookie->getName(), $cookie->getValue())
            ->getJson('/api/v1/portal/hq/offices/3/portfolio-transfer/portfolios?from_user_id=9&page=2&per_page=50&q=ada')
            ->assertOk()
            ->assertJsonPath('data.0.id', 11)
            ->assertJsonPath('data.0.title', 'Ada')
            ->assertJsonPath('meta.current_page', 2)
            ->assertJsonPath('meta.per_page', 50)
            ->assertJsonPath('meta.total_items', 51)
            ->assertJsonPath('meta.total_pages', 2);

        Http::assertSent(function ($request) {
            parse_str((string) parse_url($request->url(), PHP_URL_QUERY), $query);

            return $request->method() === 'GET'
                && str_contains($request->url(), '/desk/offices/3/portfolio-transfer/portfolios')
                && ($query['from_user_id'] ?? null) == 9
                && ($query['page'] ?? null) == 2
                && ($query['per_page'] ?? null) == 50
                && ($query['q'] ?? null) === 'ada';
        });
    }

    public function test_portfolio_list_requires_from_user_id(): void
    {
        $cookie = $this->login();
        Http::fake();

        $this->withCredentials()
            ->withUnencryptedCookie($cookie->getName(), $cookie->getValue())
            ->getJson('/api/v1/portal/hq/offices/3/portfolio-transfer/portfolios')
            ->assertStatus(422)
            ->assertJsonPath('errors.from_user_id.0', 'Eski portföy sahibini seçin.');

        Http::assertNothingSent();
    }

    public function test_portfolio_list_rejects_per_page_above_50(): void
    {
        $cookie = $this->login();
        Http::fake();

        $this->withCredentials()
            ->withUnencryptedCookie($cookie->getName(), $cookie->getValue())
            ->getJson('/api/v1/portal/hq/offices/3/portfolio-transfer/portfolios?from_user_id=9&per_page=51')
            ->assertStatus(422)
            ->assertJsonPath('errors.per_page.0', 'En fazla 50.');

        Http::assertNothingSent();
    }

    public function test_transfer_rejects_empty_portfolio_ids_before_reonix(): void
    {
        $cookie = $this->login();
        Http::fake();

        $this->withCredentials()
            ->withUnencryptedCookie($cookie->getName(), $cookie->getValue())
            ->postJson('/api/v1/portal/hq/offices/3/portfolio-transfer', [
                'from_user_id' => 9,
                'to_user_id' => 4,
                'portfolio_ids' => [],
            ])
            ->assertStatus(422)
            ->assertJsonPath('errors.portfolio_ids.0', 'En az bir portföy seçin.');

        Http::assertNothingSent();
    }

    public function test_transfer_forwards_the_selected_portfolio_ids(): void
    {
        $cookie = $this->login();
        Http::fake([
            'http://reonix.test/api/v1/integrations/portal/desk/offices/3/portfolio-transfer' => Http::response([
                'data' => ['moved' => 2],
            ]),
        ]);

        $this->withCredentials()
            ->withUnencryptedCookie($cookie->getName(), $cookie->getValue())
            ->postJson('/api/v1/portal/hq/offices/3/portfolio-transfer', [
                'from_user_id' => 9,
                'to_user_id' => 4,
                'portfolio_ids' => [11, 12],
            ])
            ->assertOk()
            ->assertJsonPath('data.moved', 2);

        Http::assertSent(function ($request) {
            return $request->method() === 'POST'
                && $request->url() === 'http://reonix.test/api/v1/integrations/portal/desk/offices/3/portfolio-transfer'
                && $request['from_user_id'] === 9
                && $request['to_user_id'] === 4
                && $request['portfolio_ids'] === [11, 12];
        });
    }

    public function test_transfer_without_portfolio_ids_moves_all(): void
    {
        $cookie = $this->login();
        Http::fake([
            'http://reonix.test/api/v1/integrations/portal/desk/offices/3/portfolio-transfer' => Http::response([
                'data' => ['moved' => 5],
            ]),
        ]);

        $this->withCredentials()
            ->withUnencryptedCookie($cookie->getName(), $cookie->getValue())
            ->postJson('/api/v1/portal/hq/offices/3/portfolio-transfer', [
                'from_user_id' => 9,
                'to_user_id' => 4,
            ])
            ->assertOk();

        Http::assertSent(function ($request) {
            return $request->method() === 'POST'
                && $request->url() === 'http://reonix.test/api/v1/integrations/portal/desk/offices/3/portfolio-transfer'
                && $request['from_user_id'] === 9
                && $request['to_user_id'] === 4
                && ! array_key_exists('portfolio_ids', $request->data());
        });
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
