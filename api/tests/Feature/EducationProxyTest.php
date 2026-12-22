<?php

namespace Tests\Feature;

use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Http;
use PHPUnit\Framework\Attributes\DataProvider;
use Tests\TestCase;

class EducationProxyTest extends TestCase
{
    use RefreshDatabase;

    public function test_super_admin_proxies_desk_calls_and_xlsx(): void
    {
        $cookie = $this->login('is_admin');
        Http::fake(function ($request) {
            $path = (string) parse_url($request->url(), PHP_URL_PATH);
            if (str_ends_with($path, '/participants/export')) {
                return Http::response('PK-fake-xlsx', 200, [
                    'Content-Type' => 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
                    'Content-Disposition' => 'attachment; filename="katilimcilar-20261203.xlsx"',
                ]);
            }

            return Http::response([
                'status' => 'success',
                'data' => ['rows' => [], 'meta' => ['page' => 1, 'per_page' => 20, 'total' => 0], 'id' => 9],
            ]);
        });

        $this->callWith($cookie)
            ->getJson('/api/v1/portal/desk/education/trainings?kind=seminer&page=1')
            ->assertOk()
            ->assertJsonPath('status', 'success');

        $this->callWith($cookie)
            ->postJson('/api/v1/portal/desk/education/trainings', $this->training())
            ->assertOk()
            ->assertJsonPath('data.id', 9);

        $this->callWith($cookie)
            ->putJson('/api/v1/portal/desk/education/awards/3', [
                'title' => 'Yılın Ofisi',
                'period_locked' => false,
            ])
            ->assertOk();

        $export = $this->callWith($cookie)->get('/api/v1/portal/desk/education/trainings/4/participants/export', [
            'Accept' => 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        ]);
        $export->assertOk();
        $export->assertHeader('content-type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
        $this->assertStringContainsString('katilimcilar-20261203.xlsx', (string) $export->headers->get('content-disposition'));
        $this->assertSame('PK-fake-xlsx', $export->getContent());

        Http::assertSent(function ($request) {
            return $request->method() === 'GET'
                && str_contains($request->url(), '/api/v1/integrations/portal/desk/trainings')
                && str_contains($request->url(), 'kind=seminer')
                && $request->hasHeader('X-Portal-Key', 'test-key')
                && $request->hasHeader('Authorization', 'Bearer secret-token-is_admin');
        });
        Http::assertSent(function ($request) {
            $path = (string) parse_url($request->url(), PHP_URL_PATH);

            return $request->method() === 'POST'
                && $path === '/api/v1/integrations/portal/desk/trainings'
                && ($request['kind'] ?? null) === 'seminer'
                && ($request['title']['tr'] ?? null) === 'Açılış'
                && $request->hasHeader('X-Portal-Key', 'test-key');
        });
        Http::assertSent(function ($request) {
            return str_ends_with((string) parse_url($request->url(), PHP_URL_PATH), '/participants/export')
                && str_contains((string) ($request->header('Accept')[0] ?? ''), 'spreadsheetml.sheet');
        });
    }

    public function test_franchise_admin_reads_and_writes_education(): void
    {
        $cookie = $this->login('franchise_admin');
        Http::fake([
            'http://reonix.test/api/v1/integrations/portal/desk/*' => Http::response([
                'status' => 'success',
                'data' => ['rows' => [], 'meta' => ['page' => 1, 'per_page' => 20, 'total' => 0]],
            ]),
        ]);

        $this->callWith($cookie)->getJson('/api/v1/portal/desk/education/trainings')->assertOk();
        // franchise_admin manages education from the desk; the write is forwarded.
        $this->callWith($cookie)->postJson('/api/v1/portal/desk/education/trainings', $this->training())->assertSuccessful();
        Http::assertSent(fn ($request) => $request->method() === 'POST' && str_contains($request->url(), '/desk/trainings'));
    }

    public function test_grant_list_is_proxied_to_desk_awards(): void
    {
        $cookie = $this->login('franchise_staff');
        Http::fake([
            'http://reonix.test/api/v1/integrations/portal/desk/*' => Http::response([
                'status' => 'success',
                'data' => ['rows' => [], 'meta' => ['page' => 1, 'per_page' => 20, 'total' => 0]],
            ]),
        ]);

        $this->callWith($cookie)
            ->getJson('/api/v1/portal/desk/education/awards/9/grants')
            ->assertOk();

        Http::assertSent(function ($request) {
            $path = (string) parse_url($request->url(), PHP_URL_PATH);

            return $request->method() === 'GET'
                && $path === '/api/v1/integrations/portal/desk/awards/9/grants';
        });
    }

    public function test_franchise_staff_reads_and_cannot_write(): void
    {
        $cookie = $this->login('franchise_staff');
        Http::fake([
            'http://reonix.test/api/v1/integrations/portal/desk/*' => Http::response([
                'status' => 'success',
                'data' => ['rows' => []],
            ]),
        ]);

        $this->callWith($cookie)->getJson('/api/v1/portal/desk/education/trainings')->assertOk();
        $this->callWith($cookie)->getJson('/api/v1/portal/desk/education/awards')->assertOk();
        $this->callWith($cookie)->getJson('/api/v1/portal/desk/education/clubs')->assertOk();
        $this->callWith($cookie)->postJson('/api/v1/portal/desk/education/clubs', [
            'name' => ['tr' => 'Kulüp'],
            'kind' => 'unlimited',
        ])->assertForbidden();
        Http::assertNotSent(fn ($request) => $request->method() === 'POST' && str_contains($request->url(), '/desk/clubs'));
    }

    #[DataProvider('officeRoles')]
    public function test_office_roles_cannot_use_the_desk_proxy(string $role): void
    {
        $cookie = $this->login($role);
        $this->callWith($cookie)->getJson('/api/v1/portal/desk/education/trainings')->assertForbidden();
        $this->callWith($cookie)->postJson('/api/v1/portal/desk/education/trainings', $this->training())->assertForbidden();
        Http::assertNotSent(fn ($request) => str_contains($request->url(), '/integrations/portal/desk/'));
    }

    public function test_invalid_payloads_do_not_reach_reonix(): void
    {
        $cookie = $this->login('is_admin');
        Http::fake([
            'http://reonix.test/api/v1/integrations/portal/desk/*' => Http::response(['status' => 'error', 'message' => 'upstream'], 500),
        ]);

        $this->callWith($cookie)->postJson('/api/v1/portal/desk/education/trainings', [
            'kind' => 'seminer',
        ])->assertStatus(422);

        $this->callWith($cookie)->postJson('/api/v1/portal/desk/education/education-videos', [
            'title' => ['tr' => 'Video'],
            'video_url' => 'http://example.com/watch',
            'language' => 'tr',
        ])->assertStatus(422);

        $this->callWith($cookie)->getJson('/api/v1/portal/desk/education/trainings?per_page=101')->assertStatus(422);

        $this->callWith($cookie)->postJson('/api/v1/portal/desk/education/award-categories', [
            'name' => ['tr' => 'Ciro'],
            'award_type' => 'office',
            'calc_type' => 'invented',
        ])->assertStatus(422);

        $this->callWith($cookie)->postJson('/api/v1/portal/desk/education/clubs/5/members', [])->assertStatus(422);

        $this->callWith($cookie)->post('/api/v1/portal/desk/education/clubs', [
            'logo' => UploadedFile::fake()->create('logo.gif', 10, 'image/gif'),
            'name' => ['tr' => 'Kulüp'],
            'kind' => 'unlimited',
        ], ['Accept' => 'application/json'])->assertStatus(422);

        Http::assertNotSent(fn ($request) => str_contains($request->url(), '/integrations/portal/desk/'));
    }

    public function test_office_my_paths_pass_through(): void
    {
        $cookie = $this->login('owner');
        Http::fake([
            'http://reonix.test/api/v1/my/*' => Http::response([
                'status' => 'success',
                'data' => [[
                    'id' => 1,
                    'title' => 'Seminer',
                    'kind' => 'seminer',
                    'starts_at' => '2026-12-03T09:00:00',
                    'status' => 'active',
                    'participation_status' => 'approved',
                    'is_online' => false,
                ]],
            ]),
        ]);

        foreach (['my/trainings', 'my/awards', 'my/clubs'] as $path) {
            $this->callWith($cookie)
                ->withHeader('X-Portal-Office', '7')
                ->getJson('/api/v1/portal/office/'.$path)
                ->assertOk()
                ->assertJsonPath('data.0.title', 'Seminer');
        }

        Http::assertSent(function ($request) {
            return str_contains($request->url(), '/api/v1/my/trainings')
                && $request->hasHeader('X-Office-Id', '7')
                && $request->hasHeader('Authorization', 'Bearer secret-token-owner');
        });
    }

    public function test_anonymous_education_routes_are_unauthorized(): void
    {
        $this->getJson('/api/v1/portal/desk/education/trainings')->assertUnauthorized();
    }

    public function test_award_titles_are_locale_arrays_on_the_way_to_reonix(): void
    {
        $cookie = $this->login('is_admin');
        Http::fake([
            'http://reonix.test/api/v1/integrations/portal/desk/*' => Http::response([
                'status' => 'success',
                'data' => ['id' => 9],
            ]),
        ]);

        $this->callWith($cookie)->postJson('/api/v1/portal/desk/education/awards', [
            'title' => 'Ödül',
            'title_i18n' => ['tr' => 'Ödül'],
            'period_start' => '2026-01-01',
            'period_end' => '2026-12-31',
        ])->assertOk();

        $this->callWith($cookie)->postJson('/api/v1/portal/desk/education/awards', [
            'title' => ['tr' => 'X', 'en' => 'Y'],
            'period_start' => '2026-01-01',
            'period_end' => '2026-12-31',
        ])->assertOk();

        $this->callWith($cookie)->putJson('/api/v1/portal/desk/education/awards/4', [
            'period_locked' => false,
            'title' => 'Ödül',
        ])->assertOk();

        $this->callWith($cookie)->putJson('/api/v1/portal/desk/education/awards/5', [
            'show_on_web' => true,
        ])->assertOk();

        $this->callWith($cookie)->postJson('/api/v1/portal/desk/education/trainings', $this->training())->assertOk();

        Http::assertSent(function ($request) {
            $data = $request->data();
            $path = (string) parse_url($request->url(), PHP_URL_PATH);

            return $request->method() === 'POST'
                && $path === '/api/v1/integrations/portal/desk/awards'
                && is_array($data['title'] ?? null)
                && $data['title'] === ['tr' => 'Ödül']
                && ! array_key_exists('title_i18n', $data);
        });
        Http::assertSent(function ($request) {
            $data = $request->data();
            $path = (string) parse_url($request->url(), PHP_URL_PATH);

            return $request->method() === 'POST'
                && $path === '/api/v1/integrations/portal/desk/awards'
                && ($data['title'] ?? null) === ['tr' => 'X', 'en' => 'Y']
                && ! array_key_exists('title_i18n', $data);
        });
        Http::assertSent(function ($request) {
            $data = $request->data();
            $path = (string) parse_url($request->url(), PHP_URL_PATH);

            return $request->method() === 'PUT'
                && $path === '/api/v1/integrations/portal/desk/awards/4'
                && ($data['title'] ?? null) === ['tr' => 'Ödül']
                && ($data['period_locked'] ?? null) === false;
        });
        Http::assertSent(function ($request) {
            $data = $request->data();
            $path = (string) parse_url($request->url(), PHP_URL_PATH);

            return $request->method() === 'PUT'
                && $path === '/api/v1/integrations/portal/desk/awards/5'
                && ($data['show_on_web'] ?? null) === true
                && ! array_key_exists('title', $data)
                && ! array_key_exists('title_i18n', $data);
        });
        Http::assertSent(function ($request) {
            $data = $request->data();
            $path = (string) parse_url($request->url(), PHP_URL_PATH);

            return $request->method() === 'POST'
                && $path === '/api/v1/integrations/portal/desk/trainings'
                && ($data['title'] ?? null) === ['tr' => 'Açılış'];
        });
    }

    public function test_reonix_validation_sentences_are_relayed_in_turkish(): void
    {
        $cookie = $this->login('is_admin');
        Http::fake(function ($request) {
            $path = (string) parse_url($request->url(), PHP_URL_PATH);
            if (str_ends_with($path, '/desk/awards/2')) {
                return Http::response(['message' => 'Ödül başlığı dizi olmalıdır.'], 422);
            }
            if (str_ends_with($path, '/desk/awards/3')) {
                return Http::response(['message' => 'The name field must be a string.'], 422);
            }

            return Http::response(['message' => 'The title field must be an array.'], 422);
        });

        $english = $this->callWith($cookie)->postJson('/api/v1/portal/desk/education/awards', [
            'title' => 'Ödül',
            'title_i18n' => ['tr' => 'Ödül'],
            'period_start' => '2026-01-01',
            'period_end' => '2026-12-31',
        ]);
        $english->assertStatus(422);
        $english->assertJsonPath('message', 'Başlık alanı geçersiz.');
        $this->assertStringNotContainsString('must be an array', (string) $english->getContent());
        $this->assertStringNotContainsString('The title', (string) $english->getContent());

        $this->callWith($cookie)->putJson('/api/v1/portal/desk/education/awards/3', [
            'title' => ['tr' => 'Ad'],
        ])->assertStatus(422)->assertJsonPath('message', 'Ad alanı geçersiz.');

        $this->callWith($cookie)->putJson('/api/v1/portal/desk/education/awards/2', [
            'show_on_web' => true,
        ])->assertStatus(422)->assertJsonPath('message', 'Ödül başlığı dizi olmalıdır.');
    }

    /**
     * @return array<string, array{0: string}>
     */
    public static function officeRoles(): array
    {
        return [
            'owner' => ['owner'],
            'manager' => ['manager'],
            'office_manager' => ['office_manager'],
            'agent' => ['agent'],
        ];
    }

    /**
     * @return array<string, mixed>
     */
    private function training(): array
    {
        return [
            'kind' => 'seminer',
            'title' => ['tr' => 'Açılış'],
            'starts_at' => '2026-12-03T09:00:00',
            'ends_at' => '2026-12-03T12:00:00',
            'status' => 'active',
        ];
    }

    private function callWith(\Symfony\Component\HttpFoundation\Cookie $cookie): self
    {
        return $this->withCredentials()->withUnencryptedCookie($cookie->getName(), $cookie->getValue());
    }

    private function login(string $role): \Symfony\Component\HttpFoundation\Cookie
    {
        config(['reonix.base_url' => 'http://reonix.test', 'reonix.portal_key' => 'test-key']);
        $isAdmin = $role === 'is_admin';
        $network = in_array($role, ['franchise_admin', 'franchise_staff'], true);
        Http::fake([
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
            ]),
        ]);

        $login = $this->postJson('/api/v1/portal/session', [
            'email' => $role.'@example.com',
            'password' => 'secret',
        ])->assertOk();
        $cookie = $login->getCookie('startkey_portal', false);
        $this->assertNotNull($cookie);

        return $cookie;
    }
}
