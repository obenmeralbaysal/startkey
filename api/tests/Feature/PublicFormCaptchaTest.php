<?php

namespace Tests\Feature;

use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\Client\Request;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Http;
use Tests\Support\FakePortalContent;
use Tests\Support\SeedsAcademyFixtures;
use Tests\Support\SeedsPortfolioFixtures;
use Tests\TestCase;

/**
 * Every public site form must pass reCAPTCHA v3. Google is never called:
 * the siteverify URL is faked.
 */
class PublicFormCaptchaTest extends TestCase
{
    use RefreshDatabase;
    use SeedsAcademyFixtures;
    use SeedsPortfolioFixtures;

    private const VERIFY_URL = 'https://www.google.com/recaptcha/api/siteverify';

    private const CONTACT_RELAY = 'https://reonix.test/api/v1/integrations/portal/inbox/contact';

    private const NEWSLETTER_RELAY = 'https://reonix.test/api/v1/integrations/portal/inbox/newsletter';

    protected function setUp(): void
    {
        parent::setUp();
        Cache::flush();
        $this->seedAcademyFixtures();
        $this->seedPortfolioFixtures();
        config(['site.recaptcha_verify_url' => self::VERIFY_URL]);
    }

    /**
     * @return array<string, array{0: string, 1: array<string, mixed>, 2: string}>
     */
    public static function forms(): array
    {
        $person = ['first_name' => 'Ayşe', 'last_name' => 'Yılmaz', 'email' => 'ayse@example.com', 'phone' => '+90 555 000 00 00', 'locale' => 'tr'];

        return [
            'newsletter' => ['/api/v1/newsletter', ['first_name' => 'Ayşe', 'last_name' => 'Yılmaz', 'email' => 'ayse@example.com', 'locale' => 'tr'], ''],
            'contact' => ['/api/v1/contact', ['name' => 'Ayşe', 'surname' => 'Yılmaz', 'email' => 'ayse@example.com', 'phone' => '+90 232 330 5330', 'subject' => 'Bilgi', 'message' => 'Merhaba', 'locale' => 'tr'], 'contact'],
            'training' => ['/api/v1/trainings/385/applications', $person + ['gender_id' => 2], 'training'],
            'franchise' => ['/api/v1/franchise/applications', $person + ['city_id' => 1, 'county_id' => 1], 'franchise'],
            'consultant' => ['/api/v1/consultant-applications', $person + ['city_id' => 1, 'office_id' => 1, 'position' => 2], 'consultant'],
            'listing' => ['/api/v1/listings/482754/inquiries', ['subject' => 'Bilgi', 'full_name' => 'Test User', 'email' => 'test@example.com', 'phone' => '5551112233', 'message' => 'Merhaba', 'locale' => 'tr'], 'listing'],
            'comment' => ['/api/v1/consultants/1/comments', ['first_name' => 'Ayşe', 'last_name' => 'Yılmaz', 'email' => 'ayse@example.com', 'phone' => '+90 555 000 00 00', 'comment' => 'Güzel', 'locale' => 'tr'], 'comment'],
        ];
    }

    /**
     * @dataProvider forms
     */
    public function test_an_empty_secret_rejects_the_submission(string $url, array $payload): void
    {
        config(['site.recaptcha_v3_secret' => '', 'site.recaptcha_v3_allow_empty' => false]);
        Http::fake();

        $this->postJson($url, $payload + ['captcha_token' => 'any-token'])
            ->assertStatus(422)
            ->assertJsonValidationErrors(['captcha_token']);

        Http::assertNotSent(fn ($request) => $request->url() === self::VERIFY_URL);
    }

    /**
     * @dataProvider forms
     */
    public function test_a_missing_token_is_rejected_when_the_secret_is_set(string $url, array $payload): void
    {
        config(['site.recaptcha_v3_secret' => 'test-secret', 'site.recaptcha_v3_allow_empty' => false]);
        Http::fake();

        $this->postJson($url, $payload)
            ->assertStatus(422)
            ->assertJsonValidationErrors(['captcha_token']);

        Http::assertNotSent(fn ($request) => $request->url() === self::VERIFY_URL);
    }

    /**
     * @dataProvider forms
     */
    public function test_a_failed_google_verdict_is_rejected(string $url, array $payload): void
    {
        config(['site.recaptcha_v3_secret' => 'test-secret', 'site.recaptcha_v3_allow_empty' => false]);
        Http::fake([self::VERIFY_URL => Http::response(['success' => false], 200)]);

        $this->postJson($url, $payload + ['captcha_token' => 'bad-token'])
            ->assertStatus(422)
            ->assertJsonValidationErrors(['captcha_token']);
    }

    public function test_the_action_and_score_are_enforced(): void
    {
        config(['site.recaptcha_v3_secret' => 'test-secret', 'site.recaptcha_v3_allow_empty' => false]);
        [$url, $payload] = self::forms()['contact'];

        $this->fakeVerdictsAndInbox([
            ['success' => true, 'action' => 'newsletter', 'score' => 0.9],
            ['success' => true, 'action' => 'contact', 'score' => 0.1],
            ['success' => true, 'action' => 'contact', 'score' => 0.9],
        ]);

        $this->postJson($url, $payload + ['captcha_token' => 't'])->assertStatus(422);
        $this->postJson($url, $payload + ['captcha_token' => 't'])->assertStatus(422);
        $this->postJson($url, $payload + ['captcha_token' => 't'])->assertCreated();
    }

    public function test_the_newsletter_accepts_a_valid_verdict(): void
    {
        config(['site.recaptcha_v3_secret' => 'test-secret', 'site.recaptcha_v3_allow_empty' => false]);
        $this->fakeVerdictsAndInbox([
            ['success' => true, 'action' => 'newsletter', 'score' => 0.9],
        ]);
        [$url, $payload] = self::forms()['newsletter'];

        $this->postJson($url, $payload + ['captcha_token' => 'good-token'])->assertCreated();
    }

    /**
     * Siteverify answers in order. The inbox relay answers only when that URL is requested.
     *
     * @param  list<array<string, mixed>>  $verdicts
     */
    private function fakeVerdictsAndInbox(array $verdicts): void
    {
        $step = 0;

        FakePortalContent::withFormRelay(function (Request $request) use (&$step, $verdicts) {
            if ($request->url() === self::VERIFY_URL) {
                $body = $verdicts[$step] ?? ['success' => false];
                $step++;

                return Http::response($body, 200);
            }

            $id = match ($request->url()) {
                self::CONTACT_RELAY => 9,
                self::NEWSLETTER_RELAY => 2,
                default => null,
            };

            if ($id === null) {
                return null;
            }

            return Http::response(['status' => 'success', 'data' => ['id' => $id]], 201);
        });
    }
}
