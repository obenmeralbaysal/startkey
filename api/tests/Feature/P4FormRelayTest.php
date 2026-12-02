<?php

namespace Tests\Feature;

use App\Models\ContactMessage;
use App\Models\NewsletterSubscriber;
use App\Models\TrainingApplication;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\Client\Request;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Facades\Storage;
use Tests\Support\FakePortalContent;
use Tests\Support\SeedsAcademyFixtures;
use Tests\TestCase;

class P4FormRelayTest extends TestCase
{
    use RefreshDatabase;
    use SeedsAcademyFixtures;

    protected function setUp(): void
    {
        parent::setUp();
        \Illuminate\Support\Facades\Cache::flush();
        $this->seedAcademyFixtures();
        Storage::fake('local');
    }

    public function test_contact_returns_an_error_and_stores_nothing_when_the_portal_fails(): void
    {
        $this->fakeCopies([
            'https://reonix.test/api/v1/integrations/portal/inbox/contact' => Http::response(['status' => 'error', 'message' => 'down'], 500),
        ]);

        $this->postJson('/api/v1/contact', $this->contact())
            ->assertStatus(503)
            ->assertJsonPath('message', __('messages.portal.unavailable'));

        $this->assertSame(0, ContactMessage::query()->count());
        Http::assertSent(fn ($request) => $this->isPortalCopy($request, 'https://reonix.test/api/v1/integrations/portal/inbox/contact')
            && $request['email'] === 'ayse@example.com'
            && $request['message'] === 'Merhaba');
    }

    public function test_contact_returns_the_portal_id_and_stores_nothing(): void
    {
        $this->fakeCopies([
            'https://reonix.test/api/v1/integrations/portal/inbox/contact' => Http::response(['status' => 'success', 'data' => ['id' => 9]], 201),
        ]);

        $this->postJson('/api/v1/contact', $this->contact())
            ->assertCreated()
            ->assertJsonPath('data.id', 9);

        $this->assertSame(0, ContactMessage::query()->count());
    }

    public function test_contact_returns_an_empty_data_object_when_the_portal_has_no_id(): void
    {
        $this->fakeCopies([
            'https://reonix.test/api/v1/integrations/portal/inbox/contact' => Http::response(['status' => 'success', 'data' => []], 201),
        ]);

        $this->postJson('/api/v1/contact', $this->contact())
            ->assertCreated()
            ->assertExactJson(['data' => []]);
    }

    public function test_contact_fails_when_the_portal_key_is_missing(): void
    {
        config(['reonix.base_url' => '', 'reonix.portal_key' => '']);
        Http::fake();
        Http::preventStrayRequests();

        $this->postJson('/api/v1/contact', $this->contact())
            ->assertStatus(503)
            ->assertJsonPath('message', __('messages.portal.unavailable'));

        $this->assertSame(0, ContactMessage::query()->count());
        Http::assertNothingSent();
    }

    public function test_newsletter_and_training_are_relayed_without_local_rows(): void
    {
        $this->fakeCopies([
            'https://reonix.test/api/v1/integrations/portal/inbox/newsletter' => Http::response(['status' => 'success', 'data' => ['id' => 2]], 201),
            'https://reonix.test/api/v1/integrations/portal/inbox/training' => Http::response(['status' => 'success', 'data' => ['id' => 3]], 201),
        ]);

        $this->postJson('/api/v1/newsletter', [
            'first_name' => 'Ada',
            'last_name' => 'Deniz',
            'email' => 'ada@example.com',
            'locale' => 'tr',
        ])->assertCreated()->assertJsonPath('data.id', 2);
        $this->assertSame(0, NewsletterSubscriber::query()->count());

        $this->postJson('/api/v1/trainings/385/applications', [
            'first_name' => 'Ada',
            'last_name' => 'Deniz',
            'email' => 'ada@example.com',
            'phone' => '+90 555 000 00 00',
            'gender_id' => 2,
            'locale' => 'tr',
        ])->assertCreated()->assertJsonPath('data.id', 3);
        $this->assertSame(0, TrainingApplication::query()->count());
        Http::assertSent(fn ($request) => $this->isPortalCopy($request, 'https://reonix.test/api/v1/integrations/portal/inbox/newsletter'));
        Http::assertSent(fn ($request) => $this->isPortalCopy($request, 'https://reonix.test/api/v1/integrations/portal/inbox/training'));
    }

    public function test_training_stores_nothing_when_the_portal_fails(): void
    {
        $this->fakeCopies([
            'https://reonix.test/api/v1/integrations/portal/inbox/training' => Http::response(['status' => 'error'], 500),
        ]);

        $this->postJson('/api/v1/trainings/385/applications', [
            'first_name' => 'Ada',
            'last_name' => 'Deniz',
            'email' => 'ada@example.com',
            'phone' => '+90 555 000 00 00',
            'gender_id' => 2,
            'locale' => 'tr',
        ])->assertStatus(503);

        $this->assertSame(0, TrainingApplication::query()->count());
    }

    public function test_career_and_appraisal_store_nothing_when_the_portal_fails(): void
    {
        $this->fakeCopies([
            'https://reonix.test/api/v1/integrations/portal/career-applications' => Http::response(['status' => 'error'], 500),
            'https://reonix.test/api/v1/integrations/portal/appraisal-requests' => Http::response(['status' => 'error'], 500),
        ]);

        $this->post('/api/v1/career/applications', [
            'full_name' => 'Ada Deniz',
            'email' => 'ada@example.com',
            'mobile' => '+90 555 000 00 01',
            'application_type' => 'danisman',
            'cv' => UploadedFile::fake()->create('cv.pdf', 20, 'application/pdf'),
        ])->assertStatus(503);

        $this->assertFalse(Schema::hasTable('career_applications'));
        $this->assertFalse(Schema::hasTable('appraisal_requests'));
        $this->assertSame([], Storage::disk('local')->allFiles());

        $this->postJson('/api/v1/appraisal-requests', [
            'full_name' => 'Ada Deniz',
            'phone' => '+90 555 000 00 01',
            'ada' => '1',
            'pafta' => '2',
            'parsel' => '3',
            'address' => 'Örnek mahalle',
        ])->assertStatus(503);

        Http::assertSent(fn ($request) => $this->isPortalCopy($request, 'https://reonix.test/api/v1/integrations/portal/career-applications')
            && str_contains($request->body(), 'name="cv"')
            && str_contains($request->body(), 'cv.pdf'));
        Http::assertSent(fn ($request) => $this->isPortalCopy($request, 'https://reonix.test/api/v1/integrations/portal/appraisal-requests'));
    }

    public function test_career_returns_the_portal_id_for_an_allowed_type_and_gender(): void
    {
        $this->fakeCopies([
            'https://reonix.test/api/v1/integrations/portal/career-applications' => Http::response(['status' => 'success', 'data' => ['id' => 11]], 201),
        ]);

        $this->post('/api/v1/career/applications', [
            'full_name' => 'Ada Deniz',
            'email' => 'ada@example.com',
            'mobile' => '+90 555 000 00 01',
            'application_type' => 'stajyer',
            'gender' => 'belirtmek_istemiyorum',
            'cv' => UploadedFile::fake()->create('cv.pdf', 20, 'application/pdf'),
        ])->assertCreated()->assertJsonPath('data.id', 11);

        $this->assertSame([], Storage::disk('local')->allFiles());
    }

    public function test_career_rejects_a_type_or_gender_outside_the_portal_list(): void
    {
        $this->fakeCopies([]);
        Http::preventStrayRequests();

        $this->withHeaders(['Accept' => 'application/json'])->post('/api/v1/career/applications', [
            'full_name' => 'Ada Deniz',
            'email' => 'ada@example.com',
            'mobile' => '+90 555 000 00 01',
            'application_type' => 'yonetici-disi',
            'cv' => UploadedFile::fake()->create('cv.pdf', 20, 'application/pdf'),
        ])->assertStatus(422)->assertJsonValidationErrors(['application_type']);

        $this->withHeaders(['Accept' => 'application/json'])->post('/api/v1/career/applications', [
            'full_name' => 'Ada Deniz',
            'email' => 'ada@example.com',
            'mobile' => '+90 555 000 00 01',
            'application_type' => 'danisman',
            'gender' => 'diger',
            'cv' => UploadedFile::fake()->create('cv.pdf', 20, 'application/pdf'),
        ])->assertStatus(422)->assertJsonValidationErrors(['gender']);

        Http::assertNothingSent();
    }

    public function test_career_fails_when_the_portal_key_is_missing(): void
    {
        config(['reonix.base_url' => '', 'reonix.portal_key' => '']);
        Http::fake();
        Http::preventStrayRequests();

        $this->post('/api/v1/career/applications', [
            'full_name' => 'Ada Deniz',
            'email' => 'ada@example.com',
            'mobile' => '+90 555 000 00 01',
            'application_type' => 'danisman',
            'cv' => UploadedFile::fake()->create('cv.pdf', 20, 'application/pdf'),
        ])->assertStatus(503);

        $this->assertSame([], Storage::disk('local')->allFiles());
        Http::assertNothingSent();
    }

    /**
     * @param  array<string, \Illuminate\Http\Client\Response|\GuzzleHttp\Promise\PromiseInterface>  $map
     */
    private function fakeCopies(array $map): void
    {
        FakePortalContent::withFormRelay(function (Request $request) use ($map) {
            return $map[$request->url()] ?? null;
        });
    }

    /**
     * @return array<string, string>
     */
    private function contact(): array
    {
        return [
            'name' => 'Ayşe',
            'surname' => 'Yılmaz',
            'email' => 'ayse@example.com',
            'phone' => '+90 232 330 5330',
            'subject' => 'Bilgi',
            'message' => 'Merhaba',
            'locale' => 'tr',
        ];
    }

    private function isPortalCopy(Request $request, string $url): bool
    {
        if ($request->url() !== $url || ! $request->hasHeader('X-Portal-Key', 'test-portal-key')) {
            return false;
        }

        if ($request->isMultipart()) {
            $body = $request->body();

            return str_contains($body, 'name="client_ip"')
                && str_contains($body, '127.0.0.1')
                && ! str_contains($body, 'name="network_id"')
                && ! str_contains($body, 'name="network_slug"');
        }

        $data = $request->data();

        return ! array_key_exists('network_id', $data)
            && ! array_key_exists('network_slug', $data)
            && ($data['client_ip'] ?? null) === '127.0.0.1';
    }
}
