<?php

namespace Tests\Feature;

use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Http;
use Tests\TestCase;

class PortalForwardTest extends TestCase
{
    use RefreshDatabase;

    public function test_portal_login_does_not_return_the_upstream_token(): void
    {
        config(['reonix.base_url' => 'http://reonix.test', 'reonix.portal_key' => 'test-key']);
        Http::fake([
            'http://reonix.test/*' => Http::response([
                'data' => [
                    'token' => 'secret-token',
                    'user' => [
                        'id' => 1,
                        'first_name' => 'Ada',
                        'last_name' => 'Yılmaz',
                        'email' => 'ada@example.com',
                        'is_admin' => true,
                        'offices' => [],
                    ],
                ],
            ], 200),
        ]);

        $response = $this->postJson('/api/v1/portal/session', [
            'email' => 'ada@example.com',
            'password' => 'secret',
        ])->assertOk();

        $response->assertJsonMissingPath('data.token');
        $response->assertJsonPath('data.user.first_name', 'Ada');
        $this->assertStringNotContainsString('reonix', strtolower($response->getContent()));
        $this->assertNotEmpty($response->getCookie('startkey_portal', false));
    }

    public function test_portal_data_routes_reject_a_missing_session(): void
    {
        $this->getJson('/api/v1/portal/session')->assertUnauthorized();
        $this->getJson('/api/v1/portal/applications')->assertUnauthorized();
        $this->postJson('/api/v1/portal/offices/1/agents', [])->assertUnauthorized();
        $this->getJson('/api/v1/portal/desk/stats')->assertUnauthorized();
        $this->getJson('/api/v1/portal/desk/consultants')->assertUnauthorized();
        $this->getJson('/api/v1/portal/desk/portfolios')->assertUnauthorized();
        $this->getJson('/api/v1/portal/desk/portfolios/counts')->assertUnauthorized();
        $this->postJson('/api/v1/portal/desk/portfolios/8/approve')->assertUnauthorized();
        $this->postJson('/api/v1/portal/desk/offices', ['office_name' => 'Bornova'])->assertUnauthorized();
        $this->postJson('/api/v1/portal/desk/consultants', [
            'office_id' => 1,
            'first_name' => 'Can',
            'last_name' => 'Demir',
            'email' => 'can@example.com',
        ])->assertUnauthorized();
        $this->getJson('/api/v1/portal/desk/roles')->assertUnauthorized();
        $this->postJson('/api/v1/portal/desk/roles', ['name' => 'Closer'])->assertUnauthorized();
        $this->getJson('/api/v1/portal/desk/titles')->assertUnauthorized();
        $this->postJson('/api/v1/portal/desk/titles', ['name' => 'Kıdemli'])->assertUnauthorized();
        $this->postJson('/api/v1/portal/desk/portfolios/catalogue-batch', [
            'ids' => [8],
            'action' => 'approve',
        ])->assertUnauthorized();
        $this->putJson('/api/v1/portal/offices/1/location', ['latitude' => 41, 'longitude' => 29])->assertUnauthorized();
        $this->getJson('/api/v1/portal/offices/1/users')->assertUnauthorized();
        $this->putJson('/api/v1/portal/offices/1/users/2/password', ['password' => 'long-enough'])->assertUnauthorized();
        $this->deleteJson('/api/v1/portal/session')->assertOk();
    }

    public function test_desk_stats_are_forwarded_to_the_franchise_desk(): void
    {
        config(['reonix.base_url' => 'http://reonix.test', 'reonix.portal_key' => 'test-key']);
        Http::fake([
            'http://reonix.test/api/v1/integrations/portal/session' => Http::response([
                'data' => ['token' => 'secret-token', 'user' => ['id' => 1, 'first_name' => 'Ada']],
            ], 200),
            'http://reonix.test/api/v1/integrations/portal/desk/stats' => Http::response([
                'data' => ['offices' => ['total' => 3]],
            ], 200),
        ]);

        $cookie = $this->postJson('/api/v1/portal/session', [
            'email' => 'ada@example.com',
            'password' => 'secret',
        ])->assertOk()->getCookie('startkey_portal', false);

        $this->withCredentials()
            ->withUnencryptedCookie($cookie->getName(), $cookie->getValue())
            ->getJson('/api/v1/portal/desk/stats')
            ->assertOk()
            ->assertJsonPath('data.offices.total', 3);

        Http::assertSent(fn ($request) => $request->url() === 'http://reonix.test/api/v1/integrations/portal/desk/stats'
            && $request->hasHeader('Authorization', 'Bearer secret-token'));
    }

    public function test_desk_consultants_forward_the_query_and_keep_contact_and_pagination(): void
    {
        config(['reonix.base_url' => 'http://reonix.test', 'reonix.portal_key' => 'test-key']);
        Http::fake([
            'http://reonix.test/api/v1/integrations/portal/session' => Http::response([
                'data' => ['token' => 'secret-token', 'user' => ['id' => 1, 'first_name' => 'Ada']],
            ], 200),
            'http://reonix.test/api/v1/integrations/portal/desk/consultants*' => Http::response([
                'data' => [[
                    'id' => 3,
                    'name' => 'Ada',
                    'email' => 'ada@example.com',
                    'phone' => '05000000000',
                    'office' => ['id' => 10, 'name' => 'Karşıyaka'],
                ]],
                'pagination' => [
                    'current_page' => 2,
                    'per_page' => 20,
                    'total_items' => 21,
                    'total_pages' => 2,
                ],
            ], 200),
        ]);

        $cookie = $this->postJson('/api/v1/portal/session', [
            'email' => 'ada@example.com',
            'password' => 'secret',
        ])->assertOk()->getCookie('startkey_portal', false);

        $this->withCredentials()
            ->withUnencryptedCookie($cookie->getName(), $cookie->getValue())
            ->getJson('/api/v1/portal/desk/consultants?q=ada&office_id=10&page=2&per_page=20')
            ->assertOk()
            ->assertJsonPath('data.0.email', 'ada@example.com')
            ->assertJsonPath('data.0.phone', '05000000000')
            ->assertJsonPath('pagination.current_page', 2)
            ->assertJsonPath('pagination.per_page', 20)
            ->assertJsonPath('pagination.total_items', 21)
            ->assertJsonPath('pagination.total_pages', 2);

        Http::assertSent(function ($request) {
            if ($request->method() !== 'GET') {
                return false;
            }
            $parts = parse_url($request->url());
            if (($parts['host'] ?? '') !== 'reonix.test' || ($parts['path'] ?? '') !== '/api/v1/integrations/portal/desk/consultants') {
                return false;
            }
            parse_str((string) ($parts['query'] ?? ''), $query);

            return ($query['q'] ?? null) === 'ada'
                && (string) ($query['office_id'] ?? '') === '10'
                && (string) ($query['page'] ?? '') === '2'
                && (string) ($query['per_page'] ?? '') === '20'
                && $request->hasHeader('Authorization', 'Bearer secret-token');
        });
    }

    public function test_desk_portfolios_forward_status_and_keep_pagination(): void
    {
        config(['reonix.base_url' => 'http://reonix.test', 'reonix.portal_key' => 'test-key']);
        Http::fake([
            'http://reonix.test/api/v1/integrations/portal/session' => Http::response([
                'data' => ['token' => 'secret-token', 'user' => ['id' => 1, 'first_name' => 'Ada']],
            ], 200),
            'http://reonix.test/api/v1/integrations/portal/desk/portfolios*' => Http::response([
                'data' => [[
                    'id' => 8,
                    'title' => 'Daire',
                    'status' => 'held',
                ]],
                'pagination' => [
                    'current_page' => 1,
                    'per_page' => 20,
                    'total_items' => 1,
                    'total_pages' => 1,
                ],
            ], 200),
        ]);

        $cookie = $this->postJson('/api/v1/portal/session', [
            'email' => 'ada@example.com',
            'password' => 'secret',
        ])->assertOk()->getCookie('startkey_portal', false);

        $this->withCredentials()
            ->withUnencryptedCookie($cookie->getName(), $cookie->getValue())
            ->getJson('/api/v1/portal/desk/portfolios?status=held&q=daire&office_id=10&page=1')
            ->assertOk()
            ->assertJsonPath('data.0.title', 'Daire')
            ->assertJsonPath('data.0.status', 'held')
            ->assertJsonPath('pagination.current_page', 1)
            ->assertJsonPath('pagination.total_pages', 1);

        Http::assertSent(function ($request) {
            if ($request->method() !== 'GET') {
                return false;
            }
            $parts = parse_url($request->url());
            if (($parts['host'] ?? '') !== 'reonix.test' || ($parts['path'] ?? '') !== '/api/v1/integrations/portal/desk/portfolios') {
                return false;
            }
            parse_str((string) ($parts['query'] ?? ''), $query);

            return ($query['status'] ?? null) === 'held'
                && ($query['q'] ?? null) === 'daire'
                && (string) ($query['office_id'] ?? '') === '10'
                && (string) ($query['page'] ?? '') === '1'
                && $request->hasHeader('Authorization', 'Bearer secret-token');
        });
    }

    public function test_desk_portfolios_forward_counts_with_pagination(): void
    {
        config(['reonix.base_url' => 'http://reonix.test', 'reonix.portal_key' => 'test-key']);
        Http::fake([
            'http://reonix.test/api/v1/integrations/portal/session' => Http::response([
                'data' => ['token' => 'secret-token', 'user' => ['id' => 1, 'first_name' => 'Ada']],
            ], 200),
            'http://reonix.test/api/v1/integrations/portal/desk/portfolios*' => Http::response([
                'data' => [[
                    'id' => 8,
                    'title' => 'Daire',
                    'status' => 'pending',
                ]],
                'pagination' => [
                    'current_page' => 1,
                    'per_page' => 20,
                    'total_items' => 4,
                    'total_pages' => 1,
                ],
                'counts' => ['pending' => 4, 'listed' => 9, 'held' => 2],
            ], 200),
        ]);

        $cookie = $this->postJson('/api/v1/portal/session', [
            'email' => 'ada@example.com',
            'password' => 'secret',
        ])->assertOk()->getCookie('startkey_portal', false);

        $this->withCredentials()
            ->withUnencryptedCookie($cookie->getName(), $cookie->getValue())
            ->getJson('/api/v1/portal/desk/portfolios?status=pending&q=daire&office_id=10&page=1&per_page=20')
            ->assertOk()
            ->assertJsonPath('data.0.status', 'pending')
            ->assertJsonPath('pagination.current_page', 1)
            ->assertJsonPath('pagination.per_page', 20)
            ->assertJsonPath('pagination.total_items', 4)
            ->assertJsonPath('pagination.total_pages', 1)
            ->assertJsonPath('counts.pending', 4)
            ->assertJsonPath('counts.listed', 9)
            ->assertJsonPath('counts.held', 2);

        Http::assertSent(function ($request) {
            if ($request->method() !== 'GET') {
                return false;
            }
            $parts = parse_url($request->url());
            if (($parts['host'] ?? '') !== 'reonix.test' || ($parts['path'] ?? '') !== '/api/v1/integrations/portal/desk/portfolios') {
                return false;
            }
            parse_str((string) ($parts['query'] ?? ''), $query);

            return ($query['status'] ?? null) === 'pending'
                && ($query['q'] ?? null) === 'daire'
                && (string) ($query['office_id'] ?? '') === '10'
                && (string) ($query['page'] ?? '') === '1'
                && (string) ($query['per_page'] ?? '') === '20'
                && $request->hasHeader('Authorization', 'Bearer secret-token');
        });
    }

    public function test_desk_portfolio_counts_are_forwarded(): void
    {
        config(['reonix.base_url' => 'http://reonix.test', 'reonix.portal_key' => 'test-key']);
        Http::fake([
            'http://reonix.test/api/v1/integrations/portal/session' => Http::response([
                'data' => ['token' => 'secret-token', 'user' => ['id' => 1, 'first_name' => 'Ada']],
            ], 200),
            'http://reonix.test/api/v1/integrations/portal/desk/portfolios/counts' => Http::response([
                'counts' => ['pending' => 4, 'listed' => 9, 'held' => 2],
            ], 200),
        ]);

        $cookie = $this->postJson('/api/v1/portal/session', [
            'email' => 'ada@example.com',
            'password' => 'secret',
        ])->assertOk()->getCookie('startkey_portal', false);

        $this->withCredentials()
            ->withUnencryptedCookie($cookie->getName(), $cookie->getValue())
            ->getJson('/api/v1/portal/desk/portfolios/counts')
            ->assertOk()
            ->assertJsonPath('counts.pending', 4)
            ->assertJsonPath('counts.listed', 9)
            ->assertJsonPath('counts.held', 2);

        Http::assertSent(fn ($request) => $request->method() === 'GET'
            && $request->url() === 'http://reonix.test/api/v1/integrations/portal/desk/portfolios/counts'
            && $request->hasHeader('Authorization', 'Bearer secret-token'));
    }

    public function test_desk_portfolio_approve_is_forwarded(): void
    {
        config(['reonix.base_url' => 'http://reonix.test', 'reonix.portal_key' => 'test-key']);
        Http::fake([
            'http://reonix.test/api/v1/integrations/portal/session' => Http::response([
                'data' => ['token' => 'secret-token', 'user' => ['id' => 1, 'first_name' => 'Ada']],
            ], 200),
            'http://reonix.test/api/v1/integrations/portal/desk/portfolios/8/approve' => Http::response([
                'data' => ['id' => 8, 'status' => 'listed'],
            ], 200),
        ]);

        $cookie = $this->postJson('/api/v1/portal/session', [
            'email' => 'ada@example.com',
            'password' => 'secret',
        ])->assertOk()->getCookie('startkey_portal', false);

        $this->withCredentials()
            ->withUnencryptedCookie($cookie->getName(), $cookie->getValue())
            ->postJson('/api/v1/portal/desk/portfolios/8/approve')
            ->assertOk()
            ->assertJsonPath('data.id', 8)
            ->assertJsonPath('data.status', 'listed');

        Http::assertSent(fn ($request) => $request->method() === 'POST'
            && $request->url() === 'http://reonix.test/api/v1/integrations/portal/desk/portfolios/8/approve'
            && $request->hasHeader('Authorization', 'Bearer secret-token'));
    }

    public function test_desk_portfolio_catalogue_batch_forwards_ids_and_action(): void
    {
        config(['reonix.base_url' => 'http://reonix.test', 'reonix.portal_key' => 'test-key']);
        Http::fake([
            'http://reonix.test/api/v1/integrations/portal/session' => Http::response([
                'data' => ['token' => 'secret-token', 'user' => ['id' => 1, 'first_name' => 'Ada']],
            ], 200),
            'http://reonix.test/api/v1/integrations/portal/desk/portfolios/catalogue-batch' => Http::response([
                'data' => ['updated' => 2],
            ], 200),
        ]);

        $cookie = $this->postJson('/api/v1/portal/session', [
            'email' => 'ada@example.com',
            'password' => 'secret',
        ])->assertOk()->getCookie('startkey_portal', false);
        $desk = fn () => $this->withCredentials()->withUnencryptedCookie($cookie->getName(), $cookie->getValue());

        $desk()->postJson('/api/v1/portal/desk/portfolios/catalogue-batch', [
            'ids' => [8, 9],
            'action' => 'hold',
        ])->assertOk()->assertJsonPath('data.updated', 2);

        $desk()->postJson('/api/v1/portal/desk/portfolios/catalogue-batch', [
            'ids' => [8, 9],
            'action' => 'approve',
        ])->assertOk()->assertJsonPath('data.updated', 2);

        $desk()->postJson('/api/v1/portal/desk/portfolios/catalogue-batch', [
            'ids' => [8],
            'action' => 'archive',
        ])->assertStatus(422);

        Http::assertSent(fn ($request) => $request->method() === 'POST'
            && $request->url() === 'http://reonix.test/api/v1/integrations/portal/desk/portfolios/catalogue-batch'
            && $request['action'] === 'hold'
            && $request['ids'] === [8, 9]
            && $request->hasHeader('Authorization', 'Bearer secret-token'));
        Http::assertSent(fn ($request) => $request->method() === 'POST'
            && $request->url() === 'http://reonix.test/api/v1/integrations/portal/desk/portfolios/catalogue-batch'
            && $request['action'] === 'approve'
            && $request['ids'] === [8, 9]
            && $request->hasHeader('Authorization', 'Bearer secret-token'));
        Http::assertSentCount(3);
    }

    public function test_desk_lists_default_pagination_when_upstream_omits_it(): void
    {
        config(['reonix.base_url' => 'http://reonix.test', 'reonix.portal_key' => 'test-key']);
        Http::fake([
            'http://reonix.test/api/v1/integrations/portal/session' => Http::response([
                'data' => ['token' => 'secret-token', 'user' => ['id' => 1, 'first_name' => 'Ada', 'email' => 'ada@example.com']],
            ], 200),
            'http://reonix.test/api/v1/integrations/portal/desk/consultants*' => Http::response([
                'data' => [['id' => 3, 'name' => 'Ada', 'email' => 'ada@example.com']],
            ], 200),
        ]);

        $cookie = $this->postJson('/api/v1/portal/session', [
            'email' => 'ada@example.com',
            'password' => 'secret',
        ])->assertOk()->getCookie('startkey_portal', false);

        $this->withCredentials()
            ->withUnencryptedCookie($cookie->getName(), $cookie->getValue())
            ->getJson('/api/v1/portal/desk/consultants')
            ->assertOk()
            ->assertJsonPath('pagination.current_page', 1)
            ->assertJsonPath('pagination.per_page', 20)
            ->assertJsonPath('pagination.total_items', 0)
            ->assertJsonPath('pagination.total_pages', 0);
    }

    public function test_an_office_user_password_is_forwarded_without_being_stored_here(): void
    {
        config(['reonix.base_url' => 'http://reonix.test', 'reonix.portal_key' => 'test-key']);
        Http::fake([
            'http://reonix.test/api/v1/integrations/portal/session' => Http::response([
                'data' => ['token' => 'secret-token', 'user' => ['id' => 1, 'first_name' => 'Ada']],
            ], 200),
            'http://reonix.test/api/v1/integrations/portal/offices/4/users/9/password' => Http::response([
                'data' => ['updated' => true],
            ], 200),
        ]);

        $cookie = $this->postJson('/api/v1/portal/session', [
            'email' => 'ada@example.com',
            'password' => 'secret',
        ])->assertOk()->getCookie('startkey_portal', false);

        $this->withCredentials()
            ->withUnencryptedCookie($cookie->getName(), $cookie->getValue())
            ->putJson('/api/v1/portal/offices/4/users/9/password', ['password' => 'new-pass-1'])
            ->assertOk()
            ->assertJsonPath('data.updated', true);

        Http::assertSent(fn ($request) => $request->url() === 'http://reonix.test/api/v1/integrations/portal/offices/4/users/9/password'
            && $request['password'] === 'new-pass-1'
            && $request->hasHeader('Authorization', 'Bearer secret-token'));
    }

    public function test_an_office_pin_is_forwarded_and_validated(): void
    {
        config(['reonix.base_url' => 'http://reonix.test', 'reonix.portal_key' => 'test-key']);
        Http::fake([
            'http://reonix.test/api/v1/integrations/portal/session' => Http::response([
                'data' => ['token' => 'secret-token', 'user' => ['id' => 1, 'first_name' => 'Ada']],
            ], 200),
            'http://reonix.test/api/v1/integrations/portal/offices/4/location' => Http::response([
                'data' => ['id' => 4, 'latitude' => 40.9876543, 'longitude' => 29.0251],
            ], 200),
        ]);

        $cookie = $this->postJson('/api/v1/portal/session', [
            'email' => 'ada@example.com',
            'password' => 'secret',
        ])->assertOk()->getCookie('startkey_portal', false);
        $desk = fn () => $this->withCredentials()->withUnencryptedCookie($cookie->getName(), $cookie->getValue());

        $desk()->putJson('/api/v1/portal/offices/4/location', ['latitude' => 40.9876543, 'longitude' => 29.0251])
            ->assertOk()
            ->assertJsonPath('data.latitude', 40.9876543);
        $desk()->putJson('/api/v1/portal/offices/4/location', ['latitude' => 120, 'longitude' => 29])->assertStatus(422);
        $desk()->putJson('/api/v1/portal/offices/4/location', ['latitude' => 41])->assertStatus(422);

        Http::assertSent(fn ($request) => $request->url() === 'http://reonix.test/api/v1/integrations/portal/offices/4/location'
            && $request->method() === 'PUT'
            && $request['latitude'] == 40.9876543
            && $request->hasHeader('Authorization', 'Bearer secret-token'));
        Http::assertSentCount(2);
    }

    public function test_desk_store_office_is_forwarded(): void
    {
        config(['reonix.base_url' => 'http://reonix.test', 'reonix.portal_key' => 'test-key']);
        Http::fake([
            'http://reonix.test/api/v1/integrations/portal/session' => Http::response([
                'data' => ['token' => 'secret-token', 'user' => ['id' => 1, 'first_name' => 'Ada']],
            ], 200),
            'http://reonix.test/api/v1/integrations/portal/desk/offices' => Http::response([
                'data' => ['id' => 12, 'name' => 'Bornova', 'package_code' => 'startkey'],
            ], 201),
        ]);

        $cookie = $this->postJson('/api/v1/portal/session', [
            'email' => 'ada@example.com',
            'password' => 'secret',
        ])->assertOk()->getCookie('startkey_portal', false);

        $this->withCredentials()
            ->withUnencryptedCookie($cookie->getName(), $cookie->getValue())
            ->postJson('/api/v1/portal/desk/offices', [
                'office_name' => 'Bornova',
                'owner_first_name' => 'Ada',
                'owner_last_name' => 'Yılmaz',
                'owner_email' => 'ada.owner@example.com',
            ])
            ->assertCreated()
            ->assertJsonPath('data.id', 12)
            ->assertJsonPath('data.name', 'Bornova')
            ->assertJsonPath('message', 'Ofis eklendi.');

        Http::assertSent(fn ($request) => $request->method() === 'POST'
            && $request->url() === 'http://reonix.test/api/v1/integrations/portal/desk/offices'
            && $request->hasHeader('Authorization', 'Bearer secret-token')
            && $request['office_name'] === 'Bornova'
            && $request['owner_email'] === 'ada.owner@example.com');
    }

    public function test_desk_store_consultant_is_forwarded(): void
    {
        config(['reonix.base_url' => 'http://reonix.test', 'reonix.portal_key' => 'test-key']);
        Http::fake([
            'http://reonix.test/api/v1/integrations/portal/session' => Http::response([
                'data' => ['token' => 'secret-token', 'user' => ['id' => 1, 'first_name' => 'Ada']],
            ], 200),
            'http://reonix.test/api/v1/integrations/portal/desk/consultants' => Http::response([
                'data' => ['id' => 44, 'email' => 'can.demir@example.com', 'role' => 'agent', 'office_id' => 7],
            ], 201),
        ]);

        $cookie = $this->postJson('/api/v1/portal/session', [
            'email' => 'ada@example.com',
            'password' => 'secret',
        ])->assertOk()->getCookie('startkey_portal', false);

        $this->withCredentials()
            ->withUnencryptedCookie($cookie->getName(), $cookie->getValue())
            ->postJson('/api/v1/portal/desk/consultants', [
                'office_id' => 7,
                'first_name' => 'Can',
                'last_name' => 'Demir',
                'email' => 'can.demir@example.com',
                'role' => 'agent',
            ])
            ->assertCreated()
            ->assertJsonPath('data.id', 44)
            ->assertJsonPath('data.role', 'agent')
            ->assertJsonPath('message', 'Danışman eklendi.');

        Http::assertSent(fn ($request) => $request->method() === 'POST'
            && $request->url() === 'http://reonix.test/api/v1/integrations/portal/desk/consultants'
            && $request->hasHeader('Authorization', 'Bearer secret-token')
            && $request['office_id'] === 7
            && $request['email'] === 'can.demir@example.com');
    }

    public function test_desk_store_office_forwards_a_forbidden_error(): void
    {
        config(['reonix.base_url' => 'http://reonix.test', 'reonix.portal_key' => 'test-key']);
        Http::fake([
            'http://reonix.test/api/v1/integrations/portal/session' => Http::response([
                'data' => ['token' => 'secret-token', 'user' => ['id' => 2, 'first_name' => 'Can']],
            ], 200),
            'http://reonix.test/api/v1/integrations/portal/desk/offices' => Http::response([
                'error' => 'forbidden',
            ], 403),
        ]);

        $cookie = $this->postJson('/api/v1/portal/session', [
            'email' => 'can@example.com',
            'password' => 'secret',
        ])->assertOk()->getCookie('startkey_portal', false);

        $this->withCredentials()
            ->withUnencryptedCookie($cookie->getName(), $cookie->getValue())
            ->postJson('/api/v1/portal/desk/offices', ['office_name' => 'Yetkisiz'])
            ->assertForbidden()
            ->assertJsonPath('message', 'Bu işlem için yetkiniz yok.');
    }

    public function test_desk_store_role_and_title_are_forwarded(): void
    {
        config(['reonix.base_url' => 'http://reonix.test', 'reonix.portal_key' => 'test-key']);
        Http::fake([
            'http://reonix.test/api/v1/integrations/portal/session' => Http::response([
                'data' => ['token' => 'secret-token', 'user' => ['id' => 1, 'first_name' => 'Ada']],
            ], 200),
            'http://reonix.test/api/v1/integrations/portal/desk/roles' => Http::response([
                'data' => ['id' => 9, 'name' => 'Closer', 'kind' => 'custom', 'scope_type' => 'network', 'permissions' => ['portfolio.view']],
            ], 201),
            'http://reonix.test/api/v1/integrations/portal/desk/titles' => Http::response([
                'data' => ['id' => 3, 'name' => 'Kıdemli Danışman'],
            ], 201),
        ]);

        $cookie = $this->postJson('/api/v1/portal/session', [
            'email' => 'ada@example.com',
            'password' => 'secret',
        ])->assertOk()->getCookie('startkey_portal', false);

        $this->withCredentials()
            ->withUnencryptedCookie($cookie->getName(), $cookie->getValue())
            ->postJson('/api/v1/portal/desk/roles', [
                'name' => 'Closer',
                'permissions' => ['portfolio.view'],
            ])
            ->assertCreated()
            ->assertJsonPath('data.name', 'Closer')
            ->assertJsonPath('message', 'Rol eklendi.');

        $this->withCredentials()
            ->withUnencryptedCookie($cookie->getName(), $cookie->getValue())
            ->postJson('/api/v1/portal/desk/titles', [
                'name' => 'Kıdemli Danışman',
            ])
            ->assertCreated()
            ->assertJsonPath('data.id', 3)
            ->assertJsonPath('message', 'Ünvan eklendi.');

        Http::assertSent(fn ($request) => $request->method() === 'POST'
            && $request->url() === 'http://reonix.test/api/v1/integrations/portal/desk/roles'
            && $request['name'] === 'Closer'
            && $request['permissions'] === ['portfolio.view']);
        Http::assertSent(fn ($request) => $request->method() === 'POST'
            && $request->url() === 'http://reonix.test/api/v1/integrations/portal/desk/titles'
            && $request['name'] === 'Kıdemli Danışman');
    }

    public function test_desk_store_role_forwards_forbidden_permissions(): void
    {
        config(['reonix.base_url' => 'http://reonix.test', 'reonix.portal_key' => 'test-key']);
        Http::fake([
            'http://reonix.test/api/v1/integrations/portal/session' => Http::response([
                'data' => ['token' => 'secret-token', 'user' => ['id' => 1, 'first_name' => 'Ada']],
            ], 200),
            'http://reonix.test/api/v1/integrations/portal/desk/roles' => Http::response([
                'error' => 'forbidden_permissions',
            ], 422),
        ]);

        $cookie = $this->postJson('/api/v1/portal/session', [
            'email' => 'ada@example.com',
            'password' => 'secret',
        ])->assertOk()->getCookie('startkey_portal', false);

        $this->withCredentials()
            ->withUnencryptedCookie($cookie->getName(), $cookie->getValue())
            ->postJson('/api/v1/portal/desk/roles', [
                'name' => 'AdminLike',
                'permissions' => ['admin.access'],
            ])
            ->assertStatus(422)
            ->assertJsonPath('message', 'Bu role sistem yönetimi yetkisi verilemez.');
    }

    public function test_portal_data_routes_allow_a_valid_session(): void
    {
        config(['reonix.base_url' => 'http://reonix.test', 'reonix.portal_key' => 'test-key']);
        Http::fake([
            'http://reonix.test/*' => Http::response([
                'data' => [
                    'token' => 'secret-token',
                    'user' => ['id' => 1, 'first_name' => 'Ada'],
                ],
            ], 200),
        ]);

        $login = $this->postJson('/api/v1/portal/session', [
            'email' => 'ada@example.com',
            'password' => 'secret',
        ])->assertOk();
        $cookie = $login->getCookie('startkey_portal', false);
        $this->assertNotNull($cookie);

        $this->withCredentials()
            ->withUnencryptedCookie($cookie->getName(), $cookie->getValue())
            ->getJson('/api/v1/portal/applications')
            ->assertOk()
            ->assertJsonPath('data.user.first_name', 'Ada');
    }

    public function test_consultant_page_resolves_without_calling_upstream(): void
    {
        $this->getJson('/api/v1/corporate?locale=tr&path=/tr/danisman-basvuru')
            ->assertOk()
            ->assertJsonPath('data.kind', 'consultant-application')
            ->assertJsonPath('data.formHeading', 'Danışman Başvurusu')
            ->assertJsonPath('data.positions.0.label', 'Gayrimenkul Danışmanı');

        $this->getJson('/api/v1/corporate?locale=en&path=/en/consultant-form')
            ->assertOk()
            ->assertJsonPath('data.captchaError', 'Verification is required.')
            ->assertJsonPath('data.positions.2.label', 'Office Assistant');

        $this->getJson('/api/v1/corporate?locale=de&path=/de/consultant-form')
            ->assertOk()
            ->assertJsonPath('data.captchaError', 'Verifizierung ist erforderlich.');
    }

    public function test_password_reset_forwards_the_confirmation_field(): void
    {
        config(['reonix.base_url' => 'http://reonix.test', 'reonix.portal_key' => 'test-key']);
        Http::fake([
            'http://reonix.test/api/v1/integrations/portal/reset-password' => Http::response([
                'data' => ['ok' => true],
            ], 200),
        ]);

        $this->postJson('/api/v1/portal/password/reset', [
            'token' => 'fake-reset-token',
            'password' => 'example-pass-1',
            'password_confirmation' => 'example-pass-1',
        ])->assertOk()
            ->assertJsonPath('message', 'Şifreniz güncellendi.');

        Http::assertSent(fn ($request) => $request->url() === 'http://reonix.test/api/v1/integrations/portal/reset-password'
            && $request['token'] === 'fake-reset-token'
            && $request['password'] === 'example-pass-1'
            && $request['password_confirmation'] === 'example-pass-1');
    }

    public function test_password_reset_rejects_a_missing_or_mismatched_confirmation(): void
    {
        config(['reonix.base_url' => 'http://reonix.test', 'reonix.portal_key' => 'test-key']);
        Http::fake([
            'http://reonix.test/*' => Http::response(['data' => ['ok' => true]], 200),
        ]);

        $this->postJson('/api/v1/portal/password/reset', [
            'token' => 'fake-reset-token',
            'password' => 'example-pass-1',
            'password_confirmation' => 'other-pass-2',
        ])->assertStatus(422);

        $this->postJson('/api/v1/portal/password/reset', [
            'token' => 'fake-reset-token',
            'password' => 'example-pass-1',
        ])->assertStatus(422);

        Http::assertNothingSent();
    }
}
