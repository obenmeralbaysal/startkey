<?php

namespace Tests\Feature;

use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class EmptyOfficeListTest extends TestCase
{
    use RefreshDatabase;

    public function test_a_known_office_list_without_offices_is_a_page(): void
    {
        $this->getJson('/api/v1/corporate?locale=tr&path=/tr/ofisler')
            ->assertOk()
            ->assertJsonPath('data.kind', 'office-list')
            ->assertJsonPath('data.hasResults', false)
            ->assertJsonPath('data.emptyLabel', 'Henüz eklenmiş ofis yok.')
            ->assertJsonPath('data.items', []);

        $this->getJson('/api/v1/corporate?locale=en&path=/en/offices')
            ->assertOk()
            ->assertJsonPath('data.emptyLabel', 'No offices have been added yet.');

        $this->getJson('/api/v1/corporate?locale=tr&path=/tr/portfoy')
            ->assertOk()
            ->assertJsonPath('data.kind', 'listing-list')
            ->assertJsonPath('data.hasResults', false)
            ->assertJsonPath('data.emptyLabel', 'Henüz eklenmiş portföy yok.');

        $this->getJson('/api/v1/corporate?locale=tr&path=/tr/danismanlar')
            ->assertOk()
            ->assertJsonPath('data.kind', 'consultant-list')
            ->assertJsonPath('data.heading', 'Danışmanlarımız')
            ->assertJsonPath('data.breadcrumb.trail.0.label', 'Anasayfa')
            ->assertJsonPath('data.breadcrumb.trail.1.label', 'Danışmanlarımız')
            ->assertJsonPath('data.hasResults', false)
            ->assertJsonPath('data.emptyLabel', 'Henüz eklenmiş danışman yok.');

        $this->getJson('/api/v1/corporate?locale=tr&path=/tr/boyle-bir-sayfa-yok')
            ->assertNotFound();
    }

    public function test_an_empty_portfolio_list_keeps_the_reference_titles(): void
    {
        $this->getJson('/api/v1/corporate?locale=tr&path=/tr/portfoy')
            ->assertOk()
            ->assertJsonPath('data.heading', 'Portföylerimiz')
            ->assertJsonPath('data.breadcrumb.trail.0.label', 'Anasayfa')
            ->assertJsonPath('data.breadcrumb.trail.1.label', 'Portföylerimiz')
            ->assertJsonPath('data.meta.title', 'Startkey Türkiye | Portföylerimiz');

        $this->getJson('/api/v1/corporate?locale=en&path=/en/property')
            ->assertOk()
            ->assertJsonPath('data.heading', 'Our Properties')
            ->assertJsonPath('data.meta.title', 'Startkey Türkiye | Our Properties');

        $this->getJson('/api/v1/corporate?locale=de&path=/de/immobilien')
            ->assertOk()
            ->assertJsonPath('data.meta.title', 'Startkey Türkiye | Unsere Portfolios');
    }

    public function test_the_consultant_form_keeps_the_reference_titles(): void
    {
        $this->getJson('/api/v1/corporate?locale=en&path=/en/consultant-form')
            ->assertOk()
            ->assertJsonPath('data.meta.title', 'Startkey Türkiye | Consultant Application Form');

        $this->getJson('/api/v1/corporate?locale=de&path=/de/consultant-form')
            ->assertOk()
            ->assertJsonPath('data.meta.title', 'Startkey Türkiye | Beraterantragsformular');
    }

    public function test_english_and_german_list_titles_include_the_site_name(): void
    {
        $this->getJson('/api/v1/corporate?locale=en&path=/en/offices')
            ->assertOk()
            ->assertJsonPath('data.meta.title', 'Startkey Türkiye | Our Offices');

        $this->getJson('/api/v1/corporate?locale=de&path=/de/anbieteren')
            ->assertOk()
            ->assertJsonPath('data.meta.title', 'Startkey Türkiye | Unsere buros');

        $this->getJson('/api/v1/corporate?locale=tr&path=/tr/ofisler')
            ->assertOk()
            ->assertJsonPath('data.meta.title', 'Startkey Türkiye | Ofislerimiz');

        $this->getJson('/api/v1/corporate?locale=en&path=/en/careers')
            ->assertOk()
            ->assertJsonPath('data.meta.title', 'Startkey Türkiye | Careers');

        $this->getJson('/api/v1/corporate?locale=de&path=/de/karriere')
            ->assertOk()
            ->assertJsonPath('data.meta.title', 'Startkey Türkiye | Karriere');

        $this->getJson('/api/v1/corporate?locale=tr&path=/tr/kariyer')
            ->assertOk()
            ->assertJsonPath('data.meta.title', 'Kariyer');
    }
}
