<?php

namespace Tests\Feature;

use App\Models\CmsArticle;
use App\Models\CmsPage;
use App\Models\LookupItem;
use App\Models\PopularCity;
use App\Models\SiteStat;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class ExportReonixBundleTest extends TestCase
{
    use RefreshDatabase;

    public function test_local_records_are_written_as_a_reonix_import_bundle(): void
    {
        $page = CmsPage::query()->create(['key' => 'contact', 'published' => true, 'position' => 2]);
        $page->translations()->create([
            'locale' => 'tr',
            'url_path' => '/tr/iletisim',
            'heading' => 'İletişim',
            'body_html' => '<p>x</p>',
            'payload' => ['kicker' => 'Bize ulaşın'],
        ]);
        $seeded = CmsArticle::query()->create(['type' => 'news', 'external_id' => 1779, 'published' => true, 'position' => 0]);
        $seeded->translations()->create(['locale' => 'tr', 'url_path' => '/tr/haber/eski', 'title' => 'Eski']);
        $panel = CmsArticle::query()->create(['type' => 'blog', 'external_id' => 1_000_001, 'published' => false, 'position' => 1]);
        $panel->translations()->create(['locale' => 'tr', 'url_path' => '/tr/blog/yeni', 'title' => 'Yeni', 'image' => '/media/cms/a.jpg']);
        $stat = SiteStat::query()->create(['key' => 'stat-4', 'icon' => '/media/x.png', 'value' => 35, 'suffix' => '+', 'position' => 4]);
        $stat->translations()->create(['locale' => 'en', 'label' => 'Trademarks']);
        $city = PopularCity::query()->create(['city_code' => '35', 'image' => 'izmir.png', 'position' => 1]);
        $city->translations()->create(['locale' => 'tr', 'name' => 'İzmir', 'url_path' => '/tr/portfoy?FilterDTO.CityId=35']);
        $item = LookupItem::query()->create(['group' => 'counties', 'external_id' => '10', 'parent_external_id' => '35', 'position' => 1]);
        $item->translations()->create(['locale' => 'tr', 'label' => 'Konak']);

        $path = tempnam(sys_get_temp_dir(), 'sk-bundle-');
        $this->artisan('startkey:export-reonix-bundle', ['path' => $path])->assertSuccessful();
        $bundle = json_decode((string) file_get_contents($path), true);
        @unlink($path);

        $this->assertSame('contact', $bundle['pages'][0]['external_key']);
        $this->assertSame(['kicker' => 'Bize ulaşın'], $bundle['pages'][0]['translations']['tr']['payload']);
        $this->assertSame([], $bundle['articles']['news'], 'seeded articles are already in Reonix');
        $this->assertSame('panel-1000001', $bundle['articles']['blog'][0]['external_key']);
        $this->assertFalse($bundle['articles']['blog'][0]['published']);
        $this->assertSame('Trademarks', $bundle['site_blocks']['stats']['en']['items'][0]['label']);
        $this->assertSame(35, $bundle['site_blocks']['stats']['en']['items'][0]['value']);
        $this->assertSame(['plate' => '35', 'image' => 'izmir.png', 'position' => 1, 'names' => ['tr' => 'İzmir']], $bundle['site_blocks']['cities']['items'][0]);
        $this->assertSame('35', $bundle['site_blocks']['lookups']['items'][0]['parent']);

        // Read only: nothing local is changed.
        $this->assertSame(1, CmsPage::query()->count());
        $this->assertSame(2, CmsArticle::query()->count());
    }
}
