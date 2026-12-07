<?php

namespace Tests\Feature;

use App\Services\ReonixClient;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

class ReonixUserAgentTest extends TestCase
{
    public function test_empty_config_falls_back_to_the_shared_agent(): void
    {
        config(['reonix.user_agent' => '']);

        $this->assertSame('StartKey/1.0', ReonixClient::userAgent());
    }

    public function test_reonix_requests_send_the_configured_user_agent(): void
    {
        config([
            'reonix.base_url' => 'http://reonix.test',
            'reonix.portal_key' => 'test-key',
            'reonix.user_agent' => 'DeskAgent/2',
        ]);
        Storage::fake('local');
        Http::fake([
            'http://reonix.test/*' => function ($request) {
                $path = parse_url($request->url(), PHP_URL_PATH) ?: '';
                if (str_contains($path, '/catalogue/media/') || str_contains($path, '/storage/')) {
                    return Http::response('jpeg', 200, ['Content-Type' => 'image/jpeg']);
                }

                return Http::response(['data' => []], 200);
            },
        ]);

        app(ReonixClient::class)->get('catalogue/offices');
        app(ReonixClient::class)->exchange('get', 'me', [], null, [], 'office-token');

        $this->get('/api/v1/catalogue/media/offices/7/0')->assertOk();

        Cache::put('portal-session:sess-1', ['token' => 'office-token', 'user' => ['id' => 1]]);
        $this->withUnencryptedCookie('startkey_portal', 'sess-1')
            ->get('/api/v1/portal/media/storage/a.jpg')
            ->assertOk();

        $recorded = Http::recorded();
        $this->assertCount(4, $recorded);
        foreach ($recorded as [$request]) {
            $this->assertSame('DeskAgent/2', $this->agent($request), $request->url());
        }
    }

    private function agent(object $request): string
    {
        $header = $request->header('User-Agent');
        if (is_array($header)) {
            return (string) ($header[0] ?? '');
        }

        return (string) $header;
    }
}
