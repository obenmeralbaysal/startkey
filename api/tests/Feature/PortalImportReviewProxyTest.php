<?php

namespace Tests\Feature;

use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\Client\Request;
use Illuminate\Support\Facades\Http;
use Symfony\Component\HttpFoundation\Cookie;
use Tests\TestCase;

class PortalImportReviewProxyTest extends TestCase
{
    use RefreshDatabase;

    public function test_import_reviews_forward_query_pagination_and_counts(): void
    {
        config(['reonix.base_url' => 'http://reonix.test', 'reonix.portal_key' => 'test-key']);
        Http::fake([
            'http://reonix.test/api/v1/integrations/portal/session' => Http::response([
                'data' => ['token' => 'secret-token', 'user' => ['id' => 1, 'first_name' => 'Ada']],
            ], 200),
            'http://reonix.test/api/v1/integrations/portal/desk/portfolios/import-reviews*' => Http::response([
                'data' => [[
                    'id' => 8,
                    'title' => 'Daire',
                    'office' => ['id' => 4, 'name' => 'Berlin'],
                    'catalogue_import_key' => 'ext-1',
                    'review' => 'pending',
                    'publish_decision' => 'blocked',
                    'publish_reasons' => [['code' => 'eids', 'label' => 'EİDS eksik']],
                ]],
                'pagination' => [
                    'current_page' => 2,
                    'per_page' => 20,
                    'total_items' => 21,
                    'total_pages' => 2,
                ],
                'counts' => ['pending' => 4, 'reviewed' => 9],
            ], 200),
        ]);

        $this->callAs($this->login())
            ->getJson('/api/v1/portal/desk/portfolios/import-reviews?review=pending&decision=blocked&kind=exempt&office_id=4&q=daire&page=2&per_page=20&evil=1&token=secret')
            ->assertOk()
            ->assertJsonPath('data.0.id', 8)
            ->assertJsonPath('data.0.title', 'Daire')
            ->assertJsonPath('data.0.publish_decision', 'blocked')
            ->assertJsonPath('data.0.publish_reasons.0.label', 'EİDS eksik')
            ->assertJsonPath('pagination.current_page', 2)
            ->assertJsonPath('pagination.total_pages', 2)
            ->assertJsonPath('counts.pending', 4)
            ->assertJsonPath('counts.reviewed', 9);

        Http::assertSent(function (Request $request) {
            if ($request->method() !== 'GET') {
                return false;
            }
            $parts = parse_url($request->url());
            if (($parts['host'] ?? '') !== 'reonix.test' || ($parts['path'] ?? '') !== '/api/v1/integrations/portal/desk/portfolios/import-reviews') {
                return false;
            }
            parse_str((string) ($parts['query'] ?? ''), $query);

            return ($query['review'] ?? null) === 'pending'
                && ($query['decision'] ?? null) === 'blocked'
                && ($query['kind'] ?? null) === 'exempt'
                && (string) ($query['office_id'] ?? '') === '4'
                && ($query['q'] ?? null) === 'daire'
                && (string) ($query['page'] ?? '') === '2'
                && (string) ($query['per_page'] ?? '') === '20'
                && ! array_key_exists('evil', $query)
                && ! array_key_exists('token', $query)
                && $request->hasHeader('Authorization', 'Bearer secret-token')
                && $request->hasHeader('X-Portal-Key', 'test-key');
        });
    }

    public function test_import_review_batch_forwards_ids_and_dry_run(): void
    {
        config(['reonix.base_url' => 'http://reonix.test', 'reonix.portal_key' => 'test-key']);
        Http::fake([
            'http://reonix.test/api/v1/integrations/portal/session' => Http::response([
                'data' => ['token' => 'secret-token', 'user' => ['id' => 1, 'first_name' => 'Ada']],
            ], 200),
            'http://reonix.test/api/v1/integrations/portal/desk/portfolios/import-review-batch' => Http::response([
                'data' => [
                    'reviewed' => 2,
                    'publishable' => 1,
                    'still_pending' => 0,
                    'blocked' => 1,
                    'skipped' => [],
                    'dry_run' => true,
                ],
            ], 200),
        ]);

        $desk = $this->callAs($this->login());
        $desk->postJson('/api/v1/portal/desk/portfolios/import-review-batch', [
            'ids' => [8, 9],
            'dry_run' => true,
        ])->assertOk()
            ->assertJsonPath('data.reviewed', 2)
            ->assertJsonPath('data.publishable', 1)
            ->assertJsonPath('data.dry_run', true);

        $desk->postJson('/api/v1/portal/desk/portfolios/import-review-batch', [
            'ids' => [8],
        ])->assertOk();

        $desk->postJson('/api/v1/portal/desk/portfolios/import-review-batch', [
            'ids' => [],
        ])->assertStatus(422);

        $desk->postJson('/api/v1/portal/desk/portfolios/import-review-batch', [
            'ids' => range(1, 201),
            'dry_run' => false,
        ])->assertStatus(422);

        $desk->postJson('/api/v1/portal/desk/portfolios/import-review-batch', [
            'ids' => [8],
            'dry_run' => 'maybe',
        ])->assertStatus(422);

        Http::assertSent(fn (Request $request) => $request->method() === 'POST'
            && $request->url() === 'http://reonix.test/api/v1/integrations/portal/desk/portfolios/import-review-batch'
            && $request['ids'] === [8, 9]
            && $request['dry_run'] === true
            && $request->hasHeader('Authorization', 'Bearer secret-token'));
        Http::assertSent(function (Request $request) {
            if ($request->method() !== 'POST' || $request->url() !== 'http://reonix.test/api/v1/integrations/portal/desk/portfolios/import-review-batch') {
                return false;
            }
            $body = $request->data();

            return ($body['ids'] ?? null) === [8] && ! array_key_exists('dry_run', $body);
        });
        Http::assertSentCount(3);
    }

    public function test_single_import_review_is_forwarded(): void
    {
        config(['reonix.base_url' => 'http://reonix.test', 'reonix.portal_key' => 'test-key']);
        Http::fake([
            'http://reonix.test/api/v1/integrations/portal/session' => Http::response([
                'data' => ['token' => 'secret-token', 'user' => ['id' => 1, 'first_name' => 'Ada']],
            ], 200),
            'http://reonix.test/api/v1/integrations/portal/desk/portfolios/8/import-review' => Http::response([
                'data' => ['id' => 8, 'review' => 'reviewed', 'publish_decision' => 'publishable'],
            ], 200),
        ]);

        $this->callAs($this->login())
            ->postJson('/api/v1/portal/desk/portfolios/8/import-review')
            ->assertOk()
            ->assertJsonPath('data.id', 8)
            ->assertJsonPath('data.review', 'reviewed')
            ->assertJsonPath('data.publish_decision', 'publishable');

        Http::assertSent(fn (Request $request) => $request->method() === 'POST'
            && $request->url() === 'http://reonix.test/api/v1/integrations/portal/desk/portfolios/8/import-review'
            && $request->hasHeader('Authorization', 'Bearer secret-token'));
    }

    public function test_upstream_forbidden_stays_forbidden(): void
    {
        config(['reonix.base_url' => 'http://reonix.test', 'reonix.portal_key' => 'test-key']);
        Http::fake([
            'http://reonix.test/api/v1/integrations/portal/session' => Http::response([
                'data' => ['token' => 'secret-token', 'user' => ['id' => 1, 'first_name' => 'Ada']],
            ], 200),
            'http://reonix.test/api/v1/integrations/portal/*' => Http::response([
                'message' => 'Bu işlem için yetkiniz yok.',
                'error' => 'forbidden',
            ], 403),
        ]);

        $desk = $this->callAs($this->login());
        $desk->getJson('/api/v1/portal/desk/portfolios/import-reviews')
            ->assertForbidden()
            ->assertJsonPath('message', 'Bu işlem için yetkiniz yok.');
        $desk->postJson('/api/v1/portal/desk/portfolios/import-review-batch', ['ids' => [8]])
            ->assertForbidden()
            ->assertJsonPath('message', 'Bu işlem için yetkiniz yok.');
        $desk->postJson('/api/v1/portal/desk/portfolios/8/import-review')
            ->assertForbidden()
            ->assertJsonPath('message', 'Bu işlem için yetkiniz yok.');
    }

    public function test_import_reviews_require_a_session(): void
    {
        Http::fake();
        $this->getJson('/api/v1/portal/desk/portfolios/import-reviews')->assertUnauthorized();
        $this->postJson('/api/v1/portal/desk/portfolios/import-review-batch', ['ids' => [8]])->assertUnauthorized();
        $this->postJson('/api/v1/portal/desk/portfolios/8/import-review')->assertUnauthorized();
        Http::assertNothingSent();
    }

    private function login(): Cookie
    {
        $cookie = $this->postJson('/api/v1/portal/session', [
            'email' => 'ada@example.com',
            'password' => 'secret',
        ])->assertOk()->getCookie('startkey_portal', false);
        $this->assertNotNull($cookie);

        return $cookie;
    }

    private function callAs(Cookie $cookie): static
    {
        return $this->withCredentials()->withUnencryptedCookie($cookie->getName(), $cookie->getValue());
    }

    private function loginAs(string $role): Cookie
    {
        config(['reonix.base_url' => 'http://reonix.test', 'reonix.portal_key' => 'test-key']);
        $network = in_array($role, ['franchise_admin', 'franchise_staff'], true);
        Http::swap(new \Illuminate\Http\Client\Factory());
        Http::fake([
            'http://reonix.test/api/v1/integrations/portal/session' => Http::response([
                'data' => [
                    'token' => 'secret-token-'.$role,
                    'user' => [
                        'id' => 4,
                        'first_name' => 'Ada',
                        'is_admin' => false,
                        'offices' => $network ? [] : [['id' => 7, 'name' => 'Ofis A', 'role' => $role, 'role_slug' => $role]],
                        'context' => $network ? 'network' : 'office',
                        'role' => $role,
                    ],
                ],
            ], 200),
            'http://reonix.test/api/v1/integrations/portal/*' => Http::response([
                'data' => ['reviewed' => 1, 'publishable' => 1, 'still_pending' => 0, 'blocked' => 0, 'skipped' => [], 'dry_run' => false],
            ], 200),
        ]);

        $cookie = $this->postJson('/api/v1/portal/session', [
            'email' => $role.'@example.com',
            'password' => 'secret',
        ])->assertOk()->getCookie('startkey_portal', false);
        $this->assertNotNull($cookie);

        return $cookie;
    }

    public function test_franchise_admin_can_review_and_use_catalogue_batch(): void
    {
        $desk = $this->callAs($this->loginAs('franchise_admin'));
        $desk->getJson('/api/v1/portal/desk/portfolios/import-reviews')->assertOk();
        $desk->postJson('/api/v1/portal/desk/portfolios/8/import-review')->assertOk();
        $desk->postJson('/api/v1/portal/desk/portfolios/import-review-batch', ['ids' => [8], 'dry_run' => true])->assertOk();
        $desk->postJson('/api/v1/portal/desk/portfolios/catalogue-batch', ['ids' => [8], 'action' => 'approve'])->assertOk();
    }

    public function test_franchise_staff_cannot_write_reviews_or_catalogue_batch(): void
    {
        $desk = $this->callAs($this->loginAs('franchise_staff'));
        foreach ([
            $desk->postJson('/api/v1/portal/desk/portfolios/8/import-review'),
            $desk->postJson('/api/v1/portal/desk/portfolios/import-review-batch', ['ids' => [8]]),
            $desk->postJson('/api/v1/portal/desk/portfolios/catalogue-batch', ['ids' => [8], 'action' => 'approve']),
        ] as $response) {
            $response->assertForbidden()->assertJsonPath('message', 'Bu işlem için yetkiniz yok.');
        }
        Http::assertNotSent(fn (Request $request) => $request->method() === 'POST'
            && str_contains($request->url(), '/desk/portfolios/'));
    }

    public function test_office_owner_gets_forbidden_from_reonix_on_reviews(): void
    {
        config(['reonix.base_url' => 'http://reonix.test', 'reonix.portal_key' => 'test-key']);
        $cookie = $this->loginAs('owner');
        Http::swap(new \Illuminate\Http\Client\Factory());
        Http::fake([
            'http://reonix.test/api/v1/integrations/portal/*' => Http::response(['error' => 'forbidden'], 403),
        ]);
        $desk = $this->callAs($cookie);
        foreach ([
            $desk->getJson('/api/v1/portal/desk/portfolios/import-reviews'),
            $desk->postJson('/api/v1/portal/desk/portfolios/8/import-review'),
            $desk->postJson('/api/v1/portal/desk/portfolios/import-review-batch', ['ids' => [8]]),
        ] as $response) {
            $response->assertForbidden()->assertJsonPath('message', 'Bu işlem için yetkiniz yok.');
        }
    }

    public function test_upstream_404_and_422_errors_are_shown_in_turkish(): void
    {
        config(['reonix.base_url' => 'http://reonix.test', 'reonix.portal_key' => 'test-key']);
        $cookie = $this->loginAs('franchise_admin');

        Http::swap(new \Illuminate\Http\Client\Factory());
        Http::fake([
            'http://reonix.test/api/v1/integrations/portal/*' => Http::response(['error' => 'not_found'], 404),
        ]);
        $this->callAs($cookie)->postJson('/api/v1/portal/desk/portfolios/99999/import-review')
            ->assertNotFound()
            ->assertJsonPath('message', 'Kayıt bulunamadı.');

        Http::swap(new \Illuminate\Http\Client\Factory());
        Http::fake([
            'http://reonix.test/api/v1/integrations/portal/*' => Http::response(['error' => 'not_reviewable'], 422),
        ]);
        $this->callAs($cookie)->postJson('/api/v1/portal/desk/portfolios/9/import-review')
            ->assertStatus(422)
            ->assertJsonPath('message', 'Gönderilen bilgiler geçersiz.');

        Http::swap(new \Illuminate\Http\Client\Factory());
        Http::fake([
            'http://reonix.test/api/v1/integrations/portal/*' => Http::response([
                'message' => 'The ids field must not have more than 200 items.',
                'errors' => ['ids' => ['too many']],
            ], 422),
        ]);
        $this->callAs($cookie)->postJson('/api/v1/portal/desk/portfolios/import-review-batch', ['ids' => [8]])
            ->assertStatus(422)
            ->assertJsonPath('message', 'Gönderilen bilgiler geçersiz.');

        Http::swap(new \Illuminate\Http\Client\Factory());
        Http::fake([
            'http://reonix.test/api/v1/integrations/portal/*' => Http::response([
                'message' => 'Seçilen kayıtlar geçersiz.',
            ], 422),
        ]);
        $this->callAs($cookie)->postJson('/api/v1/portal/desk/portfolios/import-review-batch', ['ids' => [8]])
            ->assertStatus(422)
            ->assertJsonPath('message', 'Seçilen kayıtlar geçersiz.');
    }
}
