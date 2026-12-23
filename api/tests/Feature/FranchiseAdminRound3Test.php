<?php

namespace Tests\Feature;

use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Http;
use Tests\TestCase;

class FranchiseAdminRound3Test extends TestCase
{
    use RefreshDatabase;

    /** @var array<string, \Symfony\Component\HttpFoundation\Cookie> */
    private array $cookies = [];

    public function test_franchise_admin_presence_write_is_forwarded_and_staff_is_blocked(): void
    {
        $admin = $this->send('franchise_admin', 'PUT', '/api/v1/portal/offices/7/presence');
        $this->assertNotSame(403, $admin->status(), (string) $admin->getContent());

        $staff = $this->send('franchise_staff', 'PUT', '/api/v1/portal/offices/7/presence');
        $this->assertSame(403, $staff->status());
    }

    public function test_franchise_admin_can_delete_content_through_the_proxy(): void
    {
        foreach (['pages' => 4, 'articles' => 3] as $kind => $id) {
            $response = $this->send('franchise_admin', 'DELETE', '/api/v1/portal/desk/content/'.$kind.'/'.$id);
            $this->assertSame(200, $response->status(), $kind.' '.$response->getContent());
            $response->assertJsonPath('data.deleted', true);
            Http::assertSent(fn ($request) => $request->method() === 'DELETE' && str_contains($request->url(), '/admin/network-content/'.$id));

            $staff = $this->send('franchise_staff', 'DELETE', '/api/v1/portal/desk/content/'.$kind.'/'.$id);
            $this->assertSame(403, $staff->status(), 'staff '.$kind);
            Http::assertNotSent(fn ($request) => $request->method() === 'DELETE');
        }
    }

    public function test_deleting_an_article_id_through_the_page_route_is_not_found(): void
    {
        $response = $this->send('franchise_admin', 'DELETE', '/api/v1/portal/desk/content/pages/9');
        $this->assertSame(404, $response->status(), (string) $response->getContent());
        Http::assertNotSent(fn ($request) => $request->method() === 'DELETE');
    }

    private function send(string $role, string $method, string $url)
    {
        $cookie = $this->cookies[$role] ??= $this->login($role);
        Http::fake(function ($request) {
            $path = parse_url($request->url(), PHP_URL_PATH) ?? '';
            if (str_ends_with($path, '/admin/network-content/4')) {
                if ($request->method() === 'GET') {
                    return Http::response(['status' => 'success', 'data' => ['id' => 4, 'kind' => 'page', 'external_key' => 'k', 'status' => 'draft', 'locales' => []]], 200);
                }

                return Http::response(['status' => 'success'], 200);
            }
            if (str_ends_with($path, '/admin/network-content/3')) {
                if ($request->method() === 'GET') {
                    return Http::response(['status' => 'success', 'data' => ['id' => 3, 'kind' => 'news', 'external_key' => 'k', 'status' => 'draft', 'locales' => []]], 200);
                }

                return Http::response(['status' => 'success'], 200);
            }
            if (str_ends_with($path, '/admin/network-content/9')) {
                return Http::response(['status' => 'success', 'data' => ['id' => 9, 'kind' => 'news', 'external_key' => 'k', 'status' => 'draft', 'locales' => []]], 200);
            }

            return Http::response(['status' => 'success', 'data' => []], 200);
        });

        $this->defaultCookies = [];
        $this->unencryptedCookies = [];

        return $this->flushHeaders()->withCredentials()
            ->withUnencryptedCookie($cookie->getName(), $cookie->getValue())
            ->json($method, $url, $method === 'PUT' ? ['presence' => 'passive'] : []);
    }

    private function login(string $role): \Symfony\Component\HttpFoundation\Cookie
    {
        config(['reonix.base_url' => 'http://reonix.test', 'reonix.portal_key' => 'test-key']);
        Http::fake([
            'http://reonix.test/api/v1/integrations/portal/session' => function (\Illuminate\Http\Client\Request $request) {
                $role = str_starts_with((string) ($request['email'] ?? ''), 'franchise_staff') ? 'franchise_staff' : 'franchise_admin';

                return Http::response([
                    'data' => [
                        'token' => 'secret-token-'.$role,
                        'user' => [
                            'id' => 4,
                            'first_name' => 'Ada',
                            'is_admin' => false,
                            'offices' => [],
                            'context' => 'network',
                            'role' => $role,
                        ],
                    ],
                ]);
            },
        ]);

        $response = $this->postJson('/api/v1/portal/session', ['email' => $role.'@example.com', 'password' => 'secret']);
        $response->assertOk();

        return $response->getCookie('startkey_portal', false);
    }
}
