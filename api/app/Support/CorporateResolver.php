<?php

namespace App\Support;

use App\Models\CmsConsultant;
use App\Models\CmsConsultantTranslation;
use App\Models\CmsListing;
use App\Models\CmsListingTranslation;
use App\Models\CmsListPage;
use App\Models\CmsOffice;
use App\Models\CmsOfficeTranslation;
use App\Models\CmsPage;
use App\Models\CmsPageTranslation;
use App\Models\CmsPerson;
use App\Models\CmsPersonTranslation;
use App\Models\LookupItem;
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

    private function localCmsPage(string $locale, string $path): ?array
    {
        $translation = CmsPageTranslation::query()
            ->where('url_path', $path)
            ->with('page')
            ->first();

        if ($translation === null) {
            $aliased = $this->cmsPageByAlias($locale, $path);
            $translation = $aliased?->translations()->where('locale', $locale)->first();
        }

        if ($translation === null || ! $translation->page?->published) {
            return null;
        }

        $page = $translation->page;
        $local = $page->translations()->where('locale', $locale)->first() ?? $translation;

        return $this->pagePayload($page->key, [
            'url_path' => $local->url_path,
            'heading' => $local->heading,
            'body_html' => $local->body_html,
            'breadcrumb' => $local->breadcrumb,
            'meta' => $local->meta,
            'payload' => $local->payload,
        ], $this->pageAlternates($page->id));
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

    private function cmsPageByAlias(string $locale, string $path): ?CmsPage
    {
        $key = $this->aliasKey($locale, $path);
        if ($key === null) {
            return null;
        }

        return CmsPage::query()->where('key', $key)->where('published', true)->first();
    }

    private function peopleList(string $locale, string $path): ?array
    {
        if (! $this->pathMatches($path, config('site.corporate.people.lists.'.$locale, []))) {
            return null;
        }

        $list = CmsListPage::query()->where('type', 'people')->where('locale', $locale)->first();
        if ($list === null) {
            return null;
        }

        $people = CmsPerson::query()
            ->published()
            ->with(['translations' => fn ($builder) => $builder->where('locale', $locale)])
            ->orderBy('position')
            ->get()
            ->map(function (CmsPerson $person) {
                $translation = $person->translations->first();

                return [
                    'externalId' => $person->external_id,
                    'urlPath' => $translation?->url_path ?? '',
                    'name' => $translation?->name ?? '',
                    'role' => $translation?->role ?? '',
                    'email' => $person->email,
                    'phoneHref' => $person->phone_href,
                    'phoneLabel' => $translation?->phone_label ?? '',
                    'image' => $this->publicImage($person->image, 'content'),
                    'imageWebp' => $this->publicImage($person->image_webp, 'content'),
                ];
            })
            ->all();

        return [
            'kind' => 'people-list',
            'heading' => $list->heading,
            'breadcrumb' => $list->breadcrumb ?? ['heading' => $list->heading, 'trail' => []],
            'meta' => $list->meta ?? [],
            'people' => $people,
            'alternates' => $this->listAlternates('people'),
        ];
    }

    private function personByPath(string $locale, string $path): ?array
    {
        $translation = CmsPersonTranslation::query()
            ->where('url_path', $path)
            ->with('person')
            ->first();

        if ($translation === null || ! $translation->person?->published) {
            return null;
        }

        return $this->personDetailPayload($translation->person, $locale, $translation);
    }

    private function personByPrefix(string $locale, string $path): ?array
    {
        foreach (config('site.corporate.people.detail_prefixes.'.$locale, []) as $prefix) {
            $id = $this->idAfterPrefix($path, $prefix);
            if ($id === null) {
                continue;
            }
            $person = CmsPerson::query()->published()->where('external_id', $id)->first();
            if ($person === null) {
                continue;
            }

            return $this->personDetailPayload($person, $locale);
        }

        return null;
    }

    private function personDetailPayload(CmsPerson $person, string $locale, ?CmsPersonTranslation $fallback = null): ?array
    {
        $translation = $person->translations()->where('locale', $locale)->first() ?? $fallback;
        if ($translation === null) {
            return null;
        }

        return [
            'kind' => 'people-detail',
            'externalId' => $person->external_id,
            'urlPath' => $translation->url_path,
            'name' => $translation->name,
            'role' => $translation->role,
            'email' => $person->email,
            'emailLabel' => $translation->email_label,
            'phoneHref' => $person->phone_href,
            'phoneLabel' => $translation->phone_label,
            'phoneFieldLabel' => $translation->phone_field_label,
            'bioHeading' => $translation->bio_heading,
            'bioHtml' => $translation->bio_html ?? '',
            'image' => $this->publicImage($person->detail_image !== '' ? $person->detail_image : $person->image, 'content'),
            'imageWebp' => $this->publicImage($person->detail_image_webp !== '' ? $person->detail_image_webp : $person->image_webp, 'content'),
            'social' => $person->social ?? [],
            'breadcrumb' => $translation->breadcrumb ?? ['heading' => $translation->name, 'trail' => []],
            'meta' => $translation->meta ?? [],
            'alternates' => $this->personAlternates($person->id),
        ];
    }

    private function pageAlternates(int $pageId): array
    {
        return CmsPageTranslation::query()
            ->where('cms_page_id', $pageId)
            ->pluck('url_path', 'locale')
            ->all();
    }

    private function personAlternates(int $personId): array
    {
        return CmsPersonTranslation::query()
            ->where('cms_person_id', $personId)
            ->pluck('url_path', 'locale')
            ->all();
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

        $translation = CmsListingTranslation::query()
            ->where('url_path', $path)
            ->with('listing')
            ->first();

        if ($translation === null || ! $translation->listing?->published) {
            return null;
        }

        return $this->listingDetailPayload($translation->listing, $locale, $translation);
    }

    private function listingByPrefix(string $locale, string $path): ?array
    {
        foreach (config('site.corporate.listings.detail_prefixes.'.$locale, []) as $prefix) {
            $id = $this->idAfterPrefix($path, $prefix);
            if ($id === null) {
                continue;
            }
            return app(ReonixCatalogue::class)->listingDetail($locale, $id);
            $listing = CmsListing::query()->published()->where('external_id', $id)->first();
            if ($listing === null) {
                continue;
            }

            return $this->listingDetailPayload($listing, $locale);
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

        $list = CmsListPage::query()->where('type', 'listing')->where('locale', $locale)->first();
        if ($list === null) {
            return $this->emptyListingList($locale, $path, $filters);
        }

        $perPage = max(1, $list->per_page);
        $query = CmsListing::query()
            ->published()
            ->whereHas('translations', fn ($builder) => $builder->where('locale', $locale));

        $this->applyListingFilters($query, $locale, $filters);

        $sort = $this->filterScalar($filters, 'SortingType');
        if ($sort === '1') {
            $query->orderBy('price_amount')->orderBy('list_rank');
        } elseif ($sort === '2') {
            $query->orderByDesc('price_amount')->orderBy('list_rank');
        } elseif ($sort === '3') {
            $query->orderBy('updated_on')->orderBy('list_rank');
        } elseif ($sort === '4') {
            $query->orderByDesc('updated_on')->orderBy('list_rank');
        } else {
            $query->orderBy('list_rank')->orderBy('id');
        }

        $total = (clone $query)->count();
        $totalPages = max(1, (int) ceil(max($total, 1) / $perPage));
        if ($total === 0) {
            $pageIndex = 1;
            $totalPages = 1;
        } else {
            $pageIndex = min($pageIndex, $totalPages);
        }

        $items = [];
        if ($total > 0) {
            $items = $query
                ->with(['translations' => fn ($builder) => $builder->where('locale', $locale)])
                ->skip(($pageIndex - 1) * $perPage)
                ->take($perPage)
                ->get()
                ->map(fn (CmsListing $listing) => $this->listingCardPayload($listing, $locale, $listing->translations->first()))
                ->filter()
                ->values()
                ->all();
        }

        $sidebar = $list->sidebar ?? [];
        $formAction = $sidebar['formAction'] ?? $list->pager_base ?: $list->url_path;
        $queryString = $this->listingQueryString($filters);
        $emptyState = $this->listingEmptyState($locale, $filters, $total);

        $breadcrumb = is_array($list->breadcrumb) ? $list->breadcrumb : ['heading' => $list->heading, 'trail' => []];
        if (! is_array($breadcrumb['trail'] ?? null) || $breadcrumb['trail'] === []) {
            $home = $this->listingListDefaults($locale);
            $heading = (string) ($breadcrumb['heading'] ?? $list->heading);
            $breadcrumb = [
                'heading' => $heading,
                'trail' => [
                    ['href' => $home['homeHref'], 'label' => $home['homeLabel']],
                    ['href' => null, 'label' => $heading],
                ],
            ];
        }

        return [
            'kind' => 'listing-list',
            'heading' => $list->heading,
            'breadcrumb' => $breadcrumb,
            'meta' => $list->meta ?? [],
            'filter' => [
                'action' => $formAction,
                'heading' => $sidebar['filterHeading'] ?? '',
                'mobileOpenLabel' => $sidebar['mobileFilterOpen'] ?? '',
                'submitLabel' => $sidebar['submitLabel'] ?? '',
                'labels' => $sidebar['labels'] ?? [],
                'placeholders' => array_merge($this->listingFilterChrome($locale)['placeholders'], is_array($sidebar['placeholders'] ?? null) ? $sidebar['placeholders'] : []),
                'adTypes' => $this->replaceBareChoose($sidebar['adTypes'] ?? [], $this->listingFilterChrome($locale)['placeholders']['adType']),
                'sortOptions' => $this->replaceBareChoose($sidebar['sortOptions'] ?? [], $this->listingFilterChrome($locale)['placeholders']['sort']),
                'bindUrls' => $sidebar['bindUrls'] ?? [],
                'values' => $this->listingFilterValues($filters),
                'clearLabel' => __('messages.listings.clear_all', [], $locale),
            ],
            'foundLabel' => str_replace('{count}', (string) $total, (string) ($sidebar['foundTemplate'] ?? '{count}')),
            'emptyLabel' => $emptyState['emptyLabel'],
            'filteredEmpty' => $emptyState['filteredEmpty'],
            'clearFiltersLabel' => $emptyState['clearFiltersLabel'],
            'items' => $items,
            'hasResults' => $total > 0,
            'pagination' => [
                'pageIndex' => $pageIndex,
                'perPage' => $perPage,
                'total' => $total,
                'totalPages' => $totalPages,
                'basePath' => $formAction,
                'searchQuery' => $queryString,
            ],
            'alternates' => $this->listAlternates('listing'),
        ];
    }

    private function listingDetailPayload(CmsListing $listing, string $locale, ?CmsListingTranslation $fallback = null): ?array
    {
        $translation = $listing->translations()->where('locale', $locale)->first() ?? $fallback;
        if ($translation === null) {
            return null;
        }

        $detail = $translation->detail ?? [];
        $card = $translation->card ?? [];
        $agent = is_array($detail['agent'] ?? null) ? $detail['agent'] : [];
        $agent['phones'] = is_array($agent['phones'] ?? null) ? $agent['phones'] : [];
        $agent['href'] = $this->resourceUrl('consultants', $locale, $listing->consultant_id, $listing->consultant_slug);
        $agent['officeHref'] = $this->resourceUrl('offices', $locale, $listing->office_id, $listing->office_slug);

        $listPath = config('site.corporate.listings.lists.'.$locale.'.0', '/'.$locale);
        $location = $detail['locationIds'] ?? [];
        $locationLinks = [];
        foreach (['city' => 'CityId', 'county' => 'CountyIds', 'district' => 'DistrictIds'] as $key => $param) {
            $id = $location[$key.'Id'] ?? '';
            $label = $location[$key.'Label'] ?? '';
            if ($id === '' && $label === '') {
                continue;
            }
            $locationLinks[] = [
                'href' => $id !== '' ? $listPath.'?FilterDTO.'.$param.'='.rawurlencode((string) $id) : null,
                'label' => $label,
            ];
        }

        return PublishBadge::scrub([
            'kind' => 'listing-detail',
            'externalId' => $listing->external_id,
            'urlPath' => $translation->url_path,
            'title' => $translation->title,
            'price' => $detail['price'] ?? ($card['price'] ?? ''),
            'gallery' => $detail['gallery'] ?? [],
            'locationLinks' => $locationLinks,
            'specs' => $detail['specs'] ?? [],
            'descriptionHeading' => $detail['descriptionHeading'] ?? '',
            'descriptionHtml' => $detail['descriptionHtml'] ?? '',
            'eids' => $detail['eids'] ?? null,
            'publishBadge' => PublishBadge::label($detail['publish_badge'] ?? ($card['publish_badge'] ?? null)),
            'featureGroups' => $detail['featureGroups'] ?? [],
            'map' => $detail['map'] ?? [],
            'agent' => $agent,
            'form' => $detail['form'] ?? [],
            'relatedHeading' => $detail['relatedHeading'] ?? '',
            'related' => $this->listingRelated($listing, $locale, $detail['relatedIds'] ?? []),
            'breadcrumb' => $translation->breadcrumb ?? ['heading' => $translation->title, 'trail' => []],
            'meta' => $translation->meta ?? [],
            'alternates' => $this->listingAlternates($listing->id),
        ]);
    }

    /**
     * @param  list<int|string>  $relatedIds
     * @return list<array<string, mixed>>
     */
    private function listingRelated(CmsListing $listing, string $locale, array $relatedIds): array
    {
        $ids = [];
        foreach ($relatedIds as $id) {
            $id = (int) $id;
            if ($id > 0) {
                $ids[] = $id;
            }
        }
        $ids = array_values(array_unique($ids));
        if ($ids === []) {
            return [];
        }

        $related = CmsListing::query()
            ->published()
            ->whereIn('external_id', $ids)
            ->with(['translations' => fn ($builder) => $builder->where('locale', $locale)])
            ->get()
            ->keyBy('external_id');

        $cards = [];
        foreach ($ids as $id) {
            $item = $related->get($id);
            if ($item === null) {
                continue;
            }
            $card = $this->listingCardPayload($item, $locale, $item->translations->first(), 'style6');
            if ($card !== null) {
                $cards[] = $card;
            }
        }

        return $cards;
    }

    /**
     * @return array<string, mixed>|null
     */
    private function listingCardPayload(CmsListing $listing, string $locale, ?CmsListingTranslation $translation, string $style = 'style3'): ?array
    {
        if ($translation === null) {
            $translation = $listing->translations()->where('locale', $locale)->first();
        }
        if ($translation === null) {
            return null;
        }

        $card = $translation->card ?? [];

        $payload = [
            'externalId' => $listing->external_id,
            'urlPath' => $card['urlPath'] ?? $translation->url_path,
            'image' => $this->publicImage($card['image'] ?? '', 'property'),
            'imageWebp' => $this->publicImage($card['imageWebp'] ?? '', 'property'),
            'processType' => $card['processType'] ?? '',
            'adSubType' => $card['adSubType'] ?? '',
            'adTypeIcon' => $card['adTypeIcon'] ?? '',
            'adType' => $card['adType'] ?? '',
            'badgeImage' => $card['badgeImage'] ?? '',
            'price' => $card['price'] ?? '',
            'title' => $card['title'] ?? $translation->title,
            'location' => $card['location'] ?? '',
            'updatedLabel' => $card['updatedLabel'] ?? '',
            'features' => $card['features'] ?? [],
            'detailLabel' => $card['detailLabel'] ?? '',
            'style' => $style,
            'publishBadge' => PublishBadge::label($card['publish_badge'] ?? null),
        ];

        return PublishBadge::scrub($payload);
    }

    private function applyListingFilters($query, string $locale, array $filters): void
    {
        $keyword = CatalogueListingFilters::keyword($filters);
        if ($keyword !== '') {
            $like = '%'.$this->escapeLike($keyword).'%';
            $operator = $query->getConnection()->getDriverName() === 'pgsql' ? 'ilike' : 'like';
            $query->where(function ($builder) use ($locale, $like, $operator, $keyword) {
                $builder->whereHas('translations', function ($translation) use ($locale, $like, $operator) {
                    $translation->where('locale', $locale)->where('title', $operator, $like);
                });
                if (ctype_digit($keyword)) {
                    $builder->orWhere('external_id', (int) $keyword);
                }
            });
        }

        $this->whereOptional($query, 'ad_type_id', $this->filterScalar($filters, 'FilterDTO.AdTypeId'));
        $this->whereOptional($query, 'process_type_id', $this->filterScalar($filters, 'FilterDTO.ProcessTypeId'));
        $this->whereOptional($query, 'currency_id', $this->filterScalar($filters, 'FilterDTO.CurrencyId'));
        $this->whereOptional($query, 'country_id', $this->filterScalar($filters, 'FilterDTO.CountryId'));
        $this->whereOptional($query, 'city_id', $this->filterScalar($filters, 'FilterDTO.CityId'));
        $this->whereOptional($query, 'office_id', $this->filterScalar($filters, 'FilterDTO.OfficeId'));
        $this->whereOptional($query, 'consultant_id', $this->filterScalar($filters, 'FilterDTO.UserId'));

        $counties = $this->filterList($filters, 'FilterDTO.CountyIds');
        if ($counties !== []) {
            $query->whereIn('county_id', $counties);
        }
        $districts = $this->filterList($filters, 'FilterDTO.DistrictIds');
        if ($districts !== []) {
            $query->whereIn('district_id', $districts);
        }

        $minPrice = $this->filterNumber($filters, 'FilterDTO.MinPrice');
        if ($minPrice !== null) {
            $query->where('price_amount', '>=', $minPrice);
        }
        $maxPrice = $this->filterNumber($filters, 'FilterDTO.MaxPrice');
        if ($maxPrice !== null) {
            $query->where('price_amount', '<=', $maxPrice);
        }
        $minArea = $this->filterNumber($filters, 'FilterDTO.MinCleanArea');
        if ($minArea !== null) {
            $query->where('clean_area', '>=', $minArea);
        }
        $maxArea = $this->filterNumber($filters, 'FilterDTO.MaxCleanArea');
        if ($maxArea !== null) {
            $query->where('clean_area', '<=', $maxArea);
        }
    }

    private function whereOptional($query, string $column, ?string $value): void
    {
        if ($value !== null && $value !== '') {
            $query->where($column, $value);
        }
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

    private function filterNumber(array $filters, string $key): ?int
    {
        $value = $this->filterScalar($filters, $key);
        if ($value === null || $value === '') {
            return null;
        }
        $digits = preg_replace('/\D+/', '', $value);

        return $digits !== null && $digits !== '' ? (int) $digits : null;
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

        $translation = CmsOfficeTranslation::query()
            ->where(function ($query) use ($path) {
                $query->where('url_path', $path)->orWhere('short_path', $path);
            })
            ->with('office')
            ->first();

        if ($translation === null || ! $translation->office?->published) {
            $prefix = preg_replace('#/\{id\}/\{slug\}$#', '', (string) config('site.corporate.offices.detail.'.$locale, ''));
            $id = $prefix ? $this->idAfterPrefix($path, $prefix) : null;
            if ($id === null) {
                return null;
            }
            $office = CmsOffice::query()->published()->where('external_id', $id)->first();
            if ($office === null) {
                return null;
            }

            return $this->officeDetailPayload($office, $locale);
        }

        return $this->officeDetailPayload($translation->office, $locale, $translation);
    }

    private function officeByShortSlug(string $locale, string $path): ?array
    {
        $slug = $this->lastSegment($path);
        if ($slug === '' || ! preg_match('/^[a-z0-9][a-z0-9_-]*$/i', $slug)) {
            return null;
        }
        if ($this->pathMatches($path, config('site.corporate.offices.lists.'.$locale, []))) {
            return null;
        }

        // Short office slugs were a local copy feature; office pages come from Reonix by id.
        return null;
        $office = CmsOffice::query()->published()->where('short_slug', $slug)->first();
        if ($office === null) {
            return null;
        }

        $expectedTr = '/tr/'.$slug;
        $expectedBare = '/'.$slug;
        $expectedLocale = '/'.$locale.'/'.$slug;
        if (! in_array($path, [$expectedTr, $expectedBare, $expectedLocale, $office->short_slug ? '/'.$office->short_slug : ''], true)) {
            $translation = $office->translations()->where('locale', $locale)->first();
            if ($translation === null || ($translation->short_path !== $path && $translation->url_path !== $path)) {
                return null;
            }
        }

        return $this->officeDetailPayload($office, $locale);
    }

    private function consultantByPath(string $locale, string $path): ?array
    {
        $prefix = preg_replace('#/\{id\}/\{slug\}$#', '', (string) config('site.corporate.consultants.detail.'.$locale, ''));
        $remoteId = $prefix ? $this->idAfterPrefix($path, $prefix) : null;
        if ($remoteId !== null) {
            return app(ReonixCatalogue::class)->consultantDetail($locale, $remoteId);
        }

        return null;

        $translation = CmsConsultantTranslation::query()
            ->where('url_path', $path)
            ->with('consultant')
            ->first();

        if ($translation !== null && $translation->consultant?->published) {
            return $this->consultantDetailPayload($translation->consultant, $locale, $translation);
        }

        $prefix = preg_replace('#/\{id\}/\{slug\}$#', '', (string) config('site.corporate.consultants.detail.'.$locale, ''));
        $id = $prefix ? $this->idAfterPrefix($path, $prefix) : null;
        if ($id === null) {
            return null;
        }
        $consultant = CmsConsultant::query()->published()->where('external_id', $id)->first();
        if ($consultant === null) {
            return null;
        }

        return $this->consultantDetailPayload($consultant, $locale);
    }

    private function officeList(string $locale, string $path, int $pageIndex, array $filters): ?array
    {
        if (! $this->pathMatches($path, config('site.corporate.offices.lists.'.$locale, []))) {
            return null;
        }

        $officeQuery = $this->catalogueSearchQuery($filters);
        unset($officeQuery['ofis']);
        $remote = app(ReonixCatalogue::class)->listed('offices', $officeQuery);
        $remote = is_array($remote) ? $remote : ['rows' => [], 'places' => []];

        return $this->remoteOfficeList($locale, $path, $pageIndex, $filters, $remote['rows'], $remote['places']);

        $list = CmsListPage::query()->where('type', 'office')->where('locale', $locale)->first();
        if ($list === null) {
            return $this->withDirectorySearch($this->emptyOfficeList($locale, $path, $filters), $locale, $filters, []);
        }

        $perPage = max(1, $list->per_page);
        $query = CmsOffice::query()
            ->published()
            ->whereHas('translations', fn ($builder) => $builder->where('locale', $locale));

        $search = $this->directoryTerm($filters, 'q');
        if ($search === '') {
            $search = $this->directoryTerm($filters, 'SearchText');
        }
        if ($search !== '') {
            $like = '%'.$this->escapeLike($search).'%';
            $operator = $query->getConnection()->getDriverName() === 'pgsql' ? 'ilike' : 'like';
            $query->whereHas('translations', function ($translation) use ($locale, $like, $operator) {
                $translation->where('locale', $locale)->where('name', $operator, $like);
            });
        }
        $this->whereOptional($query, 'country_id', $this->filterScalar($filters, 'FilterDTO.CountryId'));
        $this->whereOptional($query, 'city_id', $this->filterScalar($filters, 'FilterDTO.CityId'));
        $this->whereOptional($query, 'county_id', $this->filterScalar($filters, 'FilterDTO.CountyId'));

        $query->orderBy('list_rank')->orderBy('id');

        $payload = $this->pagedCardList(
            $query,
            $list,
            $locale,
            $pageIndex,
            $perPage,
            $filters,
            'office-list',
            'office',
            fn (CmsOffice $office) => $this->officeCardPayload($office, $locale, $office->translations->first()),
            ['SearchText', 'q', 'il', 'ilce', 'FilterDTO.CountryId', 'FilterDTO.CityId', 'FilterDTO.CountyId'],
        );
        $payload['emptyLabel'] = $this->officeEmptyLabel($locale);

        return $this->withDirectorySearch($payload, $locale, $filters, []);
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
        $facetPlaces = $places !== [] ? $this->normalisePlaces($places) : $this->placesFromRows($rows);
        $items = [];
        foreach ($rows as $row) {
            if (! $this->catalogueRowMatches($row, $query)) {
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

        return $this->withResolvedDirectorySearch($payload, $locale, $filters, $facetPlaces);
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
        $payload['filter']['showDistricts'] = CatalogueListingFilters::hasNeighborhood($rows);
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

    /** @param  array<string, mixed>  $row */
    private function catalogueCityMatches(array $row, string $cityId): bool
    {
        return CatalogueListingFilters::cityMatches($row, $cityId);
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

    /**
     * Office rows are left out. Rows that share a person key count once.
     *
     * @param  array<mixed>  $rows
     */
    public function countConsultantPeople(array $rows): int
    {
        return ConsultantPeople::count($rows);
    }

    /** @param  array<string, mixed>  $row */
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

    /**
     * @param  list<array<string, mixed>>|mixed  $options
     * @return list<array<string, mixed>>
     */
    private function replaceBareChoose(mixed $options, string $placeholder): array
    {
        if (! is_array($options)) {
            return [];
        }
        $out = [];
        foreach ($options as $option) {
            if (! is_array($option)) {
                continue;
            }
            $label = (string) ($option['label'] ?? '');
            if (($option['value'] ?? null) === '' && in_array($label, ['Seçiniz', 'Select', 'Wählen'], true)) {
                $option['label'] = $placeholder;
            }
            $out[] = $option;
        }

        return $out;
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

        $list = CmsListPage::query()->where('type', 'consultant')->where('locale', $locale)->first();
        if ($list === null) {
            return $this->withDirectorySearch(
                $this->withConsultantHeading($this->emptyConsultantList($locale, $path, $filters), $locale),
                $locale,
                $filters,
                [],
            );
        }

        $perPage = max(1, $list->per_page);
        $query = CmsConsultant::query()
            ->published()
            ->whereHas('translations', fn ($builder) => $builder->where('locale', $locale));

        $first = trim((string) ($this->filterScalar($filters, 'FilterDTO.Firstname') ?? ''));
        $last = trim((string) ($this->filterScalar($filters, 'FilterDTO.Lastname') ?? ''));
        $operator = $query->getConnection()->getDriverName() === 'pgsql' ? 'ilike' : 'like';
        if ($first !== '') {
            $like = $this->escapeLike($first).'%';
            $query->where(function ($builder) use ($like, $operator, $locale) {
                $builder->where('first_name', $operator, $like)
                    ->orWhereHas('translations', function ($translation) use ($locale, $like, $operator) {
                        $translation->where('locale', $locale)->where('name', $operator, $like);
                    });
            });
        }
        if ($last !== '') {
            $like = $this->escapeLike($last).'%';
            $query->where(function ($builder) use ($like, $operator, $locale) {
                $builder->where('last_name', $operator, $like)
                    ->orWhereHas('translations', function ($translation) use ($locale, $like, $operator) {
                        $translation->where('locale', $locale)->where('name', $operator, '%'.$like);
                    });
            });
        }
        $q = $this->directoryTerm($filters, 'q');
        if ($q !== '') {
            $like = '%'.$this->escapeLike($q).'%';
            $query->where(function ($builder) use ($like, $operator, $locale) {
                $builder->where('first_name', $operator, $like)
                    ->orWhere('last_name', $operator, $like)
                    ->orWhereHas('translations', function ($translation) use ($locale, $like, $operator) {
                        $translation->where('locale', $locale)->where('name', $operator, $like);
                    });
            });
        }
        $this->whereOptional($query, 'office_id', $this->filterScalar($filters, 'FilterDTO.OfficeId'));
        $this->whereOptional($query, 'city_id', $this->filterScalar($filters, 'FilterDTO.CityId'));

        $query->orderBy('list_rank')->orderBy('id');

        $payload = $this->pagedCardList(
            $query,
            $list,
            $locale,
            $pageIndex,
            $perPage,
            $filters,
            'consultant-list',
            'consultant',
            fn (CmsConsultant $consultant) => $this->consultantCardPayload($consultant, $locale, $consultant->translations->first()),
            ['FilterDTO.Firstname', 'FilterDTO.Lastname', 'FilterDTO.OfficeId', 'FilterDTO.CityId', 'q', 'il', 'ilce'],
        );
        $payload['emptyLabel'] = $this->catalogueEmptyLabel('consultants', $locale);

        return $this->withDirectorySearch($this->withConsultantHeading($payload, $locale), $locale, $filters, []);
    }

    /**
     * @param  callable(mixed): (?array<string, mixed>)  $card
     * @param  list<string>  $filterKeys
     * @return array<string, mixed>
     */
    private function pagedCardList($query, CmsListPage $list, string $locale, int $pageIndex, int $perPage, array $filters, string $kind, string $alternateType, callable $card, array $filterKeys): array
    {
        $total = (clone $query)->count();
        $totalPages = max(1, (int) ceil(max($total, 1) / $perPage));
        if ($total === 0) {
            $pageIndex = 1;
            $totalPages = 1;
        } else {
            $pageIndex = min($pageIndex, $totalPages);
        }

        $items = [];
        if ($total > 0) {
            $items = $query
                ->with(['translations' => fn ($builder) => $builder->where('locale', $locale)])
                ->skip(($pageIndex - 1) * $perPage)
                ->take($perPage)
                ->get()
                ->map($card)
                ->filter()
                ->values()
                ->all();
        }

        $sidebar = $list->sidebar ?? [];
        $formAction = $sidebar['formAction'] ?? $list->url_path;
        $values = [];
        foreach ($filterKeys as $key) {
            $values[$key] = $this->filterScalar($filters, $key) ?? '';
        }
        $queryString = $this->simpleQueryString($values);

        return [
            'kind' => $kind,
            'heading' => $list->heading,
            'breadcrumb' => $list->breadcrumb ?? ['heading' => $list->heading, 'trail' => []],
            'meta' => $list->meta ?? [],
            'filter' => [
                'action' => $formAction,
                'searchHeading' => $sidebar['searchHeading'] ?? '',
                'searchPlaceholder' => $sidebar['searchPlaceholder'] ?? '',
                'submitLabel' => $sidebar['submitLabel'] ?? '',
                'placeholders' => $sidebar['placeholders'] ?? [],
                'bindUrls' => $sidebar['bindUrls'] ?? [],
                'values' => $values,
                'selectedLabels' => $this->selectedFilterLabels($values, $locale),
            ],
            'foundLabel' => str_replace('{count}', (string) $total, (string) ($sidebar['foundTemplate'] ?? '{count}')),
            'items' => $items,
            'hasResults' => $total > 0,
            'pagination' => [
                'pageIndex' => $pageIndex,
                'perPage' => $perPage,
                'total' => $total,
                'totalPages' => $totalPages,
                'basePath' => $list->pager_base ?: $formAction,
                'searchQuery' => $queryString,
            ],
            'alternates' => $this->listAlternates($alternateType),
        ];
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

        if (false && $groups !== [] && ! ($remoteKnown ?? false)) {
            $item = LookupItem::query()
                ->whereIn('group', $groups)
                ->where('external_id', $value)
                ->with(['translations' => fn ($builder) => $builder->where('locale', $locale)])
                ->first();
            $label = $item?->translations->first()?->label;
            if (is_string($label) && $label !== '') {
                return $label;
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

        if (false && $key === 'FilterDTO.OfficeId') {
            $office = CmsOffice::query()->where('external_id', $value)->first();

            return $office?->translations()->where('locale', $locale)->value('name');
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

    private function officeDetailPayload(CmsOffice $office, string $locale, ?CmsOfficeTranslation $fallback = null): ?array
    {
        $translation = $office->translations()->where('locale', $locale)->first() ?? $fallback;
        if ($translation === null) {
            return null;
        }

        $detail = $translation->detail ?? [];
        $card = $translation->card ?? [];
        $listPath = config('site.corporate.listings.lists.'.$locale.'.0', '/'.$locale);

        $groups = [];
        foreach ($detail['teamGroups'] ?? [] as $group) {
            $members = [];
            foreach ($group['consultantIds'] ?? [] as $consultantId) {
                $consultant = CmsConsultant::query()->published()->where('external_id', (int) $consultantId)->first();
                if ($consultant === null) {
                    continue;
                }
                $member = $this->consultantCardPayload($consultant, $locale);
                if ($member !== null) {
                    $members[] = $member;
                }
            }
            $groups[] = [
                'heading' => $group['heading'] ?? '',
                'members' => $members,
            ];
        }

        $canonical = $this->resourceUrl('offices', $locale, (string) $office->external_id, $office->short_slug);

        return [
            'kind' => 'office-detail',
            'externalId' => $office->external_id,
            'urlPath' => $translation->url_path !== '' ? $translation->url_path : $canonical,
            'shortPath' => $translation->short_path,
            'name' => $translation->name,
            'image' => $this->publicImage($detail['image'] ?? ($card['image'] ?? ''), 'officelogo'),
            'imageWebp' => $this->publicImage($detail['imageWebp'] ?? ($card['imageWebp'] ?? ''), 'officelogo'),
            'phoneHref' => $detail['phoneHref'] ?? ($card['phoneHref'] ?? ''),
            'phoneLabel' => $detail['phoneLabel'] ?? ($card['phoneLabel'] ?? ''),
            'email' => $detail['email'] ?? ($card['email'] ?? ''),
            'address' => $detail['address'] ?? '',
            'instagram' => $detail['instagram'] ?? ($card['instagram'] ?? ''),
            'social' => $detail['social'] ?? [],
            'portfoliosHref' => $listPath.'?FilterDTO.OfficeId='.$office->external_id,
            'portfoliosLabel' => $detail['portfoliosLabel'] ?? '',
            'tabs' => $detail['tabs'] ?? [],
            'teamGroups' => $groups,
            'listings' => $this->listingCardsByIds($detail['listingIds'] ?? [], $locale),
            // Office pins come only from Reonix coordinates; seeded pages carry no map.
            'pin' => null,
            'map' => [],
            'breadcrumb' => $translation->breadcrumb ?? ['heading' => $translation->name, 'trail' => []],
            'meta' => $translation->meta ?? [],
            'alternates' => $this->officeAlternates($office->id),
        ];
    }

    private function consultantDetailPayload(CmsConsultant $consultant, string $locale, ?CmsConsultantTranslation $fallback = null): ?array
    {
        $translation = $consultant->translations()->where('locale', $locale)->first() ?? $fallback;
        if ($translation === null) {
            return null;
        }

        $detail = $translation->detail ?? [];
        $card = $translation->card ?? [];
        $listPath = config('site.corporate.listings.lists.'.$locale.'.0', '/'.$locale);
        $officeHref = $detail['officeHref'] ?? '';
        if ($officeHref === '' && $consultant->office_id) {
            $office = CmsOffice::query()->published()->where('external_id', (int) $consultant->office_id)->first();
            $officeHref = $office ? $this->resourceUrl('offices', $locale, (string) $office->external_id, $office->short_slug) : '';
        }

        $labels = [
            'tr' => ['email' => 'Email:', 'phone' => 'Telefon:', 'office' => 'Startkey:'],
            'en' => ['email' => 'Email:', 'phone' => 'Phone:', 'office' => 'Startkey:'],
            'de' => ['email' => 'Email:', 'phone' => 'Telefon:', 'office' => 'Startkey:'],
        ];

        return [
            'kind' => 'consultant-detail',
            'externalId' => $consultant->external_id,
            'urlPath' => $translation->url_path,
            'name' => $translation->name,
            'role' => $translation->role,
            'image' => $this->publicImage($detail['image'] ?? ($card['image'] ?? ''), 'user'),
            'imageWebp' => $this->publicImage($detail['imageWebp'] ?? ($card['imageWebp'] ?? ''), 'user'),
            'email' => $detail['email'] ?? ($card['email'] ?? ''),
            'phoneHref' => $detail['phoneHref'] ?? ($card['phoneHref'] ?? ''),
            'phoneLabel' => $detail['phoneLabel'] ?? ($card['phoneLabel'] ?? ''),
            'officeHref' => $officeHref,
            'officeName' => $detail['officeName'] ?? '',
            'contactLabels' => $labels[$locale] ?? $labels['tr'],
            'tabs' => $detail['tabs'] ?? [],
            'bioHtml' => $detail['bioHtml'] ?? '',
            'listings' => $this->listingCardsByIds($detail['listingIds'] ?? [], $locale),
            'allListingsHref' => $listPath.'?FilterDTO.OfficeId='.rawurlencode((string) ($consultant->office_id ?? '')).'&FilterDTO.UserId='.$consultant->external_id,
            'allListingsLabel' => $detail['allListingsLabel'] ?? '',
            'commentHeading' => $detail['commentHeading'] ?? '',
            'form' => $detail['form'] ?? ['placeholders' => [], 'submitLabel' => '', 'captchaError' => ''],
            'ratingLabel' => 'Yıldız',
            'breadcrumb' => $translation->breadcrumb ?? ['heading' => $translation->name, 'trail' => []],
            'meta' => $translation->meta ?? [],
            'alternates' => $this->consultantAlternates($consultant->id),
        ];
    }

    /**
     * @return array<string, mixed>|null
     */
    private function officeCardPayload(CmsOffice $office, string $locale, ?CmsOfficeTranslation $translation = null): ?array
    {
        $translation ??= $office->translations()->where('locale', $locale)->first();
        if ($translation === null) {
            return null;
        }
        $card = $translation->card ?? [];
        $detail = $translation->detail ?? [];
        $shortPath = $translation->short_path !== '' ? $translation->short_path : ($locale === 'tr' ? '/'.$office->short_slug : '/'.$locale.'/'.$office->short_slug);

        return [
            'externalId' => $office->external_id,
            'urlPath' => $card['urlPath'] ?? $shortPath,
            'name' => $card['name'] ?? $translation->name,
            'image' => $this->publicImage($card['image'] ?? ($detail['image'] ?? ''), 'officelogo'),
            'imageWebp' => $this->publicImage($card['imageWebp'] ?? ($detail['imageWebp'] ?? ''), 'officelogo'),
            'phoneHref' => $card['phoneHref'] ?? ($detail['phoneHref'] ?? ''),
            'phoneLabel' => $card['phoneLabel'] ?? ($detail['phoneLabel'] ?? ''),
            'email' => $card['email'] ?? ($detail['email'] ?? ''),
            'location' => $card['location'] ?? ($office->city_label !== '' && $office->county_label !== '' ? $office->city_label.' / '.$office->county_label : $office->city_label),
            'instagram' => $card['instagram'] ?? ($detail['instagram'] ?? ''),
            'variant' => 'office',
        ];
    }

    /**
     * @return array<string, mixed>|null
     */
    private function consultantCardPayload(CmsConsultant $consultant, string $locale, ?CmsConsultantTranslation $translation = null): ?array
    {
        $translation ??= $consultant->translations()->where('locale', $locale)->first();
        if ($translation === null) {
            return null;
        }
        $card = $translation->card ?? [];
        $href = $card['urlPath'] ?? $translation->url_path;
        if ($href === '') {
            $href = $this->resourceUrl('consultants', $locale, (string) $consultant->external_id, $consultant->slug);
        }

        return [
            'externalId' => $consultant->external_id,
            'urlPath' => $href,
            'name' => $card['name'] ?? $translation->name,
            'role' => $card['role'] ?? $translation->role,
            'image' => $this->publicImage($card['image'] ?? '', 'user'),
            'imageWebp' => $this->publicImage($card['imageWebp'] ?? '', 'user'),
            'phoneHref' => $card['phoneHref'] ?? '',
            'phoneLabel' => $card['phoneLabel'] ?? '',
            'email' => $card['email'] ?? '',
            'variant' => 'consultant',
        ];
    }

    /**
     * @param  list<int|string>  $ids
     * @return list<array<string, mixed>>
     */
    private function listingCardsByIds(array $ids, string $locale): array
    {
        $clean = [];
        foreach ($ids as $id) {
            $id = (int) $id;
            if ($id > 0) {
                $clean[] = $id;
            }
        }
        $clean = array_values(array_unique($clean));
        if ($clean === []) {
            return [];
        }

        $listings = CmsListing::query()
            ->published()
            ->whereIn('external_id', $clean)
            ->with(['translations' => fn ($builder) => $builder->where('locale', $locale)])
            ->get()
            ->keyBy('external_id');

        $cards = [];
        foreach ($clean as $id) {
            $listing = $listings->get($id);
            if ($listing === null) {
                continue;
            }
            $card = $this->listingCardPayload($listing, $locale, $listing->translations->first(), 'style6');
            if ($card !== null) {
                $cards[] = $card;
            }
        }

        return $cards;
    }

    private function officeAlternates(int $officeId): array
    {
        $paths = CmsOfficeTranslation::query()
            ->where('cms_office_id', $officeId)
            ->get()
            ->mapWithKeys(function (CmsOfficeTranslation $translation) {
                $path = $translation->short_path !== '' ? $translation->short_path : $translation->url_path;

                return [$translation->locale => $path];
            })
            ->all();

        return $paths;
    }

    private function consultantAlternates(int $consultantId): array
    {
        return CmsConsultantTranslation::query()
            ->where('cms_consultant_id', $consultantId)
            ->pluck('url_path', 'locale')
            ->all();
    }

    private function lastSegment(string $path): string
    {
        $parts = array_values(array_filter(explode('/', $path), static fn ($part) => $part !== ''));

        return (string) ($parts[array_key_last($parts)] ?? '');
    }

    private function resourceUrl(string $kind, string $locale, ?string $id, string $slug): string
    {
        $template = config('site.corporate.'.$kind.'.detail.'.$locale);
        if (! is_string($template) || $id === null || $id === '') {
            return config('site.corporate.'.$kind.'.lists.'.$locale.'.0', '/'.$locale);
        }

        return str_replace(['{id}', '{slug}'], [$id, $slug !== '' ? $slug : $id], $template);
    }

    private function listingAlternates(int $listingId): array
    {
        return CmsListingTranslation::query()
            ->where('cms_listing_id', $listingId)
            ->pluck('url_path', 'locale')
            ->all();
    }

    private function listAlternates(string $type): array
    {
        return CmsListPage::query()
            ->where('type', $type)
            ->pluck('url_path', 'locale')
            ->all();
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

    private function escapeLike(string $value): string
    {
        return str_replace(['\\', '%', '_'], ['\\\\', '\%', '\_'], $value);
    }
}
