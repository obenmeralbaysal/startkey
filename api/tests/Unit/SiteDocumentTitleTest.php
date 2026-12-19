<?php

namespace Tests\Unit;

use App\Support\SiteDocumentTitle;
use Tests\TestCase;

class SiteDocumentTitleTest extends TestCase
{
    public function test_english_and_german_titles_include_the_site_name(): void
    {
        $this->assertSame('Startkey Türkiye | Home', SiteDocumentTitle::apply('| Home', 'en'));
        $this->assertSame('Startkey Türkiye | Startseite', SiteDocumentTitle::apply('| Startseite', 'de'));
        $this->assertSame('Startkey Türkiye | Contact', SiteDocumentTitle::apply('| Contact', 'en'));
        $this->assertSame('Startkey Türkiye | Kommunikation', SiteDocumentTitle::apply('| Kommunikation', 'de'));
        $this->assertSame('Startkey Türkiye | Our Offices', SiteDocumentTitle::apply('| Our Offices', 'en'));
        $this->assertSame('Startkey Türkiye | Unsere buros', SiteDocumentTitle::apply('| Unsere buros', 'de'));
        $this->assertSame('Startkey Türkiye | Our Properties', SiteDocumentTitle::apply('| Our Properties', 'en'));
        $this->assertSame('Startkey Türkiye | Unsere Portfolios', SiteDocumentTitle::apply('| Unsere Portfolios', 'de'));
        $this->assertSame('Startkey Türkiye | Careers', SiteDocumentTitle::apply('Careers', 'en'));
        $this->assertSame('Startkey Türkiye | Karriere', SiteDocumentTitle::apply('Karriere', 'de'));
    }

    public function test_turkish_titles_stay_the_same(): void
    {
        $this->assertSame('Startkey Türkiye | Anasayfa', SiteDocumentTitle::apply('Startkey Türkiye | Anasayfa', 'tr'));
        $this->assertSame('Startkey Türkiye | Ofislerimiz', SiteDocumentTitle::apply('Startkey Türkiye | Ofislerimiz', 'tr'));
        $this->assertSame('Startkey Türkiye | Portföylerimiz', SiteDocumentTitle::apply('Startkey Türkiye | Portföylerimiz', 'tr'));
        $this->assertSame('Kariyer', SiteDocumentTitle::apply('Kariyer', 'tr'));
        $this->assertSame('Danışmanlarımız', SiteDocumentTitle::apply('Danışmanlarımız', 'tr'));
    }

    public function test_a_title_that_already_starts_with_the_site_name_is_not_repeated(): void
    {
        $this->assertSame('Startkey Türkiye | Akın', SiteDocumentTitle::apply('Startkey Türkiye | Akın', 'en'));
        $this->assertSame('Startkey Türkiye | Halil Altunsu', SiteDocumentTitle::apply('Startkey Türkiye | Halil Altunsu', 'de'));
    }
}
