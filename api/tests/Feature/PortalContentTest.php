<?php

namespace Tests\Feature;

use App\Models\CmsArticle;
use App\Models\CmsPage;
use App\Support\CmsContentAccess;
use Database\Seeders\CorporateDataSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

class PortalContentTest extends TestCase
{
    use RefreshDatabase;

    public function test_staff_can_list_pages_but_cannot_write(): void
    {
        $cookie = $this->login('franchise_staff');
        CmsPage::query()->create(['key' => 'about', 'published' => true, 'position' => 0]);

        $this->callWith($cookie)->getJson('/api/v1/portal/desk/content/pages')
            ->assertOk()
            ->assertJsonPath('data.0.key', 'about');

        $this->callWith($cookie)->postJson('/api/v1/portal/desk/content/pages', [
            'key' => 'draft',
            'published' => false,
        ])->assertForbidden();
    }

    public function test_franchise_admin_creates_and_unpublishes_a_page(): void
    {
        $cookie = $this->login('franchise_admin');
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
        $created->assertCreated()->assertJsonPath('data.published', true);
        $created->assertJsonPath('data.translations.tr.url_path', '/tr/sayfa/hakkimizda-yeni');
        $id = $created->json('data.id');

        $this->callWith($cookie)->putJson('/api/v1/portal/desk/content/pages/'.$id, [
            'published' => false,
        ])->assertOk()->assertJsonPath('data.published', false);
    }

    public function test_is_admin_can_write(): void
    {
        $admin = $this->login('is_admin');
        $this->callWith($admin)->postJson('/api/v1/portal/desk/content/articles', [
            'type' => 'news',
            'published' => false,
            'translations' => [
                'tr' => ['title' => 'Taslak', 'body_html' => ''],
            ],
        ])->assertCreated()->assertJsonPath('data.external_id', CmsContentAccess::PANEL_EXTERNAL_ID_FLOOR);
    }

    public function test_page_and_article_payloads_include_updated_at(): void
    {
        $cookie = $this->login('franchise_staff');
        CmsPage::query()->create(['key' => 'about', 'published' => true, 'position' => 0]);
        $pages = $this->callWith($cookie)->getJson('/api/v1/portal/desk/content/pages');
        $pages->assertOk();
        $this->assertIsString($pages->json('data.0.updated_at'));

        $article = CmsArticle::query()->create([
            'type' => 'news',
            'external_id' => 91001,
            'published' => true,
            'position' => 0,
        ]);
        $show = $this->callWith($cookie)->getJson('/api/v1/portal/desk/content/articles/'.$article->id);
        $show->assertOk();
        $this->assertIsString($show->json('data.updated_at'));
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
        $cookie = $this->login('franchise_admin');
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

    public function test_media_upload_is_served_on_the_public_path(): void
    {
        Storage::fake('public');
        $cookie = $this->login('franchise_admin');
        $file = UploadedFile::fake()->image('kapak.jpg', 40, 40);
        $upload = $this->callWith($cookie)->post('/api/v1/portal/desk/content/media', ['file' => $file], ['Accept' => 'application/json']);
        $upload->assertCreated();
        $path = $upload->json('data.path');
        $this->assertMatchesRegularExpression('#^/media/cms/[a-z0-9]+\.jpg$#', $path);
        $name = basename($path);
        $this->get('/api/v1/cms-media/'.$name)->assertOk()->assertHeader('Content-Type', 'image/jpeg');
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
