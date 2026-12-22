<?php

namespace Tests\Feature;

use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\Client\Factory;
use Illuminate\Support\Facades\Http;
use Tests\TestCase;

/**
 * Ofis Raporları 5. adım — Danışman Aidatı: StartKey yalnız Reonix uçlarını geçirir.
 */
class AdvisorDuesProxyTest extends TestCase
{
    use RefreshDatabase;

    public function test_advisor_dues_json_paths_are_forwarded_with_query_and_office_header(): void
    {
        $cookie = $this->login();
        Http::fake([
            'http://reonix.test/api/v1/*' => Http::response(['status' => 'success', 'data' => []]),
        ]);
        $base = '/api/v1/portal/office/reports/advisor-dues';

        $this->getAs($cookie, $base . '?period=2026-12&status=overdue&include_left=1')->assertOk();
        $this->getAs($cookie, $base . '/year?year=2026')->assertOk();
        $this->getAs($cookie, $base . '/settings')->assertOk();
        $this->callAs($cookie, 'PUT', $base . '/settings', ['default_monthly_amount' => 2000, 'due_day' => null])->assertOk();
        $this->callAs($cookie, 'PUT', $base . '/overrides/4', ['custom_amount' => 1500])->assertOk();
        $this->callAs($cookie, 'POST', $base . '/charges/preview', ['period' => '2026-12'])->assertOk();
        $this->callAs($cookie, 'POST', $base . '/charges', ['period' => '2026-12'])->assertOk();
        $this->callAs($cookie, 'POST', $base, ['user_id' => 4, 'period' => '2026-12', 'amount' => 1000])->assertOk();
        $this->getAs($cookie, $base . '/advisors/4')->assertOk();
        $this->callAs($cookie, 'PUT', $base . '/12', ['amount' => 1200])->assertOk();
        $this->callAs($cookie, 'POST', $base . '/12/cancel', [])->assertOk();
        $this->callAs($cookie, 'POST', $base . '/payments/preview', ['user_id' => 4, 'amount' => 500])->assertOk();
        $this->callAs($cookie, 'POST', $base . '/payments', ['user_id' => 4, 'amount' => 500, 'allocation_mode' => 'period', 'period' => '2026-12'])->assertOk();
        $this->callAs($cookie, 'POST', $base . '/payments/9/cancel', [])->assertOk();

        Http::assertSent(fn ($r) => str_contains($r->url(), '/api/v1/reports/advisor-dues?')
            && str_contains($r->url(), 'status=overdue')
            && $r->hasHeader('X-Office-Id', '7'));
        Http::assertSent(fn ($r) => str_contains($r->url(), '/api/v1/reports/advisor-dues/year?year=2026'));
        Http::assertSent(fn ($r) => str_ends_with($r->url(), '/api/v1/reports/advisor-dues/settings') && $r->method() === 'PUT');
        Http::assertSent(fn ($r) => str_ends_with($r->url(), '/api/v1/reports/advisor-dues/overrides/4') && $r->method() === 'PUT' && (int) $r['custom_amount'] === 1500);
        Http::assertSent(fn ($r) => str_ends_with($r->url(), '/api/v1/reports/advisor-dues/charges') && $r->method() === 'POST');
        Http::assertSent(fn ($r) => str_ends_with($r->url(), '/api/v1/reports/advisor-dues/12') && $r->method() === 'PUT');
        Http::assertSent(fn ($r) => str_ends_with($r->url(), '/api/v1/reports/advisor-dues/12/cancel') && $r->method() === 'POST');
        Http::assertSent(fn ($r) => str_ends_with($r->url(), '/api/v1/reports/advisor-dues/payments') && $r->method() === 'POST' && $r['allocation_mode'] === 'period');
        Http::assertSent(fn ($r) => str_ends_with($r->url(), '/api/v1/reports/advisor-dues/payments/9/cancel') && $r->method() === 'POST');
    }

    public function test_excel_binary_response_passes_through(): void
    {
        $cookie = $this->login();
        Http::fake([
            'http://reonix.test/api/v1/reports/advisor-dues/export*' => Http::response('PK-xlsx', 200, [
                'Content-Type' => 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
                'Content-Disposition' => 'attachment; filename=danisman-aidati-2026-12-22.xlsx',
            ]),
        ]);

        $xlsx = $this->getAs($cookie, '/api/v1/portal/office/reports/advisor-dues/export?period=2026-12')->assertOk();
        $this->assertStringContainsString('spreadsheetml', (string) $xlsx->headers->get('Content-Type'));
        $this->assertStringContainsString('danisman-aidati-2026-12-22.xlsx', (string) $xlsx->headers->get('Content-Disposition'));
        $this->assertSame('PK-xlsx', $xlsx->getContent());
    }

    public function test_upstream_forbidden_not_found_and_conflict_are_passed_through(): void
    {
        $cookie = $this->login(['role' => 'agent', 'role_slug' => 'agent']);
        Http::fake([
            'http://reonix.test/api/v1/reports/advisor-dues/99*' => Http::response(['status' => 'error', 'message' => 'Borç kaydı bulunamadı.'], 404),
            'http://reonix.test/api/v1/reports/advisor-dues' => Http::response(['status' => 'error', 'message' => 'Bu dönem için borç zaten var.'], 409),
            'http://reonix.test/api/v1/*' => Http::response(['status' => 'error', 'message' => 'Bu raporu görüntüleme yetkiniz yok.'], 403),
        ]);

        $this->getAs($cookie, '/api/v1/portal/office/reports/advisor-dues/year')->assertForbidden();
        $this->callAs($cookie, 'PUT', '/api/v1/portal/office/reports/advisor-dues/99', ['amount' => 1])->assertNotFound();
        $this->callAs($cookie, 'POST', '/api/v1/portal/office/reports/advisor-dues', ['user_id' => 4, 'period' => '2026-12'])->assertStatus(409);
    }

    private function getAs($cookie, string $path)
    {
        return $this->withCredentials()
            ->withUnencryptedCookie($cookie->getName(), $cookie->getValue())
            ->withHeader('X-Portal-Office', '7')
            ->get($path);
    }

    private function callAs($cookie, string $method, string $path, array $data = [])
    {
        return $this->withCredentials()
            ->withUnencryptedCookie($cookie->getName(), $cookie->getValue())
            ->withHeader('X-Portal-Office', '7')
            ->json($method, $path, $data);
    }

    private function login(array $office = []): \Symfony\Component\HttpFoundation\Cookie
    {
        $membership = array_merge([
            'id' => 7,
            'name' => 'Merkez',
            'role' => 'owner',
            'role_slug' => 'owner',
            'branch_id' => null,
        ], $office);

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
                        'offices' => [$membership],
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
