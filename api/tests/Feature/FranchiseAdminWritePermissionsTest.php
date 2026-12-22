<?php

namespace Tests\Feature;

use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Http;
use Tests\TestCase;

class FranchiseAdminWritePermissionsTest extends TestCase
{
    use RefreshDatabase;

    /** @return list<array{0: string, 1: string}> */
    private function hqWrites(): array
    {
        return [
            ['post', '/api/v1/portal/consultant-applications/5/accept'],
            ['put', '/api/v1/portal/p5/hq/site/blocks/faq'],
            ['post', '/api/v1/portal/p5/hq/site/popups'],
            ['put', '/api/v1/portal/p5/hq/site/popups/3'],
            ['delete', '/api/v1/portal/p5/hq/site/popups/3'],
            ['put', '/api/v1/portal/p5/hq/site/blocks/homepage'],
            ['post', '/api/v1/portal/desk/education/trainings'],
            ['put', '/api/v1/portal/desk/education/trainings/3'],
            ['delete', '/api/v1/portal/desk/education/trainings/3'],
            ['post', '/api/v1/portal/desk/education/award-categories'],
            ['put', '/api/v1/portal/desk/education/award-categories/3'],
            ['delete', '/api/v1/portal/desk/education/award-categories/3'],
            ['post', '/api/v1/portal/desk/education/awards'],
            ['delete', '/api/v1/portal/desk/education/awards/3'],
            ['post', '/api/v1/portal/desk/education/clubs'],
            ['put', '/api/v1/portal/desk/education/clubs/3'],
            ['delete', '/api/v1/portal/desk/education/clubs/3'],
            ['post', '/api/v1/portal/hq/regions'],
            ['put', '/api/v1/portal/hq/regions/3'],
            ['delete', '/api/v1/portal/hq/regions/3'],
            ['put', '/api/v1/portal/hq/titles/order'],
            ['put', '/api/v1/portal/hq/offices/7/profile'],
            ['post', '/api/v1/portal/hq/offices/7/users/2/suspend'],
            ['post', '/api/v1/portal/hq/users/2/myk-document'],
            ['post', '/api/v1/portal/desk/offices'],
            ['post', '/api/v1/portal/desk/consultants'],
            ['put', '/api/v1/portal/offices/7/location'],
            ['post', '/api/v1/portal/offices/7/agents'],
            ['put', '/api/v1/portal/hq/reos/stale-settings'],
            ['post', '/api/v1/portal/applications/5/open-office'],
        ];
    }

    /** Writes that must stay forbidden for franchise_admin as well. */
    private function isolatedWrites(): array
    {
        return [
            ['post', '/api/v1/portal/dues/offices/7/collections'],
            ['put', '/api/v1/portal/dues/offices/7'],
            ['post', '/api/v1/portal/office/portfolios'],
            ['delete', '/api/v1/portal/office/portfolios/3'],
            ['post', '/api/v1/portal/office/reports/advisors/3/kvkk/reveal'],
            ['put', '/api/v1/portal/office/reports/advisors/3/kvkk'],
            ['post', '/api/v1/portal/office/reports/expenses'],
        ];
    }

    /** @var array<string, \Symfony\Component\HttpFoundation\Cookie> */
    private array $cookies = [];

    private function send(string $role, string $method, string $url)
    {
        $cookie = $this->cookies[$role] ??= $this->login($role);
        $this->assertSame('secret-token-'.$role, \Illuminate\Support\Facades\Cache::get('portal-session:'.$cookie->getValue())['token'] ?? null);
        Http::fake(['http://reonix.test/*' => Http::response(['status' => 'success', 'data' => []], 200)]);

        $this->defaultCookies = [];
        $this->unencryptedCookies = [];
        return $this->flushHeaders()->withCredentials()
            ->withUnencryptedCookie($cookie->getName(), $cookie->getValue())
            ->json(strtoupper($method), $url, []);
    }

    public function test_franchise_admin_hq_writes_are_forwarded(): void
    {
        foreach ($this->hqWrites() as [$method, $url]) {
            $response = $this->send('franchise_admin', $method, $url);
            $this->assertNotSame(403, $response->status(), strtoupper($method).' '.$url.' => '.$response->status().' '.$response->getContent());
        }
    }

    public function test_franchise_staff_hq_writes_stay_forbidden(): void
    {
        foreach (array_merge($this->hqWrites(), $this->isolatedWrites()) as [$method, $url]) {
            $response = $this->send('franchise_staff', $method, $url);
            $this->assertSame(403, $response->status(), strtoupper($method).' '.$url);
            Http::assertNotSent(fn ($request) => ! str_contains($request->url(), '/session'));
        }
    }

    public function test_franchise_admin_stays_blocked_on_dues_office_portfolio_kvkk_and_expenses(): void
    {
        foreach ($this->isolatedWrites() as [$method, $url]) {
            $response = $this->send('franchise_admin', $method, $url);
            $this->assertSame(403, $response->status(), strtoupper($method).' '.$url);
        }
    }

    public function test_franchise_admin_can_write_network_content(): void
    {
        foreach ([['post', '/api/v1/portal/desk/content/articles'], ['put', '/api/v1/portal/desk/content/articles/3'], ['post', '/api/v1/portal/desk/content/pages'], ['put', '/api/v1/portal/desk/content/pages/3']] as [$method, $url]) {
            $response = $this->send('franchise_admin', $method, $url);
            $this->assertNotSame(403, $response->status(), strtoupper($method).' '.$url.' => '.$response->getContent());
            $staff = $this->send('franchise_staff', $method, $url);
            $this->assertSame(403, $staff->status(), 'staff '.strtoupper($method).' '.$url.' '.$staff->getContent());
        }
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
