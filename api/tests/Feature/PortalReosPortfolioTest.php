<?php

namespace Tests\Feature;

use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Http;
use Tests\TestCase;

class PortalReosPortfolioTest extends TestCase
{
    use RefreshDatabase;

    public function test_hq_list_forwards_only_whitelisted_filters(): void
    {
        $cookie = $this->login('franchise_admin', [
            'http://reonix.test/api/v1/integrations/portal/desk/reos/portfolios*' => Http::response([
                'data' => [['id' => 8, 'title' => 'Daire', 'status' => 'active']],
                'meta' => ['current_page' => 1, 'last_page' => 1, 'per_page' => 25, 'total' => 1, 'truncated' => false],
                'counts' => ['active' => 1, 'pending_publish' => 0, 'pending_close' => 0, 'draft' => 0, 'passive' => 0, 'stale' => 0, 'auto_passived' => 0],
            ], 200),
        ]);

        $this->callWith($cookie)
            ->getJson('/api/v1/portal/hq/reos/portfolios?q=daire&status=active&page=2&evil=1&notes=secret')
            ->assertOk()
            ->assertJsonPath('data.0.title', 'Daire')
            ->assertJsonPath('data.0.status', 'active')
            ->assertJsonPath('meta.total', 1)
            ->assertJsonPath('counts.active', 1);

        Http::assertSent(function ($request) {
            if ($request->method() !== 'GET') {
                return false;
            }
            $parts = parse_url($request->url());
            if (($parts['path'] ?? '') !== '/api/v1/integrations/portal/desk/reos/portfolios') {
                return false;
            }
            parse_str((string) ($parts['query'] ?? ''), $query);

            return ($query['q'] ?? null) === 'daire'
                && ($query['status'] ?? null) === 'active'
                && (string) ($query['page'] ?? '') === '2'
                && ! array_key_exists('evil', $query)
                && ! array_key_exists('notes', $query)
                && $request->hasHeader('Authorization', 'Bearer secret-token-franchise_admin')
                && $request->hasHeader('X-Portal-Key', 'test-key');
        });
    }

    public function test_contract_patch_is_forwarded_for_an_admin(): void
    {
        $cookie = $this->login('is_admin', [
            'http://reonix.test/api/v1/integrations/portal/desk/reos/contracts/4' => Http::response([
                'data' => ['id' => 4, 'contract_type' => 'exclusive', 'contract_type_label' => 'Tek Yetki'],
            ], 200),
        ]);

        $this->callWith($cookie)
            ->patchJson('/api/v1/portal/hq/reos/contracts/4', [
                'contract_type' => 'exclusive',
                'wet_signed' => true,
                'ignored' => 'nope',
            ])
            ->assertOk()
            ->assertJsonPath('data.contract_type', 'exclusive');

        Http::assertSent(function ($request) {
            if ($request->method() !== 'PATCH') {
                return false;
            }
            $parts = parse_url($request->url());
            if (($parts['path'] ?? '') !== '/api/v1/integrations/portal/desk/reos/contracts/4') {
                return false;
            }
            $body = json_decode($request->body(), true);

            return is_array($body)
                && ($body['contract_type'] ?? null) === 'exclusive'
                && ($body['wet_signed'] ?? null) === true
                && ! array_key_exists('ignored', $body);
        });
    }

    public function test_import_preview_forwards_the_multipart_file(): void
    {
        $cookie = $this->login('is_admin', [
            'http://reonix.test/api/v1/integrations/portal/desk/reos/import/preview' => Http::response([
                'data' => [
                    'batch_id' => 'b1',
                    'status' => 'previewed',
                    'file_name' => 'liste.xlsx',
                    'total' => 1,
                    'valid' => 1,
                    'invalid' => 0,
                    'rows' => [],
                ],
            ], 200),
        ]);

        $file = UploadedFile::fake()->create('liste.xlsx', 20, 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
        $this->callWith($cookie)
            ->post('/api/v1/portal/hq/reos/import/preview', ['file' => $file], ['Accept' => 'application/json'])
            ->assertOk()
            ->assertJsonPath('data.batch_id', 'b1')
            ->assertJsonPath('data.status', 'previewed');

        Http::assertSent(function ($request) {
            return $request->method() === 'POST'
                && parse_url($request->url(), PHP_URL_PATH) === '/api/v1/integrations/portal/desk/reos/import/preview'
                && str_contains($request->body(), 'liste.xlsx');
        });
    }

    public function test_office_user_is_denied(): void
    {
        $cookie = $this->login('owner', [
            'http://reonix.test/api/v1/integrations/portal/desk/reos/*' => Http::response(['data' => []], 200),
        ]);

        $this->callWith($cookie)
            ->getJson('/api/v1/portal/hq/reos/portfolios')
            ->assertForbidden()
            ->assertJsonPath('error', 'forbidden');

        Http::assertNotSent(function ($request) {
            return str_contains($request->url(), '/desk/reos/');
        });
    }

    public function test_reonix_down_returns_unavailable(): void
    {
        $cookie = $this->login('franchise_admin', [
            'http://reonix.test/api/v1/integrations/portal/desk/reos/*' => function () {
                throw new \Illuminate\Http\Client\ConnectionException('down');
            },
        ]);

        $this->callWith($cookie)
            ->getJson('/api/v1/portal/hq/reos/portfolios')
            ->assertStatus(422)
            ->assertJsonPath('error', 'unavailable')
            ->assertJsonPath('message', 'İşlem şu anda tamamlanamadı. Lütfen yeniden deneyin.');
    }

    /**
     * @param  array<string, mixed>  $extra
     */
    private function login(string $role, array $extra): \Symfony\Component\HttpFoundation\Cookie
    {
        config(['reonix.base_url' => 'http://reonix.test', 'reonix.portal_key' => 'test-key']);
        $isAdmin = $role === 'is_admin';
        $network = in_array($role, ['franchise_admin', 'franchise_staff'], true);
        Http::fake(array_merge([
            'http://reonix.test/api/v1/integrations/portal/session' => Http::response([
                'data' => [
                    'token' => 'secret-token-'.$role,
                    'user' => [
                        'id' => $isAdmin ? 1 : 4,
                        'first_name' => 'Ada',
                        'is_admin' => $isAdmin,
                        'offices' => $network || $isAdmin ? [] : [[
                            'id' => 7,
                            'name' => 'Merkez',
                            'role' => $role,
                            'role_slug' => $role,
                        ]],
                        'context' => $network ? 'network' : ($isAdmin ? 'desk' : 'office'),
                        'role' => $isAdmin ? null : $role,
                    ],
                ],
            ], 200),
        ], $extra));

        $cookie = $this->postJson('/api/v1/portal/session', [
            'email' => $role.'@example.com',
            'password' => 'secret',
        ])->assertOk()->getCookie('startkey_portal', false);
        $this->assertNotNull($cookie);

        return $cookie;
    }

    private function callWith(\Symfony\Component\HttpFoundation\Cookie $cookie): self
    {
        return $this->withCredentials()->withUnencryptedCookie($cookie->getName(), $cookie->getValue());
    }
}
