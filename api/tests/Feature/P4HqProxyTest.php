<?php

namespace Tests\Feature;

use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\Client\Factory;
use Illuminate\Support\Facades\Http;
use Tests\TestCase;

class P4HqProxyTest extends TestCase
{
    use RefreshDatabase;

    public function test_guest_and_office_user_cannot_open_the_hq_proxy(): void
    {
        config(['reonix.base_url' => 'http://reonix.test', 'reonix.portal_key' => 'test-key']);
        Http::fake();

        $this->getJson('/api/v1/portal/p4/hq/inbox')->assertUnauthorized();

        $cookie = $this->login(['is_admin' => false, 'role' => 'owner']);
        $this->withCredentials()
            ->withUnencryptedCookie($cookie->getName(), $cookie->getValue())
            ->getJson('/api/v1/portal/p4/hq/inbox')
            ->assertForbidden();
        Http::assertNothingSent();

        $staff = $this->login(['is_admin' => false, 'role' => 'franchise_staff']);
        $this->withCredentials()
            ->withUnencryptedCookie($staff->getName(), $staff->getValue())
            ->getJson('/api/v1/portal/p4/hq/applications')
            ->assertForbidden();
        Http::assertNothingSent();
    }

    public function test_franchise_admin_reaches_hq_and_xlsx_is_passed_through(): void
    {
        $cookie = $this->login(['is_admin' => false, 'role' => 'franchise_admin']);
        Http::fake([
            'http://reonix.test/api/v1/hq/inbox*' => function ($request) {
                if (str_contains($request->url(), '/export')) {
                    return Http::response('PK-xlsx', 200, [
                        'Content-Type' => 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
                        'Content-Disposition' => 'attachment; filename="gelen-kutusu-20261202.xlsx"',
                    ]);
                }

                return Http::response(['status' => 'success', 'data' => [['id' => 4, 'email' => 'ada@example.test']]]);
            },
            'http://reonix.test/api/v1/hq/finance/summary' => Http::response(['data' => ['secret' => true]]),
        ]);

        $this->withCredentials()
            ->withUnencryptedCookie($cookie->getName(), $cookie->getValue())
            ->getJson('/api/v1/portal/p4/hq/inbox?type=contact')
            ->assertOk()
            ->assertJsonPath('data.0.id', 4);

        $export = $this->withCredentials()
            ->withUnencryptedCookie($cookie->getName(), $cookie->getValue())
            ->get('/api/v1/portal/p4/hq/inbox/export?type=contact');
        $export->assertOk();
        $this->assertStringContainsString('spreadsheetml', (string) $export->headers->get('Content-Type'));
        $this->assertSame('PK-xlsx', $export->getContent());

        $this->withCredentials()
            ->withUnencryptedCookie($cookie->getName(), $cookie->getValue())
            ->getJson('/api/v1/portal/p4/hq/finance/summary')
            ->assertNotFound();

        Http::assertSent(fn ($request) => $request->url() === 'http://reonix.test/api/v1/hq/inbox?type=contact'
            && $request->hasHeader('Authorization', 'Bearer secret-token'));
    }

    public function test_franchise_admin_can_read_p4_options(): void
    {
        $cookie = $this->login(['is_admin' => false, 'role' => 'franchise_admin']);
        Http::fake([
            'http://reonix.test/api/v1/hq/p4/options' => Http::response([
                'status' => 'success',
                'data' => ['education_levels' => ['lise' => 'Lise']],
            ]),
        ]);

        $this->withCredentials()
            ->withUnencryptedCookie($cookie->getName(), $cookie->getValue())
            ->getJson('/api/v1/portal/p4/hq/p4/options')
            ->assertOk()
            ->assertJsonPath('data.education_levels.lise', 'Lise');

        $this->withCredentials()
            ->withUnencryptedCookie($cookie->getName(), $cookie->getValue())
            ->getJson('/api/v1/portal/p4/hq/p4/secret')
            ->assertNotFound();
    }

    public function test_super_admin_can_post_a_review_decision(): void
    {
        $cookie = $this->login(['is_admin' => true]);
        Http::fake([
            'http://reonix.test/api/v1/hq/consultant-reviews/3/decision' => Http::response([
                'status' => 'success',
                'data' => ['id' => 3, 'status' => 'approved'],
            ]),
        ]);

        $this->withCredentials()
            ->withUnencryptedCookie($cookie->getName(), $cookie->getValue())
            ->postJson('/api/v1/portal/p4/hq/consultant-reviews/3/decision', ['decision' => 'approve'])
            ->assertOk()
            ->assertJsonPath('data.status', 'approved');
    }

    /**
     * @param  array<string, mixed>  $user
     */
    private function login(array $user): \Symfony\Component\HttpFoundation\Cookie
    {
        config(['reonix.base_url' => 'http://reonix.test', 'reonix.portal_key' => 'test-key']);
        $this->app->forgetInstance(Factory::class);
        Http::clearResolvedInstances();
        Http::fake([
            'http://reonix.test/api/v1/integrations/portal/session' => Http::response([
                'data' => [
                    'token' => 'secret-token',
                    'user' => array_merge([
                        'id' => 1,
                        'first_name' => 'Ada',
                        'is_admin' => false,
                        'offices' => [],
                    ], $user),
                ],
            ]),
        ]);

        $login = $this->postJson('/api/v1/portal/session', [
            'email' => 'ada@example.com',
            'password' => 'secret',
        ])->assertOk();
        $cookie = $login->getCookie('startkey_portal', false);
        $this->assertNotNull($cookie);
        $this->app->forgetInstance(Factory::class);
        Http::clearResolvedInstances();
        Http::preventStrayRequests();
        Http::fake([]);

        return $cookie;
    }
}
