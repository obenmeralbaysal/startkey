<?php

namespace Tests\Feature;

use App\Models\AppraisalRequest;
use App\Models\CareerApplication;
use App\Models\ContactMessage;
use App\Models\NewsletterSubscriber;
use App\Models\TrainingApplication;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Storage;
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

    public function test_contact_is_copied_and_stays_local_when_the_portal_fails(): void
    {
        Http::fake([
            'https://reonix.test/api/v1/integrations/portal/inbox/contact' => Http::response(['status' => 'error', 'message' => 'down'], 500),
        ]);

        $this->postJson('/api/v1/contact', [
            'name' => 'Ayşe',
            'surname' => 'Yılmaz',
            'email' => 'ayse@example.com',
            'phone' => '+90 232 330 5330',
            'subject' => 'Bilgi',
            'message' => 'Merhaba',
            'locale' => 'tr',
        ])->assertCreated()->assertJsonPath('data.id', 1);

        $this->assertSame(1, ContactMessage::query()->count());
        $this->assertNull(ContactMessage::query()->first()?->reonix_synced_at);
        Http::assertSent(fn ($request) => $this->isPortalCopy($request, 'https://reonix.test/api/v1/integrations/portal/inbox/contact')
            && $request['email'] === 'ayse@example.com'
            && $request['message'] === 'Merhaba');
    }

    public function test_contact_marks_the_local_row_when_the_portal_accepts_it(): void
    {
        Http::fake([
            'https://reonix.test/api/v1/integrations/portal/inbox/contact' => Http::response(['status' => 'success', 'data' => ['id' => 9]], 201),
        ]);

        $this->postJson('/api/v1/contact', [
            'name' => 'Ayşe',
            'surname' => 'Yılmaz',
            'email' => 'ayse@example.com',
            'message' => 'Merhaba',
            'locale' => 'tr',
        ])->assertCreated();

        $this->assertNotNull(ContactMessage::query()->first()?->reonix_synced_at);
        Http::assertSent(fn ($request) => $this->isPortalCopy($request, 'https://reonix.test/api/v1/integrations/portal/inbox/contact'));
    }

    public function test_newsletter_and_training_are_copied(): void
    {
        Http::fake([
            'https://reonix.test/api/v1/integrations/portal/inbox/newsletter' => Http::response(['status' => 'success', 'data' => ['id' => 2]], 201),
            'https://reonix.test/api/v1/integrations/portal/inbox/training' => Http::response(['status' => 'success', 'data' => ['id' => 3]], 201),
        ]);

        $this->postJson('/api/v1/newsletter', [
            'first_name' => 'Ada',
            'last_name' => 'Deniz',
            'email' => 'ada@example.com',
            'locale' => 'tr',
        ])->assertCreated();
        $this->assertNotNull(NewsletterSubscriber::query()->first()?->reonix_synced_at);

        $this->postJson('/api/v1/trainings/385/applications', [
            'first_name' => 'Ada',
            'last_name' => 'Deniz',
            'email' => 'ada@example.com',
            'phone' => '+90 555 000 00 00',
            'gender_id' => 2,
            'locale' => 'tr',
        ])->assertCreated();
        $this->assertNotNull(TrainingApplication::query()->first()?->reonix_synced_at);
        Http::assertSent(fn ($request) => $this->isPortalCopy($request, 'https://reonix.test/api/v1/integrations/portal/inbox/newsletter'));
        Http::assertSent(fn ($request) => $this->isPortalCopy($request, 'https://reonix.test/api/v1/integrations/portal/inbox/training'));
    }

    public function test_career_and_appraisal_stay_local_when_the_portal_fails(): void
    {
        Http::fake([
            'https://reonix.test/api/v1/integrations/portal/career-applications' => Http::response(['status' => 'error'], 422),
            'https://reonix.test/api/v1/integrations/portal/appraisal-requests' => Http::response(['status' => 'error'], 500),
        ]);

        $this->post('/api/v1/career/applications', [
            'full_name' => 'Ada Deniz',
            'email' => 'ada@example.com',
            'mobile' => '+90 555 000 00 01',
            'application_type' => 'danisman',
            'cv' => UploadedFile::fake()->create('cv.pdf', 20, 'application/pdf'),
        ])->assertCreated();

        $career = CareerApplication::query()->first();
        $this->assertNotNull($career);
        $this->assertNull($career->reonix_synced_at);
        $this->assertNotNull($career->cv_path);
        Storage::disk('local')->assertExists($career->cv_path);

        $this->postJson('/api/v1/appraisal-requests', [
            'full_name' => 'Ada Deniz',
            'phone' => '+90 555 000 00 01',
            'ada' => '1',
            'pafta' => '2',
            'parsel' => '3',
            'address' => 'Örnek mahalle',
        ])->assertCreated();

        $this->assertNull(AppraisalRequest::query()->first()?->reonix_synced_at);
        Http::assertSent(fn ($request) => $this->isPortalCopy($request, 'https://reonix.test/api/v1/integrations/portal/career-applications'));
        Http::assertSent(fn ($request) => $this->isPortalCopy($request, 'https://reonix.test/api/v1/integrations/portal/appraisal-requests'));
    }

    private function isPortalCopy(\Illuminate\Http\Client\Request $request, string $url): bool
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
