<?php

namespace Tests\Feature;

use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\Client\Factory;
use Illuminate\Support\Facades\Http;
use Tests\TestCase;

class AdvisorListProxyTest extends TestCase
{
    use RefreshDatabase;

    public function test_advisor_list_paths_are_forwarded_with_query_and_office_header(): void
    {
        $cookie = $this->login();
        Http::fake([
            'http://reonix.test/api/v1/*' => Http::response(['status' => 'success', 'data' => []]),
        ]);

        foreach ([
            '/api/v1/portal/office/reports/advisors?status=all&roles[]=3&document_status=missing&sort=joined&dir=desc&page=2',
            '/api/v1/portal/office/reports/advisors/export?status=left&sort=name&dir=asc',
            '/api/v1/portal/office/reports/advisors/12',
        ] as $path) {
            $this->withCredentials()
                ->withUnencryptedCookie($cookie->getName(), $cookie->getValue())
                ->withHeader('X-Portal-Office', '7')
                ->getJson($path)
                ->assertOk();
        }

        Http::assertSent(fn ($request) => str_contains($request->url(), '/api/v1/reports/advisors?')
            && str_contains($request->url(), 'status=all')
            && str_contains($request->url(), 'document_status=missing')
            && str_contains($request->url(), 'sort=joined')
            && $request->hasHeader('X-Office-Id', '7'));
        Http::assertSent(fn ($request) => str_contains($request->url(), '/api/v1/reports/advisors/export?')
            && str_contains($request->url(), 'status=left'));
        Http::assertSent(fn ($request) => str_ends_with($request->url(), '/api/v1/reports/advisors/12'));
    }

    public function test_upstream_forbidden_status_is_passed_through(): void
    {
        $cookie = $this->login(['role' => 'agent', 'role_slug' => 'agent']);
        Http::fake([
            'http://reonix.test/api/v1/*' => Http::response(['status' => 'error', 'message' => 'Bu raporu görüntüleme yetkiniz yok.'], 403),
        ]);

        $this->withCredentials()
            ->withUnencryptedCookie($cookie->getName(), $cookie->getValue())
            ->withHeader('X-Portal-Office', '7')
            ->getJson('/api/v1/portal/office/reports/advisors')
            ->assertForbidden();
    }

    private function login(array $office = []): \Symfony\Component\HttpFoundation\Cookie
    {
        $membership = array_merge([
            'id' => 7,
            'name' => 'Merkez',
            'role' => 'owner',
            'role_slug' => 'owner',
            'branch_id' => null,
        ], $office);

        config(['reonix.base_url' => 'http://reonix.test', 'reonix.portal_key' => 'test-key']);
        $this->app->forgetInstance(Factory::class);
        Http::clearResolvedInstances();
        Http::fake([
            'http://reonix.test/api/v1/integrations/portal/session' => Http::response([
                'data' => [
                    'token' => 'secret-token',
                    'user' => [
                        'id' => 1,
                        'first_name' => 'Ada',
                        'is_admin' => false,
                        'offices' => [$membership],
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
