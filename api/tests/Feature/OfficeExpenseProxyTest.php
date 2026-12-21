<?php

namespace Tests\Feature;

use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\Client\Factory;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Http;
use Tests\TestCase;

class OfficeExpenseProxyTest extends TestCase
{
    use RefreshDatabase;

    public function test_expense_json_paths_are_forwarded_with_query_and_office_header(): void
    {
        $cookie = $this->login();
        Http::fake([
            'http://reonix.test/api/v1/*' => Http::response(['status' => 'success', 'data' => []]),
        ]);
        $base = '/api/v1/portal/office/reports/expenses';

        $this->getAs($cookie, $base . '?period=custom&from=2026-01-01&to=2026-03-31&category_ids[]=1&category_ids[]=3&payment_status=pending')->assertOk();
        $this->getAs($cookie, $base . '/12')->assertOk();
        $this->getAs($cookie, $base . '/categories')->assertOk();
        $this->callAs($cookie, 'POST', $base, ['spent_on' => '2026-12-10', 'category_id' => 1, 'amount' => '100,50', 'description' => 'Kira'])->assertOk();
        $this->callAs($cookie, 'PUT', $base . '/12', ['description' => 'Yeni'])->assertOk();
        $this->callAs($cookie, 'POST', $base . '/12', ['description' => 'Yeni'])->assertOk();
        $this->callAs($cookie, 'DELETE', $base . '/12')->assertOk();
        $this->callAs($cookie, 'POST', $base . '/categories', ['name' => 'Araç'])->assertOk();
        $this->callAs($cookie, 'PUT', $base . '/categories/3', ['is_active' => false])->assertOk();
        $this->callAs($cookie, 'DELETE', $base . '/categories/3')->assertOk();
        $this->callAs($cookie, 'DELETE', $base . '/12/attachment')->assertOk();

        Http::assertSent(fn ($r) => str_contains($r->url(), '/api/v1/reports/expenses?')
            && str_contains($r->url(), 'payment_status=pending')
            && str_contains(urldecode($r->url()), 'category_ids[1]=3')
            && $r->hasHeader('X-Office-Id', '7'));
        Http::assertSent(fn ($r) => str_ends_with($r->url(), '/api/v1/reports/expenses/12') && $r->method() === 'DELETE');
        Http::assertSent(fn ($r) => str_ends_with($r->url(), '/api/v1/reports/expenses/12') && $r->method() === 'PUT' && $r['description'] === 'Yeni');
        Http::assertSent(fn ($r) => str_ends_with($r->url(), '/api/v1/reports/expenses/categories/3') && $r->method() === 'PUT');
        Http::assertSent(fn ($r) => str_ends_with($r->url(), '/api/v1/reports/expenses/12/attachment') && $r->method() === 'DELETE');
        Http::assertSent(fn ($r) => str_ends_with($r->url(), '/api/v1/reports/expenses') && $r->method() === 'POST' && $r['amount'] === '100,50');
    }

    public function test_multipart_attachment_upload_is_forwarded(): void
    {
        $cookie = $this->login();
        Http::fake([
            'http://reonix.test/api/v1/*' => Http::response(['status' => 'success', 'data' => ['id' => 5]], 201),
        ]);

        $this->withCredentials()
            ->withUnencryptedCookie($cookie->getName(), $cookie->getValue())
            ->withHeader('X-Portal-Office', '7')
            ->post('/api/v1/portal/office/reports/expenses', [
                'spent_on' => '2026-12-10',
                'category_id' => '1',
                'amount' => '1200',
                'description' => 'Elektrik',
                'attachment' => UploadedFile::fake()->create('fatura.pdf', 12, 'application/pdf'),
            ], ['Accept' => 'application/json'])
            ->assertCreated();

        Http::assertSent(function ($r) {
            if (! str_ends_with($r->url(), '/api/v1/reports/expenses') || ! $r->isMultipart()) {
                return false;
            }
            $names = array_column($r->data(), 'name');

            return in_array('attachment', $names, true) && in_array('description', $names, true) && $r->hasHeader('X-Office-Id', '7');
        });
    }

    public function test_attachment_and_excel_binary_responses_pass_through(): void
    {
        $cookie = $this->login();
        Http::fake([
            'http://reonix.test/api/v1/reports/expenses/5/attachment' => Http::response('%PDF-1.4 test', 200, [
                'Content-Type' => 'application/pdf',
                'Content-Disposition' => "inline; filename*=UTF-8''fatura.pdf",
            ]),
            'http://reonix.test/api/v1/reports/expenses/export*' => Http::response('PK-xlsx', 200, [
                'Content-Type' => 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
                'Content-Disposition' => 'attachment; filename=ofis-gider-defteri-2026-12-21.xlsx',
            ]),
        ]);

        $pdf = $this->getAs($cookie, '/api/v1/portal/office/reports/expenses/5/attachment')->assertOk();
        $this->assertStringContainsString('application/pdf', (string) $pdf->headers->get('Content-Type'));
        $this->assertSame('%PDF-1.4 test', $pdf->getContent());

        $xlsx = $this->getAs($cookie, '/api/v1/portal/office/reports/expenses/export?period=this_year')->assertOk();
        $this->assertStringContainsString('spreadsheetml', (string) $xlsx->headers->get('Content-Type'));
        $this->assertStringContainsString('ofis-gider-defteri-2026-12-21.xlsx', (string) $xlsx->headers->get('Content-Disposition'));
        $this->assertSame('PK-xlsx', $xlsx->getContent());
    }

    public function test_upstream_forbidden_and_not_found_are_passed_through(): void
    {
        $cookie = $this->login(['role' => 'agent', 'role_slug' => 'agent']);
        Http::fake([
            'http://reonix.test/api/v1/reports/expenses/99*' => Http::response(['status' => 'error', 'message' => 'Gider kaydı bulunamadı.'], 404),
            'http://reonix.test/api/v1/*' => Http::response(['status' => 'error', 'message' => 'Bu raporu görüntüleme yetkiniz yok.'], 403),
        ]);

        $this->getAs($cookie, '/api/v1/portal/office/reports/expenses')->assertForbidden();
        $this->getAs($cookie, '/api/v1/portal/office/reports/expenses/99')->assertNotFound();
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
