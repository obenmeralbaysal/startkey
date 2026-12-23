<?php

namespace Tests\Feature;

use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Http;
use Symfony\Component\HttpFoundation\Cookie;
use Tests\TestCase;

class StaffTurnoverInvoiceProxyTest extends TestCase
{
    public function test_franchise_staff_turnover_invoice_upload_is_forbidden(): void
    {
        $cookie = $this->login('franchise_staff');
        Http::fake(['http://reonix.test/*' => Http::response(['status' => 'success'], 201)]);

        $this->callWith($cookie)
            ->post('/api/v1/portal/office/hq-requests', [
                'type' => 'turnover_invoice',
                'office_id' => 4,
                'file' => UploadedFile::fake()->create('fatura.pdf', 10, 'application/pdf'),
            ], ['Accept' => 'application/json'])
            ->assertForbidden();

        Http::assertNotSent(fn ($request) => $request->method() === 'POST'
            && str_contains($request->url(), '/hq-requests'));
    }

    public function test_franchise_admin_turnover_invoice_upload_is_forbidden(): void
    {
        $cookie = $this->login('franchise_admin');
        Http::fake(['http://reonix.test/*' => Http::response(['status' => 'success', 'data' => ['id' => 9]], 201)]);

        $this->callWith($cookie)
            ->post('/api/v1/portal/office/hq-requests', [
                'type' => 'turnover_invoice',
                'office_id' => 4,
                'file' => UploadedFile::fake()->create('fatura.pdf', 10, 'application/pdf'),
            ], ['Accept' => 'application/json'])
            ->assertForbidden();

        $this->callWith($cookie)
            ->postJson('/api/v1/portal/office/hq-requests', ['type' => 'turnover_invoice', 'office_id' => 4])
            ->assertForbidden();

        Http::assertNotSent(fn ($request) => $request->method() === 'POST'
            && str_contains($request->url(), '/hq-requests'));
    }

    public function test_office_owner_turnover_invoice_upload_is_forwarded(): void
    {
        $cookie = $this->login('owner');
        Http::fake(['http://reonix.test/*' => Http::response(['status' => 'success', 'data' => ['id' => 9]], 201)]);

        $this->callWith($cookie)
            ->withHeader('X-Portal-Office', '7')
            ->post('/api/v1/portal/office/hq-requests', [
                'type' => 'turnover_invoice',
                'office_id' => 7,
                'file' => UploadedFile::fake()->create('fatura.pdf', 10, 'application/pdf'),
            ], ['Accept' => 'application/json'])
            ->assertCreated();

        Http::assertSent(fn ($request) => $request->method() === 'POST'
            && str_contains($request->url(), '/hq-requests'));
    }

    public function test_franchise_staff_can_still_list_hq_requests(): void
    {
        $cookie = $this->login('franchise_staff');
        Http::fake(['http://reonix.test/*' => Http::response(['status' => 'success', 'data' => []], 200)]);

    }

    public function test_franchise_admin_other_hq_request_types_stay_blocked(): void
    {
        $cookie = $this->login('franchise_admin');
        Http::fake(['http://reonix.test/*' => Http::response(['status' => 'success'], 201)]);

        $this->callWith($cookie)
            ->postJson('/api/v1/portal/office/hq-requests', ['type' => 'person_add'])
            ->assertForbidden();
    }

    public function test_franchise_staff_turnover_invoice_json_upload_is_forbidden(): void
    {
        $cookie = $this->login('franchise_staff');
        Http::fake(['http://reonix.test/*' => Http::response(['status' => 'success'], 201)]);

        $this->callWith($cookie)
            ->postJson('/api/v1/portal/office/hq-requests', ['type' => 'turnover_invoice', 'office_id' => 4])
            ->assertForbidden();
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
