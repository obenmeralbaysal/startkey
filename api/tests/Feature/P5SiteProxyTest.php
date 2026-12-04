<?php

namespace Tests\Feature;

use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\Client\Factory;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Http;
use Tests\TestCase;

class P5SiteProxyTest extends TestCase
{
    use RefreshDatabase;

    public function test_guest_is_unauthorized(): void
    {
        config(['reonix.base_url' => 'http://reonix.test', 'reonix.portal_key' => 'test-key']);
        Http::fake();

        $this->getJson('/api/v1/portal/p5/hq/site/popups')->assertUnauthorized();
        Http::assertNothingSent();
    }

    public function test_office_user_cannot_open_hq_paths(): void
    {
        $cookie = $this->login(['is_admin' => false, 'role' => 'owner']);
        Http::fake();

        $this->withCredentials()
            ->withUnencryptedCookie($cookie->getName(), $cookie->getValue())
            ->getJson('/api/v1/portal/p5/hq/site/popups')
            ->assertForbidden();
        Http::assertNothingSent();
    }

    public function test_office_user_can_read_active_panel_popups(): void
    {
        $cookie = $this->login(['is_admin' => false, 'role' => 'agent']);
        Http::fake([
            'http://reonix.test/api/v1/site-popups/active*' => Http::response([
                'status' => 'success',
                'data' => ['items' => [['id' => 9, 'title' => 'Duyuru']]],
            ]),
        ]);

        $this->withCredentials()
            ->withUnencryptedCookie($cookie->getName(), $cookie->getValue())
            ->getJson('/api/v1/portal/p5/site-popups/active?audience=panel&locale=tr')
            ->assertOk()
            ->assertJsonPath('data.items.0.id', 9);

        Http::assertSent(fn ($request) => str_contains($request->url(), '/api/v1/site-popups/active')
            && $request->hasHeader('Authorization', 'Bearer secret-token'));
    }

    public function test_admin_popup_list_is_forwarded(): void
    {
        $cookie = $this->login(['is_admin' => true, 'role' => 'franchise_admin']);
        Http::fake([
            'http://reonix.test/api/v1/hq/site/popups*' => Http::response([
                'status' => 'success',
                'data' => ['items' => [['id' => 3, 'title' => 'Örnek']]],
            ]),
        ]);

        $this->withCredentials()
            ->withUnencryptedCookie($cookie->getName(), $cookie->getValue())
            ->getJson('/api/v1/portal/p5/hq/site/popups')
            ->assertOk()
            ->assertJsonPath('data.items.0.id', 3);
    }

    public function test_path_traversal_and_unknown_paths_are_not_found(): void
    {
        $cookie = $this->login(['is_admin' => true]);
        Http::fake();

        $this->withCredentials()
            ->withUnencryptedCookie($cookie->getName(), $cookie->getValue())
            ->getJson('/api/v1/portal/p5/hq/site/blocks/../../admin/users')
            ->assertNotFound();

        $this->withCredentials()
            ->withUnencryptedCookie($cookie->getName(), $cookie->getValue())
            ->getJson('/api/v1/portal/p5/hq/site/unknown')
            ->assertNotFound();

        Http::assertNothingSent();
    }

    public function test_multipart_upload_is_forwarded(): void
    {
        $cookie = $this->login(['is_admin' => true]);
        Http::fake([
            'http://reonix.test/api/v1/hq/site/media' => Http::response([
                'status' => 'success',
                'data' => ['path' => 'network-site/1/a.jpg', 'url' => 'https://example.com/a.jpg'],
            ], 201),
        ]);

        $this->withCredentials()
            ->withUnencryptedCookie($cookie->getName(), $cookie->getValue())
            ->post('/api/v1/portal/p5/hq/site/media', [
                'file' => UploadedFile::fake()->image('a.jpg'),
            ])
            ->assertCreated()
            ->assertJsonPath('data.path', 'network-site/1/a.jpg');

        Http::assertSent(fn ($request) => $request->url() === 'http://reonix.test/api/v1/hq/site/media'
            && $request->method() === 'POST');
    }

    public function test_document_download_is_passed_through(): void
    {
        $cookie = $this->login(['is_admin' => false, 'role' => 'franchise_admin']);
        Http::fake([
            'http://reonix.test/api/v1/hq/site/documents/4/download' => Http::response('%PDF', 200, [
                'Content-Type' => 'application/pdf',
                'Content-Disposition' => 'attachment; filename="ornek.pdf"',
            ]),
        ]);

        $download = $this->withCredentials()
            ->withUnencryptedCookie($cookie->getName(), $cookie->getValue())
            ->get('/api/v1/portal/p5/hq/site/documents/4/download');

        $download->assertOk();
        $this->assertStringContainsString('pdf', (string) $download->headers->get('Content-Type'));
        $this->assertSame('attachment; filename="ornek.pdf"', $download->headers->get('Content-Disposition'));
        $this->assertSame('%PDF', $download->getContent());
    }

    /**
     * @param  array<string, mixed>  $user
     */
    private function login(array $user): \Symfony\Component\HttpFoundation\Cookie
    {
        config(['reonix.base_url' => 'http://reonix.test', 'reonix.portal_key' => 'test-key']);
        $this->app->forgetInstance(Factory::class);
        Http::clearResolvedInstances();
        Http::fake([
            'http://reonix.test/api/v1/integrations/portal/session' => Http::response([
                'data' => [
                    'token' => 'secret-token',
                    'user' => array_merge([
                        'id' => 1,
                        'first_name' => 'Örnek',
                        'is_admin' => false,
                        'offices' => [],
                    ], $user),
                ],
            ]),
        ]);

        $login = $this->postJson('/api/v1/portal/session', [
            'email' => 'ornek@example.com',
            'password' => 'secret',
        ])->assertOk();
        $cookie = $login->getCookie('startkey_portal', false);
        $this->assertNotNull($cookie);
        $this->app->forgetInstance(Factory::class);
        Http::clearResolvedInstances();
        Http::preventStrayRequests();
        Http::fake([]);

        return $cookie;
    }
}
