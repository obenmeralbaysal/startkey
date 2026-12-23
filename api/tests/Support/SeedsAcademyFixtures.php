<?php

namespace Tests\Support;


trait SeedsAcademyFixtures
{
    protected function seedAcademyFixtures(): void
    {
        FakePortalContent::reset();
        FakePortalContent::install();
        ReonixMirror::load('seedAcademyFixtures');

        FakePortalContent::addTraining(385, 'ongoing', 0, [
            $this->trainingTranslation('tr', '/tr/egitim-detay/385/unutuyoruz-neden', 'Unutuyoruz, Neden?', 'Devam'),
            $this->trainingTranslation('en', '/en/education-detail/385/unutuyoruz-neden', 'Unutuyoruz, Neden?', 'Continuing'),
            $this->trainingTranslation('de', '/de/education-detail/385/unutuyoruz-neden', 'Unutuyoruz, Neden?', 'Fortlaufend'),
        ]);

        FakePortalContent::addTraining(380, 'completed', 1, [
            $this->trainingTranslation(
                'tr',
                '/tr/egitim-detay/380/pikselden-portfoye',
                "Piksel'den Portföy'e",
                '',
                [['icon' => 'flaticon-time', 'text' => 'Eğitim Tarihi 26.8.2026']],
                '/tr/egitim-detay/380/pikselden-portfoye',
                false,
            ),
            $this->trainingTranslation(
                'en',
                '/en/education-detail/380/pikselden-portfoye',
                "Piksel'den Portföy'e",
                '',
                [['icon' => 'flaticon-time', 'text' => 'Training Date 26.8.2026']],
                '/tr/egitim-detay/380/pikselden-portfoye',
                false,
            ),
            $this->trainingTranslation(
                'de',
                '/de/education-detail/380/pikselden-portfoye',
                "Piksel'den Portföy'e",
                '',
                [['icon' => 'flaticon-time', 'text' => 'Schulungsdatum 26.8.2026']],
                '/tr/egitim-detay/380/pikselden-portfoye',
                false,
            ),
        ]);

        foreach (['tr', 'en', 'de'] as $locale) {
            $paths = [
                'tr' => '/tr/egitimlerimiz',
                'en' => '/en/our-educations',
                'de' => '/de/our-educations',
            ];
            $headings = ['tr' => 'Eğitimlerimiz', 'en' => 'Our Educations', 'de' => 'Unsere Schulungen'];
            $ongoingHeadings = ['tr' => 'Devam Eden Eğitimler', 'en' => 'Continuing Trainings', 'de' => 'Fortlaufende Schulungen'];
            $completedHeadings = ['tr' => 'Tamamlanan Eğitimler', 'en' => 'Completed Trainings', 'de' => 'Abgeschlossene Schulungen'];
            FakePortalContent::addList(
                'training',
                $locale,
                $paths[$locale],
                $paths[$locale],
                100,
                'Detay',
                $headings[$locale],
                null,
                [
                    ['group' => 'ongoing', 'heading' => $ongoingHeadings[$locale], 'headingStyle' => 'margin-bottom:20px;', 'sectionStyle' => ''],
                    ['group' => 'completed', 'heading' => $completedHeadings[$locale], 'headingStyle' => 'margin-bottom:30px;', 'sectionStyle' => 'padding-top:0px;'],
                ],
            );
        }
    }

    /**
     * @param  list<array{icon: string, text: string}>  $infoLines
     * @return array<string, mixed>
     */
    private function trainingTranslation(
        string $locale,
        string $urlPath,
        string $title,
        string $formHeading,
        array $infoLines = [],
        ?string $cardUrlPath = null,
        bool $withForm = true,
    ): array {
        if ($infoLines === []) {
            $infoLines = [
                ['icon' => 'flaticon-calendar', 'text' => 'Eğitim Tarihi : 23.9.2026'],
                ['icon' => 'flaticon-time', 'text' => 'Eğitim Saati : 11:00 - 13:00'],
                ['icon' => 'flaticon-price-tag', 'text' => 'Ücretsiz'],
            ];
        }

        return [
            'locale' => $locale,
            'url_path' => $urlPath,
            'card_url_path' => $cardUrlPath ?? $urlPath,
            'title' => $title,
            'list_image' => '/media/content/training.jpg',
            'info_lines' => $infoLines,
            'detail_label' => 'Detay',
            'date_prefix' => 'Eğitim Tarihi :',
            'date_value' => '15.6.2030',
            'time_prefix' => 'Eğitim Saati :',
            'time_value' => '11:00 - 13:00',
            'price_prefix' => 'Fiyat :',
            'price_value' => 'Ücretsiz',
            'image' => '/media/content/training.jpg',
            'location_heading' => 'Konum',
            'location_value' => 'Startkey Akademi',
            'description_heading' => 'Eğitim Açıklaması',
            'description_html' => '<p><p>Seminer açıklaması.</p></p>',
            'form_heading' => $withForm ? 'Ön Başvuru Formu' : '',
            'form' => [
                'placeholders' => $withForm ? ['firstName' => 'Ad', 'lastName' => 'Soyad', 'email' => 'Email'] : [],
                'required' => $withForm ? ['Email' => 'The Email field is required.', 'PhoneNew' => 'The Phone field is required.', 'GenderId' => 'The GenderId field is required.'] : [],
                'genders' => $withForm ? [['value' => 1, 'label' => 'Erkek'], ['value' => 2, 'label' => 'Kadın']] : [],
                'submitLabel' => $withForm ? 'Başvuruyu Gönder' : '',
                'captchaError' => $withForm ? 'Captcha boş bırakılamaz!' : '',
            ],
            'related_heading' => 'Diğer Aktif Seminerler',
            'related' => [
                [
                    'externalId' => 385,
                    'urlPath' => $urlPath,
                    'title' => $title,
                    'image' => '/media/content/training-80x80.jpg',
                ],
            ],
            'page_heading' => 'Eğitim Detay',
            'breadcrumb' => ['heading' => 'Eğitim Detay', 'trail' => []],
            'meta' => ['title' => $title.' | Startkey'],
        ];
    }
}
