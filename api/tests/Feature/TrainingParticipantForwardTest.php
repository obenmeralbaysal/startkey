<?php

namespace Tests\Feature;

use App\Models\CmsTraining;
use App\Models\TrainingApplication;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\Client\ConnectionException;
use Illuminate\Http\Client\Request;
use Illuminate\Log\Events\MessageLogged;
use Illuminate\Support\Facades\Event;
use Illuminate\Support\Facades\Http;
use Tests\Support\SeedsAcademyFixtures;
use Tests\TestCase;

class TrainingParticipantForwardTest extends TestCase
{
    use RefreshDatabase;
    use SeedsAcademyFixtures;

    protected function setUp(): void
    {
        parent::setUp();
        \Illuminate\Support\Facades\Cache::flush();
        $this->seedAcademyFixtures();
    }

    public function test_created_application_posts_to_reonix_with_the_portal_key(): void
    {
        config(['reonix.base_url' => 'http://reonix.test', 'reonix.portal_key' => 'test-key']);
        Event::fake([MessageLogged::class]);
        Http::fake(function (Request $request) {
            $path = (string) parse_url($request->url(), PHP_URL_PATH);
            if (str_ends_with($path, '/applications')) {
                return Http::response(['data' => ['id' => 9]], 201);
            }

            return Http::response(['data' => ['group' => 'ongoing', 'status' => 'published']]);
        });

        $this->postJson('/api/v1/trainings/385/applications', $this->payload('0555 000 00 01'))
            ->assertCreated();

        $this->assertSame(1, TrainingApplication::query()->count());
        Http::assertSent(function (Request $request) {
            return $request->method() === 'POST'
                && parse_url($request->url(), PHP_URL_PATH) === '/api/v1/integrations/portal/content/trainings/385/applications'
                && $request->hasHeader('X-Portal-Key', 'test-key')
                && $request['first_name'] === 'Ada'
                && $request['last_name'] === 'Deneme'
                && $request['email'] === 'ada@example.test'
                && $request['phone'] === '0555 000 00 01'
                && ! array_key_exists('gender_id', $request->data())
                && ! array_key_exists('locale', $request->data());
        });
        Event::assertNotDispatched(MessageLogged::class, fn (MessageLogged $event) => $event->level === 'warning');
    }

    public function test_reonix_404_still_stores_the_local_application(): void
    {
        $this->assertPublicCreateSurvives(fn () => Http::response(['error' => 'not_found'], 404), '0555 000 00 02');
    }

    public function test_reonix_500_still_stores_the_local_application(): void
    {
        $this->assertPublicCreateSurvives(fn () => Http::response(['error' => 'unavailable'], 500), '0555 000 00 03');
    }

    public function test_reonix_connection_failure_still_stores_the_local_application(): void
    {
        $this->assertPublicCreateSurvives(function () {
            throw new ConnectionException('down');
        }, '0555 000 00 04');
    }

    public function test_unconfigured_reonix_does_not_call(): void
    {
        config(['reonix.base_url' => '', 'reonix.portal_key' => '']);
        Http::fake();

        $training = CmsTraining::query()->create([
            'external_id' => 385,
            'group' => 'ongoing',
            'published' => true,
            'position' => 0,
        ]);
        TrainingApplication::query()->create([
            'cms_training_id' => $training->id,
            'locale' => 'tr',
            'first_name' => 'Ada',
            'last_name' => 'Deneme',
            'email' => 'ada@example.test',
            'phone' => '0555 000 00 05',
            'gender_id' => 1,
        ]);

        config(['reonix.base_url' => 'http://reonix.test', 'reonix.portal_key' => '']);
        TrainingApplication::query()->create([
            'cms_training_id' => $training->id,
            'locale' => 'tr',
            'first_name' => 'Ada',
            'last_name' => 'Deneme',
            'email' => 'ada2@example.test',
            'phone' => '0555 000 00 06',
            'gender_id' => 1,
        ]);

        Http::assertNothingSent();
        $this->assertSame(2, TrainingApplication::query()->count());
    }

    private function assertPublicCreateSurvives(callable $applications, string $phone): void
    {
        config(['reonix.base_url' => 'http://reonix.test', 'reonix.portal_key' => 'test-key']);
        Event::fake([MessageLogged::class]);
        Http::fake(function (Request $request) use ($applications) {
            $path = (string) parse_url($request->url(), PHP_URL_PATH);
            if (str_ends_with($path, '/applications')) {
                return $applications();
            }

            return Http::response(['data' => ['group' => 'ongoing', 'status' => 'published']]);
        });

        $this->postJson('/api/v1/trainings/385/applications', $this->payload($phone))
            ->assertCreated();

        $row = TrainingApplication::query()->first();
        $this->assertNotNull($row);
        $this->assertSame('ada@example.test', $row->email);
        $this->assertSame($phone, $row->phone);
        $this->assertSame(385, $row->training?->external_id);
        Event::assertDispatched(MessageLogged::class, function (MessageLogged $event) {
            $encoded = json_encode($event->context);

            return $event->level === 'warning'
                && ($event->context['external_id'] ?? null) === 385
                && isset($event->context['training_application_id'])
                && is_string($encoded)
                && ! str_contains($encoded, 'example.test')
                && ! str_contains($encoded, '0555');
        });
    }

    /**
     * @return array<string, mixed>
     */
    private function payload(string $phone): array
    {
        return [
            'first_name' => 'Ada',
            'last_name' => 'Deneme',
            'email' => 'ada@example.test',
            'phone' => $phone,
            'gender_id' => 1,
            'locale' => 'tr',
        ];
    }
}
