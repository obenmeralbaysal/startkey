<?php

namespace Tests\Feature;

use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\Client\Factory;
use Illuminate\Support\Facades\Http;
use Tests\TestCase;

class AdvisorKvkkProxyTest extends TestCase
{
    use RefreshDatabase;

    private const XLSX = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

    public function test_kvkk_read_paths_are_forwarded_with_office_header_and_not_stored(): void
    {
        $cookie = $this->login();
        Http::fake([
            'http://reonix.test/api/v1/*' => Http::response(['status' => 'success', 'data' => ['can_view_kvkk' => true]]),
        ]);

        foreach ([
            '/api/v1/portal/office/reports/advisors/kvkk/access',
            '/api/v1/portal/office/reports/advisors/12/kvkk',
            '/api/v1/portal/office/reports/advisors/kvkk/audit?subject_user_id=12&action=update&page=1',
        ] as $path) {
            $res = $this->withCredentials()
                ->withUnencryptedCookie($cookie->getName(), $cookie->getValue())
                ->withHeader('X-Portal-Office', '7')
                ->getJson($path)
                ->assertOk();
            $this->assertStringContainsString('no-store', (string) $res->headers->get('Cache-Control'));
        }

        Http::assertSent(fn ($request) => str_ends_with($request->url(), '/api/v1/reports/advisors/kvkk/access')
            && $request->method() === 'GET' && $request->hasHeader('X-Office-Id', '7'));
        Http::assertSent(fn ($request) => str_ends_with($request->url(), '/api/v1/reports/advisors/12/kvkk') && $request->method() === 'GET');
        Http::assertSent(fn ($request) => str_contains($request->url(), '/api/v1/reports/advisors/kvkk/audit?')
            && str_contains($request->url(), 'subject_user_id=12') && str_contains($request->url(), 'action=update'));
    }

    public function test_reveal_post_and_update_put_forward_method_and_body(): void
    {
        $cookie = $this->login();
        Http::fake([
            'http://reonix.test/api/v1/*' => Http::response(['status' => 'success', 'data' => ['fields' => []]]),
        ]);

        $this->withCredentials()
            ->withUnencryptedCookie($cookie->getName(), $cookie->getValue())
            ->withHeader('X-Portal-Office', '7')
            ->postJson('/api/v1/portal/office/reports/advisors/12/kvkk/reveal')
            ->assertOk()
            ->assertHeader('Cache-Control', 'no-store, private');

        $this->withCredentials()
            ->withUnencryptedCookie($cookie->getName(), $cookie->getValue())
            ->withHeader('X-Portal-Office', '7')
            ->putJson('/api/v1/portal/office/reports/advisors/12/kvkk', ['tckn' => '', 'bank_name' => 'Örnek Banka', 'birth_date' => '14.03.1988'])
            ->assertOk();

        Http::assertSent(fn ($request) => str_ends_with($request->url(), '/api/v1/reports/advisors/12/kvkk/reveal')
            && $request->method() === 'POST' && $request->hasHeader('X-Office-Id', '7'));
        Http::assertSent(fn ($request) => str_ends_with($request->url(), '/api/v1/reports/advisors/12/kvkk')
            && $request->method() === 'PUT'
            && $request['bank_name'] === 'Örnek Banka'
            && $request['birth_date'] === '14.03.1988'
            && array_key_exists('tckn', $request->data()));
    }

    public function test_kvkk_excel_binary_response_is_passed_through(): void
    {
        $cookie = $this->login();
        Http::fake([
            'http://reonix.test/api/v1/*' => Http::response('PK-xlsx-bytes', 200, [
                'Content-Type' => self::XLSX,
                'Content-Disposition' => 'attachment; filename="danisman-listesi-kvkk-2026-12-22.xlsx"',
            ]),
        ]);

        $res = $this->withCredentials()
            ->withUnencryptedCookie($cookie->getName(), $cookie->getValue())
            ->withHeader('X-Portal-Office', '7')
            ->get('/api/v1/portal/office/reports/advisors/kvkk/export?status=all')
            ->assertOk();

        $this->assertSame('PK-xlsx-bytes', $res->getContent());
        $this->assertStringStartsWith(self::XLSX, (string) $res->headers->get('Content-Type'));
        $this->assertStringContainsString('danisman-listesi-kvkk-2026-12-22.xlsx', (string) $res->headers->get('Content-Disposition'));
        $this->assertStringContainsString('no-store', (string) $res->headers->get('Cache-Control'));
        Http::assertSent(fn ($request) => str_contains($request->url(), '/api/v1/reports/advisors/kvkk/export?')
            && str_contains($request->url(), 'status=all'));
    }

    public function test_upstream_forbidden_not_found_and_validation_are_passed_through(): void
    {
        $cookie = $this->login(['role' => 'office_manager', 'role_slug' => 'office_manager']);
        Http::fake([
            'http://reonix.test/api/v1/reports/advisors/kvkk/access' => Http::response(['status' => 'success', 'data' => ['can_view_kvkk' => false]]),
            'http://reonix.test/api/v1/reports/advisors/12/kvkk/*' => Http::response(['status' => 'error', 'message' => 'Bu bilgilere erişim yetkiniz yok.'], 403),
            'http://reonix.test/api/v1/reports/advisors/99/kvkk' => Http::response(['status' => 'error', 'message' => 'Danışman bulunamadı.'], 404),
            'http://reonix.test/api/v1/reports/advisors/13/kvkk' => Http::response(['status' => 'error', 'message' => 'Kişisel bilgiler kaydedilemedi.', 'errors' => ['tckn' => ['Geçerli bir T.C. kimlik no girin (11 hane).']]], 422),
        ]);

        $this->withCredentials()->withUnencryptedCookie($cookie->getName(), $cookie->getValue())->withHeader('X-Portal-Office', '7')
            ->getJson('/api/v1/portal/office/reports/advisors/kvkk/access')->assertOk()->assertJsonPath('data.can_view_kvkk', false);
        $this->withCredentials()->withUnencryptedCookie($cookie->getName(), $cookie->getValue())->withHeader('X-Portal-Office', '7')
            ->postJson('/api/v1/portal/office/reports/advisors/12/kvkk/reveal')->assertForbidden();
        $this->withCredentials()->withUnencryptedCookie($cookie->getName(), $cookie->getValue())->withHeader('X-Portal-Office', '7')
            ->getJson('/api/v1/portal/office/reports/advisors/99/kvkk')->assertNotFound()->assertJsonPath('message', 'Danışman bulunamadı.');
        $this->withCredentials()->withUnencryptedCookie($cookie->getName(), $cookie->getValue())->withHeader('X-Portal-Office', '7')
            ->putJson('/api/v1/portal/office/reports/advisors/13/kvkk', ['tckn' => '123'])->assertStatus(422)
            ->assertJsonPath('errors.tckn.0', 'Geçerli bir T.C. kimlik no girin (11 hane).');
    }

    public function test_standard_advisor_paths_are_not_marked_no_store_by_kvkk_rule(): void
    {
        $this->assertTrue(\App\Http\Controllers\Api\V1\OfficeProxyController::isAdvisorKvkkPath('reports/advisors/kvkk/export'));
        $this->assertTrue(\App\Http\Controllers\Api\V1\OfficeProxyController::isAdvisorKvkkPath('reports/advisors/5/kvkk/reveal'));
        $this->assertFalse(\App\Http\Controllers\Api\V1\OfficeProxyController::isAdvisorKvkkPath('reports/advisors'));
        $this->assertFalse(\App\Http\Controllers\Api\V1\OfficeProxyController::isAdvisorKvkkPath('reports/advisors/export'));
        $this->assertFalse(\App\Http\Controllers\Api\V1\OfficeProxyController::isAdvisorKvkkPath('reports/advisors/5'));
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
