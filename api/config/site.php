<?php

return [

    /*
    |--------------------------------------------------------------------------
    | Supported locales
    |--------------------------------------------------------------------------
    |
    | The three languages the reference website publishes. Requests asking for
    | anything else are rejected instead of silently falling back.
    |
    */

    'locales' => ['tr', 'en', 'de'],

    'default_locale' => 'tr',

    /*
    |--------------------------------------------------------------------------
    | Search bar lookup endpoints
    |--------------------------------------------------------------------------
    |
    | Maps the lookup endpoint names used by the homepage search bar to the
    | lookup group stored in the database and the query parameter that carries
    | the parent option's id for the dependent dropdowns.
    |
    | `parent_fallback` reproduces what the reference website answers when the
    | dependent dropdown is requested without a parent id: the city endpoints
    | return the cities of Türkiye, while the process type and county endpoints
    | return no options at all.
    |
    */

    'lookups' => [
        'adtypes' => ['group' => 'ad_types', 'parent' => null, 'parent_fallback' => null],
        'processtypes' => ['group' => 'process_types', 'parent' => 'adType', 'parent_fallback' => null],
        'enteredcountries' => ['group' => 'property_countries', 'parent' => null, 'parent_fallback' => null],
        'enteredcitiesbycountryid' => ['group' => 'property_cities', 'parent' => 'countryId', 'parent_fallback' => '212'],
        'enteredofficecountries' => ['group' => 'office_countries', 'parent' => null, 'parent_fallback' => null],
        'enteredofficecitiesbycountryid' => ['group' => 'office_cities', 'parent' => 'countryId', 'parent_fallback' => '212'],
        'enteredconsultantcountries' => ['group' => 'consultant_countries', 'parent' => null, 'parent_fallback' => null],
        'enteredconsultantcitiesbycountryid' => ['group' => 'consultant_cities', 'parent' => 'countryId', 'parent_fallback' => '212'],
        'counties' => ['group' => 'counties', 'parent' => 'cityId', 'parent_fallback' => null],
        'currencies' => ['group' => 'currencies', 'parent' => null, 'parent_fallback' => null],
        'getalloffices' => ['group' => 'offices', 'parent' => null, 'parent_fallback' => null],
        'users' => ['group' => 'consultants', 'parent' => 'officeId', 'parent_fallback' => null],
        'districts' => ['group' => 'districts', 'parent' => 'countyIds', 'parent_fallback' => null],
        'cities' => ['group' => 'cities', 'parent' => null, 'parent_fallback' => null],
    ],

    /*
    |--------------------------------------------------------------------------
    | Lookup placeholder option
    |--------------------------------------------------------------------------
    |
    | Every lookup response of the reference website starts with an empty option
    | whose label is localised; the search bar shows it as the unselected state.
    |
    */

    'lookup_placeholders' => [
        'tr' => 'Seçiniz',
        'en' => 'Select',
        'de' => 'Wählen',
    ],

    /*
    |--------------------------------------------------------------------------
    | Public form captcha
    |--------------------------------------------------------------------------
    |
    | Invisible reCAPTCHA v3 for every public form. When the secret is empty the
    | submission is rejected (fail closed). `recaptcha_v3_allow_empty` skips the
    | check only when explicitly on; it defaults to on in the `testing`
    | environment alone, never in local, staging or production.
    | `recaptcha_v3_min_score` is the lowest Google score (0–1) that is accepted.
    |
    | `recaptcha_secret` remains so an existing v2 secret in the environment does
    | not become an undefined variable. Public forms do not read it.
    |
    */

    'recaptcha_secret' => env('RECAPTCHA_SECRET_KEY', ''),

    'recaptcha_v3_secret' => env('RECAPTCHA_V3_SECRET_KEY') ?: env('RECAPTCHA_SECRET_KEY', ''),

    'recaptcha_v3_allow_empty' => filter_var(
        env('RECAPTCHA_V3_ALLOW_EMPTY', env('APP_ENV') === 'testing'),
        FILTER_VALIDATE_BOOLEAN
    ),

    'recaptcha_v3_min_score' => env('RECAPTCHA_V3_MIN_SCORE') ?? env('RECAPTCHA_MIN_SCORE', 0.5),

    'recaptcha_verify_url' => env(
        'RECAPTCHA_VERIFY_URL',
        'https://www.google.com/recaptcha/api/siteverify'
    ),

    /*
    |--------------------------------------------------------------------------
    | Corporate CMS
    |--------------------------------------------------------------------------
    |
    | Shared templates for the Kurumsal section. List path aliases exist because
    | the reference website's pager on EN/DE sometimes keeps the Turkish slug.
    | Superadmin-created rows are resolved by their stored url_path; these
    | prefixes still match `/id/slug` detail URLs when the slug changes.
    |
    */

    'corporate' => [
        'article_types' => [
            'news' => [
                'list_layout' => 'three-col',
                'detail_layout' => 'wide',
                'list_image_alt' => 'News-photo',
                'detail_image_alt' => 'startkey-news',
                'lists' => [
                    'tr' => ['/tr/haberler'],
                    'en' => ['/en/news', '/en/haberler'],
                    'de' => ['/de/nachricht', '/de/haberler'],
                ],
                'detail_prefixes' => [
                    'tr' => ['/tr/haberler'],
                    'en' => ['/en/news', '/en/haberler'],
                    'de' => ['/de/nachricht', '/de/haberler'],
                ],
            ],
            'announcement' => [
                'list_layout' => 'three-col',
                'detail_layout' => 'wide',
                'list_image_alt' => 'News-photo',
                'detail_image_alt' => 'startkey-notices',
                'lists' => [
                    'tr' => ['/tr/duyurular'],
                    'en' => ['/en/announcements', '/en/duyurular'],
                    'de' => ['/de/ankundigungen', '/de/duyurular'],
                ],
                'detail_prefixes' => [
                    'tr' => ['/tr/duyuru-detay'],
                    'en' => ['/en/announcements-detail', '/en/duyuru-detay'],
                    'de' => ['/de/ankundigungen-detail', '/de/duyuru-detay'],
                ],
            ],
            'blog' => [
                'list_layout' => 'two-col-sidebar',
                'detail_layout' => 'with-sidebar',
                'list_image_alt' => 'Blog-photo',
                'detail_image_alt' => 'Blog-photo',
                'lists' => [
                    'tr' => ['/tr/bloglar'],
                    'en' => ['/en/blogs', '/en/bloglar'],
                    'de' => ['/de/blogs', '/de/bloglar'],
                ],
                'detail_prefixes' => [
                    'tr' => ['/tr/bloglar'],
                    'en' => ['/en/blogs', '/en/bloglar'],
                    'de' => ['/de/blogs', '/de/bloglar'],
                ],
            ],
        ],
        'trainings' => [
            'lists' => [
                'tr' => ['/tr/egitimlerimiz'],
                'en' => ['/en/our-educations', '/en/egitimlerimiz'],
                'de' => ['/de/our-educations', '/de/egitimlerimiz'],
            ],
            'detail_prefixes' => [
                'tr' => ['/tr/egitim-detay'],
                'en' => ['/en/education-detail', '/en/egitim-detay'],
                'de' => ['/de/education-detail', '/de/egitim-detay'],
            ],
        ],
        'contact' => [
            'lists' => [
                'tr' => ['/tr/iletisim'],
                'en' => ['/en/contact', '/en/iletisim'],
                'de' => ['/de/kontakt', '/de/iletisim'],
            ],
        ],
        'consultant_application' => [
            'lists' => [
                'tr' => ['/tr/danisman-basvuru'],
                'en' => ['/en/consultant-form'],
                'de' => ['/de/consultant-form'],
            ],
        ],
        'franchise' => [
            'lists' => [
                'tr' => ['/tr/franchise-basvuru'],
                'en' => ['/en/franchise-form', '/en/franchise-basvuru'],
                'de' => ['/de/franchise-form', '/de/franchise-basvuru'],
            ],
        ],
        'kvkk' => [
            'lists' => [
                'tr' => ['/tr/sayfa/kvkk'],
            ],
        ],
        'terms' => [
            'lists' => [
                'tr' => ['/tr/sayfa/hizmet-sozlesmesi'],
                'en' => ['/en/page/hizmet-sozlesmesi', '/en/sayfa/hizmet-sozlesmesi'],
                'de' => ['/de/page/hizmet-sozlesmesi', '/de/sayfa/hizmet-sozlesmesi'],
            ],
        ],
        'privacy' => [
            'lists' => [
                'tr' => ['/gizlilik-politikasi', '/tr/gizlilik-politikasi'],
                'en' => ['/en/privacy-policy'],
                'de' => ['/de/datenschutz'],
            ],
        ],
        'cookies' => [
            'lists' => [
                'tr' => ['/cerez-politikasi', '/tr/cerez-politikasi'],
                'en' => ['/en/cookie-policy'],
                'de' => ['/de/cookie-richtlinie'],
            ],
        ],
        'people' => [
            'lists' => [
                'tr' => ['/tr/yonetim-kadrosu'],
                'en' => ['/en/people'],
                'de' => ['/de/people'],
            ],
            'detail_prefixes' => [
                'tr' => ['/tr/kadro-detay'],
                'en' => ['/en/people-detail', '/en/kadro-detay'],
                'de' => ['/de/people-detail', '/de/kadro-detay'],
            ],
        ],
        'documents' => [
            'lists' => [
                'tr' => ['/dokumanlar', '/tr/dokumanlar'],
                'en' => ['/en/documents'],
                'de' => ['/de/dokumente'],
            ],
        ],
        'career' => [
            'lists' => [
                'tr' => ['/kariyer', '/tr/kariyer'],
                'en' => ['/en/careers'],
                'de' => ['/de/karriere'],
            ],
        ],
        'appraisal' => [
            'lists' => [
                'tr' => ['/ekspertiz-talebi', '/tr/ekspertiz-talebi'],
                'en' => ['/en/appraisal-request'],
                'de' => ['/de/gutachten-anfrage'],
            ],
        ],
        'champions' => [
            'lists' => [
                'tr' => ['/tr/sampiyonlar'],
                'en' => ['/en/champions'],
                'de' => ['/de/champions'],
            ],
        ],
        'listings' => [
            'lists' => [
                'tr' => ['/tr/portfoy', '/tr/property'],
                'en' => ['/en/property', '/en/portfoy'],
                'de' => ['/de/immobilien', '/de/portfoy'],
            ],
            'detail_prefixes' => [
                'tr' => ['/tr/portfoy'],
                'en' => ['/en/property'],
                'de' => ['/de/immobilien'],
            ],
        ],
        'offices' => [
            'lists' => [
                'tr' => ['/tr/ofisler', '/tr/ofislerimiz'],
                'en' => ['/en/offices', '/en/ofislerimiz'],
                'de' => ['/de/anbieteren', '/de/ofislerimiz'],
            ],
            'detail' => [
                'tr' => '/tr/ofisler/{id}/{slug}',
                'en' => '/en/offices/{id}/{slug}',
                'de' => '/de/anbieteren/{id}/{slug}',
            ],
        ],
        'consultants' => [
            'lists' => [
                'tr' => ['/tr/danismanlar', '/tr/danisman-liste'],
                'en' => ['/en/agents', '/en/danisman-liste'],
                'de' => ['/de/immobilienmakleren', '/de/danisman-liste'],
            ],
            'detail' => [
                'tr' => '/tr/danismanlar/{id}/{slug}',
                'en' => '/en/agents/{id}/{slug}',
                'de' => '/de/immobilienmakleren/{id}/{slug}',
            ],
        ],
    ],

];
