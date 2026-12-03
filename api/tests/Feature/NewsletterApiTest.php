<?php

namespace Tests\Feature;

use App\Models\NewsletterSubscriber;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\Client\Request;
use Illuminate\Support\Facades\Http;
use Tests\TestCase;

class NewsletterApiTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        // The newsletter limiter is IP-based; clear it so tests do not share a quota.
        \Illuminate\Support\Facades\Cache::flush();
        config([
            'reonix.base_url' => 'https://reonix.test',
            'reonix.portal_key' => 'test-portal-key',
        ]);
        Http::fake([
            'https://reonix.test/api/v1/integrations/portal/inbox/*' => Http::response(['status' => 'success', 'data' => ['id' => 9]], 201),
        ]);
        Http::preventStrayRequests();
    }

    /**
     * @return array<string, mixed>
     */
    private function validPayload(array $overrides = []): array
    {
        return array_merge([
            'first_name' => 'Ayşe',
            'last_name' => 'Yılmaz',
            'email' => 'ayse@example.com',
            'locale' => 'tr',
            'captcha_token' => null,
        ], $overrides);
    }

    public function test_it_stores_a_subscription(): void
    {
        $response = $this->postJson('/api/v1/newsletter', $this->validPayload());

        $response->assertCreated()->assertJsonPath('data.id', 9);

        $this->assertSame(0, NewsletterSubscriber::query()->count());
    }

    public function test_re_submitting_the_same_address_is_sent_again(): void
    {
        $this->postJson('/api/v1/newsletter', $this->validPayload())->assertCreated();

        $this->postJson('/api/v1/newsletter', $this->validPayload([
            'first_name' => 'Fatma',
        ]))->assertCreated();

        $this->assertSame(0, NewsletterSubscriber::query()->count());
        Http::assertSentCount(2);
    }

    public function test_it_normalises_the_email_address(): void
    {
        $this->postJson('/api/v1/newsletter', $this->validPayload([
            'email' => '  AySe@Example.COM  ',
        ]))->assertCreated();

        $this->assertSame(0, NewsletterSubscriber::query()->count());
        Http::assertSent(fn (Request $request) => ($request['email'] ?? null) === 'ayse@example.com');
    }

    public function test_it_rejects_invalid_input_in_the_requested_locale(): void
    {
        $this->postJson('/api/v1/newsletter', [
            'first_name' => '',
            'last_name' => '',
            'email' => 'not-an-email',
            'locale' => 'tr',
        ])
            ->assertStatus(422)
            ->assertJsonValidationErrors(['first_name', 'last_name', 'email'])
            ->assertJsonPath('errors.first_name.0', 'Ad alanı zorunludur.')
            ->assertJsonPath('errors.email.0', 'E-posta geçerli bir e-posta adresi olmalıdır.');
    }

    public function test_it_rejects_an_unsupported_locale_value(): void
    {
        $this->postJson('/api/v1/newsletter', $this->validPayload(['locale' => 'fr']))
            ->assertStatus(422)
            ->assertJsonValidationErrors(['locale']);
    }

    public function test_it_rejects_a_missing_captcha_when_a_secret_is_configured(): void
    {
        config(['site.recaptcha_v3_secret' => 'test-secret']);

        $this->postJson('/api/v1/newsletter', $this->validPayload())
            ->assertStatus(422)
            ->assertJsonPath('errors.captcha_token.0', 'Doğrulama başarısız oldu.');
    }

    public function test_it_accepts_a_captcha_token_google_confirms(): void
    {
        config([
            'site.recaptcha_v3_secret' => 'test-secret',
            'site.recaptcha_v3_min_score' => 0.5,
            'site.recaptcha_verify_url' => 'https://www.google.com/recaptcha/api/siteverify',
        ]);

        Http::fake([
            'https://www.google.com/recaptcha/api/siteverify' => Http::response([
                'success' => true,
                'score' => 0.9,
                'action' => 'newsletter',
            ], 200),
            'https://reonix.test/api/v1/integrations/portal/inbox/*' => Http::response(['status' => 'success', 'data' => ['id' => 9]], 201),
        ]);

        $this->postJson('/api/v1/newsletter', $this->validPayload([
            'captcha_token' => 'valid-token',
        ]))->assertCreated();
    }

    public function test_it_rejects_a_low_score_or_unexpected_action(): void
    {
        config([
            'site.recaptcha_v3_secret' => 'test-secret',
            'site.recaptcha_v3_min_score' => 0.5,
            'site.recaptcha_verify_url' => 'https://www.google.com/recaptcha/api/siteverify',
        ]);

        Http::fake([
            'https://www.google.com/recaptcha/api/siteverify' => Http::sequence()
                ->push(['success' => true, 'score' => 0.1, 'action' => 'newsletter'], 200)
                ->push(['success' => true, 'score' => 0.9, 'action' => 'contact'], 200),
        ]);

        $this->postJson('/api/v1/newsletter', $this->validPayload([
            'captcha_token' => 'low-score',
        ]))->assertStatus(422)->assertJsonPath('errors.captcha_token.0', 'Doğrulama başarısız oldu.');

        $this->postJson('/api/v1/newsletter', $this->validPayload([
            'email' => 'other@example.com',
            'captcha_token' => 'wrong-action',
        ]))->assertStatus(422)->assertJsonPath('errors.captcha_token.0', 'Doğrulama başarısız oldu.');
    }

    public function test_it_throttles_repeated_submissions_from_the_same_client(): void
    {
        for ($i = 0; $i < 5; $i++) {
            $this->postJson('/api/v1/newsletter', $this->validPayload([
                'email' => "user{$i}@example.com",
            ]))->assertCreated();
        }

        $this->postJson('/api/v1/newsletter', $this->validPayload([
            'email' => 'user5@example.com',
        ]))->assertStatus(429);
    }
}
