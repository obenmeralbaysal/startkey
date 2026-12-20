<?php

namespace Tests\Feature;

use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\Client\Factory;
use Illuminate\Support\Facades\Http;
use Tests\TestCase;

class ClosingSettlementProxyTest extends TestCase
{
    use RefreshDatabase;

    public function test_settlement_paths_are_forwarded_with_query_and_office_header(): void
    {
        $cookie = $this->login();
        Http::fake([
            'http://reonix.test/api/v1/*' => Http::response(['status' => 'success', 'data' => []]),
        ]);

        foreach ([
            '/api/v1/portal/office/reports/closings-settlements?from=2026-12-01&to=2026-12-31&sort=office_share&dir=asc&invoice=partial',
            '/api/v1/portal/office/reports/closings-settlements/export?from=2026-12-01&sort=office_share&dir=asc',
            '/api/v1/portal/office/reports/closings-settlements/portfolio/12',
        ] as $path) {
            $this->withCredentials()
                ->withUnencryptedCookie($cookie->getName(), $cookie->getValue())
                ->withHeader('X-Portal-Office', '7')
                ->getJson($path)
                ->assertOk();
        }

        foreach ([
            '/api/v1/portal/office/reports/closings-settlements/portfolio/12/adjustments',
            '/api/v1/portal/office/reports/closings-settlements/portfolio/12/adjustments/revert',
        ] as $path) {
            $this->withCredentials()
                ->withUnencryptedCookie($cookie->getName(), $cookie->getValue())
                ->withHeader('X-Portal-Office', '7')
                ->postJson($path, ['reason' => 'Gerekçe metni yeterli uzunlukta'])
                ->assertOk();
        }

        Http::assertSent(fn ($request) => str_contains($request->url(), '/api/v1/reports/closings-settlements?')
            && str_contains($request->url(), 'sort=office_share')
            && str_contains($request->url(), 'invoice=partial')
            && $request->hasHeader('X-Office-Id', '7'));
        Http::assertSent(fn ($request) => str_contains($request->url(), '/api/v1/reports/closings-settlements/export?'));
        Http::assertSent(fn ($request) => $request->method() === 'POST'
            && str_ends_with($request->url(), '/api/v1/reports/closings-settlements/portfolio/12/adjustments/revert'));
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
            ->getJson('/api/v1/portal/office/reports/closings-settlements')
            ->assertForbidden();
    }

    public function test_settings_financial_reports_flag_is_forwarded(): void
    {
        $cookie = $this->login();
        Http::fake([
            'http://reonix.test/api/v1/*' => Http::response(['status' => 'success', 'data' => []]),
        ]);

        $this->withCredentials()
            ->withUnencryptedCookie($cookie->getName(), $cookie->getValue())
            ->withHeader('X-Portal-Office', '7')
            ->putJson('/api/v1/portal/office/settings/office', ['ttbs_no' => '3501234', 'rules' => ['managers_can_view_financial_reports' => true]])
            ->assertOk();

        Http::assertSent(fn ($request) => $request->method() === 'PUT'
            && str_contains($request->url(), '/api/v1/settings/office')
            && ($request['rules']['managers_can_view_financial_reports'] ?? null) === true);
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
