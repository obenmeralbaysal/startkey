<?php

namespace Tests\Feature;

use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Http;
use Symfony\Component\HttpFoundation\Cookie;
use Tests\TestCase;

class PortalFinanceProxyTest extends TestCase
{
    use RefreshDatabase;

    public function test_hq_admin_invoice_query_is_whitelisted_and_forwarded(): void
    {
        $cookie = $this->login('is_admin');
        Http::fake([
            'http://reonix.test/api/v1/integrations/portal/desk/finance/invoices*' => Http::response([
                'status' => 'success',
                'data' => [
                    'rows' => [['id' => 8, 'office_id' => 4, 'number' => 'F-1']],
                    'totals' => ['total' => 10, 'paid' => 0, 'adjustment' => 0, 'remaining' => 10],
                    'meta' => ['page' => 1, 'per_page' => 20, 'total' => 1],
                ],
            ], 200),
        ]);

        $this->callWith($cookie)
            ->getJson('/api/v1/portal/desk/finance/invoices?office_id=4&status=open&extra=1&page=1')
            ->assertOk()
            ->assertJsonPath('data.rows.0.number', 'F-1');

        Http::assertSent(function ($request) {
            if ($request->method() !== 'GET') {
                return false;
            }
            $parts = parse_url($request->url());
            if (($parts['path'] ?? '') !== '/api/v1/integrations/portal/desk/finance/invoices') {
                return false;
            }
            parse_str((string) ($parts['query'] ?? ''), $query);

            return ($query['office_id'] ?? null) === '4'
                && ($query['status'] ?? null) === 'open'
                && ($query['page'] ?? null) === '1'
                && ! array_key_exists('extra', $query)
                && $request->hasHeader('Authorization', 'Bearer secret-token-is_admin')
                && $request->hasHeader('X-Portal-Key', 'test-key');
        });
    }

    public function test_hq_admin_can_write_a_bank_account(): void
    {
        $cookie = $this->login('is_admin');
        Http::fake([
            'http://reonix.test/api/v1/integrations/portal/desk/finance/bank-accounts' => Http::response([
                'status' => 'success',
                'data' => ['id' => 3],
            ], 200),
        ]);

        $this->callWith($cookie)
            ->postJson('/api/v1/portal/desk/finance/bank-accounts', [
                'bank_name' => 'Banka',
                'account_holder' => 'StartKey',
                'iban' => 'TR33 0006 1005 1978 6457 8413 26',
                'extra' => 'no',
            ])
            ->assertCreated()
            ->assertJsonPath('message', 'Banka hesabı kaydedildi.')
            ->assertJsonPath('data.id', 3);

        Http::assertSent(function ($request) {
            if ($request->method() !== 'POST') {
                return false;
            }
            $body = $request->data();

            return ($body['bank_name'] ?? null) === 'Banka'
                && ($body['iban'] ?? null) === 'TR330006100519786457841326'
                && ! array_key_exists('extra', $body);
        });
    }

    public function test_network_reader_finance_writes_are_forbidden(): void
    {
        foreach (['franchise_admin', 'franchise_staff'] as $role) {
            $cookie = $this->login($role);
            Http::fake();
            $this->callWith($cookie)
                ->postJson('/api/v1/portal/desk/finance/bank-accounts', ['bank_name' => 'Banka'])
                ->assertForbidden()
                ->assertJsonPath('message', 'Bu işlem için yetkiniz yok.');
            $this->callWith($cookie)
                ->putJson('/api/v1/portal/desk/finance/bank-accounts/3', ['bank_name' => 'Banka'])
                ->assertForbidden();
            $this->callWith($cookie)
                ->deleteJson('/api/v1/portal/desk/finance/bank-accounts/3')
                ->assertForbidden();
            Http::assertNothingSent();
        }
    }

    public function test_office_user_and_consultant_are_forbidden(): void
    {
        foreach (['owner', 'agent'] as $role) {
            $cookie = $this->login($role);
            Http::fake();
            $this->callWith($cookie)
                ->getJson('/api/v1/portal/desk/finance/invoices')
                ->assertForbidden()
                ->assertJsonPath('message', 'Bu işlem için yetkiniz yok.');
            $this->callWith($cookie)
                ->postJson('/api/v1/portal/desk/finance/bank-accounts', ['bank_name' => 'Banka'])
                ->assertForbidden();
            Http::assertNothingSent();
        }
    }

    public function test_reonix_422_message_is_passed_through(): void
    {
        $cookie = $this->login('is_admin');
        Http::fake([
            'http://reonix.test/api/v1/integrations/portal/desk/finance/invoices*' => Http::response([
                'status' => 'error',
                'message' => 'Tarih aralığı geçersiz.',
                'error' => 'validation',
            ], 422),
        ]);

        $this->callWith($cookie)
            ->getJson('/api/v1/portal/desk/finance/invoices?date_from=2026-01-01')
            ->assertStatus(422)
            ->assertJsonPath('message', 'Tarih aralığı geçersiz.');
    }

    public function test_oversized_page_is_rejected_before_reonix(): void
    {
        $cookie = $this->login('franchise_admin');
        Http::fake();

        $this->callWith($cookie)
            ->getJson('/api/v1/portal/desk/finance/invoices?per_page=500')
            ->assertStatus(422)
            ->assertJsonPath('message', 'Geçersiz filtre.');

        Http::assertNothingSent();
    }

    private function callWith(Cookie $cookie): self
    {
        return $this->withCredentials()->withUnencryptedCookie($cookie->getName(), $cookie->getValue());
    }

    private function login(string $role): Cookie
    {
        config(['reonix.base_url' => 'http://reonix.test', 'reonix.portal_key' => 'test-key']);
        $isAdmin = $role === 'is_admin';
        $network = in_array($role, ['franchise_admin', 'franchise_staff'], true);
        Http::fake([
            'http://reonix.test/api/v1/integrations/portal/session' => Http::response([
                'data' => [
                    'token' => 'secret-token-'.$role,
                    'user' => [
                        'id' => 4,
                        'first_name' => 'Ada',
                        'is_admin' => $isAdmin,
                        'offices' => $network || $isAdmin ? [] : [[
                            'id' => 7,
                            'name' => 'Ofis A',
                            'role' => $role,
                            'role_slug' => $role,
                        ]],
                        'context' => $network ? 'network' : 'office',
                        'role' => $isAdmin ? null : $role,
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
