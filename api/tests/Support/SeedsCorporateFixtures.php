<?php

namespace Tests\Support;


trait SeedsCorporateFixtures
{
    protected function seedCorporateFixtures(): void
    {
        FakePortalContent::reset();
        FakePortalContent::install();
        ReonixMirror::load('seedCorporateFixtures');

        $this->article('news', 1779, 0, [
            'tr' => [
                'url_path' => '/tr/haberler/1779/begonvilla',
                'title' => 'Begonvilla Haberi',
                'date_label' => '26.7.2024',
                'category' => 'Basında Biz',
                'body_html' => '<p>Villakent Begonvilla.</p>',
                'share_label' => 'Paylaş:',
            ],
            'en' => [
                'url_path' => '/en/news/1779/begonvilla',
                'title' => 'Begonvilla News',
                'date_label' => '26.7.2024',
                'category' => 'News',
                'body_html' => '<p>Villakent Begonvilla.</p>',
                'share_label' => 'Share:',
            ],
            'de' => [
                'url_path' => '/de/nachricht/1779/begonvilla',
                'title' => 'Begonvilla Nachricht',
                'date_label' => '26.7.2024',
                'category' => 'Nachricht',
                'body_html' => '<p>Villakent Begonvilla.</p>',
                'share_label' => 'Teilen:',
            ],
        ]);

        $this->article('blog', 1245, 0, [
            'tr' => [
                'url_path' => '/tr/bloglar/1245/sayi-38',
                'title' => 'Bizden Bize 38',
                'date_label' => '1.9.2026',
                'category' => 'Genel',
                'body_html' => '<p>Otuz sekizinci sayı.</p>',
                'share_label' => 'Paylaş:',
            ],
            'en' => [
                'url_path' => '/en/blogs/1245/issue-38',
                'title' => 'From Us 38',
                'date_label' => '1.9.2026',
                'category' => 'General',
                'body_html' => '<p>Issue thirty eight.</p>',
                'share_label' => 'Share:',
            ],
            'de' => [
                'url_path' => '/de/blogs/1245/ausgabe-38',
                'title' => 'Von Uns 38',
                'date_label' => '1.9.2026',
                'category' => 'Allgemein',
                'body_html' => '<p>Ausgabe achtunddreissig.</p>',
                'share_label' => 'Teilen:',
            ],
        ]);

        $this->article('blog', 1242, 1, [
            'tr' => [
                'url_path' => '/tr/bloglar/1242/sayi-37',
                'title' => 'Bizden Bize 37',
                'date_label' => '1.8.2026',
                'category' => 'Genel',
                'body_html' => '<p>Otuz yedinci sayı.</p>',
                'share_label' => 'Paylaş:',
            ],
            'en' => [
                'url_path' => '/en/blogs/1242/issue-37',
                'title' => 'From Us 37',
                'date_label' => '1.8.2026',
                'category' => 'General',
                'body_html' => '<p>Issue thirty seven.</p>',
                'share_label' => 'Share:',
            ],
            'de' => [
                'url_path' => '/de/blogs/1242/ausgabe-37',
                'title' => 'Von Uns 37',
                'date_label' => '1.8.2026',
                'category' => 'Allgemein',
                'body_html' => '<p>Ausgabe siebenunddreissig.</p>',
                'share_label' => 'Teilen:',
            ],
        ]);

        $this->article('announcement', 1523, 0, [
            'tr' => [
                'url_path' => '/tr/duyuru-detay/1523/startkey-cozum',
                'title' => 'Startkey Çözüm',
                'date_label' => '1.9.2026',
                'category' => '',
                'body_html' => '<p>Çözüm duyurusu.</p>',
                'share_label' => 'Paylaş:',
            ],
            'en' => [
                'url_path' => '/en/announcements-detail/1523/startkey-solution',
                'title' => 'Startkey Solution',
                'date_label' => '1.9.2026',
                'category' => '',
                'body_html' => '<p>Solution announcement.</p>',
                'share_label' => 'Share:',
            ],
            'de' => [
                'url_path' => '/de/ankundigungen-detail/1523/startkey-loesung',
                'title' => 'Startkey Loesung',
                'date_label' => '1.9.2026',
                'category' => '',
                'body_html' => '<p>Loesung Ankuendigung.</p>',
                'share_label' => 'Teilen:',
            ],
        ]);

        $this->article('announcement', 1268, 1, [
            'tr' => [
                'url_path' => '/tr/duyuru-detay/1268/startkey-melis-gayrimenkul',
                'title' => 'Startkey Melis Gayrimenkul',
                'date_label' => '14.3.2024',
                'category' => '',
                'body_html' => '<p>Melis duyurusu.</p>',
                'share_label' => 'Paylaş:',
            ],
            'en' => [
                'url_path' => '/en/announcements-detail/1268/startkey-melis',
                'title' => 'Startkey Melis',
                'date_label' => '14.3.2024',
                'category' => '',
                'body_html' => '<p>Melis announcement.</p>',
                'share_label' => 'Share:',
            ],
            'de' => [
                'url_path' => '/de/ankundigungen-detail/1268/startkey-melis',
                'title' => 'Startkey Melis',
                'date_label' => '14.3.2024',
                'category' => '',
                'body_html' => '<p>Melis Ankuendigung.</p>',
                'share_label' => 'Teilen:',
            ],
        ]);

        $this->listPage('news', 'tr', '/tr/haberler', '/tr/haberler', 9, 'Devamını Oku', 'Basında Biz');
        $this->listPage('news', 'en', '/en/news', '/en/haberler', 9, 'Read More', 'News');
        $this->listPage('news', 'de', '/de/nachricht', '/de/haberler', 9, 'Weiterlesen', 'Nachricht');
        $this->listPage('announcement', 'tr', '/tr/duyurular', '/tr/duyurular', 9, 'Devamını Oku', 'Duyurular');
        $this->listPage('announcement', 'en', '/en/announcements', '/en/duyurular', 9, 'Read More', 'Announcements');
        $this->listPage('announcement', 'de', '/de/ankundigungen', '/de/duyurular', 9, 'Weiterlesen', 'Ankuendigungen');
        $this->listPage('blog', 'tr', '/tr/bloglar', '/tr/bloglar', 1, 'Devamını Oku', 'Blog', [
            'searchPlaceholder' => 'Ara',
            'popularHeading' => 'Popüler Bloglar',
            'popular' => [
                [
                    'urlPath' => '/tr/bloglar/1245/sayi-38',
                    'title' => 'Bizden Bize 38',
                    'dateLabel' => '1.9.2026',
                    'image' => '/media/content/article-85x85.jpg',
                    'imageWebp' => '/media/content/article-85x85.webp',
                ],
                [
                    'urlPath' => '/tr/bloglar/1242/sayi-37',
                    'title' => 'Bizden Bize 37',
                    'dateLabel' => '1.8.2026',
                    'image' => '/media/content/article-85x85.jpg',
                    'imageWebp' => '/media/content/article-85x85.webp',
                ],
            ],
        ]);
        $this->listPage('blog', 'en', '/en/blogs', '/en/bloglar', 1, 'Read More', 'Blog', [
            'searchPlaceholder' => 'Search',
            'popularHeading' => 'Popular Blogs',
        ]);
        $this->listPage('blog', 'de', '/de/blogs', '/de/bloglar', 1, 'Weiterlesen', 'Blog', [
            'searchPlaceholder' => 'Suchen',
            'popularHeading' => 'Beliebte Blogs',
        ]);

        FakePortalContent::addChampion(0, [
            'tr' => ['kicker' => 'Startkey Türkiye', 'title' => 'Ağustos Ayı Şampiyonları'],
            'en' => ['kicker' => 'Startkey Turkiye', 'title' => 'August Champions'],
            'de' => ['kicker' => 'Startkey Turkiye', 'title' => 'August-Champions'],
        ], ['/media/content/champion.jpg']);
        $this->listPage('champions', 'tr', '/tr/sampiyonlar', '/tr/sampiyonlar', 12, '', 'Şampiyonlarımız');
        $this->listPage('champions', 'en', '/en/champions', '/en/champions', 12, '', 'Our Champions');
        $this->listPage('champions', 'de', '/de/champions', '/de/champions', 12, '', 'Unsere Champions');
    }

    private function article(string $type, int $externalId, int $position, array $translations): void
    {
        FakePortalContent::addArticle($type, $externalId, $position, $translations);
    }

    private function listPage(
        string $type,
        string $locale,
        string $urlPath,
        string $pagerBase,
        int $perPage,
        string $continueLabel,
        string $heading,
        ?array $sidebar = null,
    ): void {
        FakePortalContent::addList($type, $locale, $urlPath, $pagerBase, $perPage, $continueLabel, $heading, $sidebar);
    }
}
