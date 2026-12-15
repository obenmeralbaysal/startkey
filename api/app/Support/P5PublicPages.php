<?php

namespace App\Support;

class P5PublicPages
{
    public function payload(string $locale, string $path): ?array
    {
        foreach (['privacy', 'cookies'] as $key) {
            $paths = config('site.corporate.'.$key.'.lists.'.$locale, []);
            if (in_array($path, $paths, true)) {
                return $this->legalPage($key, $locale, $path);
            }
        }

        foreach (['documents' => 'documents', 'career' => 'career', 'appraisal' => 'appraisal'] as $key => $kind) {
            $paths = config('site.corporate.'.$key.'.lists.'.$locale, []);
            if (in_array($path, $paths, true)) {
                return $this->page($kind, $locale, $path);
            }
        }

        return null;
    }

    /**
     * @return array<string, mixed>
     */
    private function legalPage(string $key, string $locale, string $path): array
    {
        $copy = $this->copy($locale);
        $heading = $copy[$key] ?? $copy['privacy'];
        $alternates = $key === 'cookies'
            ? ['tr' => '/cerez-politikasi', 'en' => '/en/cookie-policy', 'de' => '/de/cookie-richtlinie']
            : ['tr' => '/gizlilik-politikasi', 'en' => '/en/privacy-policy', 'de' => '/de/datenschutz'];

        return [
            'kind' => 'cms-page',
            'key' => $key,
            'heading' => $heading,
            'bodyHtml' => 'Bu sayfa yakında yayınlanacak.',
            'breadcrumb' => [
                'heading' => $heading,
                'trail' => [
                    ['href' => '/'.$locale, 'label' => $copy['home']],
                    ['href' => null, 'label' => $heading],
                ],
            ],
            'meta' => ['title' => SiteDocumentTitle::apply($heading, $locale)],
            'alternates' => $alternates,
            'urlPath' => $path,
        ];
    }

    /**
     * @return array<string, mixed>
     */
    private function page(string $kind, string $locale, string $path): array
    {
        $copy = $this->copy($locale);
        $heading = $copy[$kind];

        return [
            'kind' => $kind,
            'key' => $kind,
            'heading' => $heading,
            'urlPath' => $path,
            'captchaError' => $copy['captchaError'],
            'submitLabel' => $copy['submit'],
            'kvkkLabel' => $copy['kvkk'],
            'kvkkHref' => $this->kvkkHref($locale),
            'breadcrumb' => [
                'heading' => $heading,
                'trail' => [
                    ['href' => '/'.$locale, 'label' => $copy['home']],
                    ['href' => null, 'label' => $heading],
                ],
            ],
            'meta' => ['title' => SiteDocumentTitle::apply($heading, $locale)],
            'alternates' => [
                'tr' => $kind === 'documents' ? '/dokumanlar' : ($kind === 'career' ? '/kariyer' : '/ekspertiz-talebi'),
                'en' => $kind === 'documents' ? '/en/documents' : ($kind === 'career' ? '/en/careers' : '/en/appraisal-request'),
                'de' => $kind === 'documents' ? '/de/dokumente' : ($kind === 'career' ? '/de/karriere' : '/de/gutachten-anfrage'),
            ],
        ];
    }

    /**
     * @return array<string, string>
     */
    private function copy(string $locale): array
    {
        $pages = [
            'tr' => [
                'home' => 'Anasayfa',
                'documents' => 'Dokümanlar',
                'career' => 'Kariyer',
                'appraisal' => 'Ekspertiz Talebi',
                'submit' => 'Gönder',
                'captchaError' => 'Doğrulama zorunludur.',
                'kvkk' => 'KVKK metnini okudum ve kabul ediyorum.',
                'privacy' => 'Gizlilik',
                'cookies' => 'Çerez',
            ],
            'en' => [
                'home' => 'Home',
                'documents' => 'Documents',
                'career' => 'Careers',
                'appraisal' => 'Appraisal request',
                'submit' => 'Send',
                'captchaError' => 'Verification is required.',
                'kvkk' => 'KVKK metnini okudum ve kabul ediyorum.',
                'privacy' => 'Privacy',
                'cookies' => 'Cookies',
            ],
            'de' => [
                'home' => 'Startseite',
                'documents' => 'Dokumente',
                'career' => 'Karriere',
                'appraisal' => 'Gutachtenanfrage',
                'submit' => 'Senden',
                'captchaError' => 'Verifizierung ist erforderlich.',
                'kvkk' => 'KVKK metnini okudum ve kabul ediyorum.',
                'privacy' => 'Datenschutz',
                'cookies' => 'Cookies',
            ],
        ];

        return $pages[$locale] ?? $pages['tr'];
    }

    private function kvkkHref(string $locale): string
    {
        return match ($locale) {
            'en' => '/en/page/kvkk',
            'de' => '/de/page/kvkk',
            default => '/tr/sayfa/kvkk',
        };
    }
}
