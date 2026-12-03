<?php

namespace Tests\Feature;

use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Http;
use Tests\TestCase;

class SiteCmsTest extends TestCase
{
    use RefreshDatabase;

    public function test_public_cms_reads_portal_endpoints(): void
    {
        config(['reonix.base_url' => 'http://reonix.test', 'reonix.portal_key' => 'test-key']);
        Http::fake([
            'http://reonix.test/api/v1/integrations/portal/site/settings*' => Http::response(['data' => ['blocks' => ['seo' => ['title' => 'Örnek']], 'version' => 1]]),
            'http://reonix.test/api/v1/integrations/portal/site/popup*' => Http::response(['data' => ['items' => [['id' => 1]]]]),
            'http://reonix.test/api/v1/integrations/portal/site/team*' => Http::response(['data' => ['items' => []]]),
            'http://reonix.test/api/v1/integrations/portal/site/testimonials*' => Http::response(['data' => ['items' => []]]),
            'http://reonix.test/api/v1/integrations/portal/site/success-lists*' => Http::response(['data' => ['items' => []]]),
            'http://reonix.test/api/v1/integrations/portal/site/documents*' => Http::response(['data' => ['items' => [['id' => 4, 'title' => 'Örnek dosya']]]]),
        ]);

        $this->getJson('/api/v1/site/cms?locale=en')
            ->assertOk()
            ->assertJsonPath('settings.blocks.seo.title', 'Örnek')
            ->assertJsonPath('popups.items.0.id', 1)
            ->assertJsonPath('documents.items.0.id', 4)
            ->assertJsonPath('team.items', []);
    }

    public function test_reonix_outage_returns_null_parts(): void
    {
        config(['reonix.base_url' => 'http://reonix.test', 'reonix.portal_key' => 'test-key']);
        Http::fake([
            'http://reonix.test/*' => Http::response(['error' => 'unavailable'], 503),
        ]);

        $this->getJson('/api/v1/site/cms?locale=tr')
            ->assertOk()
            ->assertJsonPath('settings', null)
            ->assertJsonPath('popups', null)
            ->assertJsonPath('team', null)
            ->assertJsonPath('testimonials', null)
            ->assertJsonPath('successLists', null)
            ->assertJsonPath('documents', null);
    }

    public function test_locale_must_be_tr_en_or_de(): void
    {
        config(['reonix.base_url' => 'http://reonix.test', 'reonix.portal_key' => 'test-key']);
        Http::fake();

        $this->getJson('/api/v1/site/cms?locale=fr')->assertStatus(422);
        Http::assertNothingSent();
    }
}
