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
            ->getJson('/api/v1/portal/hq/reos/portfolios?q=daire&status=active&page=2&contract_type=none&evil=1&notes=secret')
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
                && ($query['contract_type'] ?? null) === 'none'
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
                && ! array_key_exists('ignored', $body)
                && $request->hasHeader('Authorization', 'Bearer secret-token-is_admin')
                && $request->hasHeader('X-Portal-Key', 'test-key');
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
                && str_contains($request->body(), 'liste.xlsx')
                && $request->hasHeader('Authorization', 'Bearer secret-token-is_admin')
                && $request->hasHeader('X-Portal-Key', 'test-key');
        });
    }

    public function test_upstream_conflict_and_validation_messages_pass_through(): void
    {
        $cookie = $this->login('is_admin', [
            'http://reonix.test/api/v1/integrations/portal/desk/reos/contracts/9' => Http::response([
                'error' => 'not_auto_passived',
                'message' => 'Bu portföy otomatik pasife çekilmedi.',
                'password' => 'hidden',
            ], 409),
            'http://reonix.test/api/v1/integrations/portal/desk/reos/stale-settings' => Http::response([
                'error' => 'validation',
                'message' => 'Gün sayısı geçersiz.',
                'errors' => ['days' => ['Gün sayısı 7 ile 365 arasında olmalı.']],
            ], 422),
        ]);

        $this->callWith($cookie)
            ->patchJson('/api/v1/portal/hq/reos/contracts/9', ['contract_type' => 'general'])
            ->assertStatus(409)
            ->assertJsonPath('error', 'not_auto_passived')
            ->assertJsonPath('message', 'Bu portföy otomatik pasife çekilmedi.')
            ->assertJsonMissingPath('password');

        $this->callWith($cookie)
            ->putJson('/api/v1/portal/hq/reos/stale-settings', [
                'enabled' => true,
                'days' => 1,
                'warn_days_before' => 0,
            ])
            ->assertStatus(422)
            ->assertJsonPath('message', 'Gün sayısı geçersiz.')
            ->assertJsonPath('errors.days.0', 'Gün sayısı 7 ile 365 arasında olmalı.');
    }

    public function test_upstream_server_error_is_unavailable(): void
    {
        $cookie = $this->login('franchise_admin', [
            'http://reonix.test/api/v1/integrations/portal/desk/reos/portfolios*' => Http::response([
                'message' => 'SQLSTATE secret',
            ], 500),
        ]);

        $this->callWith($cookie)
            ->getJson('/api/v1/portal/hq/reos/portfolios')
            ->assertStatus(422)
            ->assertExactJson(['message' => 'İşlem şu anda tamamlanamadı. Lütfen yeniden deneyin.']);
    }

    public function test_eids_proxy_forwards_only_whitelisted_keys(): void
    {
        $cookie = $this->login('is_admin', [
            'http://reonix.test/api/v1/integrations/portal/desk/reos/portfolios?*' => Http::response([
                'data' => [['id' => 8, 'eids_expiry_warning' => true]],
                'meta' => ['current_page' => 1, 'last_page' => 1, 'per_page' => 25, 'total' => 1, 'eids_warning_count' => 2],
                'counts' => ['eids_warning_count' => 2],
            ], 200),
            'http://reonix.test/api/v1/integrations/portal/desk/reos/portfolios/8/eids' => Http::response([
                'data' => ['eids_code' => 'TKN-1', 'eids_tapu_durumu' => 'var', 'missing' => []],
            ], 200),
            'http://reonix.test/api/v1/integrations/portal/desk/reos/portfolios/8/eids/restart' => Http::response([
                'data' => ['eids_status' => 'pending', 'restart' => ['at' => '2026-12-03', 'by_user_id' => 1]],
                'message' => 'EİDS süreci yeniden başlatıldı.',
            ], 200),
        ]);

        $this->callWith($cookie)
            ->getJson('/api/v1/portal/hq/reos/portfolios?eids_expiring=1&eids_expires_before=2026-12-31&eids_expires_after=2026-12-01&eids_authorized=0&notes=secret')
            ->assertOk()
            ->assertJsonPath('meta.eids_warning_count', 2)
            ->assertJsonPath('counts.eids_warning_count', 2);

        Http::assertSent(function ($request) {
            if ($request->method() !== 'GET') {
                return false;
            }
            $parts = parse_url($request->url());
            if (($parts['path'] ?? '') !== '/api/v1/integrations/portal/desk/reos/portfolios') {
                return false;
            }
            parse_str((string) ($parts['query'] ?? ''), $query);

            return ($query['eids_expiring'] ?? null) === '1'
                && ($query['eids_expires_before'] ?? null) === '2026-12-31'
                && ($query['eids_expires_after'] ?? null) === '2026-12-01'
                && ($query['eids_authorized'] ?? null) === '0'
                && ! array_key_exists('notes', $query);
        });

        $this->callWith($cookie)
            ->putJson('/api/v1/portal/hq/reos/portfolios/8/eids', [
                'eids_tapu_durumu' => 'var',
                'eids_owner_edevlet_access' => 'yok',
                'eids_brand_site_publish' => false,
                'eids_authority_contract_upload' => true,
                'tasinmaz_kimlik_no' => 'TKN-1',
                'uavt_code' => '123',
                'eids_expires_at' => '2026-12-31',
                'eids_status' => 'active',
                'reason' => 'nope',
                'notes' => 'secret',
            ])
            ->assertOk()
            ->assertJsonPath('data.eids_code', 'TKN-1');

        Http::assertSent(function ($request) {
            if ($request->method() !== 'PUT') {
                return false;
            }
            $parts = parse_url($request->url());
            if (($parts['path'] ?? '') !== '/api/v1/integrations/portal/desk/reos/portfolios/8/eids') {
                return false;
            }
            $body = json_decode($request->body(), true);

            return is_array($body)
                && ($body['eids_tapu_durumu'] ?? null) === 'var'
                && ($body['eids_owner_edevlet_access'] ?? null) === 'yok'
                && ($body['eids_brand_site_publish'] ?? null) === false
                && ($body['eids_authority_contract_upload'] ?? null) === true
                && ($body['tasinmaz_kimlik_no'] ?? null) === 'TKN-1'
                && ($body['uavt_code'] ?? null) === '123'
                && ($body['eids_expires_at'] ?? null) === '2026-12-31'
                && ! array_key_exists('eids_status', $body)
                && ! array_key_exists('reason', $body)
                && ! array_key_exists('notes', $body)
                && $request->hasHeader('X-Portal-Key', 'test-key');
        });

        $this->callWith($cookie)
            ->postJson('/api/v1/portal/hq/reos/portfolios/8/eids/restart', [
                'reason' => 'Yeniden',
                'eids_code' => 'nope',
            ])
            ->assertOk()
            ->assertJsonPath('data.eids_status', 'pending')
            ->assertJsonPath('message', 'EİDS süreci yeniden başlatıldı.');

        Http::assertSent(function ($request) {
            if ($request->method() !== 'POST') {
                return false;
            }
            $parts = parse_url($request->url());
            if (($parts['path'] ?? '') !== '/api/v1/integrations/portal/desk/reos/portfolios/8/eids/restart') {
                return false;
            }
            $body = json_decode($request->body(), true);

            return is_array($body)
                && ($body['reason'] ?? null) === 'Yeniden'
                && ! array_key_exists('eids_code', $body)
                && count($body) === 1;
        });
    }

    public function test_eids_validation_message_passes_through(): void
    {
        $cookie = $this->login('is_admin', [
            'http://reonix.test/api/v1/integrations/portal/desk/reos/portfolios/8/eids' => Http::response([
                'error' => 'validation',
                'message' => 'Muaf portföyün EİDS süreci yeniden başlatılamaz.',
                'errors' => ['eids_status' => ['Muaf portföyün EİDS süreci yeniden başlatılamaz.']],
                'token' => 'hidden',
            ], 422),
        ]);

        $this->callWith($cookie)
            ->putJson('/api/v1/portal/hq/reos/portfolios/8/eids', ['eids_tapu_durumu' => 'var'])
            ->assertStatus(422)
            ->assertJsonPath('message', 'Muaf portföyün EİDS süreci yeniden başlatılamaz.')
            ->assertJsonPath('errors.eids_status.0', 'Muaf portföyün EİDS süreci yeniden başlatılamaz.')
            ->assertJsonMissingPath('token');
    }

    public function test_read_only_franchise_cannot_write_eids(): void
    {
        $cookie = $this->login('franchise_staff', [
            'http://reonix.test/api/v1/integrations/portal/desk/reos/*' => Http::response(['data' => []], 200),
        ]);

        $this->callWith($cookie)
            ->putJson('/api/v1/portal/hq/reos/portfolios/8/eids', ['eids_tapu_durumu' => 'var'])
            ->assertForbidden();

        $this->callWith($cookie)
            ->postJson('/api/v1/portal/hq/reos/portfolios/8/eids/restart', ['reason' => 'Hayır'])
            ->assertForbidden();

        Http::assertNotSent(function ($request) {
            return str_contains($request->url(), '/desk/reos/');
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
            ->assertExactJson(['message' => 'İşlem şu anda tamamlanamadı. Lütfen yeniden deneyin.']);
    }

    public function test_missing_portal_key_is_unavailable(): void
    {
        $cookie = $this->login('franchise_admin', [
            'http://reonix.test/api/v1/integrations/portal/desk/reos/*' => Http::response(['data' => []], 200),
        ]);
        config(['reonix.portal_key' => '']);

        $this->callWith($cookie)
            ->getJson('/api/v1/portal/hq/reos/portfolios')
            ->assertStatus(422)
            ->assertExactJson(['message' => 'İşlem şu anda tamamlanamadı. Lütfen yeniden deneyin.']);

        Http::assertNotSent(function ($request) {
            return str_contains($request->url(), '/desk/reos/');
        });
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

    public function test_eids_state_filter_and_publish_fields_pass_through_proxy(): void
    {
        $cookie = $this->login('is_admin', [
            'http://reonix.test/api/v1/integrations/portal/desk/reos/portfolios?*' => Http::response([
                'data' => [
                    ['id' => 8, 'eids_status' => 'exempt', 'eids_authorized' => true, 'publish_badge' => null, 'eids_display_state' => 'legacy_exempt'],
                    ['id' => 9, 'eids_status' => null, 'eids_authorized' => false, 'publish_badge' => 'exempt', 'eids_display_state' => 'exempt'],
                ],
                'meta' => ['current_page' => 1, 'last_page' => 1, 'per_page' => 25, 'total' => 2],
            ], 200),
        ]);

        $this->callWith($cookie)
            ->getJson('/api/v1/portal/hq/reos/portfolios?eids_state=legacy_exempt&eids_authorized=1')
            ->assertOk()
            ->assertJsonPath('data.0.eids_display_state', 'legacy_exempt')
            ->assertJsonPath('data.0.publish_badge', null)
            ->assertJsonPath('data.1.publish_badge', 'exempt')
            ->assertJsonPath('data.1.eids_display_state', 'exempt');

        Http::assertSent(function ($request) {
            $parts = parse_url($request->url());
            if (($parts['path'] ?? '') !== '/api/v1/integrations/portal/desk/reos/portfolios') {
                return false;
            }
            parse_str((string) ($parts['query'] ?? ''), $query);

            return ($query['eids_state'] ?? null) === 'legacy_exempt'
                && ($query['eids_authorized'] ?? null) === '1';
        });
    }

    private function callWith(\Symfony\Component\HttpFoundation\Cookie $cookie): self
    {
        return $this->withCredentials()->withUnencryptedCookie($cookie->getName(), $cookie->getValue());
    }
}
