<?php

namespace Tests\Feature;

use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\Client\Factory;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Http;
use Tests\TestCase;

class PortalCustomerImportProxyTest extends TestCase
{
    use RefreshDatabase;

    public function test_preview_forwards_multipart_for_a_consultant(): void
    {
        $cookie = $this->login('agent');
        Http::fake([
            'http://reonix.test/api/v1/contacts/import/preview' => Http::response([
                'status' => 'success',
                'data' => ['batch_id' => 4, 'total_rows' => 1, 'valid_rows' => 1, 'error_rows' => 0, 'duplicate_rows' => 0, 'columns' => ['Ad'], 'rows' => [], 'errors' => []],
            ], 200, ['Content-Type' => 'application/json']),
        ]);

        $this->callAs($cookie)
            ->post('/api/v1/portal/office/contacts/import/preview', [
                'file' => UploadedFile::fake()->create('ornek.xlsx', 8, 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'),
            ])
            ->assertOk()
            ->assertJsonPath('data.batch_id', 4);

        Http::assertSent(function ($request) {
            $file = null;
            foreach ($request->data() as $part) {
                if (is_array($part) && ($part['name'] ?? null) === 'file') {
                    $file = $part;
                    break;
                }
            }

            return $request->method() === 'POST'
                && str_contains($request->url(), '/api/v1/contacts/import/preview')
                && $request->hasHeader('Authorization', 'Bearer secret-token')
                && $request->hasHeader('X-Office-Id', '7')
                && $request->isMultipart()
                && is_array($file)
                && ($file['filename'] ?? '') === 'ornek.xlsx';
        });
    }

    public function test_unknown_office_role_cannot_import_or_report(): void
    {
        $cookie = $this->login('viewer');
        Http::fake();

        $this->callAs($cookie)
            ->post('/api/v1/portal/office/contacts/import/preview', [
                'file' => UploadedFile::fake()->create('ornek.xlsx', 8, 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'),
            ])
            ->assertForbidden();
        $this->callAs($cookie)->getJson('/api/v1/portal/office/contacts/report')->assertForbidden();
        Http::assertNothingSent();
    }

    public function test_consultant_can_open_the_report(): void
    {
        $cookie = $this->login('agent');
        Http::fake([
            'http://reonix.test/api/v1/contacts/report' => Http::response([
                'status' => 'success',
                'data' => ['stages' => [], 'score' => ['rule' => null, 'note' => 'Puan kuralı henüz belirlenmedi.']],
            ]),
        ]);

        $this->callAs($cookie)
            ->getJson('/api/v1/portal/office/contacts/report')
            ->assertOk()
            ->assertJsonPath('data.score.note', 'Puan kuralı henüz belirlenmedi.');
    }

    public function test_export_whitelists_query_and_passes_xlsx(): void
    {
        $cookie = $this->login('office_manager');
        Http::fake([
            'http://reonix.test/api/v1/contacts/export*' => Http::response('PK-xlsx', 200, [
                'Content-Type' => 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
                'Content-Disposition' => 'attachment; filename="musteriler-20261203.xlsx"',
            ]),
        ]);

        $this->callAs($cookie)
            ->get('/api/v1/portal/office/contacts/export?stage=sicak&evil=1&q=Ornek')
            ->assertOk()
            ->assertHeader('content-type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');

        Http::assertSent(function ($request) {
            $parts = parse_url($request->url());
            parse_str((string) ($parts['query'] ?? ''), $query);

            return ($parts['path'] ?? '') === '/api/v1/contacts/export'
                && ($query['stage'] ?? null) === 'sicak'
                && ($query['q'] ?? null) === 'Ornek'
                && ! array_key_exists('evil', $query)
                && $request->hasHeader('X-Office-Id', '7');
        });
    }

    private function callAs(\Symfony\Component\HttpFoundation\Cookie $cookie): static
    {
        return $this->withCredentials()
            ->withUnencryptedCookie($cookie->getName(), $cookie->getValue())
            ->withHeader('X-Portal-Office', '7');
    }

    private function login(string $role): \Symfony\Component\HttpFoundation\Cookie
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
                        'offices' => [[
                            'id' => 7,
                            'name' => 'Merkez',
                            'role' => $role,
                            'role_slug' => $role,
                        ]],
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
