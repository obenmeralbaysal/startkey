<?php

namespace Tests\Feature;

use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\Client\Request;
use Illuminate\Support\Facades\Http;
use Symfony\Component\HttpFoundation\Cookie;
use Tests\TestCase;

class PortalReportProxyTest extends TestCase
{
    use RefreshDatabase;

    public function test_report_json_forwards_only_whitelisted_query(): void
    {
        $this->fake(function (Request $request) {
            $path = (string) parse_url($request->url(), PHP_URL_PATH);
            if ($path === '/api/v1/integrations/portal/desk/reports/ciro-islem') {
                return Http::response([
                    'data' => [
                        'report' => 'ciro-islem',
                        'columns' => [['key' => 'office_name', 'label' => 'Ofis', 'type' => 'text']],
                        'rows' => [['office_name' => 'Kadıköy']],
                        'totals' => ['turnover' => 10],
                        'meta' => ['total' => 1, 'page' => 2, 'per_page' => 50, 'last_page' => 1],
                    ],
                ], 200);
            }

            return Http::response(['message' => 'unexpected'], 500);
        });

        $this->callAs($this->login())
            ->getJson('/api/v1/portal/desk/reports/ciro-islem?date_from=2026-01-01&date_to=2026-06-16&office_id=4&page=2&evil=1&token=secret')
            ->assertOk()
            ->assertJsonPath('data.report', 'ciro-islem')
            ->assertJsonPath('data.rows.0.office_name', 'Kadıköy')
            ->assertJsonPath('data.totals.turnover', 10);

        Http::assertSent(function (Request $request) {
            $path = (string) parse_url($request->url(), PHP_URL_PATH);
            if ($path !== '/api/v1/integrations/portal/desk/reports/ciro-islem') {
                return false;
            }
            parse_str((string) parse_url($request->url(), PHP_URL_QUERY), $query);

            return ($query['date_from'] ?? null) === '2026-01-01'
                && ($query['office_id'] ?? null) === '4'
                && ($query['page'] ?? null) === '2'
                && ! array_key_exists('evil', $query)
                && ! array_key_exists('token', $query)
                && $request->hasHeader('Authorization', 'Bearer secret-token')
                && $request->hasHeader('X-Portal-Key', 'test-key');
        });
    }

    public function test_report_export_returns_xlsx_bytes_and_disposition(): void
    {
        $this->fake(function (Request $request) {
            $path = (string) parse_url($request->url(), PHP_URL_PATH);
            if ($path === '/api/v1/integrations/portal/desk/reports/ciro-islem/export') {
                return Http::response('PKFAKE', 200, [
                    'Content-Type' => 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
                    'Content-Disposition' => 'attachment; filename="ciro-islem-20261202.xlsx"',
                ]);
            }

            return Http::response(['message' => 'unexpected'], 500);
        });

        $response = $this->callAs($this->login())
            ->get('/api/v1/portal/desk/reports/ciro-islem/export?date_from=2026-01-01&evil=1');

        $response->assertOk();
        $response->assertHeader('content-type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
        $this->assertStringContainsString('ciro-islem-20261202.xlsx', (string) $response->headers->get('content-disposition'));
        $this->assertSame('PKFAKE', $response->getContent());

        Http::assertSent(function (Request $request) {
            $path = (string) parse_url($request->url(), PHP_URL_PATH);
            if ($path !== '/api/v1/integrations/portal/desk/reports/ciro-islem/export') {
                return false;
            }
            parse_str((string) parse_url($request->url(), PHP_URL_QUERY), $query);

            return ($query['date_from'] ?? null) === '2026-01-01' && ! array_key_exists('evil', $query);
        });
    }

    public function test_reports_require_a_session(): void
    {
        Http::fake();
        $this->getJson('/api/v1/portal/desk/reports/ciro-islem')->assertUnauthorized();
        $this->get('/api/v1/portal/desk/reports/ciro-islem/export')->assertUnauthorized();
        Http::assertNothingSent();
    }

    public function test_upstream_forbidden_stays_forbidden_in_turkish(): void
    {
        $this->fake(fn () => Http::response([
            'message' => 'Bu işlem için yetkiniz yok.',
            'error' => 'forbidden',
        ], 403));

        $this->callAs($this->login())
            ->getJson('/api/v1/portal/desk/reports/kapama')
            ->assertForbidden()
            ->assertJsonPath('message', 'Bu işlem için yetkiniz yok.');
    }

    private function fake(callable $reports): void
    {
        config(['reonix.base_url' => 'http://reonix.test', 'reonix.portal_key' => 'test-key']);
        Http::fake(function (Request $request) use ($reports) {
            $path = (string) parse_url($request->url(), PHP_URL_PATH);
            if ($path === '/api/v1/integrations/portal/session') {
                return Http::response([
                    'data' => [
                        'token' => 'secret-token',
                        'user' => ['id' => 1, 'first_name' => 'Ada', 'is_admin' => true],
                    ],
                ], 200);
            }

            return $reports($request);
        });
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
}
