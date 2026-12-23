<?php

namespace App\Support;

use App\Services\LookupLabel;
use App\Services\ReonixCatalogue;
use App\Services\ReonixContent;
use App\Services\ReonixSiteRecords;
use Illuminate\Support\Str;

/**
 * Maps a public URL to the shared Kurumsal template payload. Superadmin-created
 * rows are found by their stored url_path; the reference site's pager aliases and
 * `/id/slug` prefixes are applied on top so existing links keep working.
 */
class CorporateResolver
{
    public function resolve(string $locale, string $path, int $pageIndex = 1, string $searchText = '', array $filters = []): ?array
    {
        $path = $this->normalisePath($path);
        $pageIndex = max(1, $pageIndex);

        if ($p5 = app(P5PublicPages::class)->payload($locale, $path)) {
            return $p5;
        }

        if ($consultant = app(ConsultantApplicationPage::class)->payload($locale, $path)) {
            return $consultant;
        }

        if ($page = $this->cmsPage($locale, $path)) {
            return $page;
        }

        $portal = app(ReonixContent::class)->resolve($locale, $path, $pageIndex, $searchText);
        if ($portal['matched']) {
            return $portal['payload'];
        }

        if ($detail = $this->listingByPath($locale, $path)) {
            return $detail;
        }

        if ($detail = $this->officeByPath($locale, $path)) {
            return $detail;
        }

        if ($detail = $this->consultantByPath($locale, $path)) {
            return $detail;
        }

        if ($person = $this->personByPath($locale, $path)) {
            return $person;
        }

        if ($list = $this->listingList($locale, $path, $pageIndex, $this->withListingSearchText($filters, $searchText))) {
            return $list;
        }

        if ($list = $this->officeList($locale, $path, $pageIndex, $filters)) {
            return $list;
        }

        if ($list = $this->consultantList($locale, $path, $pageIndex, $filters)) {
            return $list;
        }

        if ($office = $this->officeByShortSlug($locale, $path)) {
            return $office;
        }

        if ($people = $this->peopleList($locale, $path)) {
            return $people;
        }

        if ($detail = $this->listingByPrefix($locale, $path)) {
            return $detail;
        }

        if ($person = $this->personByPrefix($locale, $path)) {
            return $person;
        }

        return null;
    }

    public function alternatePath(string $path, string $targetLocale): string
    {
        $path = $this->normalisePath($path);
        $currentLocale = $this->localeFromPath($path) ?? config('site.default_locale');

        $resolved = $this->resolve($currentLocale, $path, 1, '');
        if ($resolved === null) {
            return '/'.$targetLocale;
        }

        $alternates = $resolved['alternates'] ?? [];
        if (isset($alternates[$targetLocale]) && is_string($alternates[$targetLocale]) && $alternates[$targetLocale] !== '') {
            return $alternates[$targetLocale];
        }

        return '/'.$targetLocale;
    }

    /**
     * Corporate static pages are read from Reonix (#3040). The seeded local
     * rows are read only while Reonix has no page yet or cannot be read; this
     * resolver never writes them.
     */
    private function cmsPage(string $locale, string $path): ?array
    {
        $remote = app(ReonixSiteRecords::class)->pages();
        // Corporate pages come only from Reonix (cached in Redis). No local copy is read.
        return $this->remoteCmsPage(is_array($remote) ? $remote : [], $locale, $path);
    }

    /**
     * @param  list<array<string, mixed>>  $pages
     */
    private function remoteCmsPage(array $pages, string $locale, string $path): ?array
    {
        $match = null;
        $matchedLocale = null;
        foreach ($pages as $page) {
            foreach ($page['locales'] as $pageLocale => $row) {
                if (is_array($row) && ($row['url_path'] ?? null) === $path) {
                    $match = $page;
                    $matchedLocale = (string) $pageLocale;
                    break 2;
                }
            }
        }
        if ($match === null) {
            $key = $this->aliasKey($locale, $path);
            if ($key !== null) {
                foreach ($pages as $page) {
                    if (($page['key'] ?? null) === $key && is_array($page['locales'][$locale] ?? null)) {
                        $match = $page;
                        $matchedLocale = $locale;
                        break;
                    }
                }
            }
        }
        if ($match === null) {
            return null;
        }

        $row = $match['locales'][$locale] ?? $match['locales'][$matchedLocale];
        $alternates = [];
        foreach ($match['locales'] as $pageLocale => $localeRow) {
            if (is_array($localeRow) && is_string($localeRow['url_path'] ?? null) && $localeRow['url_path'] !== '') {
                $alternates[(string) $pageLocale] = $localeRow['url_path'];
            }
        }

        return $this->pagePayload((string) ($match['key'] ?? ''), [
            'url_path' => (string) ($row['url_path'] ?? ''),
            'heading' => (string) ($row['heading'] ?? ''),
            'body_html' => $row['body_html'] ?? null,
            'breadcrumb' => is_array($row['breadcrumb'] ?? null) ? $row['breadcrumb'] : null,
            'meta' => is_array($row['meta'] ?? null) ? $row['meta'] : null,
            'payload' => is_array($row['payload'] ?? null) ? $row['payload'] : null,
        ], $alternates);
    }

    

    /**
     * @param  array{url_path: string, heading: string, body_html: ?string, breadcrumb: ?array, meta: ?array, payload: ?array}  $local
     * @param  array<string, string>  $alternates
     */
    private function pagePayload(string $key, array $local, array $alternates): array
    {
        if ($key === 'contact') {
            return $this->contactPayload($local, $alternates);
        }

        if ($key === 'franchise') {
            return $this->franchisePayload($local, $alternates);
        }

        return [
            'kind' => 'cms-page',
            'key' => $key,
            'heading' => $local['heading'],
            'bodyHtml' => AboutCaption::present((string) ($local['body_html'] ?? '')),
            'breadcrumb' => $local['breadcrumb'] ?? ['heading' => $local['heading'], 'trail' => []],
            'meta' => $local['meta'] ?? [],
            'alternates' => $alternates,
        ];
    }

    /**
     * @param  array{url_path: string, heading: string, body_html: ?string, breadcrumb: ?array, meta: ?array, payload: ?array}  $local
     * @param  array<string, string>  $alternates
     */
    private function contactPayload(array $local, array $alternates): array
    {
        $payload = $local['payload'] ?? [];

        return [
            'kind' => 'contact',
            'key' => 'contact',
            'heading' => $local['heading'],
            'breadcrumb' => $local['breadcrumb'] ?? ['heading' => $local['heading'], 'trail' => []],
            'meta' => $local['meta'] ?? [],
            'items' => $payload['items'] ?? [],
            'kicker' => $payload['kicker'] ?? '',
            'pageHeading' => $payload['heading'] ?? '',
            'intro' => $payload['intro'] ?? '',
            'hoursHeading' => $payload['hoursHeading'] ?? '',
            'hours' => $payload['hours'] ?? [],
            'social' => $payload['social'] ?? [],
            'formTitle' => $payload['formTitle'] ?? '',
            'placeholders' => $payload['placeholders'] ?? [],
            'required' => $payload['required'] ?? [],
            'submitLabel' => $payload['submitLabel'] ?? '',
            'captchaError' => $payload['captchaError'] ?? '',
            'mapHref' => html_entity_decode((string) ($payload['mapHref'] ?? ''), ENT_QUOTES | ENT_HTML5, 'UTF-8'),
            'mapSrc' => html_entity_decode((string) ($payload['mapSrc'] ?? ''), ENT_QUOTES | ENT_HTML5, 'UTF-8'),
            'mapTitle' => $payload['mapTitle'] ?? '',
            'alternates' => $alternates,
        ];
    }

    /**
     * @param  array{url_path: string, heading: string, body_html: ?string, breadcrumb: ?array, meta: ?array, payload: ?array}  $local
     * @param  array<string, string>  $alternates
     */
    private function franchisePayload(array $local, array $alternates): array
    {
        $payload = $local['payload'] ?? [];

        return [
            'kind' => 'franchise',
            'key' => 'franchise',
            'heading' => $local['heading'],
            'urlPath' => $local['url_path'],
            'formHeading' => $payload['formHeading'] ?? '',
            'placeholders' => $payload['placeholders'] ?? [],
            'required' => $payload['required'] ?? [],
            'cities' => $payload['cities'] ?? [],
            'countyBindUrl' => $payload['countyBindUrl'] ?? '',
            'submitLabel' => $payload['submitLabel'] ?? '',
            'captchaError' => $payload['captchaError'] ?? '',
            'widgetCss' => $payload['widgetCss'] ?? '',
            'bodyHtml' => $local['body_html'],
            'breadcrumb' => $local['breadcrumb'] ?? ['heading' => $local['heading'], 'trail' => []],
            'meta' => $local['meta'] ?? [],
            'alternates' => $alternates,
        ];
    }

    private function aliasKey(string $locale, string $path): ?string
    {
        foreach (['contact', 'franchise', 'terms', 'kvkk'] as $key) {
            if ($this->pathMatches($path, config('site.corporate.'.$key.'.lists.'.$locale, []))) {
                return $key;
            }
        }

        return null;
    }

    

    /**
     * Kişiler / ekip listesi Reonix site/team ucundan okunur.
     */
    private function peopleList(string $locale, string $path): ?array
    {
        if (! $this->pathMatches($path, config('site.corporate.people.lists.'.$locale, []))) {
            return null;
        }

        $members = $this->teamMembers($locale);
        $ui = $this->peopleListUi($locale);
        $people = [];
        foreach ($members as $member) {
            $people[] = [
                'externalId' => $this->teamMemberId($member),
                'urlPath' => $this->personPath($locale, $member),
                'name' => (string) ($member['full_name'] ?? ''),
                'role' => (string) ($member['title'] ?? ''),
                'email' => (string) ($member['email'] ?? ''),
                'phoneHref' => (string) ($member['phone_href'] ?? ''),
                'phoneLabel' => (string) ($member['phone_label'] ?? ''),
                'image' => (string) ($member['photo_url'] ?? ''),
                'imageWebp' => (string) ($member['photo_url'] ?? ''),
            ];
        }

        return [
            'kind' => 'people-list',
            'heading' => $ui['heading'],
            'breadcrumb' => $ui['breadcrumb'],
            'meta' => $ui['meta'],
            'people' => $people,
            'alternates' => $this->peopleListAlternates(),
        ];
    }

    private function personByPath(string $locale, string $path): ?array
    {
        return $this->personByPrefix($locale, $path);
    }

    private function personByPrefix(string $locale, string $path): ?array
    {
        foreach (config('site.corporate.people.detail_prefixes.'.$locale, []) as $prefix) {
            $id = $this->idAfterPrefix($path, $prefix);
            if ($id === null) {
                continue;
            }
            foreach ($this->teamMembers($locale) as $member) {
                if ($this->teamMemberId($member) === $id) {
                    return $this->personDetailPayload($member, $locale);
                }
            }
        }

        return null;
    }

    /**
     * @return list<array<string, mixed>>
     */
    private function teamMembers(string $locale): array
    {
        $groups = app(ReonixSiteRecords::class)->team($locale);
        $members = [];
        foreach (is_array($groups) ? $groups : [] as $group) {
            foreach (is_array($group['members'] ?? null) ? $group['members'] : [] as $member) {
                if (is_array($member)) {
                    $members[] = $member;
                }
            }
        }

        return $members;
    }

    /**
     * @param  array<string, mixed>  $member
     */
    private function teamMemberId(array $member): int
    {
        $external = $member['external_id'] ?? null;

        return is_numeric($external) && (int) $external > 0 ? (int) $external : (int) ($member['id'] ?? 0);
    }

    /**
     * @param  array<string, mixed>  $member
     */
    private function personPath(string $locale, array $member): string
    {
        $prefixes = config('site.corporate.people.detail_prefixes.'.$locale, []);
        $prefix = is_array($prefixes) && isset($prefixes[0]) ? (string) $prefixes[0] : '/'.$locale.'/people-detail';
        $slug = Str::slug((string) ($member['full_name'] ?? ''));

        return $prefix.'/'.$this->teamMemberId($member).($slug !== '' ? '/'.$slug : '');
    }

    /**
     * @param  array<string, mixed>  $member
     */
    private function personDetailPayload(array $member, string $locale): ?array
    {
        $name = (string) ($member['full_name'] ?? '');
        $labels = $this->personLabels($locale);
        $ui = $this->peopleListUi($locale);
        $alternates = [];
        foreach (['tr', 'en', 'de'] as $alt) {
            $alternates[$alt] = $this->personPath($alt, $member);
        }
        $social = [];
        foreach (is_array($member['social'] ?? null) ? $member['social'] : [] as $item) {
            if (is_array($item) && is_string($item['href'] ?? null) && $item['href'] !== '') {
                $social[] = ['href' => $item['href'], 'network' => (string) ($item['network'] ?? '')];
            }
        }
        if ($social === [] && is_string($member['linkedin_url'] ?? null) && $member['linkedin_url'] !== '') {
            $social[] = ['href' => $member['linkedin_url'], 'network' => 'linkedin'];
        }
        $image = (string) ($member['detail_photo_url'] ?? '');
        if ($image === '') {
            $image = (string) ($member['photo_url'] ?? '');
        }
        $listPath = (string) (config('site.corporate.people.lists.'.$locale, [])[0] ?? '/'.$locale);

        return [
            'kind' => 'people-detail',
            'externalId' => $this->teamMemberId($member),
            'urlPath' => $this->personPath($locale, $member),
            'name' => $name,
            'role' => (string) ($member['title'] ?? ''),
            'email' => (string) ($member['email'] ?? ''),
            'emailLabel' => $labels['email'],
            'phoneHref' => (string) ($member['phone_href'] ?? ''),
            'phoneLabel' => (string) ($member['phone_label'] ?? ''),
            'phoneFieldLabel' => $labels['phone'],
            'bioHeading' => $labels['bio'],
            'bioHtml' => (string) ($member['bio_html'] ?? ''),
            'image' => $image,
            'imageWebp' => $image,
            'social' => $social,
            'breadcrumb' => [
                'heading' => $name,
                'trail' => [
                    ['href' => $ui['homeHref'], 'label' => $ui['homeLabel']],
                    ['href' => $listPath, 'label' => $ui['heading']],
                    ['href' => null, 'label' => $name],
                ],
            ],
            'meta' => ['title' => 'Startkey Türkiye | '.$name, 'description' => null, 'ogTitle' => null, 'ogImage' => $image],
            'alternates' => $alternates,
        ];
    }

    /**
     * @return array{heading: string, homeHref: string, homeLabel: string, breadcrumb: array<string, mixed>, meta: array<string, mixed>}
     */
    private function peopleListUi(string $locale): array
    {
        $ui = match ($locale) {
            'en' => ['heading' => 'Management', 'homeHref' => '/en', 'homeLabel' => 'Home', 'title' => '| Management'],
            'de' => ['heading' => 'Management / Wer sind wir', 'homeHref' => '/de', 'homeLabel' => 'Startseite', 'title' => '| Management / Wer sind wir'],
            default => ['heading' => 'Yönetim / Biz Kimiz', 'homeHref' => '/', 'homeLabel' => 'Anasayfa', 'title' => 'Startkey Türkiye | Yönetim / Biz Kimiz'],
        };

        return [
            'heading' => $ui['heading'],
            'homeHref' => $ui['homeHref'],
            'homeLabel' => $ui['homeLabel'],
            'breadcrumb' => [
                'heading' => $ui['heading'],
                'trail' => [
                    ['href' => $ui['homeHref'], 'label' => $ui['homeLabel']],
                    ['href' => null, 'label' => $ui['heading']],
                ],
            ],
            'meta' => ['title' => $ui['title'], 'description' => null, 'ogTitle' => null, 'ogImage' => ''],
        ];
    }

    /**
     * @return array{email: string, phone: string, bio: string}
     */
    private function personLabels(string $locale): array
    {
        return match ($locale) {
            'en' => ['email' => 'Email:', 'phone' => 'Phone:', 'bio' => 'Biography'],
            'de' => ['email' => 'Email:', 'phone' => 'Telefon:', 'bio' => 'Biografie'],
            default => ['email' => 'Email:', 'phone' => 'Telefon:', 'bio' => 'Biyografisi'],
        };
    }

    /**
     * @return array<string, string>
     */
    private function peopleListAlternates(): array
    {
        $out = [];
        foreach (['tr', 'en', 'de'] as $locale) {
            $paths = config('site.corporate.people.lists.'.$locale, []);
            if (is_array($paths) && isset($paths[0])) {
                $out[$locale] = (string) $paths[0];
            }
        }

        return $out;
    }

    /**
     * Published, not-yet-past items in the first section of the training list.
     * That section is the upcoming seminars block ("Devam Eden Eğitimler").
     */
    public function upcomingSeminarCount(string $locale): int
    {
        $paths = config('site.corporate.trainings.lists.'.$locale, []);
        $path = is_array($paths) ? (string) ($paths[0] ?? '') : '';
        if ($path === '') {
            return 0;
        }

        $resolved = app(ReonixContent::class)->resolve($locale, $path, 1, '');
        $payload = $resolved['payload'] ?? null;
        if (! is_array($payload)) {
            return 0;
        }
        $items = $payload['sections'][0]['items'] ?? null;

        return is_array($items) ? count($items) : 0;
    }

    private function listingByPath(string $locale, string $path): ?array
    {
        return null;
}

    private function listingByPrefix(string $locale, string $path): ?array
    {
        foreach (config('site.corporate.listings.detail_prefixes.'.$locale, []) as $prefix) {
            $id = $this->idAfterPrefix($path, $prefix);
            if ($id === null) {
                continue;
            }
            return app(ReonixCatalogue::class)->listingDetail($locale, $id);
}

        return null;
    }

    private function listingList(string $locale, string $path, int $pageIndex, array $filters): ?array
    {
        if (! $this->pathMatches($path, config('site.corporate.listings.lists.'.$locale, []))) {
            return null;
        }

        $remote = app(ReonixCatalogue::class)->collection('portfolios');

        return $this->remoteListingList($locale, $path, $pageIndex, $filters, is_array($remote) ? $remote : []);
}

    

    

    

    

    

    private function filterScalar(array $filters, string $key): ?string
    {
        $value = $filters[$key] ?? $filters[str_replace('.', '_', $key)] ?? null;
        if (is_array($value)) {
            $value = $value[0] ?? null;
        }

        return is_scalar($value) ? trim((string) $value) : null;
    }

    /**
     * @return list<string>
     */
    private function filterList(array $filters, string $key): array
    {
        $value = $filters[$key] ?? $filters[str_replace('.', '_', $key)] ?? null;
        if ($value === null || $value === '') {
            return [];
        }
        $items = is_array($value) ? $value : [$value];
        $flat = [];
        foreach ($items as $item) {
            if (! is_scalar($item)) {
                continue;
            }
            foreach (explode(',', (string) $item) as $part) {
                $part = trim($part);
                if ($part !== '') {
                    $flat[] = $part;
                }
            }
        }

        return array_values($flat);
    }

    

    /**
     * @return array<string, mixed>
     */
    private function listingFilterValues(array $filters): array
    {
        $keys = [
            'SortingType',
            'FilterDTO.Keyword',
            'FilterDTO.AdTypeId',
            'FilterDTO.ProcessTypeId',
            'FilterDTO.MinPrice',
            'FilterDTO.MaxPrice',
            'FilterDTO.CurrencyId',
            'FilterDTO.MinCleanArea',
            'FilterDTO.MaxCleanArea',
            'FilterDTO.CountryId',
            'FilterDTO.CityId',
            'FilterDTO.CountyIds',
            'FilterDTO.DistrictIds',
            'FilterDTO.OfficeId',
            'FilterDTO.UserId',
        ];
        $values = [];
        foreach ($keys as $key) {
            if (str_ends_with($key, 'Ids')) {
                $values[$key] = $this->filterList($filters, $key);
            } else {
                $values[$key] = $this->filterScalar($filters, $key) ?? '';
            }
        }
        $values['FilterDTO.Keyword'] = CatalogueListingFilters::keyword($filters);

        return $values;
    }

    /**
     * The controller drops searchText from the filter bag and passes it beside the bag.
     * Copy it back so listing keyword priority can see it.
     *
     * @param  array<string, mixed>  $filters
     * @return array<string, mixed>
     */
    private function withListingSearchText(array $filters, string $searchText): array
    {
        $searchText = trim($searchText);
        if ($searchText === '') {
            return $filters;
        }
        if ((CatalogueListingFilters::scalar($filters, 'SearchText') ?? '') !== ''
            || (CatalogueListingFilters::scalar($filters, 'searchText') ?? '') !== '') {
            return $filters;
        }
        $filters['searchText'] = $searchText;

        return $filters;
    }

    private function listingQueryString(array $filters): string
    {
        $pairs = [];
        foreach ($this->listingFilterValues($filters) as $key => $value) {
            if (is_array($value)) {
                foreach ($value as $item) {
                    if ($item !== '') {
                        $pairs[] = rawurlencode($key).'='.rawurlencode($item);
                    }
                }

                continue;
            }
            if ($value !== '') {
                $pairs[] = rawurlencode($key).'='.rawurlencode((string) $value);
            }
        }

        return $pairs === [] ? '' : '&'.implode('&', $pairs);
    }

    private function officeByPath(string $locale, string $path): ?array
    {
        $prefix = preg_replace('#/\{id\}/\{slug\}$#', '', (string) config('site.corporate.offices.detail.'.$locale, ''));
        $remoteId = $prefix ? $this->idAfterPrefix($path, $prefix) : null;
        if ($remoteId !== null) {
            return app(ReonixCatalogue::class)->officeDetail($locale, $remoteId);
        }

        return null;
}

    private function officeByShortSlug(string $locale, string $path): ?array
    {
        $segments = array_values(array_filter(explode('/', $path), static fn ($part) => $part !== ''));
        if (count($segments) !== 2 || ! in_array($segments[0], ['tr', 'en', 'de'], true)) {
            return null;
        }
        $slug = mb_strtolower($segments[1], 'UTF-8');
        if (! preg_match('/^[a-z0-9][a-z0-9_-]*$/', $slug)) {
            return null;
        }
        if ($this->pathMatches($path, config('site.corporate.offices.lists.'.$locale, []))) {
            return null;
        }

        $rows = app(ReonixCatalogue::class)->collection('offices');
        if (! is_array($rows) || $rows === []) {
            return null;
        }
        $compact = str_replace(['-', '_'], '', $slug);
        $exact = [];
        $loose = [];
        $prefix = [];
        foreach ($rows as $row) {
            if (! is_array($row)) {
                continue;
            }
            $id = (int) ($row['id'] ?? 0);
            if ($id <= 0) {
                continue;
            }
            $candidates = [];
            if (is_string($row['slug'] ?? null) && trim($row['slug']) !== '') {
                $candidates[] = mb_strtolower(trim($row['slug']), 'UTF-8');
            }
            $candidates[] = Str::slug((string) ($row['name'] ?? ''));
            foreach (array_unique(array_filter($candidates)) as $candidate) {
                $candidateCompact = str_replace(['-', '_'], '', $candidate);
                if ($candidate === $slug) {
                    $exact[$id] = true;
                } elseif ($candidateCompact === $compact) {
                    $loose[$id] = true;
                } elseif (strlen($compact) >= 3 && str_starts_with($candidateCompact, $compact)) {
                    $prefix[$id] = true;
                }
            }
        }
        foreach ([$exact, $loose, $prefix] as $matches) {
            $ids = array_keys($matches);
            if (count($ids) === 1) {
                return app(ReonixCatalogue::class)->officeDetail($locale, (int) $ids[0]);
            }
            if (count($ids) > 1) {
                return null;
            }
        }

        return null;
    }

    private function consultantByPath(string $locale, string $path): ?array
    {
        $prefix = preg_replace('#/\{id\}/\{slug\}$#', '', (string) config('site.corporate.consultants.detail.'.$locale, ''));
        $remoteId = $prefix ? $this->idAfterPrefix($path, $prefix) : null;
        if ($remoteId !== null) {
            return app(ReonixCatalogue::class)->consultantDetail($locale, $remoteId);
        }

        return null;
}

    private function officeList(string $locale, string $path, int $pageIndex, array $filters): ?array
    {
        if (! $this->pathMatches($path, config('site.corporate.offices.lists.'.$locale, []))) {
            return null;
        }

        // Office list: SearchText is the office name (live "Ofis Adı"), filtered locally.
        $officeQuery = $this->catalogueSearchQuery($filters);
        unset($officeQuery['ofis']);
        $remote = app(ReonixCatalogue::class)->listed('offices', $officeQuery);
        $remote = is_array($remote) ? $remote : ['rows' => [], 'places' => []];

        return $this->remoteOfficeList($locale, $path, $pageIndex, $filters, $remote['rows'], $remote['places']);
}

    /**
     * @param  list<array<string, mixed>>  $rows
     * @param  array<string, mixed>  $filters
     * @return array<string, mixed>
     */
    private function remoteOfficeList(string $locale, string $path, int $pageIndex, array $filters, array $rows, array $places = []): array
    {
        if (class_exists(\Collator::class)) {
            $collator = new \Collator('tr_TR');
            usort($rows, fn ($a, $b) => $collator->compare((string) ($a['name'] ?? ''), (string) ($b['name'] ?? '')));
        }
        $query = $this->catalogueSearchQuery($filters);
        if ($this->directoryTerm($filters, 'q') === '') {
            unset($query['q']);
        }
        $searchText = TurkishFold::fold($this->directoryTerm($filters, 'SearchText'));
        $country = trim((string) ($this->filterScalar($filters, 'FilterDTO.CountryId') ?? ''));
        $facetPlaces = $places !== [] ? $this->normalisePlaces($places) : $this->placesFromRows($rows);
        $items = [];
        foreach ($rows as $row) {
            if (! $this->catalogueRowMatches($row, $query)) {
                continue;
            }
            if ($searchText !== '' && ! str_contains(TurkishFold::fold((string) ($row['name'] ?? '')), $searchText)) {
                continue;
            }
            if ($country !== '' && OfficeCountries::idForRow($row, fn (array $r) => $this->catalogueLocations($r)) !== $country) {
                continue;
            }
            $items[] = app(ReonixCatalogue::class)->officeCard($row, $locale);
        }
        $payload = $this->emptyOfficeList($locale, $path, $filters);
        $foundTemplate = $this->officeListDefaults($locale)['foundTemplate'];
        $perPage = 18;

        // List chrome comes from the built-in defaults, not the local list page copy.
        $list = null;
        if ($list !== null) {
            $sidebar = $list->sidebar ?? [];
            $payload['heading'] = $list->heading ?: $payload['heading'];
            $payload['breadcrumb'] = $list->breadcrumb ?? $payload['breadcrumb'];
            $payload['meta'] = $list->meta ?? $payload['meta'];
            foreach (['searchHeading', 'searchPlaceholder', 'submitLabel'] as $key) {
                if (($sidebar[$key] ?? '') !== '') {
                    $payload['filter'][$key] = $sidebar[$key];
                }
            }
            if (is_array($sidebar['bindUrls'] ?? null) && $sidebar['bindUrls'] !== []) {
                $payload['filter']['bindUrls'] = $sidebar['bindUrls'];
            }
            $foundTemplate = (string) ($sidebar['foundTemplate'] ?? '{count}');
            $perPage = max(1, (int) $list->per_page);
        }

        $payload = $this->pageRemote($payload, $items, $pageIndex, $perPage, (string) $payload['pagination']['basePath'], (string) $payload['pagination']['searchQuery']);
        $payload['foundLabel'] = str_replace('{count}', (string) $payload['pagination']['total'], $foundTemplate);

        $payload = $this->withResolvedDirectorySearch($payload, $locale, $filters, $facetPlaces);
        $values = $payload['filter']['values'];
        $values['SearchText'] = $this->directoryTerm($filters, 'SearchText');
        $values['FilterDTO.CountryId'] = trim((string) ($this->filterScalar($filters, 'FilterDTO.CountryId') ?? ''));
        if (($values['FilterDTO.CountyId'] ?? '') === '' && ($values['ilce'] ?? '') === '') {
            $values['ilce'] = '';
        }
        $payload['filter']['values'] = $values;
        $payload['filter']['countries'] = OfficeCountries::options($locale);
        $payload['pagination']['searchQuery'] = $this->simpleQueryString([
            'q' => (string) ($values['q'] ?? ''),
            'SearchText' => (string) $values['SearchText'],
            'FilterDTO.CountryId' => (string) $values['FilterDTO.CountryId'],
            'il' => (string) ($values['il'] ?? ''),
            'ilce' => (string) ($values['ilce'] ?? ''),
            'FilterDTO.CityId' => (string) ($values['FilterDTO.CityId'] ?? ''),
            'FilterDTO.CountyId' => (string) ($values['FilterDTO.CountyId'] ?? ''),
        ]);

        return $payload;
    }

    /**
     * @param  list<array<string, mixed>>  $rows
     * @param  array<string, mixed>  $filters
     * @return array<string, mixed>
     */
    private function remoteListingList(string $locale, string $path, int $pageIndex, array $filters, array $rows): array
    {
        $countyIds = $this->filterList($filters, 'FilterDTO.CountyIds');
        $countyLabels = array_values(array_filter($this->countyLabels($countyIds)));
        $sort = $this->filterScalar($filters, 'SortingType');
        $rows = $this->sortCatalogueListings($rows, $sort);
        $items = [];
        foreach ($rows as $row) {
            if (! is_array($row) || ! CatalogueListingFilters::matches($row, $filters, $countyLabels)) {
                continue;
            }
            $items[] = app(ReonixCatalogue::class)->listingCard($row, $locale);
        }
        $payload = $this->emptyListingList($locale, $path, $filters);
        // The reference portfolio filter always shows the multi mahalle select (FilterDTO.DistrictIds).
        $payload['filter']['showDistricts'] = true;
        $payload = $this->pageRemote($payload, $items, $pageIndex, 12, (string) $payload['pagination']['basePath'], (string) $payload['pagination']['searchQuery']);
        $payload['foundLabel'] = str_replace('{count}', (string) $payload['pagination']['total'], $this->listingFoundTemplate($locale));
        $emptyState = $this->listingEmptyState($locale, $filters, (int) $payload['pagination']['total']);
        $payload['emptyLabel'] = $emptyState['emptyLabel'];
        $payload['filteredEmpty'] = $emptyState['filteredEmpty'];
        $payload['clearFiltersLabel'] = $emptyState['clearFiltersLabel'];

        return $payload;
    }

    /**
     * @param  list<array<string, mixed>>  $rows
     * @return list<array<string, mixed>>
     */
    private function sortCatalogueListings(array $rows, ?string $sort): array
    {
        if ($sort === null || $sort === '') {
            return $rows;
        }
        $price = fn (array $row): float => (float) ($row['price'] ?? 0);
        $date = function (array $row): ?int {
            foreach (['published_at', 'created_at', 'updated_at'] as $key) {
                $raw = trim((string) ($row[$key] ?? ''));
                if ($raw === '') {
                    continue;
                }
                $stamp = strtotime($raw);
                if ($stamp !== false) {
                    return $stamp;
                }
            }

            return null;
        };
        $byDate = function (array $left, array $right, bool $ascending) use ($date): int {
            $leftStamp = $date($left);
            $rightStamp = $date($right);
            if ($leftStamp === null && $rightStamp === null) {
                return ((int) ($left['id'] ?? 0)) <=> ((int) ($right['id'] ?? 0));
            }
            if ($leftStamp === null) {
                return 1;
            }
            if ($rightStamp === null) {
                return -1;
            }
            $compared = $ascending ? $leftStamp <=> $rightStamp : $rightStamp <=> $leftStamp;

            return $compared !== 0 ? $compared : (((int) ($left['id'] ?? 0)) <=> ((int) ($right['id'] ?? 0)));
        };
        usort($rows, function (array $left, array $right) use ($sort, $price, $byDate): int {
            return match ($sort) {
                '1' => $price($left) <=> $price($right),
                '2' => $price($right) <=> $price($left),
                '3' => $byDate($left, $right, true),
                '4' => $byDate($left, $right, false),
                default => 0,
            };
        });

        return $rows;
    }

    /**
     * @param  array<string, mixed>  $filters
     * @return array{q?: string, il?: string, ilce?: string}
     */
    private function catalogueSearchQuery(array $filters): array
    {
        $q = $this->directoryTerm($filters, 'q');
        if ($q === '') {
            $q = $this->directoryTerm($filters, 'SearchText');
        }
        $query = [];
        if ($q !== '') {
            $query['q'] = $q;
        }
        $il = $this->directoryTerm($filters, 'il');
        $ilce = $this->directoryTerm($filters, 'ilce');
        if ($il === '') {
            $cityId = trim((string) ($this->filterScalar($filters, 'FilterDTO.CityId') ?? ''));
            $province = $cityId === '' ? null : ProvincePlates::name($cityId);
            if ($province !== null) {
                $il = $province;
            }
        }
        if ($ilce === '') {
            $countyId = trim((string) ($this->filterScalar($filters, 'FilterDTO.CountyId') ?? ''));
            if ($countyId === '') {
                $countyId = $this->filterList($filters, 'FilterDTO.CountyIds')[0] ?? '';
            }
            if ($countyId !== '') {
                $label = $this->countyLabels([$countyId])[$countyId] ?? '';
                if ($label !== '') {
                    $ilce = $label;
                }
            }
        }
        if ($il !== '') {
            $query['il'] = $il;
        }
        if ($ilce !== '') {
            $query['ilce'] = $ilce;
        }
        $ofis = $this->directoryTerm($filters, 'ofis');
        if ($ofis === '') {
            $ofis = mb_substr(trim((string) ($this->filterScalar($filters, 'FilterDTO.OfficeId') ?? '')), 0, 80);
        }
        if ($ofis !== '') {
            $query['ofis'] = $ofis;
        }

        return $query;
    }

    private function directoryTerm(array $filters, string $key): string
    {
        return mb_substr(trim((string) ($this->filterScalar($filters, $key) ?? '')), 0, 80);
    }

    /**
     * @param  array<string, mixed>  $row
     * @param  array{q?: string, il?: string, ilce?: string, ofis?: string}  $query
     */
    private function catalogueRowMatches(array $row, array $query): bool
    {
        $q = TurkishFold::fold((string) ($query['q'] ?? ''));
        $il = TurkishFold::fold((string) ($query['il'] ?? ''));
        $ilce = TurkishFold::fold((string) ($query['ilce'] ?? ''));
        $ofis = trim((string) ($query['ofis'] ?? ''));
        if ($ofis !== '' && ! $this->catalogueOfficeMatches($row, $ofis)) {
            return false;
        }
        if ($q !== '') {
            $parts = [(string) ($row['name'] ?? ''), (string) ($row['office_name'] ?? '')];
            foreach (is_array($row['offices'] ?? null) ? $row['offices'] : [] as $office) {
                if (is_array($office)) {
                    $parts[] = (string) ($office['office_name'] ?? '');
                }
            }
            foreach ($this->catalogueLocations($row) as $place) {
                $parts[] = $place['city'];
                $parts[] = $place['district'];
            }
            if (! str_contains(TurkishFold::fold(implode(' ', $parts)), $q)) {
                return false;
            }
        }
        if ($il === '' && $ilce === '') {
            return true;
        }
        foreach ($this->catalogueLocations($row) as $place) {
            $cityOk = $il === '' || TurkishFold::fold($place['city']) === $il;
            $districtOk = $ilce === '' || TurkishFold::fold($place['district']) === $ilce;
            if ($cityOk && $districtOk) {
                return true;
            }
        }

        return false;
    }

    /** @param  array<string, mixed>  $row */
    private function catalogueOfficeMatches(array $row, string $ofis): bool
    {
        $ofis = trim($ofis);
        $needle = TurkishFold::fold($ofis);
        $needleId = mb_strtolower($ofis, 'UTF-8');
        $ids = [];
        $names = [];
        $officeRow = ConsultantPeople::isOfficeRow($row) || ! array_key_exists('office_id', $row);
        if ($officeRow) {
            $ids[] = (string) ($row['id'] ?? '');
            $ids[] = (string) ($row['office_id'] ?? '');
            $names[] = (string) ($row['name'] ?? '');
        } else {
            $ids[] = (string) ($row['office_id'] ?? '');
            $names[] = (string) ($row['office_name'] ?? '');
            foreach (is_array($row['offices'] ?? null) ? $row['offices'] : [] as $office) {
                if (! is_array($office)) {
                    continue;
                }
                $ids[] = (string) ($office['office_id'] ?? '');
                $names[] = (string) ($office['office_name'] ?? '');
            }
        }
        $ids = array_values(array_filter(array_map(
            fn (string $id): string => mb_strtolower(trim($id), 'UTF-8'),
            $ids,
        ), fn (string $id): bool => $id !== ''));
        if ($needleId !== '' && in_array($needleId, $ids, true)) {
            return true;
        }
        foreach ($names as $name) {
            $name = trim($name);
            if ($name !== '' && (TurkishFold::fold($name) === $needle || Str::slug($name) === Str::slug($ofis))) {
                return true;
            }
        }

        return false;
    }

    /**
     * @param  array<string, mixed>  $row
     * @return list<array{city: string, district: string}>
     */
    private function catalogueLocations(array $row): array
    {
        $locations = [];
        foreach (is_array($row['locations'] ?? null) ? $row['locations'] : [] as $place) {
            if (! is_array($place)) {
                continue;
            }
            $city = trim((string) ($place['city'] ?? ''));
            $district = trim((string) ($place['district'] ?? ''));
            if ($city !== '' || $district !== '') {
                $locations[] = ['city' => $city, 'district' => $district];
            }
        }
        if ($locations === []) {
            $locations[] = $this->cataloguePlace($row);
        }

        return $locations;
    }

    /**
     * @param  array<string, mixed>  $row
     * @return array{city: string, district: string}
     */
    private function cataloguePlace(array $row): array
    {
        $place = CatalogueListingFilters::splitCity($row);
        $city = $place['city'];
        $district = $place['district'];
        if ($city === '' && $district === '') {
            $parts = CatalogueListingFilters::placeParts((string) ($row['address'] ?? ''));
            $city = $parts[0] ?? '';
            $district = $parts[1] ?? '';
        }

        return ['city' => $city, 'district' => $district];
    }

    /**
     * @param  list<array<string, mixed>>  $places
     * @return list<array{city: string, districts: list<string>}>
     */
    private function normalisePlaces(array $places): array
    {
        $out = [];
        foreach ($places as $place) {
            if (! is_array($place)) {
                continue;
            }
            $city = trim((string) ($place['city'] ?? ''));
            if ($city === '') {
                continue;
            }
            $districts = [];
            foreach (is_array($place['districts'] ?? null) ? $place['districts'] : [] as $district) {
                if (is_string($district) && trim($district) !== '') {
                    $districts[] = trim($district);
                }
            }
            $out[] = ['city' => $city, 'districts' => array_values(array_unique($districts))];
        }

        return $out;
    }

    /**
     * @param  list<array<string, mixed>>  $rows
     * @return list<array{city: string, districts: list<string>}>
     */
    private function placesFromRows(array $rows): array
    {
        $grouped = [];
        foreach ($rows as $row) {
            foreach ($this->catalogueLocations($row) as $place) {
                if ($place['city'] === '') {
                    continue;
                }
                $grouped[$place['city']][$place['district']] = $place['district'];
            }
        }
        $places = [];
        foreach ($grouped as $city => $districts) {
            unset($districts['']);
            $names = array_values($districts);
            if (class_exists(\Collator::class)) {
                $collator = new \Collator('tr_TR');
                usort($names, fn ($a, $b) => $collator->compare($a, $b));
            }
            $places[] = ['city' => $city, 'districts' => $names];
        }
        if (class_exists(\Collator::class)) {
            $collator = new \Collator('tr_TR');
            usort($places, fn ($a, $b) => $collator->compare($a['city'], $b['city']));
        }

        return $places;
    }

    /**
     * @param  array<string, mixed>  $payload
     * @param  array<string, mixed>  $filters
     * @param  list<array{city: string, districts: list<string>}>  $places
     * @return array<string, mixed>
     */
    private function withDirectorySearch(array $payload, string $locale, array $filters, array $places): array
    {
        $values = is_array($payload['filter']['values'] ?? null) ? $payload['filter']['values'] : [];
        $q = $this->directoryTerm($filters, 'q');
        if ($q === '') {
            $q = $this->directoryTerm($filters, 'SearchText');
        }
        $values['q'] = $q;
        $values['il'] = $this->directoryTerm($filters, 'il');
        $values['ilce'] = $this->directoryTerm($filters, 'ilce');
        $values['ofis'] = $this->directoryTerm($filters, 'ofis');
        $payload['filter']['values'] = $values;
        $payload['filter']['ui'] = $this->directoryUi($locale);
        $payload['filter']['places'] = $places;
        $payload['emptySearchLabel'] = __('messages.directory.empty_search', [], $locale);
        if (is_array($payload['pagination'] ?? null)) {
            $payload['pagination']['searchQuery'] = $this->simpleQueryString([
                'q' => $q,
                'il' => $values['il'],
                'ilce' => $values['ilce'],
                'ofis' => $values['ofis'],
            ]);
        }

        return $payload;
    }

    /**
     * Remote office and consultant lists accept hero plate/county ids. Explicit il/ilce still win.
     *
     * @param  array<string, mixed>  $payload
     * @param  array<string, mixed>  $filters
     * @param  list<array{city: string, districts: list<string>}>  $places
     * @return array<string, mixed>
     */
    private function withResolvedDirectorySearch(array $payload, string $locale, array $filters, array $places): array
    {
        $payload = $this->withDirectorySearch($payload, $locale, $filters, $places);
        $resolved = $this->catalogueSearchQuery($filters);
        $values = is_array($payload['filter']['values'] ?? null) ? $payload['filter']['values'] : [];
        if (($values['il'] ?? '') === '' && ($resolved['il'] ?? '') !== '') {
            $values['il'] = $resolved['il'];
        }
        if (($values['ilce'] ?? '') === '' && ($resolved['ilce'] ?? '') !== '') {
            $values['ilce'] = $resolved['ilce'];
        }
        $payload['filter']['values'] = $values;
        if (is_array($payload['pagination'] ?? null)) {
            $payload['pagination']['searchQuery'] = $this->simpleQueryString([
                'q' => (string) ($values['q'] ?? ''),
                'il' => (string) ($values['il'] ?? ''),
                'ilce' => (string) ($values['ilce'] ?? ''),
                'ofis' => (string) ($values['ofis'] ?? ''),
            ]);
        }

        return $payload;
    }

    /**
     * @return array<string, string>
     */
    private function directoryUi(string $locale): array
    {
        $label = fn (string $key) => __('messages.directory.'.$key, [], $locale);

        return [
            'searchLabel' => $label('search_label'),
            'placeholder' => $label('placeholder'),
            'filterLabel' => $label('filter'),
            'cityLabel' => $label('city'),
            'districtLabel' => $label('district'),
            'officeLabel' => $label('office'),
            'cityChoose' => $label('city_choose'),
            'districtChoose' => $label('district_choose'),
            'officeChoose' => $label('office_choose'),
            'officeSearch' => $label('office_search'),
            'pageStatus' => $label('page_status'),
            'clearLabel' => $label('clear'),
            'clearSearchLabel' => $label('clear_search'),
            'emptySearchLabel' => $label('empty_search'),
            'loadingLabel' => $label('loading'),
            'closeLabel' => $label('close'),
            'chooseLabel' => $label('choose'),
        ];
    }

    

    /**
     * @param  list<string>  $ids
     * @return array<string, string>
     */
    private function countyLabels(array $ids): array
    {
        if ($ids === []) {
            return [];
        }
        $labels = [];
        $lookup = app(LookupLabel::class);
        foreach ($ids as $id) {
            if (! is_numeric($id)) {
                continue;
            }
            $label = $lookup->find('counties', (int) $id, 'tr');
            if (is_string($label) && $label !== '') {
                $labels[(string) $id] = $label;
            }
        }

        return $labels;
    }

    /**
     * @param  array<string, mixed>  $filters
     * @return array{emptyLabel: string, filteredEmpty: bool, clearFiltersLabel: string}
     */
    private function listingEmptyState(string $locale, array $filters, int $total): array
    {
        $clear = __('messages.listings.clear_filters', [], $locale);
        if ($total === 0 && $this->listingFiltersActive($filters)) {
            return [
                'emptyLabel' => __('messages.listings.empty_filtered', [], $locale),
                'filteredEmpty' => true,
                'clearFiltersLabel' => $clear,
            ];
        }

        return [
            'emptyLabel' => $this->catalogueEmptyLabel('listings', $locale),
            'filteredEmpty' => false,
            'clearFiltersLabel' => $clear,
        ];
    }

    /** @param  array<string, mixed>  $filters */
    private function listingFiltersActive(array $filters): bool
    {
        if (CatalogueListingFilters::keyword($filters) !== '') {
            return true;
        }
        foreach ([
            'FilterDTO.AdTypeId',
            'FilterDTO.ProcessTypeId',
            'FilterDTO.MinPrice',
            'FilterDTO.MaxPrice',
            'FilterDTO.CurrencyId',
            'FilterDTO.MinCleanArea',
            'FilterDTO.MaxCleanArea',
            'FilterDTO.CountryId',
            'FilterDTO.CityId',
            'FilterDTO.OfficeId',
            'FilterDTO.UserId',
        ] as $key) {
            $value = $this->filterScalar($filters, $key);
            if ($value !== null && $value !== '') {
                return true;
            }
        }

        return $this->filterList($filters, 'FilterDTO.CountyIds') !== []
            || $this->filterList($filters, 'FilterDTO.DistrictIds') !== [];
    }

    /**
     * @param  list<array<string, mixed>>  $rows
     * @param  array<string, mixed>  $filters
     * @return array<string, mixed>
     */
    private function remoteConsultantList(string $locale, string $path, int $pageIndex, array $filters, array $rows, array $places = [], array $offices = []): array
    {
        $first = mb_strtolower(trim((string) ($this->filterScalar($filters, 'FilterDTO.Firstname') ?? '')));
        $last = mb_strtolower(trim((string) ($this->filterScalar($filters, 'FilterDTO.Lastname') ?? '')));
        $query = $this->catalogueSearchQuery($filters);
        $facetPlaces = $places !== [] ? $this->normalisePlaces($places) : $this->placesFromRows($rows);
        $rows = $this->turkishSortConsultants($this->dedupeConsultantRows($rows));
        $items = [];
        foreach ($rows as $row) {
            $name = mb_strtolower((string) ($row['name'] ?? ''));
            if ($first !== '' && ! str_contains($name, $first)) {
                continue;
            }
            if ($last !== '' && ! str_contains($name, $last)) {
                continue;
            }
            if (! $this->catalogueRowMatches($row, $query)) {
                continue;
            }
            $items[] = app(ReonixCatalogue::class)->consultantCard($row, $locale);
        }
        $payload = $this->emptyConsultantList($locale, $path, $filters);
        $payload = $this->pageRemote($payload, $items, $pageIndex, 18, (string) $payload['pagination']['basePath'], (string) $payload['pagination']['searchQuery']);

        $payload = $this->withResolvedDirectorySearch($this->withConsultantHeading($payload, $locale), $locale, $filters, $facetPlaces);
        $payload['filter']['offices'] = $this->normaliseOffices($offices);
        $values = $payload['filter']['values'];
        $values['ofis'] = (string) ($values['ofis'] ?? '') !== '' ? $values['ofis'] : trim((string) ($this->filterScalar($filters, 'FilterDTO.OfficeId') ?? ''));
        $payload['filter']['values'] = $values;
        $payload['pagination']['searchQuery'] = $this->simpleQueryString([
            'q' => (string) ($values['q'] ?? ''),
            'FilterDTO.Firstname' => (string) ($values['FilterDTO.Firstname'] ?? ''),
            'FilterDTO.Lastname' => (string) ($values['FilterDTO.Lastname'] ?? ''),
            'il' => (string) ($values['il'] ?? ''),
            'ilce' => (string) ($values['ilce'] ?? ''),
            'ofis' => (string) ($values['ofis'] ?? ''),
            'FilterDTO.CityId' => (string) ($values['FilterDTO.CityId'] ?? ''),
        ]);

        return $payload;
    }

    /**
     * @param  list<array<string, mixed>>  $offices
     * @return list<array{id: string, name: string}>
     */
    private function normaliseOffices(array $offices): array
    {
        $out = [];
        foreach ($offices as $office) {
            if (! is_array($office)) {
                continue;
            }
            $id = trim((string) ($office['id'] ?? ''));
            $name = trim((string) ($office['name'] ?? ''));
            if ($id === '' || $name === '') {
                continue;
            }
            $out[] = ['id' => $id, 'name' => $name];
        }
        if (class_exists(\Collator::class)) {
            $collator = new \Collator('tr_TR');
            usort($out, fn ($a, $b) => $collator->compare($a['name'], $b['name']));
        }

        return $out;
    }

    /**
     * @param  array<string, mixed>  $payload
     * @param  list<array<string, mixed>>  $items
     * @return array<string, mixed>
     */
    /**
     * One card per person. Office rows stay as their own cards and are not merged.
     *
     * @param  list<array<string, mixed>>  $rows
     * @return list<array<string, mixed>>
     */
    private function dedupeConsultantRows(array $rows): array
    {
        $index = [];
        $out = [];
        foreach ($rows as $row) {
            if (! is_array($row)) {
                continue;
            }
            if (ConsultantPeople::isOfficeRow($row)) {
                $out[] = $row;

                continue;
            }
            $key = $this->consultantPersonKey($row);
            if ($key === '' || ! isset($index[$key])) {
                if ($key !== '') {
                    $index[$key] = count($out);
                }
                $out[] = $row;

                continue;
            }
            $out[$index[$key]] = $this->mergeConsultantCard($out[$index[$key]], $row);
        }

        return $out;
    }

    

    /** @param  array<string, mixed>  $row */
    public function countConsultantPeople(array $rows): int
    {
        return ConsultantPeople::count($rows);
    }

    private function consultantPersonKey(array $row): string
    {
        return ConsultantPeople::personKey($row);
    }

    /**
     * @param  array<string, mixed>  $kept
     * @param  array<string, mixed>  $extra
     * @return array<string, mixed>
     */
    private function mergeConsultantCard(array $kept, array $extra): array
    {
        $locations = [];
        foreach (array_merge($this->catalogueLocations($kept), $this->catalogueLocations($extra)) as $place) {
            $locations[$place['city'].'|'.$place['district']] = $place;
        }
        $kept['locations'] = array_values($locations);
        $offices = $this->consultantMemberships($kept);
        foreach ($this->consultantMemberships($extra) as $office) {
            $offices[] = $office;
        }
        $seen = [];
        $unique = [];
        foreach ($offices as $office) {
            $id = (string) ($office['office_id'] ?? '').'|'.(string) ($office['office_name'] ?? '');
            if (isset($seen[$id])) {
                continue;
            }
            $seen[$id] = true;
            $unique[] = $office;
        }
        $kept['offices'] = $unique;
        if (! empty($extra['is_default']) && empty($kept['is_default'])) {
            foreach (['office_id', 'office_name', 'role', 'city', 'district', 'id'] as $field) {
                if (array_key_exists($field, $extra)) {
                    $kept[$field] = $extra[$field];
                }
            }
            $kept['is_default'] = true;
        }
        if (! $this->consultantRowHasRankBadges($kept) && $this->consultantRowHasRankBadges($extra)) {
            foreach (['office_rank_badges', 'officeRankBadges', 'rankBadges', 'rank_badges'] as $key) {
                if (array_key_exists($key, $extra)) {
                    $kept[$key] = $extra[$key];
                }
            }
        }

        return $kept;
    }

    /** @param  array<string, mixed>  $row */
    private function consultantRowHasRankBadges(array $row): bool
    {
        foreach (['office_rank_badges', 'officeRankBadges', 'rankBadges', 'rank_badges'] as $key) {
            $value = $row[$key] ?? null;
            if (is_string($value) && trim($value) !== '') {
                $decoded = json_decode($value, true);
                $value = is_array($decoded) ? $decoded : null;
            }
            if (is_array($value) && $value !== []) {
                return true;
            }
        }

        return false;
    }

    /**
     * @param  array<string, mixed>  $row
     * @return list<array<string, mixed>>
     */
    private function consultantMemberships(array $row): array
    {
        $offices = [];
        foreach (is_array($row['offices'] ?? null) ? $row['offices'] : [] as $office) {
            if (is_array($office)) {
                $offices[] = $office;
            }
        }
        if ($offices === [] && (($row['office_id'] ?? null) !== null || (string) ($row['office_name'] ?? '') !== '')) {
            $offices[] = [
                'office_id' => $row['office_id'] ?? null,
                'office_name' => $row['office_name'] ?? null,
            ];
        }

        return $offices;
    }

    /**
     * People and office cards share one A-Z order (Turkish collation).
     *
     * @param  list<array<string, mixed>>  $rows
     * @return list<array<string, mixed>>
     */
    private function turkishSortConsultants(array $rows): array
    {
        $collator = class_exists(\Collator::class) ? new \Collator('tr_TR') : null;
        $collator?->setStrength(\Collator::SECONDARY);
        $key = fn (array $row) => trim((string) preg_replace('/\s+/u', ' ', (string) ($row['name'] ?? '')));
        $rows = array_values(array_filter($rows, fn ($row) => is_array($row)));
        usort($rows, fn ($a, $b) => $collator ? $collator->compare($key($a), $key($b)) : strcmp(mb_strtolower($key($a)), mb_strtolower($key($b))));

        return $rows;
    }

    private function pageRemote(array $payload, array $items, int $pageIndex, int $perPage, string $basePath, string $searchQuery): array
    {
        $total = count($items);
        $totalPages = max(1, (int) ceil($total / $perPage));
        $pageIndex = min(max(1, $pageIndex), $totalPages);
        $payload['items'] = array_values(array_slice($items, ($pageIndex - 1) * $perPage, $perPage));
        $payload['hasResults'] = $total > 0;
        $payload['foundLabel'] = (string) $total;
        $payload['pagination'] = [
            'pageIndex' => $pageIndex,
            'perPage' => $perPage,
            'total' => $total,
            'totalPages' => $totalPages,
            'basePath' => $basePath,
            'searchQuery' => $searchQuery,
        ];

        return $payload;
    }

    /**
     * A known office list URL stays a page when the catalogue has not been loaded.
     *
     * @param  array<string, mixed>  $filters
     * @return array<string, mixed>
     */
    private function emptyOfficeList(string $locale, string $path, array $filters): array
    {
        $lists = config('site.corporate.offices.lists', []);
        $canonical = is_array($lists[$locale] ?? null) ? ($lists[$locale][0] ?? $path) : $path;
        $defaults = $this->officeListDefaults($locale);
        $heading = $defaults['heading'];
        $keys = ['SearchText', 'q', 'il', 'ilce', 'FilterDTO.CountryId', 'FilterDTO.CityId', 'FilterDTO.CountyId'];
        $values = [];
        foreach ($keys as $key) {
            $values[$key] = $this->filterScalar($filters, $key) ?? '';
        }
        $alternates = [];
        foreach ($lists as $code => $paths) {
            if (is_array($paths) && isset($paths[0]) && is_string($paths[0])) {
                $alternates[$code] = $paths[0];
            }
        }

        return [
            'kind' => 'office-list',
            'heading' => $heading,
            'breadcrumb' => ['heading' => $heading, 'trail' => [
                ['href' => $defaults['homeHref'], 'label' => $defaults['homeLabel']],
                ['href' => null, 'label' => $heading],
            ]],
            'meta' => ['title' => $defaults['title']],
            'filter' => [
                'action' => $canonical,
                'searchHeading' => $defaults['searchHeading'],
                'searchPlaceholder' => $defaults['searchPlaceholder'],
                'submitLabel' => $defaults['submitLabel'],
                'placeholders' => [],
                'bindUrls' => [
                    'countries' => '/'.$locale.'/Lookup/EnteredOfficeCountries',
                    'cities' => '/'.$locale.'/Lookup/EnteredOfficeCitiesByCountryId',
                    'counties' => '/'.$locale.'/Lookup/Counties',
                ],
                'values' => $values,
                'selectedLabels' => $this->selectedFilterLabels($values, $locale),
            ],
            'foundLabel' => '',
            'emptyLabel' => $this->officeEmptyLabel($locale),
            'items' => [],
            'hasResults' => false,
            'pagination' => [
                'pageIndex' => 1,
                'perPage' => 18,
                'total' => 0,
                'totalPages' => 1,
                'basePath' => $canonical,
                'searchQuery' => $this->simpleQueryString($values),
            ],
            'alternates' => $alternates,
        ];
    }

    /**
     * Reference page texts (startkey.com.tr office list) used when the list page is not seeded.
     *
     * @return array{heading: string, title: string, homeHref: string, homeLabel: string, searchHeading: string, searchPlaceholder: string, submitLabel: string, foundTemplate: string}
     */
    private function officeListDefaults(string $locale): array
    {
        return match ($locale) {
            'en' => [
                'heading' => 'Our Offices',
                'title' => SiteDocumentTitle::apply('| Our Offices', 'en'),
                'homeHref' => '/en',
                'homeLabel' => 'Home',
                'searchHeading' => 'Search Office :',
                'searchPlaceholder' => 'Office Name',
                'submitLabel' => 'Search',
                'foundTemplate' => '{count} Office Found',
            ],
            'de' => [
                'heading' => 'Unsere buros',
                'title' => SiteDocumentTitle::apply('| Unsere buros', 'de'),
                'homeHref' => '/de',
                'homeLabel' => 'Startseite',
                'searchHeading' => 'Suchbüro :',
                'searchPlaceholder' => 'Büroname',
                'submitLabel' => 'Suche',
                'foundTemplate' => '{count} Büro gefunden',
            ],
            default => [
                'heading' => 'Ofislerimiz',
                'title' => 'Startkey Türkiye | Ofislerimiz',
                'homeHref' => '/',
                'homeLabel' => 'Anasayfa',
                'searchHeading' => 'Ofis Ara :',
                'searchPlaceholder' => 'Ofis Adı',
                'submitLabel' => 'Ara',
                'foundTemplate' => '{count} Ofis Bulundu',
            ],
        };
    }

    private function officeEmptyLabel(string $locale): string
    {
        return $this->catalogueEmptyLabel('offices', $locale);
    }

    /**
     * @param  array<string, mixed>  $payload
     * @return array<string, mixed>
     */
    private function withConsultantHeading(array $payload, string $locale): array
    {
        $defaults = $this->consultantListDefaults($locale);
        $heading = $defaults['heading'];
        $payload['heading'] = $heading;
        $payload['breadcrumb'] = [
            'heading' => $heading,
            'trail' => [
                ['href' => $defaults['homeHref'], 'label' => $defaults['homeLabel']],
                ['href' => null, 'label' => $heading],
            ],
        ];
        $meta = is_array($payload['meta'] ?? null) ? $payload['meta'] : [];
        $meta['title'] = SiteDocumentTitle::apply($locale === 'tr' ? 'Startkey Türkiye | '.$heading : '| '.$heading, $locale);
        $payload['meta'] = $meta;
        $total = $payload['pagination']['total'] ?? null;
        if ($total !== null) {
            $payload['foundLabel'] = str_replace('{count}', (string) $total, $defaults['foundTemplate']);
        }

        return $payload;
    }

    /**
     * @return array{heading: string, homeHref: string, homeLabel: string, foundTemplate: string}
     */
    private function consultantListDefaults(string $locale): array
    {
        return match ($locale) {
            'en' => [
                'heading' => 'Our Consultants',
                'homeHref' => '/en',
                'homeLabel' => 'Home',
                'foundTemplate' => '{count} Consultant Found',
            ],
            'de' => [
                'heading' => 'Unsere Berater',
                'homeHref' => '/de',
                'homeLabel' => 'Startseite',
                'foundTemplate' => '{count} Berater gefunden',
            ],
            default => [
                'heading' => 'Danışmanlarımız',
                'homeHref' => '/',
                'homeLabel' => 'Anasayfa',
                'foundTemplate' => '{count} Danışman Bulundu',
            ],
        };
    }

    /**
     * @return array{homeHref: string, homeLabel: string}
     */
    private function listingListDefaults(string $locale): array
    {
        return match ($locale) {
            'en' => ['homeHref' => '/en', 'homeLabel' => 'Home'],
            'de' => ['homeHref' => '/de', 'homeLabel' => 'Startseite'],
            default => ['homeHref' => '/', 'homeLabel' => 'Anasayfa'],
        };
    }

    private function listingFoundTemplate(string $locale): string
    {
        return match ($locale) {
            'en' => '{count} Ad Found',
            'de' => '{count} Anzeige gefunden',
            default => '{count} İlan Bulundu',
        };
    }

    /**
     * Visible filter chrome from the reference portfolio list.
     *
     * @return array{labels: array<string, string>, placeholders: array<string, string>, adTypes: list<array{value: string, label: string}>, sortOptions: list<array{value: string, label: string}>, bindUrls: array<string, string>}
     */
    private function listingFilterChrome(string $locale): array
    {
        $labels = match ($locale) {
            'en' => [
                'FilterDTO_AdTypeId' => 'Property Type',
                'FilterDTO_ProcessTypeId' => 'Property Status',
                'FilterDTO_MinPrice' => 'Minimum Price',
                'FilterDTO_MaxPrice' => 'Maximum Price',
                'FilterDTO_CurrencyId' => 'Currency Type',
                'FilterDTO_MinCleanArea' => 'Minimum Gross Area m2',
                'FilterDTO_MaxCleanArea' => 'Maximum Gross Area m2',
                'FilterDTO_CountryId' => 'Country',
                'FilterDTO_CityId' => 'City',
                'FilterDTO_CountyIds' => 'County',
                'FilterDTO_DistrictIds' => 'District',
                'FilterDTO_OfficeId' => 'Office',
                'FilterDTO_UserId' => 'Real Estate Agent',
                'FilterDTO_HousePropertyTypeId' => 'Konut Tipi',
                'FilterDTO_CommercialPropertyTypeId' => 'Ticari Tipi',
                'FilterDTO_LandPropertyTypeId' => 'Arsa Tipi',
            ],
            'de' => [
                'FilterDTO_AdTypeId' => 'Portfolio -Typ',
                'FilterDTO_ProcessTypeId' => 'Portfoliostatus',
                'FilterDTO_MinPrice' => 'Minimaler Preis',
                'FilterDTO_MaxPrice' => 'Maximaler Preis',
                'FilterDTO_CurrencyId' => 'Währungseinheit',
                'FilterDTO_MinCleanArea' => 'Minimales Brutto m2',
                'FilterDTO_MaxCleanArea' => 'Maximales Brutto m2',
                'FilterDTO_CountryId' => 'Land',
                'FilterDTO_CityId' => 'Stadt',
                'FilterDTO_CountyIds' => 'Bezirk',
                'FilterDTO_DistrictIds' => 'Mahalle / Distrikt',
                'FilterDTO_OfficeId' => 'Büro',
                'FilterDTO_UserId' => 'Immobilienmakler',
                'FilterDTO_HousePropertyTypeId' => 'Konut Tipi',
                'FilterDTO_CommercialPropertyTypeId' => 'Ticari Tipi',
                'FilterDTO_LandPropertyTypeId' => 'Arsa Tipi',
            ],
            default => [
                'FilterDTO_AdTypeId' => 'Portföy Tipi',
                'FilterDTO_ProcessTypeId' => 'Portföy Durumu',
                'FilterDTO_MinPrice' => 'Min. Fiyat',
                'FilterDTO_MaxPrice' => 'Max. Fiyat',
                'FilterDTO_CurrencyId' => 'Para Birimi',
                'FilterDTO_MinCleanArea' => 'Min. Brüt m2',
                'FilterDTO_MaxCleanArea' => 'Max. Brüt m2',
                'FilterDTO_CountryId' => 'Ülke',
                'FilterDTO_CityId' => 'İl',
                'FilterDTO_CountyIds' => 'İlçe',
                'FilterDTO_DistrictIds' => 'Mahalle / Semt',
                'FilterDTO_OfficeId' => 'Ofis',
                'FilterDTO_UserId' => 'Gayrimenkul Danışmanı',
                'FilterDTO_HousePropertyTypeId' => 'Konut Tipi',
                'FilterDTO_CommercialPropertyTypeId' => 'Ticari Tipi',
                'FilterDTO_LandPropertyTypeId' => 'Arsa Tipi',
            ],
        };
        $choose = match ($locale) {
            'en' => 'Select property type',
            'de' => 'Portfoliotyp wählen',
            default => 'Portföy tipi seçiniz',
        };
        $sort = match ($locale) {
            'en' => ['Select a sort', 'Descending by price', 'Increased by price', 'Descending by date', 'Increased by date'],
            'de' => ['Sortierung wählen', 'Preis sinkt', 'Preis erhöht', 'Geschichte abnehmend', 'Geschichte zunimmt'],
            default => ['Sıralama seçiniz', 'Fiyat Azalan', 'Fiyat Artan', 'Tarih Azalan', 'Tarih Artan'],
        };

        return [
            'labels' => $labels,
            'placeholders' => match ($locale) {
                'en' => [
                    'keyword' => 'Enter Portfolio Name or ID',
                    'minPrice' => 'Min',
                    'maxPrice' => 'Max',
                    'minArea' => 'Min',
                    'maxArea' => 'Max',
                    'adType' => 'Select property type',
                    'process' => 'Select property status',
                    'currency' => 'Select a currency',
                    'country' => 'Select a country',
                    'city' => 'Select a city',
                    'county' => 'Select a district',
                    'district' => 'Select a neighbourhood',
                    'office' => 'Select an office',
                    'agent' => 'Select a consultant',
                    'sort' => 'Select a sort',
                    'sortLabel' => 'Sort',
                ],
                'de' => [
                    'keyword' => 'Geben Sie den Portfolionamen oder die ID ein',
                    'minPrice' => 'Min',
                    'maxPrice' => 'Max',
                    'minArea' => 'Min',
                    'maxArea' => 'Max',
                    'adType' => 'Portfoliotyp wählen',
                    'process' => 'Portfoliostatus wählen',
                    'currency' => 'Währung wählen',
                    'country' => 'Land wählen',
                    'city' => 'Stadt wählen',
                    'county' => 'Bezirk wählen',
                    'district' => 'Viertel wählen',
                    'office' => 'Büro wählen',
                    'agent' => 'Berater wählen',
                    'sort' => 'Sortierung wählen',
                    'sortLabel' => 'Sortierung',
                ],
                default => [
                    'keyword' => 'Portföy Adı Veya İd Giriniz',
                    'minPrice' => 'Min',
                    'maxPrice' => 'Max',
                    'minArea' => 'Min',
                    'maxArea' => 'Max',
                    'adType' => 'Portföy tipi seçiniz',
                    'process' => 'Portföy durumu seçiniz',
                    'currency' => 'Para birimi seçiniz',
                    'country' => 'Ülke seçiniz',
                    'city' => 'İl seçiniz',
                    'county' => 'İlçe seçiniz',
                    'district' => 'Mahalle seçiniz',
                    'office' => 'Ofis seçiniz',
                    'agent' => 'Danışman seçiniz',
                    'sort' => 'Sıralama seçiniz',
                    'sortLabel' => 'Sıralama',
                ],
            },
            'adTypes' => [
                ['value' => '', 'label' => $choose],
                ['value' => '1', 'label' => 'Arsa'],
                ['value' => '2', 'label' => 'Konut'],
                ['value' => '4', 'label' => 'Ticari'],
                ['value' => '6', 'label' => 'Turistik Tesis'],
            ],
            'sortOptions' => [
                ['value' => '', 'label' => $sort[0]],
                ['value' => '2', 'label' => $sort[1]],
                ['value' => '1', 'label' => $sort[2]],
                ['value' => '4', 'label' => $sort[3]],
                ['value' => '3', 'label' => $sort[4]],
            ],
            'bindUrls' => [
                'processTypes' => '/'.$locale.'/lookup/ProcessTypes',
                'currencies' => '/'.$locale.'/lookup/Currencies',
                'countries' => '/'.$locale.'/lookup/EnteredCountries',
                'cities' => '/'.$locale.'/lookup/EnteredCitiesByCountryId',
                'counties' => '/'.$locale.'/lookup/Counties',
                'districts' => '/'.$locale.'/lookup/Districts',
                'offices' => '/'.$locale.'/Lookup/GetAllOffices',
                'users' => '/'.$locale.'/lookup/Users',
            ],
        ];
    }

    

    private function catalogueEmptyLabel(string $group, string $locale): string
    {
        $key = 'messages.'.$group.'.empty';
        $label = __($key, [], $locale);

        return $label === $key ? 'Henüz eklenmiş kayıt yok.' : $label;
    }

    /**
     * @param  array<string, mixed>  $filters
     * @return array<string, mixed>
     */
    private function emptyListingList(string $locale, string $path, array $filters): array
    {
        $canonical = $this->cataloguePath('listings', $locale, $path);
        $heading = match ($locale) {
            'en' => 'Our Properties',
            'de' => 'Unsere Portfolios',
            default => 'Portföylerimiz',
        };
        $title = SiteDocumentTitle::apply($locale === 'tr' ? 'Startkey Türkiye | '.$heading : '| '.$heading, $locale);
        $chrome = $this->listingFilterChrome($locale);
        $home = $this->listingListDefaults($locale);

        return [
            'kind' => 'listing-list',
            'heading' => $heading,
            'breadcrumb' => [
                'heading' => $heading,
                'trail' => [
                    ['href' => $home['homeHref'], 'label' => $home['homeLabel']],
                    ['href' => null, 'label' => $heading],
                ],
            ],
            'meta' => ['title' => $title],
            'filter' => [
                'action' => $canonical,
                'heading' => match ($locale) {
                    'en' => 'Search portfolio',
                    'de' => 'Portfolio suchen',
                    default => 'Portföy Ara',
                },
                'mobileOpenLabel' => match ($locale) {
                    'en' => 'Open filter',
                    'de' => 'Filter öffnen',
                    default => 'Portföy Filtresini Aç',
                },
                'submitLabel' => match ($locale) {
                    'en' => 'Search',
                    'de' => 'Suchen',
                    default => 'Ara',
                },
                'labels' => $chrome['labels'],
                'placeholders' => $chrome['placeholders'],
                'adTypes' => $chrome['adTypes'],
                'sortOptions' => $chrome['sortOptions'],
                'bindUrls' => $chrome['bindUrls'],
                'values' => $this->listingFilterValues($filters),
                'clearLabel' => __('messages.listings.clear_all', [], $locale),
            ],
            'foundLabel' => '',
            'emptyLabel' => $this->listingEmptyState($locale, $filters, 0)['emptyLabel'],
            'filteredEmpty' => $this->listingEmptyState($locale, $filters, 0)['filteredEmpty'],
            'clearFiltersLabel' => __('messages.listings.clear_filters', [], $locale),
            'items' => [],
            'hasResults' => false,
            'pagination' => [
                'pageIndex' => 1,
                'perPage' => 12,
                'total' => 0,
                'totalPages' => 1,
                'basePath' => $canonical,
                'searchQuery' => $this->listingQueryString($filters),
            ],
            'alternates' => $this->catalogueAlternates('listings'),
        ];
    }

    /**
     * @param  array<string, mixed>  $filters
     * @return array<string, mixed>
     */
    private function emptyConsultantList(string $locale, string $path, array $filters): array
    {
        $canonical = $this->cataloguePath('consultants', $locale, $path);
        $defaults = $this->consultantListDefaults($locale);
        $heading = $defaults['heading'];
        $keys = ['FilterDTO.Firstname', 'FilterDTO.Lastname', 'FilterDTO.OfficeId', 'FilterDTO.CityId', 'q', 'il', 'ilce'];
        $values = [];
        foreach ($keys as $key) {
            $values[$key] = $this->filterScalar($filters, $key) ?? '';
        }

        return [
            'kind' => 'consultant-list',
            'heading' => $heading,
            'breadcrumb' => ['heading' => $heading, 'trail' => []],
            'meta' => ['title' => SiteDocumentTitle::apply($heading, $locale)],
            'filter' => [
                'action' => $canonical,
                'searchHeading' => match ($locale) {
                    'en' => 'Search consultant:',
                    'de' => 'Berater suchen:',
                    default => 'Danışman Ara :',
                },
                'searchPlaceholder' => '',
                'submitLabel' => match ($locale) {
                    'en' => 'Search',
                    'de' => 'Suchen',
                    default => 'Ara',
                },
                'placeholders' => [
                    'firstName' => match ($locale) {
                        'en' => 'First name',
                        'de' => 'Vorname',
                        default => 'Ad',
                    },
                    'lastName' => match ($locale) {
                        'en' => 'Last name',
                        'de' => 'Nachname',
                        default => 'Soyad',
                    },
                ],
                'bindUrls' => [
                    'offices' => '/'.$locale.'/Lookup/GetAllOffices',
                    'cities' => '/'.$locale.'/Lookup/Cities',
                ],
                'values' => $values,
                'selectedLabels' => $this->selectedFilterLabels($values, $locale),
            ],
            'foundLabel' => '',
            'emptyLabel' => $this->catalogueEmptyLabel('consultants', $locale),
            'items' => [],
            'hasResults' => false,
            'pagination' => [
                'pageIndex' => 1,
                'perPage' => 15,
                'total' => 0,
                'totalPages' => 1,
                'basePath' => $canonical,
                'searchQuery' => $this->simpleQueryString($values),
            ],
            'alternates' => $this->catalogueAlternates('consultants'),
        ];
    }

    /**
     * @return array<string, string>
     */
    private function catalogueAlternates(string $section): array
    {
        $lists = config('site.corporate.'.$section.'.lists', []);
        $alternates = [];
        foreach ($lists as $code => $paths) {
            if (is_array($paths) && isset($paths[0]) && is_string($paths[0])) {
                $alternates[$code] = $paths[0];
            }
        }

        return $alternates;
    }

    private function cataloguePath(string $section, string $locale, string $path): string
    {
        $lists = config('site.corporate.'.$section.'.lists', []);
        $paths = $lists[$locale] ?? null;

        return is_array($paths) && isset($paths[0]) && is_string($paths[0]) ? $paths[0] : $path;
    }

    private function consultantList(string $locale, string $path, int $pageIndex, array $filters): ?array
    {
        if (! $this->pathMatches($path, config('site.corporate.consultants.lists.'.$locale, []))) {
            return null;
        }

        $remote = app(ReonixCatalogue::class)->listed('consultants', $this->catalogueSearchQuery($filters));
        $remote = is_array($remote) ? $remote : ['rows' => [], 'places' => [], 'offices' => []];

        return $this->remoteConsultantList($locale, $path, $pageIndex, $filters, $remote['rows'], $remote['places'], $remote['offices'] ?? []);
}

    

    /**
     * Maps selected lookup filter ids (office, city, …) to the visible labels
     * so the dropdown can keep showing "Akın" instead of "18140" after search.
     *
     * @param  array<string, string>  $values
     * @return array<string, string>
     */
    private function selectedFilterLabels(array $values, string $locale): array
    {
        $labels = [];
        foreach ($values as $key => $value) {
            if ($value === '') {
                continue;
            }
            $label = $this->lookupFilterLabel($key, $value, $locale);
            if ($label !== null && $label !== '') {
                $labels[$key] = $label;
            }
        }

        return $labels;
    }

    private function lookupFilterLabel(string $key, string $value, string $locale): ?string
    {
        $groups = match ($key) {
            'FilterDTO.OfficeId' => ['offices'],
            'FilterDTO.CityId' => ['cities', 'office_cities', 'consultant_cities'],
            'FilterDTO.CountryId' => ['office_countries', 'property_countries', 'consultant_countries'],
            'FilterDTO.CountyId' => ['counties'],
            default => [],
        };

        if ($groups !== []) {
            $records = app(ReonixSiteRecords::class);
            $remoteKnown = false;
            foreach ($groups as $group) {
                $remote = $records->lookupLabel($group, $value, $locale);
                if ($remote === null) {
                    continue;
                }
                $remoteKnown = true;
                if ($remote !== '') {
                    return $remote;
                }
            }
        }

        

        // Office names come from the Reonix catalogue, not a local copy.
        if ($key === 'FilterDTO.OfficeId' && app(ReonixCatalogue::class)->configured()) {
            $rows = app(ReonixCatalogue::class)->collection('offices');
            foreach (is_array($rows) ? $rows : [] as $row) {
                if (is_array($row) && (string) ($row['id'] ?? $row['external_id'] ?? '') === (string) $value) {
                    $name = $row['name'] ?? $row['title'] ?? null;

                    return is_string($name) && $name !== '' ? $name : null;
                }
            }

            return null;
        }

        

        return null;
    }

    /**
     * @param  array<string, string>  $values
     */
    private function simpleQueryString(array $values): string
    {
        $pairs = [];
        foreach ($values as $key => $value) {
            if ($value !== '') {
                $pairs[] = rawurlencode($key).'='.rawurlencode($value);
            }
        }

        return $pairs === [] ? '' : '&'.implode('&', $pairs);
    }

    

    

    

    

    

    

    

    private function lastSegment(string $path): string
    {
        $parts = array_values(array_filter(explode('/', $path), static fn ($part) => $part !== ''));

        return (string) ($parts[array_key_last($parts)] ?? '');
    }

    

    

    private function pathMatches(string $path, array $candidates): bool
    {
        return in_array($path, $candidates, true);
    }

    private function idAfterPrefix(string $path, string $prefix): ?int
    {
        $prefix = $this->normalisePath($prefix);
        if ($path === $prefix || ! str_starts_with($path, $prefix.'/')) {
            return null;
        }
        $rest = substr($path, strlen($prefix) + 1);
        if (! preg_match('/^(\d+)(?:\/|$)/', $rest, $match)) {
            return null;
        }

        return (int) $match[1];
    }

    private function normalisePath(string $path): string
    {
        $parsed = parse_url($path, PHP_URL_PATH);
        $path = is_string($parsed) && $parsed !== '' ? $parsed : $path;
        $path = '/'.trim($path, '/');

        return $path === '//' ? '/' : $path;
    }

    private function localeFromPath(string $path): ?string
    {
        if (preg_match('#^/(tr|en|de)(?:/|$)#', $path, $match)) {
            return $match[1];
        }

        return null;
    }

    private function publicImage(mixed $value, string $directory): string
    {
        return MediaPath::absolute(is_string($value) ? $value : '', $directory);
    }

    
}
