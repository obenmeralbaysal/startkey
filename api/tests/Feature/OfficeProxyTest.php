<?php

namespace Tests\Feature;

use Illuminate\Http\Client\Factory;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Http;
use PHPUnit\Framework\Attributes\DataProvider;
use Tests\TestCase;

class OfficeProxyTest extends TestCase
{

    public function test_office_proxy_forwards_an_allowed_path_and_hides_the_upstream(): void
    {
        $cookie = $this->login();
        Http::fake([
            'http://reonix.test/api/v1/portfolios*' => Http::response([
                'data' => [[
                    'id' => 5,
                    'title' => 'Ev',
                    'public_url' => 'http://crm.example/p/abc',
                    'photo' => 'http://reonix.test/storage/a.jpg',
                ]],
                'message' => 'Reonix kaydı',
            ]),
        ]);

        $response = $this->withCredentials()
            ->withUnencryptedCookie($cookie->getName(), $cookie->getValue())
            ->withHeader('X-Portal-Office', '7')
            ->getJson('/api/v1/portal/office/portfolios')
            ->assertOk();

        $response->assertJsonPath('data.0.title', 'Ev');
        $response->assertJsonPath('data.0.public_url', '/portal/share/presentation/abc');
        $response->assertJsonPath('data.0.photo', '/api/v1/portal/media/storage/a.jpg');
        $response->assertJsonPath('message', 'Portal kaydı');
        $this->assertStringNotContainsString('reonix', strtolower($response->getContent()));
        $this->assertStringNotContainsString('secret-token', $response->getContent());
        Http::assertSent(function ($request) {
            return $request->url() === 'http://reonix.test/api/v1/portfolios'
                && $request->hasHeader('Authorization', 'Bearer secret-token')
                && $request->hasHeader('X-Office-Id', '7');
        });
    }

    public function test_office_proxy_rejects_admin_and_foreign_offices(): void
    {
        $cookie = $this->login();
        Http::fake();

        $this->withCredentials()
            ->withUnencryptedCookie($cookie->getName(), $cookie->getValue())
            ->getJson('/api/v1/portal/office/admin/offices')
            ->assertNotFound();
        $this->withCredentials()
            ->withUnencryptedCookie($cookie->getName(), $cookie->getValue())
            ->withHeader('X-Portal-Office', '9')
            ->getJson('/api/v1/portal/office/portfolios')
            ->assertForbidden();
        Http::assertNothingSent();
    }

    public function test_office_proxy_requires_a_session(): void
    {
        $this->getJson('/api/v1/portal/office/portfolios')->assertUnauthorized();
    }

    public function test_switch_office_keeps_the_new_token_on_the_server(): void
    {
        $cookie = $this->login();
        Http::fake([
            'http://reonix.test/api/v1/auth/switch-office' => Http::response([
                'data' => ['token' => 'secret-2', 'user' => ['id' => 1]],
                'offices' => [['office_id' => 8, 'role_slug' => 'agent']],
            ]),
            'http://reonix.test/api/v1/me' => Http::response([
                'user' => ['id' => 1],
                'offices' => [['office_id' => 8, 'role_slug' => 'agent']],
            ]),
        ]);

        $this->withCredentials()
            ->withUnencryptedCookie($cookie->getName(), $cookie->getValue())
            ->postJson('/api/v1/portal/office/auth/switch-office', ['office_id' => 7])
            ->assertOk()
            ->assertJsonMissingPath('data.token');

        $this->withCredentials()
            ->withUnencryptedCookie($cookie->getName(), $cookie->getValue())
            ->withHeader('X-Portal-Office', '8')
            ->getJson('/api/v1/portal/office/me')
            ->assertOk();

        Http::assertSent(fn ($request) => str_ends_with($request->url(), '/api/v1/me')
            && $request->hasHeader('Authorization', 'Bearer secret-2')
            && $request->hasHeader('X-Office-Id', '8'));
    }

    public function test_watermark_flags_pass_through_and_default_false(): void
    {
        $cookie = $this->login();
        Http::fake([
            'http://reonix.test/api/v1/portfolios/5' => Http::response([
                'data' => [
                    'id' => 5,
                    'title' => 'Ev',
                    'status' => 'potential',
                    'type' => 'sale',
                    'price' => 1,
                    'media' => [
                        ['id' => 1, 'url' => 'http://reonix.test/storage/a.jpg', 'is_watermarked' => true],
                        ['id' => 2, 'url' => 'http://reonix.test/storage/b.jpg'],
                    ],
                ],
            ]),
            'http://reonix.test/api/v1/portfolios' => Http::response([
                'data' => [[
                    'id' => 6,
                    'title' => 'Arsa',
                    'status' => 'potential',
                    'type' => 'sale',
                    'price' => 2,
                ]],
            ]),
            'http://reonix.test/api/v1/portfolios/5/status' => Http::response([
                'message' => 'Bu portföy filigranlı.',
                'errors' => ['watermarked_media' => ['Bu portföy filigranlı.']],
            ], 422),
        ]);

        $this->withCredentials()
            ->withUnencryptedCookie($cookie->getName(), $cookie->getValue())
            ->withHeader('X-Portal-Office', '7')
            ->getJson('/api/v1/portal/office/portfolios/5')
            ->assertOk()
            ->assertJsonPath('data.has_watermarked_media', false)
            ->assertJsonPath('data.media.0.is_watermarked', true)
            ->assertJsonPath('data.media.1.is_watermarked', false)
            ->assertJsonPath('data.media.0.url', '/api/v1/portal/media/storage/a.jpg');

        $this->withCredentials()
            ->withUnencryptedCookie($cookie->getName(), $cookie->getValue())
            ->withHeader('X-Portal-Office', '7')
            ->getJson('/api/v1/portal/office/portfolios')
            ->assertOk()
            ->assertJsonPath('data.0.has_watermarked_media', false);

        $this->withCredentials()
            ->withUnencryptedCookie($cookie->getName(), $cookie->getValue())
            ->withHeader('X-Portal-Office', '7')
            ->postJson('/api/v1/portal/office/portfolios/5/status', ['status' => 'active'])
            ->assertStatus(422)
            ->assertJsonPath('errors.watermarked_media.0', 'Bu portföy filigranlı.');
    }

    public function test_public_share_proxy_is_limited_to_customer_links(): void
    {
        config(['reonix.base_url' => 'http://reonix.test', 'reonix.portal_key' => 'test-key']);
        Http::fake([
            'http://reonix.test/api/v1/public/magic-links/abc' => Http::response(['data' => ['title' => 'Sunum']]),
        ]);

        $this->getJson('/api/v1/portal/public/magic-links/abc')
            ->assertOk()
            ->assertJsonPath('data.title', 'Sunum');
        $this->getJson('/api/v1/portal/public/blog')->assertNotFound();
    }

    public function test_missing_location_filters_do_not_call_upstream(): void
    {
        $cookie = $this->login();
        Http::fake();

        foreach ([
            '/api/v1/portal/office/locations/districts',
            '/api/v1/portal/office/locations/districts?city_id=0',
            '/api/v1/portal/office/locations/neighborhoods',
            '/api/v1/portal/office/locations/neighborhoods?district_id=0',
        ] as $url) {
            $this->withCredentials()
                ->withUnencryptedCookie($cookie->getName(), $cookie->getValue())
                ->withHeader('X-Portal-Office', '7')
                ->getJson($url)
                ->assertStatus(422)
                ->assertJsonPath('data', []);
        }

        Http::assertNothingSent();
    }

    public function test_merkez_neighborhood_list_is_returned_but_other_location_lists_keep_the_limit(): void
    {
        $cookie = $this->login();
        $neighborhoods = [];
        for ($i = 1; $i <= 9687; $i++) {
            $neighborhoods[] = ['id' => $i, 'name' => 'Mahalle ' . $i, 'district_id' => 21];
        }
        $districts = [];
        for ($i = 1; $i <= 2001; $i++) {
            $districts[] = ['id' => $i, 'name' => 'Ilce ' . $i];
        }
        Http::fake([
            'http://reonix.test/api/v1/locations/neighborhoods*' => Http::response(['data' => $neighborhoods]),
            'http://reonix.test/api/v1/locations/districts*' => Http::response(['data' => $districts]),
        ]);

        $this->withCredentials()
            ->withUnencryptedCookie($cookie->getName(), $cookie->getValue())
            ->withHeader('X-Portal-Office', '7')
            ->getJson('/api/v1/portal/office/locations/neighborhoods?district_id=21')
            ->assertOk()
            ->assertJsonCount(9687, 'data');

        $this->withCredentials()
            ->withUnencryptedCookie($cookie->getName(), $cookie->getValue())
            ->withHeader('X-Portal-Office', '7')
            ->getJson('/api/v1/portal/office/locations/districts?city_id=6')
            ->assertStatus(422)
            ->assertJsonPath('message', 'Konum listesi yüklenemedi. Sayfayı yenileyip il ve ilçeyi yeniden seçin.');
    }

    public function test_a_real_district_filter_is_forwarded(): void
    {
        $cookie = $this->login();
        Http::fake([
            'http://reonix.test/api/v1/locations/neighborhoods*' => Http::response([
                'data' => [['id' => 3, 'name' => 'Alsancak', 'district_id' => 9]],
            ]),
        ]);

        $this->withCredentials()
            ->withUnencryptedCookie($cookie->getName(), $cookie->getValue())
            ->withHeader('X-Portal-Office', '7')
            ->getJson('/api/v1/portal/office/locations/neighborhoods?district_id=9')
            ->assertOk()
            ->assertJsonPath('data.0.name', 'Alsancak');

        Http::assertSent(fn ($request) => str_contains($request->url(), 'district_id=9'));
    }

    #[DataProvider('deniedSettings')]
    public function test_settings_the_role_cannot_open_are_forbidden(string $role, ?int $branchId, string $method, string $url): void
    {
        $cookie = $this->login([
            'role' => $role,
            'role_slug' => $role,
            'branch_id' => $branchId,
        ]);
        Http::fake();
        $call = $this->withCredentials()
            ->withUnencryptedCookie($cookie->getName(), $cookie->getValue())
            ->withHeader('X-Portal-Office', '7');
        $response = match ($method) {
            'put' => $call->putJson($url, []),
            'post' => $call->postJson($url, []),
            'patch' => $call->patchJson($url, []),
            'delete' => $call->deleteJson($url),
            default => $call->getJson($url),
        };

        $response->assertForbidden()->assertJsonPath('message', 'Bu ayara erişim yetkiniz yok.');
        Http::assertNothingSent();
    }

    public function test_owner_settings_are_forwarded_including_upstream_forbidden(): void
    {
        $cookie = $this->login();
        Http::fake([
            'http://reonix.test/api/v1/commission-policy' => Http::response(['message' => 'Yetkiniz yok.'], 403),
            'http://reonix.test/api/v1/badges' => Http::response(['data' => []]),
            'http://reonix.test/api/v1/team' => Http::response(['data' => []]),
            'http://reonix.test/api/v1/duty-roster/today' => Http::response(['data' => []]),
        ]);

        $this->withCredentials()
            ->withUnencryptedCookie($cookie->getName(), $cookie->getValue())
            ->withHeader('X-Portal-Office', '7')
            ->getJson('/api/v1/portal/office/commission-policy')
            ->assertForbidden()
            ->assertJsonPath('message', 'Yetkiniz yok.');
        $this->withCredentials()
            ->withUnencryptedCookie($cookie->getName(), $cookie->getValue())
            ->withHeader('X-Portal-Office', '7')
            ->getJson('/api/v1/portal/office/badges')
            ->assertOk();

        $manager = $this->login([
            'role' => 'office_manager',
            'role_slug' => 'office_manager',
            'branch_id' => null,
        ]);
        Http::fake([
            'http://reonix.test/api/v1/team' => Http::response(['data' => []]),
            'http://reonix.test/api/v1/offices/7' => Http::response(['data' => ['id' => 7]]),
            'http://reonix.test/api/v1/duty-roster/today' => Http::response(['data' => []]),
        ]);
        $this->withCredentials()
            ->withUnencryptedCookie($manager->getName(), $manager->getValue())
            ->withHeader('X-Portal-Office', '7')
            ->getJson('/api/v1/portal/office/team')
            ->assertOk();
        $this->withCredentials()
            ->withUnencryptedCookie($manager->getName(), $manager->getValue())
            ->withHeader('X-Portal-Office', '7')
            ->getJson('/api/v1/portal/office/offices/7')
            ->assertOk();
        $agent = $this->login([
            'role' => 'agent',
            'role_slug' => 'agent',
        ]);
        Http::fake([
            'http://reonix.test/api/v1/duty-roster/today' => Http::response(['data' => ['date' => '2026-10-26']]),
        ]);
        $this->withCredentials()
            ->withUnencryptedCookie($agent->getName(), $agent->getValue())
            ->withHeader('X-Portal-Office', '7')
            ->getJson('/api/v1/portal/office/duty-roster/today')
            ->assertOk();
    }

    public function test_office_settings_and_bulk_rate_follow_the_role_matrix(): void
    {
        $owner = $this->login();
        Http::fake([
            'http://reonix.test/api/v1/settings' => Http::response(['data' => ['office' => ['name' => 'Lider']]]),
            'http://reonix.test/api/v1/settings/office' => Http::response(['data' => ['name' => 'Lider']]),
            'http://reonix.test/api/v1/commission-policy/changes' => Http::response(['data' => ['status' => 'pending']]),
        ]);
        $call = $this->withCredentials()
            ->withUnencryptedCookie($owner->getName(), $owner->getValue())
            ->withHeader('X-Portal-Office', '7');
        $call->getJson('/api/v1/portal/office/settings')->assertOk()->assertJsonPath('data.office.name', 'Lider');
        $call->putJson('/api/v1/portal/office/settings/office', [
            'name' => 'Lider',
            'ttbs_no' => '3500000',
        ])->assertOk();
        $call->postJson('/api/v1/portal/office/commission-policy/changes', [
            'user_ids' => [4],
            'rate_percentage' => 12.5,
        ])->assertOk();

        $manager = $this->login([
            'role' => 'manager',
            'role_slug' => 'manager',
            'branch_id' => null,
        ]);
        Http::fake([
            'http://reonix.test/api/v1/settings' => Http::response(['data' => []]),
            'http://reonix.test/api/v1/settings/office' => Http::response(['data' => ['name' => 'Lider']]),
        ]);
        $this->withCredentials()
            ->withUnencryptedCookie($manager->getName(), $manager->getValue())
            ->withHeader('X-Portal-Office', '7')
            ->getJson('/api/v1/portal/office/settings/office')
            ->assertOk();
        $this->withCredentials()
            ->withUnencryptedCookie($manager->getName(), $manager->getValue())
            ->withHeader('X-Portal-Office', '7')
            ->putJson('/api/v1/portal/office/settings/office', ['name' => 'Lider'])
            ->assertForbidden();

        $lead = $this->login([
            'role' => 'office_manager',
            'role_slug' => 'office_manager',
            'branch_id' => null,
        ]);
        Http::fake([
            'http://reonix.test/api/v1/settings/office' => Http::response(['data' => ['name' => 'Lider']]),
        ]);
        $this->withCredentials()
            ->withUnencryptedCookie($lead->getName(), $lead->getValue())
            ->withHeader('X-Portal-Office', '7')
            ->putJson('/api/v1/portal/office/settings/office', [
                'name' => 'Lider',
                'phone' => '0232',
                'logo_url' => 'https://example.test/logo.png',
                'brand_color' => '#ffffff',
            ])
            ->assertOk();
        Http::assertSent(function ($request) {
            if ($request->method() !== 'PUT' || ! str_ends_with((string) parse_url($request->url(), PHP_URL_PATH), '/api/v1/settings/office')) {
                return false;
            }
            $data = $request->data();

            return ($data['name'] ?? null) === 'Lider'
                && ($data['phone'] ?? null) === '0232'
                && ! array_key_exists('logo_url', $data)
                && ! array_key_exists('brand_color', $data);
        });

        $branched = $this->login([
            'role' => 'office_manager',
            'role_slug' => 'office_manager',
            'branch_id' => 4,
        ]);
        Http::fake([
            'http://reonix.test/api/v1/settings' => Http::response(['data' => ['office' => ['name' => 'Lider']]]),
        ]);
        $this->withCredentials()
            ->withUnencryptedCookie($branched->getName(), $branched->getValue())
            ->withHeader('X-Portal-Office', '7')
            ->getJson('/api/v1/portal/office/settings')
            ->assertOk();
    }

    public function test_settings_and_office_update_forward_when_session_has_role_without_role_slug(): void
    {
        $owner = $this->loginOwnerWithoutRoleSlug();
        Http::fake([
            'http://reonix.test/api/v1/settings' => Http::response(['data' => ['office' => ['name' => 'Lider']]]),
            'http://reonix.test/api/v1/offices/7' => Http::response(['data' => ['id' => 7, 'requires_activation_verification' => true]]),
        ]);
        $call = $this->withCredentials()
            ->withUnencryptedCookie($owner->getName(), $owner->getValue())
            ->withHeader('X-Portal-Office', '7');

        $call->getJson('/api/v1/portal/office/settings')
            ->assertOk()
            ->assertJsonPath('data.office.name', 'Lider');
        Http::assertSent(fn ($request) => $request->method() === 'GET'
            && $request->url() === 'http://reonix.test/api/v1/settings');

        $call->putJson('/api/v1/portal/office/offices/7', [
            'requires_activation_verification' => true,
        ])->assertOk();
        Http::assertSent(function ($request) {
            if ($request->method() !== 'PUT' || $request->url() !== 'http://reonix.test/api/v1/offices/7') {
                return false;
            }

            return ($request->data()['requires_activation_verification'] ?? null) === true;
        });
    }

    public function test_catalogue_and_dashboard_reads_hit_upstream_once(): void
    {
        $cookie = $this->login();
        $calls = 0;
        Http::fake(function () use (&$calls) {
            $calls++;
            usleep(120000);

            return Http::response(['data' => [['id' => 1, 'name' => 'İzmir']]]);
        });
        $call = fn () => $this->withCredentials()
            ->withUnencryptedCookie($cookie->getName(), $cookie->getValue())
            ->withHeader('X-Portal-Office', '7');

        $started = microtime(true);
        $call()->getJson('/api/v1/portal/office/locations/cities')->assertOk();
        $firstMs = (microtime(true) - $started) * 1000;

        $started = microtime(true);
        $call()->getJson('/api/v1/portal/office/locations/cities')->assertOk();
        $secondMs = (microtime(true) - $started) * 1000;

        $this->assertSame(1, $calls);
        $this->assertGreaterThan(80, $firstMs);
        $this->assertLessThan($firstMs / 2, $secondMs, "cities first={$firstMs}ms second={$secondMs}ms");

        $pages = [
            '/api/v1/portal/office/me',
            '/api/v1/portal/office/dashboard/stats',
            '/api/v1/portal/office/dashboard/pending-approvals',
            '/api/v1/portal/office/dashboard/my-revisions',
            '/api/v1/portal/office/duty-roster/today',
            '/api/v1/portal/office/dashboard/visuals?period=month&sort_by=score&limit=10',
        ];
        $before = $calls;
        $started = microtime(true);
        foreach ($pages as $url) {
            $call()->getJson($url)->assertOk();
        }
        $coldMs = (microtime(true) - $started) * 1000;
        $started = microtime(true);
        foreach ($pages as $url) {
            $call()->getJson($url)->assertOk();
        }
        $warmMs = (microtime(true) - $started) * 1000;

        $this->assertSame(count($pages), $calls - $before);
        $this->assertGreaterThan(400, $coldMs);
        $this->assertLessThan($coldMs / 3, $warmMs, "dashboard cold={$coldMs}ms warm={$warmMs}ms upstream=".($calls - $before));

        $call()->getJson('/api/v1/portal/office/dashboard/stats')
            ->assertOk()
            ->assertHeader('Cache-Control', 'max-age=15, private');
        $this->assertSame(count($pages), $calls - $before);

        $before = $calls;
        $started = microtime(true);
        $call()->getJson('/api/v1/portal/office/portfolios?sort_by=title&page=1&_=111')
            ->assertOk()
            ->assertHeader('Cache-Control', 'max-age=20, private');
        $coldList = (microtime(true) - $started) * 1000;
        $started = microtime(true);
        $call()->getJson('/api/v1/portal/office/portfolios?page=1&sort_by=title&_=222')
            ->assertOk()
            ->assertHeader('Cache-Control', 'max-age=20, private');
        $warmList = (microtime(true) - $started) * 1000;

        $this->assertSame(1, $calls - $before, 'portfolio list upstream='.($calls - $before));
        $this->assertGreaterThan(80, $coldList);
        $this->assertLessThan($coldList / 2, $warmList, "portfolios cold={$coldList}ms warm={$warmList}ms");
    }

    public function test_f1_paths_follow_role_rules_and_forward_query(): void
    {
        $owner = $this->login();
        $agent = $this->login(['role' => 'agent', 'role_slug' => 'agent']);
        $manager = $this->login(['role' => 'manager', 'role_slug' => 'manager']);
        $branched = $this->login([
            'role' => 'office_manager',
            'role_slug' => 'office_manager',
            'branch_id' => 4,
        ]);
        Http::fake([
            'http://reonix.test/api/v1/*' => Http::response(['data' => ['ok' => true]]),
        ]);

        $reads = [
            '/api/v1/portal/office/dashboard/agent-stats',
            '/api/v1/portal/office/categories/tree',
            '/api/v1/portal/office/categories/12/attributes',
            '/api/v1/portal/office/portfolio-attributes?portfolio_id=3',
            '/api/v1/portal/office/office/settings',
            '/api/v1/portal/office/earnings?from=2026-01-01&to=2026-01-31&result=success&status=success&source=portal&direction=in',
            '/api/v1/portal/office/earnings/9?from=2026-01-01&to=2026-01-31',
            '/api/v1/portal/office/earnings/summary?from=2026-01-01&to=2026-01-31&status=success',
            '/api/v1/portal/office/earnings/balance?from=2026-01-01&to=2026-01-31',
            '/api/v1/portal/office/reports/closings?from=2026-01-01&to=2026-01-31&result=success&status=success&source=portal&direction=in',
            '/api/v1/portal/office/reports/closings/export?from=2026-01-01&to=2026-01-31&result=success&status=success&source=portal&direction=out',
            '/api/v1/portal/office/collaboration-requests?direction=in',
            '/api/v1/portal/office/collaboration-requests?direction=out',
        ];

        foreach ([$owner, $agent, $manager, $branched] as $cookie) {
            foreach ($reads as $url) {
                $this->withCredentials()
                    ->withUnencryptedCookie($cookie->getName(), $cookie->getValue())
                    ->withHeader('X-Portal-Office', '7')
                    ->getJson($url)
                    ->assertOk();
            }
            $this->withCredentials()
                ->withUnencryptedCookie($cookie->getName(), $cookie->getValue())
                ->withHeader('X-Portal-Office', '7')
                ->postJson('/api/v1/portal/office/portfolios/quick', ['title' => 'Hizli'])
                ->assertOk();
            $this->withCredentials()
                ->withUnencryptedCookie($cookie->getName(), $cookie->getValue())
                ->withHeader('X-Portal-Office', '7')
                ->postJson('/api/v1/portal/office/portfolio-attributes', ['portfolio_id' => 3])
                ->assertOk();
        }

        foreach ([$owner, $manager, $branched] as $cookie) {
            $this->withCredentials()
                ->withUnencryptedCookie($cookie->getName(), $cookie->getValue())
                ->withHeader('X-Portal-Office', '7')
                ->getJson('/api/v1/portal/office/dashboard/stats')
                ->assertOk();
            $this->withCredentials()
                ->withUnencryptedCookie($cookie->getName(), $cookie->getValue())
                ->withHeader('X-Portal-Office', '7')
                ->getJson('/api/v1/portal/office/dashboard/pending-approvals')
                ->assertOk();
            $this->withCredentials()
                ->withUnencryptedCookie($cookie->getName(), $cookie->getValue())
                ->withHeader('X-Portal-Office', '7')
                ->putJson('/api/v1/portal/office/duty-roster', ['date' => '2026-10-26'])
                ->assertOk();
        }

        $this->withCredentials()
            ->withUnencryptedCookie($owner->getName(), $owner->getValue())
            ->withHeader('X-Portal-Office', '7')
            ->putJson('/api/v1/portal/office/office/settings', ['name' => 'Ofis', 'ttbs_no' => '3501234'])
            ->assertOk();
        $this->withCredentials()
            ->withUnencryptedCookie($branched->getName(), $branched->getValue())
            ->withHeader('X-Portal-Office', '7')
            ->putJson('/api/v1/portal/office/office/settings', ['name' => 'Ofis', 'ttbs_no' => '3501234'])
            ->assertForbidden();

        Http::assertSent(fn ($request) => str_contains($request->url(), '/api/v1/earnings?')
            && str_contains($request->url(), 'from=2026-01-01')
            && str_contains($request->url(), 'to=2026-01-31')
            && str_contains($request->url(), 'result=success')
            && str_contains($request->url(), 'status=success')
            && str_contains($request->url(), 'source=portal')
            && str_contains($request->url(), 'direction=in'));
        Http::assertSent(fn ($request) => str_contains($request->url(), '/api/v1/reports/closings?')
            && str_contains($request->url(), 'from=2026-01-01')
            && str_contains($request->url(), 'result=success')
            && str_contains($request->url(), 'status=success')
            && str_contains($request->url(), 'source=portal')
            && str_contains($request->url(), 'direction=in'));
        Http::assertSent(fn ($request) => str_contains($request->url(), '/api/v1/reports/closings/export?')
            && str_contains($request->url(), 'direction=out'));
        Http::assertSent(fn ($request) => str_contains($request->url(), '/api/v1/collaboration-requests?')
            && str_contains($request->url(), 'direction=in'));
        Http::assertSent(fn ($request) => str_contains($request->url(), '/api/v1/collaboration-requests?')
            && str_contains($request->url(), 'direction=out'));
        Http::assertSent(fn ($request) => str_ends_with((string) parse_url($request->url(), PHP_URL_PATH), '/api/v1/categories/tree'));
        Http::assertSent(fn ($request) => str_contains($request->url(), '/api/v1/categories/12/attributes'));
        Http::assertSent(fn ($request) => $request->method() === 'POST' && str_contains($request->url(), '/api/v1/portfolios/quick'));
        Http::assertSent(fn ($request) => $request->method() === 'PUT' && str_ends_with((string) parse_url($request->url(), PHP_URL_PATH), '/api/v1/duty-roster'));
    }

    public function test_office_settings_write_strips_branding_and_cache_drops_after_put(): void
    {
        $cookie = $this->login();
        $calls = 0;
        Http::fake(function () use (&$calls) {
            $calls++;

            return Http::response(['data' => ['name' => 'Ofis', 'n' => $calls]]);
        });
        $call = fn () => $this->withCredentials()
            ->withUnencryptedCookie($cookie->getName(), $cookie->getValue())
            ->withHeader('X-Portal-Office', '7');

        $call()->getJson('/api/v1/portal/office/office/settings')
            ->assertOk()
            ->assertHeader('Cache-Control', 'max-age=15, private')
            ->assertJsonPath('data.n', 1);
        $call()->getJson('/api/v1/portal/office/office/settings')
            ->assertOk()
            ->assertJsonPath('data.n', 1);
        $this->assertSame(1, $calls);

        $call()->putJson('/api/v1/portal/office/office/settings', [
            'name' => 'Yeni',
            'ttbs_no' => '3501234',
            'logo' => 'logo-bytes',
            'logo_url' => 'https://example.test/logo.png',
            'primary_color' => '#aabbcc',
            'secondary_color' => '#112233',
            'brand_color' => '#ffffff',
            'brand_colour' => '#000000',
            'primaryColor' => '#abcdef',
        ])->assertOk();

        $call()->put('/api/v1/portal/office/office/settings', [
            'name' => 'Dosya',
            'ttbs_no' => '3501234',
            'primary_color' => '#aabbcc',
            'logo' => UploadedFile::fake()->create('logo.png', 10, 'image/png'),
        ])->assertOk();

        $call()->getJson('/api/v1/portal/office/office/settings')
            ->assertOk()
            ->assertJsonPath('data.n', 4);
        $this->assertSame(4, $calls);

        Http::assertSent(function ($request) {
            if ($request->method() !== 'PUT') {
                return false;
            }
            $data = $request->data();
            foreach (['logo', 'logo_url', 'primary_color', 'secondary_color', 'brand_color', 'brand_colour', 'primaryColor'] as $key) {
                if (array_key_exists($key, $data)) {
                    return false;
                }
            }

            return ($data['name'] ?? null) === 'Yeni'
                && ($data['ttbs_no'] ?? null) === '3501234';
        });
        Http::assertSent(function ($request) {
            if ($request->method() !== 'PUT') {
                return false;
            }
            $data = $request->data();

            return ($data['name'] ?? null) === 'Dosya'
                && ! array_key_exists('logo', $data)
                && ! array_key_exists('primary_color', $data);
        });
    }

    public function test_cached_dashboard_does_not_cross_session_or_office_and_earnings_are_not_cached(): void
    {
        $owner = $this->login([], [[
            'id' => 8,
            'office_id' => 8,
            'name' => 'Sube',
            'role' => 'office_manager',
            'role_slug' => 'office_manager',
            'branch_id' => 4,
        ]]);
        $agent = $this->login(['role' => 'agent', 'role_slug' => 'agent']);
        $calls = 0;
        Http::fake(function ($request) use (&$calls) {
            $calls++;
            $office = $request->header('X-Office-Id');
            $office = is_array($office) ? (string) ($office[0] ?? '') : (string) $office;

            return Http::response(['data' => [
                'office' => $office,
                'n' => $calls,
            ]]);
        });
        $call = fn ($cookie, int $office) => $this->withCredentials()
            ->withUnencryptedCookie($cookie->getName(), $cookie->getValue())
            ->withHeader('X-Portal-Office', (string) $office);

        $call($owner, 7)->getJson('/api/v1/portal/office/dashboard/stats')
            ->assertOk()
            ->assertJsonPath('data.office', '7')
            ->assertJsonPath('data.n', 1);
        $call($owner, 7)->getJson('/api/v1/portal/office/dashboard/stats')
            ->assertOk()
            ->assertJsonPath('data.n', 1);
        $this->assertSame(1, $calls);

        $call($owner, 8)->getJson('/api/v1/portal/office/dashboard/stats')
            ->assertOk()
            ->assertJsonPath('data.office', '8')
            ->assertJsonPath('data.n', 2);

        $call($agent, 7)->getJson('/api/v1/portal/office/dashboard/stats')->assertForbidden();
        $call($agent, 7)->getJson('/api/v1/portal/office/dashboard/pending-approvals')->assertForbidden();
        $this->assertSame(2, $calls);

        $call($agent, 7)->getJson('/api/v1/portal/office/dashboard/agent-stats')
            ->assertOk()
            ->assertJsonPath('data.n', 3);
        $call($owner, 7)->getJson('/api/v1/portal/office/dashboard/agent-stats')
            ->assertOk()
            ->assertJsonPath('data.n', 4);
        $call($agent, 7)->getJson('/api/v1/portal/office/dashboard/agent-stats')
            ->assertOk()
            ->assertJsonPath('data.n', 3);
        $this->assertSame(4, $calls);

        $before = $calls;
        $call($owner, 7)->getJson('/api/v1/portal/office/earnings?from=2026-01-01&to=2026-01-31&result=success&status=success&source=portal&direction=in')->assertOk();
        $call($owner, 7)->getJson('/api/v1/portal/office/earnings?from=2026-01-01&to=2026-01-31&result=success&status=success&source=portal&direction=in')->assertOk();
        $call($agent, 7)->getJson('/api/v1/portal/office/earnings/9')->assertOk();
        $call($owner, 8)->getJson('/api/v1/portal/office/earnings/summary')->assertOk();
        $call($owner, 7)->getJson('/api/v1/portal/office/earnings/balance')->assertOk();
        $call($owner, 7)->getJson('/api/v1/portal/office/reports/closings?from=2026-01-01&to=2026-01-31&status=success&direction=in')->assertOk();
        $call($owner, 7)->getJson('/api/v1/portal/office/reports/closings?from=2026-01-01&to=2026-01-31&status=success&direction=in')->assertOk();
        $call($owner, 7)->getJson('/api/v1/portal/office/reports/closings/export?source=portal&direction=out')->assertOk();
        $this->assertSame(8, $calls - $before);
    }

    /**
     * @return array<string, array{0: string, 1: int|null, 2: string, 3: string}>
     */
    public static function deniedSettings(): array
    {
        return [
            'agent commission' => ['agent', null, 'get', '/api/v1/portal/office/commission-policy'],
            'agent rates' => ['agent', null, 'get', '/api/v1/portal/office/earning-rates'],
            'agent duty write' => ['agent', null, 'put', '/api/v1/portal/office/duty-roster'],
            'agent team' => ['agent', null, 'get', '/api/v1/portal/office/team'],
            'agent email' => ['agent', null, 'put', '/api/v1/portal/office/office/imap-settings'],
            'agent subscription' => ['agent', null, 'post', '/api/v1/portal/office/office/subscription/upgrade'],
            'agent billing' => ['agent', null, 'get', '/api/v1/portal/office/hq/office/billing'],
            'agent statement' => ['agent', null, 'get', '/api/v1/portal/office/hq/office/statement'],
            'manager commission' => ['office_manager', null, 'get', '/api/v1/portal/office/commission-policy'],
            'manager rates' => ['office_manager', null, 'get', '/api/v1/portal/office/earning-rates'],
            'manager badges' => ['office_manager', null, 'post', '/api/v1/portal/office/badges'],
            'branched matchmaking' => ['office_manager', 4, 'post', '/api/v1/portal/office/office/matchmaking-weights'],
            'branched office' => ['office_manager', 4, 'put', '/api/v1/portal/office/offices/7'],
            'agent dashboard stats' => ['agent', null, 'get', '/api/v1/portal/office/dashboard/stats'],
            'agent pending approvals' => ['agent', null, 'get', '/api/v1/portal/office/dashboard/pending-approvals'],
            'agent office settings write' => ['agent', null, 'put', '/api/v1/portal/office/office/settings'],
            'manager office settings write' => ['manager', null, 'put', '/api/v1/portal/office/office/settings'],
            'branched office settings write' => ['office_manager', 4, 'put', '/api/v1/portal/office/office/settings'],
            'agent settings' => ['agent', null, 'get', '/api/v1/portal/office/settings'],
            'agent settings office read' => ['agent', null, 'get', '/api/v1/portal/office/settings/office'],
            'agent settings write' => ['agent', null, 'put', '/api/v1/portal/office/settings/office'],
            'manager settings write' => ['manager', null, 'put', '/api/v1/portal/office/settings/office'],
            'agent bulk rate' => ['agent', null, 'post', '/api/v1/portal/office/commission-policy/changes'],
            'office manager bulk rate' => ['office_manager', null, 'post', '/api/v1/portal/office/commission-policy/changes'],
            'branched settings write' => ['office_manager', 4, 'put', '/api/v1/portal/office/settings/office'],
            'manager bulk rate' => ['manager', null, 'post', '/api/v1/portal/office/commission-policy/changes'],
            'agent team create' => ['agent', null, 'post', '/api/v1/portal/office/team'],
            'agent team update' => ['agent', null, 'put', '/api/v1/portal/office/team/4'],
            'manager team create' => ['manager', null, 'post', '/api/v1/portal/office/team'],
            'manager team update' => ['manager', null, 'put', '/api/v1/portal/office/team/4'],
            'manager team delete' => ['manager', null, 'delete', '/api/v1/portal/office/team/4'],
            'manager team invite' => ['manager', null, 'post', '/api/v1/portal/office/team/invite'],
            'manager team role' => ['manager', null, 'put', '/api/v1/portal/office/team/4/role'],
            'manager team status' => ['manager', null, 'patch', '/api/v1/portal/office/team/4/status'],
            'agent branch create' => ['agent', null, 'post', '/api/v1/portal/office/branches'],
            'manager branch update' => ['manager', null, 'put', '/api/v1/portal/office/branches/3'],
            'manager branch delete' => ['manager', null, 'delete', '/api/v1/portal/office/branches/3'],
        ];
    }

    public function test_contract_paths_are_forwarded_for_the_allowed_role(): void
    {
        $owner = $this->login();
        $agent = $this->login(['role' => 'agent', 'role_slug' => 'agent']);
        $lead = $this->login([
            'role' => 'office_manager',
            'role_slug' => 'office_manager',
            'branch_id' => 4,
        ]);
        Http::fake(function ($request) {
            $path = (string) parse_url($request->url(), PHP_URL_PATH);
            if (str_ends_with($path, '/api/v1/commission-policy/changes')) {
                return Http::response([
                    'status' => 'pending_approval',
                    'data' => ['changes' => []],
                ], 202);
            }

            return Http::response(['data' => ['name' => 'Bayraklı', 'ok' => true]]);
        });

        $as = fn ($cookie) => $this->withCredentials()
            ->withUnencryptedCookie($cookie->getName(), $cookie->getValue())
            ->withHeader('X-Portal-Office', '7');

        foreach ([$owner, $agent, $lead] as $cookie) {
            foreach ([
                '/api/v1/portal/office/me',
                '/api/v1/portal/office/dashboard/agent-stats',
                '/api/v1/portal/office/global-search?q=Kad%C4%B1k%C3%B6y&limit=5',
                '/api/v1/portal/office/notifications',
                '/api/v1/portal/office/appointments',
                '/api/v1/portal/office/branches',
            ] as $url) {
                $as($cookie)->getJson($url)->assertOk();
            }
        }

        $as($owner)->postJson('/api/v1/portal/office/branches', ['name' => 'Bayraklı'])->assertOk();
        $as($lead)->putJson('/api/v1/portal/office/branches/3', ['name' => 'Karşıyaka'])->assertOk();
        $as($owner)->postJson('/api/v1/portal/office/team', [
            'branch_id' => 3,
            'ttbs_no' => '3500000',
            'myk_no' => 'MYK-1',
        ])->assertOk();
        $as($owner)->putJson('/api/v1/portal/office/team/4', [
            'branch_id' => 3,
            'ttbs_no' => '3500000',
            'myk_no' => 'MYK-2',
        ])->assertOk();
        $as($lead)->postJson('/api/v1/portal/office/team', [
            'branch_id' => 3,
            'ttbs_no' => '3500000',
        ])->assertOk();
        $as($lead)->putJson('/api/v1/portal/office/team/4', ['role_id' => 2])->assertOk();
        $as($lead)->deleteJson('/api/v1/portal/office/team/4')->assertOk();
        $as($owner)->postJson('/api/v1/portal/office/commission-policy/changes', [
            'user_ids' => [4],
            'rate_percentage' => 42.5,
        ])->assertStatus(202)->assertJsonPath('status', 'pending_approval');

        Http::assertSent(fn ($request) => $request->method() === 'GET'
            && str_contains($request->url(), '/api/v1/global-search?')
            && str_contains($request->url(), 'q=Kad')
            && str_contains($request->url(), 'limit=5'));
        Http::assertSent(fn ($request) => $request->method() === 'POST'
            && str_ends_with((string) parse_url($request->url(), PHP_URL_PATH), '/api/v1/branches')
            && ($request->data()['name'] ?? null) === 'Bayraklı');
        Http::assertSent(fn ($request) => $request->method() === 'PUT'
            && str_ends_with((string) parse_url($request->url(), PHP_URL_PATH), '/api/v1/branches/3')
            && ($request->data()['name'] ?? null) === 'Karşıyaka');

        $reader = $this->login(['role' => 'manager', 'role_slug' => 'manager']);
        Http::fake([
            'http://reonix.test/api/v1/team' => Http::response(['data' => []]),
            'http://reonix.test/api/v1/branches' => Http::response(['data' => []]),
        ]);
        $as($reader)->getJson('/api/v1/portal/office/team')->assertOk();
        $as($reader)->getJson('/api/v1/portal/office/branches')->assertOk();
    }

    /**
     * @param  array<string, mixed>  $office
     * @param  list<array<string, mixed>>  $extraOffices
     */
    public function test_agent_cannot_approve_or_request_portfolio_revision(): void
    {
        $agent = $this->login(['role' => 'agent', 'role_slug' => 'agent']);
        Http::fake();

        $call = $this->withCredentials()
            ->withUnencryptedCookie($agent->getName(), $agent->getValue())
            ->withHeader('X-Portal-Office', '7');

        $call->postJson('/api/v1/portal/office/portfolios/5/approve', [])->assertForbidden();
        $call->postJson('/api/v1/portal/office/portfolios/5/revision-request', [
            'note' => 'Fotoğraf eksik',
        ])->assertForbidden();
        $call->postJson('/api/v1/portal/office/portfolios/5/reject', [
            'rejection_reason' => 'Fotoğraf eksik',
        ])->assertForbidden();
        Http::assertNothingSent();
    }

    public function test_managers_forward_portfolio_approve_and_revision(): void
    {
        $cookies = [
            $this->login(['role' => 'owner', 'role_slug' => 'owner']),
            $this->login(['role' => 'manager', 'role_slug' => 'manager']),
            $this->login(['role' => 'office_manager', 'role_slug' => 'office_manager']),
        ];
        Http::fake([
            'http://reonix.test/api/v1/portfolios/*' => Http::response(['data' => ['id' => 5, 'status' => 'active']]),
        ]);

        foreach ($cookies as $cookie) {
            $call = $this->withCredentials()
                ->withUnencryptedCookie($cookie->getName(), $cookie->getValue())
                ->withHeader('X-Portal-Office', '7');
            $call->postJson('/api/v1/portal/office/portfolios/5/approve', [])->assertOk();
            $call->postJson('/api/v1/portal/office/portfolios/5/revision-request', [
                'note' => 'Fotoğraf eksik',
            ])->assertOk();
            $call->postJson('/api/v1/portal/office/portfolios/5/reject', [
                'rejection_reason' => 'Fotoğraf eksik',
            ])->assertOk();
        }

        Http::assertSent(fn ($request) => $request->method() === 'POST'
            && str_ends_with((string) parse_url($request->url(), PHP_URL_PATH), '/portfolios/5/approve'));
        Http::assertSent(fn ($request) => $request->method() === 'POST'
            && str_ends_with((string) parse_url($request->url(), PHP_URL_PATH), '/portfolios/5/revision-request')
            && $request['note'] === 'Fotoğraf eksik');
    }

    public function test_agent_portfolio_list_scope_stays_mine_without_office_permission(): void
    {
        $agent = $this->login(['role' => 'agent', 'role_slug' => 'agent']);
        $allowed = $this->login([
            'role' => 'agent',
            'role_slug' => 'agent',
            'can_view_all_portfolios' => true,
        ]);
        $owner = $this->login();
        Http::fake([
            'http://reonix.test/api/v1/portfolios*' => Http::response(['data' => []]),
        ]);

        $as = fn ($cookie) => $this->withCredentials()
            ->withUnencryptedCookie($cookie->getName(), $cookie->getValue())
            ->withHeader('X-Portal-Office', '7');

        $as($agent)->getJson('/api/v1/portal/office/portfolios?scope=all&status=active&created_by=999')->assertOk();
        Http::assertSent(function ($request) {
            if (! str_ends_with((string) parse_url($request->url(), PHP_URL_PATH), '/portfolios')) {
                return false;
            }
            parse_str((string) parse_url($request->url(), PHP_URL_QUERY), $query);

            return ($query['scope'] ?? null) === 'mine'
                && ($query['status'] ?? null) === 'active'
                && ($query['created_by'] ?? null) === '1';
        });

        Http::fake([
            'http://reonix.test/api/v1/portfolios*' => Http::response(['data' => []]),
        ]);
        $as($allowed)->getJson('/api/v1/portal/office/portfolios?scope=all')->assertOk();
        $as($owner)->getJson('/api/v1/portal/office/portfolios?scope=all')->assertOk();
        Http::assertSent(function ($request) {
            parse_str((string) parse_url($request->url(), PHP_URL_QUERY), $query);

            return ($query['scope'] ?? null) === 'all' && ! array_key_exists('created_by', $query);
        });
    }

    public function test_agent_portfolio_map_stays_on_own_portfolios(): void
    {
        $agent = $this->login(['role' => 'agent', 'role_slug' => 'agent']);
        $owner = $this->login();
        Http::fake(['http://reonix.test/api/v1/portfolios/map*' => Http::response(['data' => []])]);

        $as = fn ($cookie) => $this->withCredentials()
            ->withUnencryptedCookie($cookie->getName(), $cookie->getValue())
            ->withHeader('X-Portal-Office', '7');
        $sent = function (?string $owner, string $scope): \Closure {
            return function ($request) use ($owner, $scope) {
                parse_str((string) parse_url($request->url(), PHP_URL_QUERY), $query);

                return str_ends_with((string) parse_url($request->url(), PHP_URL_PATH), '/portfolios/map')
                    && ($query['scope'] ?? null) === $scope
                    && ($query['created_by'] ?? null) === $owner
                    && ($query['attr'][51] ?? null) === ['3+1'];
            };
        };

        $as($agent)->getJson('/api/v1/portal/office/portfolios/map?scope=all&created_by=999&attr[51][]=3%2B1')->assertOk();
        Http::assertSent($sent('1', 'mine'));
        $as($owner)->getJson('/api/v1/portal/office/portfolios/map?scope=all&created_by=9&attr[51][]=3%2B1')->assertOk();
        Http::assertSent($sent('9', 'all'));
    }

    public function test_quick_publish_compliance_paths_are_forwarded(): void
    {
        $cookie = $this->login();
        Http::fake([
            'http://reonix.test/api/v1/*' => Http::response([
                'data' => ['id' => 15],
                'message' => 'ok',
            ]),
        ]);

        $call = $this->withCredentials()
            ->withUnencryptedCookie($cookie->getName(), $cookie->getValue())
            ->withHeader('X-Portal-Office', '7');

        $call->getJson('/api/v1/portal/office/office/compliance-rules?stage=activate')
            ->assertOk();
        $call->postJson('/api/v1/portal/office/portfolios/ultra-quick', ['type' => 'sale'])
            ->assertOk()
            ->assertJsonPath('data.id', 15);
        $call->postJson('/api/v1/portal/office/portfolios/15/compliance-submit', [
            'stage' => 'activate',
            'items' => ['4' => ['value' => '2026-11-29']],
        ])->assertOk();

        Http::assertSent(function ($request) {
            if ($request->method() !== 'GET') {
                return false;
            }
            $parts = parse_url($request->url());
            parse_str((string) ($parts['query'] ?? ''), $query);

            return ($parts['path'] ?? '') === '/api/v1/office/compliance-rules'
                && ($query['stage'] ?? null) === 'activate'
                && $request->hasHeader('Authorization', 'Bearer secret-token')
                && $request->hasHeader('X-Office-Id', '7');
        });
        Http::assertSent(function ($request) {
            $data = $request->data();

            return $request->method() === 'POST'
                && (string) parse_url($request->url(), PHP_URL_PATH) === '/api/v1/portfolios/ultra-quick'
                && ($data['type'] ?? null) === 'sale'
                && ! array_key_exists('title', $data)
                && ! array_key_exists('price', $data);
        });
        Http::assertSent(function ($request) {
            return $request->method() === 'POST'
                && (string) parse_url($request->url(), PHP_URL_PATH) === '/api/v1/portfolios/15/compliance-submit'
                && $request['stage'] === 'activate'
                && ($request['items']['4']['value'] ?? null) === '2026-11-29';
        });
    }

    public function test_office_proxy_forwards_publish_decision_paths_with_the_user_token(): void
    {
        $cookie = $this->login();
        Http::fake([
            'http://reonix.test/api/v1/portfolios/5/publish-decision' => Http::response(['data' => ['decision' => 'pending', 'reasons' => [], 'badge' => null]]),
            'http://reonix.test/api/v1/portfolios/5/publish-facts' => Http::response(['data' => ['decision' => 'pending']]),
            'http://reonix.test/api/v1/portfolios/5/publish-checks' => Http::response(['data' => ['decision' => 'pending']], 201),
        ]);

        $this->withCredentials()
            ->withUnencryptedCookie($cookie->getName(), $cookie->getValue())
            ->withHeader('X-Portal-Office', '7')
            ->getJson('/api/v1/portal/office/portfolios/5/publish-decision')
            ->assertOk()
            ->assertJsonPath('data.decision', 'pending');

        $this->withCredentials()
            ->withUnencryptedCookie($cookie->getName(), $cookie->getValue())
            ->withHeader('X-Portal-Office', '7')
            ->putJson('/api/v1/portal/office/portfolios/5/publish-facts', ['deed_status' => 'kat_mulkiyeti'])
            ->assertOk();

        $this->withCredentials()
            ->withUnencryptedCookie($cookie->getName(), $cookie->getValue())
            ->withHeader('X-Portal-Office', '7')
            ->postJson('/api/v1/portal/office/portfolios/5/publish-checks', [
                'check_type' => 'exemption_document',
                'result' => 'review_pending',
                'evidence_source' => 'office_document',
            ])
            ->assertCreated();

        foreach (['GET' => 'publish-decision', 'PUT' => 'publish-facts', 'POST' => 'publish-checks'] as $method => $suffix) {
            Http::assertSent(function ($request) use ($method, $suffix) {
                return $request->method() === $method
                    && (string) parse_url($request->url(), PHP_URL_PATH) === '/api/v1/portfolios/5/'.$suffix
                    && $request->hasHeader('Authorization', 'Bearer secret-token')
                    && $request->hasHeader('X-Office-Id', '7');
            });
        }
    }

    public function test_office_proxy_forwards_permission_overrides(): void
    {
        $cookie = $this->login();
        $payload = [
            'data' => [
                'can_manage' => true,
                'permissions' => [[
                    'key' => 'publish_info.edit',
                    'label' => 'Yayın bilgileri',
                    'description' => 'Yayın bilgileri',
                    'roles' => [],
                ]],
            ],
        ];
        Http::fake([
            'http://reonix.test/api/v1/office/permission-overrides' => Http::response($payload),
        ]);

        $call = $this->withCredentials()
            ->withUnencryptedCookie($cookie->getName(), $cookie->getValue())
            ->withHeader('X-Portal-Office', '7');

        $call->getJson('/api/v1/portal/office/office/permission-overrides')
            ->assertOk()
            ->assertJsonPath('data.can_manage', true)
            ->assertJsonPath('data.permissions.0.key', 'publish_info.edit');

        $call->putJson('/api/v1/portal/office/office/permission-overrides', [
            'key' => 'publish_info.edit',
            'role_id' => 4,
            'allowed' => false,
        ])->assertOk();

        Http::assertSent(function ($request) {
            return $request->method() === 'PUT'
                && (string) parse_url($request->url(), PHP_URL_PATH) === '/api/v1/office/permission-overrides'
                && $request['key'] === 'publish_info.edit'
                && $request['role_id'] === 4
                && $request['allowed'] === false
                && $request->hasHeader('Authorization', 'Bearer secret-token')
                && $request->hasHeader('X-Office-Id', '7');
        });
    }

    private function login(array $office = [], array $extraOffices = []): \Symfony\Component\HttpFoundation\Cookie
    {
        $membership = array_merge([
            'id' => 7,
            'name' => 'Merkez',
            'role' => 'owner',
            'role_slug' => 'owner',
            'branch_id' => null,
        ], $office);

        return $this->openPortalSession($membership, $extraOffices);
    }

    private function loginOwnerWithoutRoleSlug(): \Symfony\Component\HttpFoundation\Cookie
    {
        $membership = array_merge([
            'id' => 7,
            'name' => 'Merkez',
            'role' => 'owner',
            'role_slug' => 'owner',
            'branch_id' => null,
        ]);
        unset($membership['role_slug'], $membership['role_name']);

        return $this->openPortalSession($membership);
    }

    /**
     * @param  array<string, mixed>  $membership
     * @param  array<int, array<string, mixed>>  $extraOffices
     */
    private function openPortalSession(array $membership, array $extraOffices = []): \Symfony\Component\HttpFoundation\Cookie
    {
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
                        'offices' => array_merge([$membership], $extraOffices),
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
