<?php

namespace Tests\Feature;

use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Http;
use Symfony\Component\HttpFoundation\Cookie;
use Tests\TestCase;

class HqTurnoverOnBehalfProxyTest extends TestCase
{
    private const DESK = '/api/v1/portal/office/admin/hq-requests/turnover-invoice';

    public function test_franchise_staff_and_admin_can_upload_on_behalf_through_desk_endpoint(): void
    {
        foreach (['franchise_staff', 'franchise_admin'] as $role) {
            $cookie = $this->login($role);
            Http::fake(['http://reonix.test/*' => Http::response(['status' => 'success', 'data' => ['id' => 5]], 201)]);

            $this->callWith($cookie)
                ->post(self::DESK, [
                    'office_id' => 4,
                    'note' => 'E-posta ile iletildi',
                    'file' => UploadedFile::fake()->create('fatura.pdf', 10, 'application/pdf'),
                ], ['Accept' => 'application/json'])
                ->assertCreated();

            Http::assertSent(fn ($request) => $request->method() === 'POST'
                && str_contains($request->url(), '/api/v1/admin/hq-requests/turnover-invoice'));
        }
    }

    public function test_office_self_service_turnover_upload_stays_forbidden_for_center_roles(): void
    {
        foreach (['franchise_staff', 'franchise_admin'] as $role) {
            $cookie = $this->login($role);
            Http::fake(['http://reonix.test/*' => Http::response(['status' => 'success'], 201)]);

            $this->callWith($cookie)
                ->post('/api/v1/portal/office/hq-requests', [
                    'type' => 'turnover_invoice',
                    'office_id' => 4,
                    'file' => UploadedFile::fake()->create('fatura.pdf', 10, 'application/pdf'),
                ], ['Accept' => 'application/json'])
                ->assertForbidden();
        }
    }

    public function test_franchise_staff_other_writes_stay_forbidden(): void
    {
        $cookie = $this->login('franchise_staff');
        Http::fake(['http://reonix.test/*' => Http::response(['status' => 'success'], 201)]);

        $this->callWith($cookie)
            ->postJson('/api/v1/portal/office/admin/hq-requests', ['office_id' => 4])
            ->assertForbidden();
        $this->callWith($cookie)
            ->postJson('/api/v1/portal/office/demands', ['type' => 'sale'])
            ->assertForbidden();
    }

    public function test_office_owner_cannot_use_the_desk_endpoint(): void
    {
        $cookie = $this->login('owner');
        Http::fake(['http://reonix.test/*' => Http::response(['status' => 'success'], 201)]);

        $this->callWith($cookie)
            ->post(self::DESK, [
                'office_id' => 7,
                'file' => UploadedFile::fake()->create('fatura.pdf', 10, 'application/pdf'),
            ], ['Accept' => 'application/json'])
            ->assertForbidden();

        Http::assertNotSent(fn ($request) => $request->method() === 'POST'
            && str_contains($request->url(), 'turnover-invoice'));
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
