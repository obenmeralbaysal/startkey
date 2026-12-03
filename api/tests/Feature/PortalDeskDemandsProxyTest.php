<?php

namespace Tests\Feature;

use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\Client\Factory;
use Illuminate\Support\Facades\Http;
use Tests\TestCase;

class PortalDeskDemandsProxyTest extends TestCase
{
    use RefreshDatabase;

    public function test_office_role_cannot_read_desk_demands(): void
    {
        $cookie = $this->login('owner', false);
        Http::fake();

        $this->withCredentials()
            ->withUnencryptedCookie($cookie->getName(), $cookie->getValue())
            ->getJson('/api/v1/portal/desk/demands')
            ->assertForbidden();
        Http::assertNothingSent();
    }

    public function test_hq_list_whitelists_query_and_export_passes_xlsx(): void
    {
        $cookie = $this->login('franchise_admin', true);
        Http::fake([
            'http://reonix.test/api/v1/integrations/portal/desk/demands/export*' => Http::response('PK-desk', 200, [
                'Content-Type' => 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
                'Content-Disposition' => 'attachment; filename="marka-talepleri-20261203.xlsx"',
            ]),
            'http://reonix.test/api/v1/integrations/portal/desk/demands*' => Http::response([
                'status' => 'success',
                'data' => ['rows' => [['id' => 3, 'demand_no' => 'T-3']], 'meta' => ['page' => 1]],
            ], 200, ['Content-Type' => 'application/json']),
        ]);

        $this->withCredentials()
            ->withUnencryptedCookie($cookie->getName(), $cookie->getValue())
            ->getJson('/api/v1/portal/desk/demands?status=active&evil=1&demand_no=T-3')
            ->assertOk()
            ->assertJsonPath('data.rows.0.demand_no', 'T-3');

        $this->withCredentials()
            ->withUnencryptedCookie($cookie->getName(), $cookie->getValue())
            ->get('/api/v1/portal/desk/demands/export?status=active')
            ->assertOk()
            ->assertHeader('content-type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');

        $this->withCredentials()
            ->withUnencryptedCookie($cookie->getName(), $cookie->getValue())
            ->getJson('/api/v1/portal/desk/demands?per_page=101')
            ->assertStatus(422);

        Http::assertSent(function ($request) {
            $parts = parse_url($request->url());
            if (($parts['path'] ?? '') !== '/api/v1/integrations/portal/desk/demands') {
                return false;
            }
            parse_str((string) ($parts['query'] ?? ''), $query);

            return ($query['status'] ?? null) === 'active'
                && ($query['demand_no'] ?? null) === 'T-3'
                && ! array_key_exists('evil', $query)
                && $request->hasHeader('X-Portal-Key', 'test-key')
                && $request->hasHeader('Authorization', 'Bearer secret-token');
        });
    }

    private function login(string $role, bool $network): \Symfony\Component\HttpFoundation\Cookie
    {
        config(['reonix.base_url' => 'http://reonix.test', 'reonix.portal_key' => 'test-key']);
        $this->app->forgetInstance(Factory::class);
        Http::clearResolvedInstances();
        Http::fake([
            'http://reonix.test/api/v1/integrations/portal/session' => Http::response([
                'data' => [
                    'token' => 'secret-token',
                    'user' => [
                        'id' => 4,
                        'first_name' => 'Ada',
                        'is_admin' => false,
                        'role' => $network ? $role : null,
                        'context' => $network ? 'network' : 'office',
                        'offices' => $network ? [] : [[
                            'id' => 7,
                            'role' => $role,
                            'role_slug' => $role,
                        ]],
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
