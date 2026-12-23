<?php

namespace Tests\Feature;

use Illuminate\Support\Facades\Http;
use Symfony\Component\HttpFoundation\Cookie;
use Tests\TestCase;

/** #3187 follow-up: desk and office request lists reach Reonix, and the office picker gets the full network list. */
class HqTurnoverListVisibilityProxyTest extends TestCase
{
    private const ROW = ['id' => 2, 'office_id' => 258, 'status' => 'pending', 'uploaded_by_hq' => true, 'uploaded_on_behalf_of_office' => true, 'uploaded_by_name' => 'Franchise Staff'];

    public function test_franchise_desk_reads_hq_requests_and_admin_approval_list(): void
    {
        foreach (['franchise_admin', 'franchise_staff'] as $role) {
            $cookie = $this->login($role);
            Http::fake(['http://reonix.test/*' => Http::response(['status' => 'success', 'data' => [self::ROW]], 200)]);

            $this->callWith($cookie)->getJson('/api/v1/portal/office/hq-requests')
                ->assertOk()->assertJsonPath('data.0.id', 2)->assertJsonPath('data.0.uploaded_by_name', 'Franchise Staff');
            Http::assertSent(fn ($request) => $request->method() === 'GET'
                && str_contains($request->url(), '/api/v1/hq-requests')
                && ! str_contains($request->url(), 'admin/hq-requests'));

            $this->callWith($cookie)->getJson('/api/v1/portal/office/admin/portal-limit-requests')
                ->assertOk()->assertJsonPath('data.0.id', 2);
            Http::assertSent(fn ($request) => $request->method() === 'GET'
                && str_contains($request->url(), '/api/v1/admin/portal-limit-requests'));
        }
    }

    public function test_office_owner_reads_own_office_hq_requests_with_office_header(): void
    {
        $cookie = $this->login('owner');
        Http::fake(['http://reonix.test/*' => Http::response(['status' => 'success', 'data' => [array_merge(self::ROW, ['status' => 'done'])]], 200)]);

        $this->callWith($cookie)->withHeader('X-Portal-Office', '7')->getJson('/api/v1/portal/office/hq-requests')
            ->assertOk()->assertJsonPath('data.0.status', 'done')->assertJsonPath('data.0.uploaded_by_hq', true);
        Http::assertSent(fn ($request) => str_contains($request->url(), '/api/v1/hq-requests')
            && $request->hasHeader('X-Office-Id', '7'));
    }

    public function test_network_offices_forwards_per_page_for_office_picker(): void
    {
        $cookie = $this->login('franchise_admin');
        $rows = [];
        for ($i = 1; $i <= 95; $i++) {
            $rows[] = ['id' => $i === 95 ? 258 : $i, 'name' => 'Ofis '.$i];
        }
        Http::fake(['http://reonix.test/*' => Http::response(['data' => $rows, 'pagination' => ['current_page' => 1, 'per_page' => 500, 'total_items' => 95, 'total_pages' => 1]], 200)]);

        $response = $this->callWith($cookie)->getJson('/api/v1/portal/network/offices?per_page=500&page=1')->assertOk();
        $this->assertCount(95, $response->json('data'));
        $this->assertContains(258, array_column($response->json('data'), 'id'));
        Http::assertSent(fn ($request) => str_contains($request->url(), '/api/v1/admin/network/offices')
            && str_contains($request->url(), 'per_page=500'));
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
