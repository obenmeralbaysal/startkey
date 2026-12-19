<?php

namespace Tests\Feature;

use App\Models\CmsArticle;
use App\Models\CmsPage;
use Database\Seeders\CorporateDataSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\Client\Request;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Http;
use Tests\TestCase;

/**
 * The content desk reads and writes Reonix network content (#3040).
 * StartKey keeps no page or article rows of its own.
 */
class PortalContentTest extends TestCase
{
    use RefreshDatabase;

    /** @var array<int, array<string, mixed>> */
    private array $rows = [];

    private int $nextId = 100;

    /** Tokens Reonix lets write; anyone else gets read_only_role. */
    private array $writers = ['secret-token-is_admin'];

    public function test_staff_can_list_pages_but_cannot_write(): void
    {
        $cookie = $this->login('franchise_staff');
        $this->remoteRow('page', 'about', 'published', ['tr' => ['title' => 'Hakkımızda', 'url_path' => '/tr/sayfa/hakkimizda']]);

        $this->callWith($cookie)->getJson('/api/v1/portal/desk/content/pages')
            ->assertOk()
            ->assertJsonPath('data.0.key', 'about')
            ->assertJsonPath('data.0.translations.tr.heading', 'Hakkımızda')
            ->assertJsonPath('data.0.translations.tr.url_path', '/tr/sayfa/hakkimizda');

        $this->callWith($cookie)->postJson('/api/v1/portal/desk/content/pages', [
            'key' => 'draft',
            'published' => false,
        ])->assertForbidden();

        Http::assertSent(fn (Request $r) => str_contains($r->url(), '/admin/network-content?')
            && str_contains($r->url(), 'kind=page')
            && str_contains($r->url(), 'network_slug=')
            && $r->hasHeader('Authorization', 'Bearer secret-token-franchise_staff'));
    }

    public function test_admin_creates_and_unpublishes_a_page_in_reonix(): void
    {
        $cookie = $this->login('is_admin');
        $created = $this->callWith($cookie)->postJson('/api/v1/portal/desk/content/pages', [
            'key' => 'hakkimizda-yeni',
            'published' => true,
            'translations' => [
                'tr' => [
                    'url_path' => 'tr/sayfa/hakkimizda-yeni',
                    'heading' => 'Hakkımızda',
                    'body_html' => '<p>Merhaba</p>',
                ],
            ],
        ]);
        $created->assertCreated()
            ->assertJsonPath('data.published', true)
            ->assertJsonPath('data.key', 'hakkimizda-yeni')
            ->assertJsonPath('data.translations.tr.url_path', '/tr/sayfa/hakkimizda-yeni');
        $id = $created->json('data.id');
        $this->assertSame('page', $this->rows[$id]['kind']);
        $this->assertSame('<p>Merhaba</p>', $this->rows[$id]['locales'][0]['body']);

        $this->callWith($cookie)->putJson('/api/v1/portal/desk/content/pages/'.$id, [
            'published' => false,
        ])->assertOk()->assertJsonPath('data.published', false);
        $this->assertSame('draft', $this->rows[$id]['status']);

        $this->assertSame(0, CmsPage::query()->count(), 'no local page row is written');
    }

    public function test_page_update_keeps_the_stored_form_payload(): void
    {
        $cookie = $this->login('is_admin');
        $id = $this->remoteRow('page', 'contact', 'published', ['tr' => [
            'title' => 'İletişim',
            'url_path' => '/tr/iletisim',
            'payload' => ['form' => ['submit' => 'Gönder']],
        ]]);

        $this->callWith($cookie)->putJson('/api/v1/portal/desk/content/pages/'.$id, [
            'translations' => ['tr' => ['url_path' => '/tr/iletisim', 'heading' => 'Bize ulaşın', 'body_html' => '<p>x</p>']],
        ])->assertOk()->assertJsonPath('data.translations.tr.heading', 'Bize ulaşın');

        $this->assertSame(['form' => ['submit' => 'Gönder']], $this->rows[$id]['locales'][0]['document']['payload']);
    }

    public function test_franchise_admin_write_follows_reonix_policy(): void
    {
        $cookie = $this->login('franchise_admin');
        $this->callWith($cookie)->postJson('/api/v1/portal/desk/content/pages', [
            'key' => 'yeni',
            'published' => false,
            'translations' => ['tr' => ['heading' => 'Yeni']],
        ])->assertForbidden();
        $this->assertSame([], $this->rows);
    }

    public function test_admin_writes_an_article(): void
    {
        $admin = $this->login('is_admin');
        $created = $this->callWith($admin)->postJson('/api/v1/portal/desk/content/articles', [
            'type' => 'news',
            'published' => false,
            'translations' => [
                'tr' => ['title' => 'Taslak', 'body_html' => '', 'date_label' => '1 Aralık', 'image' => '/media/x.jpg'],
            ],
        ]);
        $created->assertCreated()
            ->assertJsonPath('data.type', 'news')
            ->assertJsonPath('data.published', false)
            ->assertJsonPath('data.translations.tr.date_label', '1 Aralık')
            ->assertJsonPath('data.translations.tr.image', '/media/x.jpg');
        $this->assertStringStartsWith('panel-', (string) $created->json('data.external_id'));
        $this->assertSame(0, CmsArticle::query()->count());

        $this->callWith($admin)->getJson('/api/v1/portal/desk/content/articles?type=news')
            ->assertOk()
            ->assertJsonPath('data.0.translations.tr.title', 'Taslak');
        $this->callWith($admin)->getJson('/api/v1/portal/desk/content/articles/'.$created->json('data.id'))
            ->assertOk();
    }

    public function test_page_and_article_payloads_include_updated_at(): void
    {
        $cookie = $this->login('franchise_staff');
        $this->remoteRow('page', 'about', 'published', ['tr' => ['title' => 'A', 'url_path' => '/tr/a']]);
        $pages = $this->callWith($cookie)->getJson('/api/v1/portal/desk/content/pages');
        $pages->assertOk();
        $this->assertIsString($pages->json('data.0.updated_at'));

        $id = $this->remoteRow('news', '91001', 'published', ['tr' => ['title' => 'H', 'url_path' => '/tr/haber/h']]);
        $show = $this->callWith($cookie)->getJson('/api/v1/portal/desk/content/articles/'.$id);
        $show->assertOk();
        $this->assertIsString($show->json('data.updated_at'));
    }

    public function test_a_page_id_is_not_served_as_an_article(): void
    {
        $cookie = $this->login('franchise_staff');
        $id = $this->remoteRow('page', 'about', 'published', ['tr' => ['title' => 'A', 'url_path' => '/tr/a']]);
        $this->callWith($cookie)->getJson('/api/v1/portal/desk/content/articles/'.$id)->assertNotFound();
        $this->callWith($cookie)->getJson('/api/v1/portal/desk/content/pages/999999')->assertNotFound();
    }

    public function test_office_roles_are_denied(): void
    {
        $office = $this->login('owner');
        $this->callWith($office)->getJson('/api/v1/portal/desk/content/pages')->assertForbidden();
    }

    public function test_anonymous_is_unauthorized(): void
    {
        $this->getJson('/api/v1/portal/desk/content/pages')->assertUnauthorized();
    }

    public function test_publish_without_title_and_path_is_rejected_and_paths_stay_unique(): void
    {
        $cookie = $this->login('is_admin');
        $this->callWith($cookie)->postJson('/api/v1/portal/desk/content/pages', [
            'published' => true,
            'translations' => ['tr' => ['heading' => 'Boş yol']],
        ])->assertStatus(422);

        $this->callWith($cookie)->postJson('/api/v1/portal/desk/content/pages', [
            'key' => 'one',
            'published' => true,
            'translations' => ['tr' => ['url_path' => '/tr/sayfa/one', 'heading' => 'Bir']],
        ])->assertCreated();

        $this->callWith($cookie)->postJson('/api/v1/portal/desk/content/articles', [
            'type' => 'blog',
            'published' => true,
            'translations' => ['tr' => ['url_path' => '/tr/sayfa/one', 'title' => 'Çakışma']],
        ])->assertStatus(422)->assertJsonValidationErrors(['translations.tr.url_path']);

        $this->callWith($cookie)->postJson('/api/v1/portal/desk/content/pages', [
            'key' => 'one',
            'published' => false,
            'translations' => ['tr' => ['heading' => 'Tekrar']],
        ])->assertStatus(422)->assertJsonValidationErrors(['key']);
    }

    public function test_reonix_outage_is_a_503(): void
    {
        $cookie = $this->login('is_admin');
        $this->rows = ['down' => true];
        $this->callWith($cookie)->getJson('/api/v1/portal/desk/content/pages')->assertStatus(503);
    }

    public function test_corporate_seeder_does_not_overwrite_panel_edits(): void
    {
        $page = CmsPage::query()->create(['key' => 'about', 'published' => true, 'position' => 0]);
        $page->translations()->create([
            'locale' => 'tr',
            'url_path' => '/tr/sayfa/hakkimizda',
            'heading' => 'PANEL',
            'body_html' => '<p>panel</p>',
        ]);

        (new CorporateDataSeeder())->run();

        $this->assertSame('PANEL', $page->fresh('translations')->translations->firstWhere('locale', 'tr')->heading);
        $this->assertSame('<p>panel</p>', $page->fresh('translations')->translations->firstWhere('locale', 'tr')->body_html);
    }

    public function test_media_upload_goes_to_reonix(): void
    {
        $cookie = $this->login('is_admin');
        $file = UploadedFile::fake()->image('kapak.jpg', 40, 40);
        $upload = $this->callWith($cookie)->post('/api/v1/portal/desk/content/media', ['file' => $file], ['Accept' => 'application/json']);
        $upload->assertCreated()->assertJsonPath('data.path', 'https://reonix.test/storage/network-content/1/kapak.jpg');
        Http::assertSent(fn (Request $r) => str_contains($r->url(), '/admin/network-content/media')
            && $r->isMultipart());
    }

    /**
     * @param  array<string, array<string, mixed>>  $locales
     */
    private function remoteRow(string $kind, string $key, string $status, array $locales): int
    {
        $id = $this->nextId++;
        $rows = [];
        foreach ($locales as $locale => $row) {
            $document = ['url_path' => $row['url_path']];
            if (isset($row['payload'])) {
                $document['payload'] = $row['payload'];
            }
            $rows[] = ['locale' => $locale, 'slug' => $key, 'title' => $row['title'], 'body' => null, 'document' => $document];
        }
        $this->rows[$id] = [
            'id' => $id,
            'kind' => $kind,
            'external_key' => $key,
            'status' => $status,
            'position' => 0,
            'updated_at' => '2026-12-04T10:00:00+00:00',
            'locales' => $rows,
        ];

        return $id;
    }

    private function fakeReonix(Request $request): mixed
    {
        $path = (string) parse_url($request->url(), PHP_URL_PATH);
        if (str_ends_with($path, '/integrations/portal/session')) {
            return null;
        }
        if (! str_contains($path, '/api/v1/admin/network-content')) {
            return Http::response(['message' => 'unfaked'], 599);
        }
        if (($this->rows['down'] ?? false) === true) {
            return Http::response(['message' => 'down'], 500);
        }
        $token = (string) str_replace('Bearer ', '', $request->header('Authorization')[0] ?? '');
        $method = $request->method();
        if ($method !== 'GET' && ! in_array($token, $this->writers, true)) {
            return Http::response(['status' => 'error', 'code' => 'read_only_role'], 403);
        }
        if (str_ends_with($path, '/media')) {
            return Http::response(['status' => 'success', 'data' => ['id' => 1, 'url' => 'https://reonix.test/storage/network-content/1/kapak.jpg', 'path' => 'network-content/1/kapak.jpg']], 201);
        }
        if (preg_match('#/network-content/(\d+)$#', $path, $m)) {
            $id = (int) $m[1];
            if (! isset($this->rows[$id])) {
                return Http::response(['message' => 'Not Found'], 404);
            }
            if ($method === 'PUT') {
                $this->apply($id, $request->data());
            }

            return Http::response(['status' => 'success', 'data' => $this->rows[$id]]);
        }
        if ($method === 'POST') {
            $data = $request->data();
            $id = $this->nextId++;
            $this->rows[$id] = [
                'id' => $id,
                'kind' => $data['kind'],
                'external_key' => $data['external_key'],
                'status' => $data['status'] ?? 'draft',
                'position' => $data['position'] ?? 0,
                'updated_at' => '2026-12-04T10:00:00+00:00',
                'locales' => [],
            ];
            $this->apply($id, $data);

            return Http::response(['status' => 'success', 'data' => $this->rows[$id]], 201);
        }
        parse_str((string) parse_url($request->url(), PHP_URL_QUERY), $query);
        $items = array_values(array_filter($this->rows, fn ($row) => is_array($row) && ($row['kind'] ?? null) === ($query['kind'] ?? null)));

        return Http::response(['status' => 'success', 'data' => [
            'network' => ['id' => 1, 'name' => 'StartKey', 'slug' => 'startkey'],
            'items' => ['data' => $items, 'current_page' => 1, 'last_page' => 1],
        ]]);
    }

    /**
     * @param  array<string, mixed>  $data
     */
    private function apply(int $id, array $data): void
    {
        foreach (['status', 'position'] as $field) {
            if (array_key_exists($field, $data)) {
                $this->rows[$id][$field] = $data[$field];
            }
        }
        foreach ($data['locales'] ?? [] as $locale) {
            $found = false;
            foreach ($this->rows[$id]['locales'] as $i => $stored) {
                if ($stored['locale'] === $locale['locale']) {
                    $this->rows[$id]['locales'][$i] = $locale;
                    $found = true;
                }
            }
            if (! $found) {
                $this->rows[$id]['locales'][] = $locale;
            }
        }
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
            'http://reonix.test/*' => fn (Request $request) => $this->fakeReonix($request),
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
