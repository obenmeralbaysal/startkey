<?php

namespace App\Services;

use App\Support\CatalogueListingFilters;
use App\Support\ConsultantPeople;
use App\Support\MediaPath;
use App\Support\TurkishFold;

use App\Support\PublishBadge;
use App\Support\WatermarkFlags;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Str;

class ReonixCatalogue
{
    public function __construct(private readonly ReonixClient $reonix) {}

    public function configured(): bool
    {
        return (string) config('reonix.base_url') !== '' && (string) config('reonix.portal_key') !== '';
    }

    /** @var array<string, list<array<string, mixed>>|null> Unfiltered lists already fetched in this request. */
    private array $collections = [];

    /** @return list<array<string, mixed>>|null */
    public function collection(string $kind): ?array
    {
        // One homepage request asks for the same list several times (featured,
        // counters, map pins and their consultant counts); fetch each once.
        if (array_key_exists($kind, $this->collections)) {
            return $this->collections[$kind];
        }
        $listed = $this->listed($kind);

        return $this->collections[$kind] = $listed === null ? null : $listed['rows'];
    }

    /**
     * Catalogue list plus city/district facets. `q`, `il`, and `ilce` are forwarded
     * so Reonix can filter; an empty query keeps the previous unfiltered URL.
     *
     * @param  array<string, string>  $query
     * @return array{rows: list<array<string, mixed>>, places: list<array{city: string, districts: list<string>}>, offices: list<array{id: string, name: string}>}|null
     */
    public function listed(string $kind, array $query = []): ?array
    {
        if (! $this->configured()) {
            return null;
        }

        $params = [];
        foreach (['q', 'il', 'ilce', 'ofis'] as $key) {
            $value = mb_substr(trim((string) ($query[$key] ?? '')), 0, 80);
            if ($value !== '') {
                $params[$key] = $value;
            }
        }

        try {
            $body = $this->reonix->get('catalogue/'.$kind, $params);
        } catch (ReonixException $e) {
            Log::warning('Portal catalogue list failed.', ['kind' => $kind, 'status' => $e->status]);

            return ['rows' => [], 'places' => [], 'offices' => []];
        }

        $rows = $body['data'] ?? [];
        $offices = [];
        foreach (is_array($body['offices'] ?? null) ? $body['offices'] : [] as $office) {
            if (! is_array($office)) {
                continue;
            }
            $id = trim((string) ($office['id'] ?? ''));
            $name = trim((string) ($office['name'] ?? ''));
            if ($id !== '' && $name !== '') {
                $offices[] = ['id' => $id, 'name' => $name];
            }
        }
        $places = [];
        foreach (is_array($body['places'] ?? null) ? $body['places'] : [] as $place) {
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
            $places[] = ['city' => $city, 'districts' => array_values(array_unique($districts))];
        }

        $rows = is_array($rows) ? array_values(array_filter($rows, 'is_array')) : [];
        if ($kind === 'consultants') {
            // Office profiles can be mixed into the consultant catalogue. This
            // directory shows people only. Place facets and the office filter stay.
            $rows = array_values(array_filter(
                $rows,
                fn (array $row): bool => ! ConsultantPeople::isOfficeRow($row),
            ));
        }

        return [
            'rows' => $rows,
            'places' => $places,
            'offices' => $offices,
        ];
    }

    /** @return array<string, mixed>|null */
    /** @return list<array{network: string, href: string}> */
    public function socialLinks(array $office): array
    {
        $out = [];
        foreach (is_array($office['social'] ?? null) ? $office['social'] : [] as $link) {
            $href = is_array($link) ? (string) ($link['href'] ?? '') : '';
            $network = is_array($link) ? strtolower((string) ($link['network'] ?? '')) : '';
            if ($network !== '' && preg_match('#^https?://#i', $href)) {
                $out[] = ['network' => $network, 'href' => $href];
            }
        }

        return $out;
    }

    private function instagram(array $office): string
    {
        foreach ($this->socialLinks($office) as $link) {
            if ($link['network'] === 'instagram') {
                return $link['href'];
            }
        }

        return '';
    }

    public function officeDetail(string $locale, int $id): ?array
    {
        $body = $this->one('catalogue/offices/'.$id);
        if ($body === null) {
            return null;
        }
        $office = is_array($body['office'] ?? null) ? $body['office'] : null;
        if ($office === null) {
            return null;
        }

        $consultants = is_array($body['consultants'] ?? null) ? $body['consultants'] : [];
        $portfolios = is_array($body['portfolios'] ?? null) ? $body['portfolios'] : [];
        $office = $this->mergeRankBadgeSources($office, $body);
        $card = $this->officeCard($office, $locale);
        $owners = $this->officeOwners($office, $consultants, $locale);
        $name = $card['name'];
        $address = (string) ($office['address'] ?? '');
        [$latitude, $longitude] = $this->coordinatePair($office['latitude'] ?? null, $office['longitude'] ?? null);
        $pin = ($latitude !== null && $longitude !== null) ? [
            'id' => (int) $office['id'],
            'name' => $name,
            'urlPath' => $card['urlPath'],
            'latitude' => $latitude,
            'longitude' => $longitude,
        ] : null;
        $mapQuery = $pin === null ? '' : $latitude.','.$longitude;

        return [
            'kind' => 'office-detail',
            'externalId' => (int) $office['id'],
            'urlPath' => $card['urlPath'],
            'shortPath' => $card['urlPath'],
            'name' => $name,
            'image' => $card['image'],
            'imageWebp' => '',
            'phoneHref' => $card['phoneHref'],
            'phoneLabel' => $card['phoneLabel'],
            'email' => $card['email'],
            'address' => $address,
            'instagram' => $this->instagram($office),
            'social' => $this->socialLinks($office),
            'portfoliosHref' => $this->listPath('listings', $locale).'?FilterDTO.OfficeId='.(int) $office['id'],
            'portfoliosLabel' => $name.' '.match ($locale) {
                'en' => 'All Portfolios',
                'de' => 'Alle Portfolios',
                default => 'Tüm Portföyleri',
            },
            'tabs' => [
                ['id' => 'tab_1', 'label' => match ($locale) {
                    'en' => 'Our team',
                    'de' => 'Unser Team',
                    default => 'Ekibimiz',
                }],
                ['id' => 'tab_2', 'label' => match ($locale) {
                    'en' => 'Portfolios of the Office',
                    'de' => 'Portfolios des Amtes',
                    default => 'Ofisin Portföyleri',
                }],
                ['id' => 'tab_3', 'label' => match ($locale) {
                    'en' => 'Location',
                    'de' => 'Ort',
                    default => 'Konum',
                }],
            ],
            'owners' => $owners,
            'owner' => $owners[0] ?? null,
            'teamGroups' => $this->teamGroups($consultants, $locale),
            'listings' => array_values(array_map(fn ($row) => $this->listingCard($row, $locale), array_filter($portfolios, 'is_array'))),
            'emptyListingsLabel' => $this->emptyListingsLabel($locale),
            'seeAllHref' => $this->listPath('listings', $locale),
            'seeAllLabel' => $this->seeAllLabel($locale),
            'pin' => $pin,
            'map' => $mapQuery === '' ? [] : [
                'query' => $mapQuery,
                'directionsLabel' => match ($locale) {
                    'en' => 'Directions',
                    'de' => 'Wegbeschreibung',
                    default => 'Yol Tarifi',
                },
                'streetViewLabel' => match ($locale) {
                    'en' => 'Street View',
                    'de' => 'Straßenansicht',
                    default => 'Sokak Görünümü',
                },
            ],
            'breadcrumb' => [
                'heading' => $name,
                'trail' => [
                    ['href' => $this->homePath($locale), 'label' => $this->homeLabel($locale)],
                    ['href' => $this->listPath('offices', $locale), 'label' => $this->officeListLabel($locale)],
                    ['href' => null, 'label' => $name],
                ],
            ],
            'meta' => ['title' => 'Startkey Türkiye | '.$name],
            'alternates' => $this->alternates('offices', (int) $office['id'], (string) $office['name']),
            'rankBadges' => $card['rankBadges'],
        ];
    }

    /** @return array<string, mixed>|null */
    public function consultantDetail(string $locale, int $id): ?array
    {
        $body = $this->one('catalogue/consultants/'.$id);
        if ($body === null || ! is_array($body['consultant'] ?? null)) {
            return null;
        }
        $row = $body['consultant'];
        $card = $this->consultantCard($row, $locale);
        $officeId = (int) ($row['office_id'] ?? 0);
        $name = $card['name'];
        $portfolios = is_array($body['portfolios'] ?? null) ? $body['portfolios'] : [];
        $listPath = $this->listPath('listings', $locale);

        return [
            'kind' => 'consultant-detail',
            'externalId' => (int) $row['id'],
            'urlPath' => $card['urlPath'],
            'name' => $name,
            'role' => $card['role'],
            'title' => $card['title'] ?? $card['role'],
            'image' => $card['image'],
            'imageWebp' => '',
            'email' => $card['email'],
            'phoneHref' => $card['phoneHref'],
            'phoneLabel' => $card['phoneLabel'],
            'officeHref' => $officeId > 0 ? $this->detailPath('offices', $locale, $officeId, (string) ($row['office_name'] ?? '')) : '',
            'officeName' => (string) ($row['office_name'] ?? ''),
            'contactLabels' => [
                'email' => 'Email:',
                'phone' => match ($locale) {
                    'en' => 'Phone:',
                    'de' => 'Telefon:',
                    default => 'Telefon:',
                },
                'office' => 'Startkey:',
            ],
            'tabs' => [
                ['id' => 'tab_1', 'label' => match ($locale) {
                    'en' => 'About me',
                    'de' => 'Über mich',
                    default => 'Hakkımda',
                }],
                ['id' => 'tab_2', 'label' => $locale === 'tr' ? 'Portföyler' : 'Portfolios'],
                ['id' => 'tab_3', 'label' => match ($locale) {
                    'en' => 'Comments',
                    'de' => 'Kommentare',
                    default => 'Yorumlar',
                }],
            ],
            'bioHtml' => '',
            'listings' => array_values(array_map(fn ($item) => $this->listingCard($item, $locale), array_filter($portfolios, 'is_array'))),
            'allListingsHref' => $listPath,
            'allListingsLabel' => $this->seeAllLabel($locale),
            'mineListingsHref' => $listPath.'?FilterDTO.OfficeId='.$officeId.'&FilterDTO.UserId='.(int) $row['id'],
            'mineListingsLabel' => match ($locale) {
                'en' => 'All My Portfolios',
                'de' => 'Alle meine Portfolios',
                default => 'Tüm Portföylerim',
            },
            'emptyListingsLabel' => $this->emptyListingsLabel($locale),
            'commentHeading' => match ($locale) {
                'en' => 'Add Comment For '.$name,
                'de' => 'Fügen Sie Kommentare für '.$name.' hinzu',
                default => $name.' için Yorum Ekle',
            },
            'comments' => array_values(array_map(fn ($review) => [
                'firstName' => (string) ($review['firstName'] ?? ''),
                'lastName' => (string) ($review['lastName'] ?? ''),
                'date' => (string) ($review['date'] ?? ''),
                'text' => (string) ($review['text'] ?? ''),
                'rating' => $review['rating'] ?? null,
            ], array_filter(is_array($row['reviews'] ?? null) ? $row['reviews'] : [], 'is_array'))),
            'form' => [
                'placeholders' => match ($locale) {
                    'en' => ['FirstName' => 'Name', 'LastName' => 'Surname', 'Email' => 'Email', 'Comment' => 'Comment'],
                    'de' => ['FirstName' => 'Name', 'LastName' => 'Familien-oder Nachname', 'Email' => 'Email', 'Comment' => 'Kommentar'],
                    default => ['FirstName' => 'Ad', 'LastName' => 'Soyad', 'Email' => 'Email', 'Comment' => 'Yorum'],
                },
                'submitLabel' => match ($locale) {
                    'en' => 'Send Comment',
                    'de' => 'Senden Sie den Kommentar',
                    default => 'Yorumu Gönder',
                },
                'captchaError' => 'Captcha boş bırakılamaz!',
            ],
            'ratingLabel' => 'Yıldız',
            'breadcrumb' => [
                'heading' => $name,
                'trail' => [
                    ['href' => $this->homePath($locale), 'label' => $this->homeLabel($locale)],
                    ['href' => $this->listPath('consultants', $locale), 'label' => match ($locale) {
                        'en' => 'Our Consultants',
                        'de' => 'Unsere Berater',
                        default => 'Danışmanlarımız',
                    }],
                    ['href' => null, 'label' => $name],
                ],
            ],
            'meta' => ['title' => 'Startkey Türkiye | '.$name],
            'alternates' => $this->alternates('consultants', (int) $row['id'], (string) $row['name']),
            'rankBadges' => $this->rankBadges($row),
        ];
    }

    /** @return array<string, mixed>|null */
    public function listingDetail(string $locale, int $id): ?array
    {
        $body = $this->one('catalogue/portfolios/'.$id);
        if ($body === null || ! is_array($body['portfolio'] ?? null)) {
            return null;
        }
        $row = $body['portfolio'];
        $card = $this->listingCard($row, $locale);
        $office = is_array($body['office'] ?? null) ? $body['office'] : [];
        $agent = is_array($body['agent'] ?? null) ? $body['agent'] : [];
        $officeId = (int) ($office['id'] ?? 0);
        $agentId = (int) ($agent['id'] ?? 0);
        $description = trim((string) ($row['description'] ?? ''));

        $payload = [
            'kind' => 'listing-detail',
            'externalId' => (int) $row['id'],
            'urlPath' => $card['urlPath'],
            'title' => $card['title'],
            'price' => $card['price'],
            'gallery' => $this->gallery($row),
            'locationLinks' => $card['location'] !== '' ? [['href' => null, 'label' => $card['location']]] : [],
            'specs' => $this->specs($row),
            'descriptionHeading' => $description === '' ? '' : match ($locale) {
                'en' => 'Description',
                'de' => 'Beschreibung',
                default => 'Açıklama',
            },
            'descriptionHtml' => $this->descriptionHtml($description),
            'eids' => null,
            'featureGroups' => $this->featureGroups($row),
            'map' => [
                'heading' => '',
                'latitude' => (string) ($row['latitude'] ?? ''),
                'longitude' => (string) ($row['longitude'] ?? ''),
                'iframeSrc' => '',
                'directionsLabel' => '',
                'streetViewLabel' => '',
            ],
            'agent' => [
                'name' => (string) ($agent['name'] ?? ''),
                'href' => $agentId > 0 ? $this->detailPath('consultants', $locale, $agentId, (string) ($agent['name'] ?? '')) : '',
                'image' => $this->catalogueImage('consultants', $agent),
                'imageWebp' => '',
                'officeName' => (string) ($office['name'] ?? ''),
                'officeHref' => $officeId > 0 ? $this->detailPath('offices', $locale, $officeId, (string) ($office['name'] ?? '')) : '',
                'phones' => isset($agent['phone']) && $agent['phone'] !== '' ? [[
                    'href' => 'tel:'.preg_replace('/\D+/', '', (string) $agent['phone']),
                    'label' => (string) $agent['phone'],
                    'icon' => 'ri-phone-line',
                ]] : [],
                'emailHref' => isset($agent['email']) && $agent['email'] !== '' ? 'mailto:'.$agent['email'] : '',
                'emailLabel' => (string) ($agent['email'] ?? ''),
            ],
            'form' => [
                'heading' => '',
                'placeholders' => $this->formPlaceholders($locale),
                'submitLabel' => match ($locale) {
                    'en' => 'Send Message',
                    'de' => 'Kontaktiere uns',
                    default => 'Mesajı Gönder',
                },
                'captchaError' => 'Captcha boş bırakılamaz!',
            ],
            'has_watermarked_media' => WatermarkFlags::flag($row['has_watermarked_media'] ?? false),
            'relatedHeading' => '',
            'related' => [],
            'breadcrumb' => ['heading' => $card['title'], 'trail' => []],
            'meta' => ['title' => $card['title']],
            'alternates' => [],
            'publishBadge' => $card['publishBadge'] ?? null,
        ];

        return PublishBadge::scrub($payload);
    }

    /** @param  array<string, mixed>  $row */
    public function officeCard(array $row, string $locale): array
    {
        $id = (int) ($row['id'] ?? 0);
        $name = (string) ($row['name'] ?? '');
        $phone = (string) ($row['phone'] ?? '');
        $owners = $this->listedOwners($row, $locale);

        return [
            'externalId' => $id,
            'urlPath' => $this->detailPath('offices', $locale, $id, $name),
            'name' => $name,
            'image' => $this->catalogueImage('offices', $row),
            'imageWebp' => '',
            'phoneHref' => $phone !== '' ? 'tel:'.preg_replace('/\D+/', '', $phone) : '',
            'phoneLabel' => $this->phoneLabel($phone),
            'email' => (string) ($row['email'] ?? ''),
            'location' => $this->cardLocation((string) ($row['address'] ?? '')) ?: $this->cityDistrictLabel($row),
            'variant' => 'office',
            'badges' => $this->badges($row),
            'rankBadges' => $this->rankBadges($row),
            'owners' => $owners,
            'owner' => $owners[0] ?? null,
        ];
    }

    /**
     * @param  list<array<string, mixed>>  $consultants
     * @return list<array{heading: string, members: list<array<string, mixed>>}>
     */
    private function teamGroups(array $consultants, string $locale): array
    {
        $buckets = ['broker' => [], 'management' => [], 'professional' => [], 'coordination' => []];
        foreach ($consultants as $row) {
            if (! is_array($row)) {
                continue;
            }
            $card = $this->consultantCard($row, $locale);
            if (ConsultantPeople::isOfficeRow($row)) {
                // The office profile card is listed with the professionals, as on the reference site.
                $buckets['professional'][] = $card;

                continue;
            }
            $buckets[$this->teamBucket($this->rawRole($row), $this->explicitTitle($row))][] = $card;
        }

        $headings = [
            'broker' => match ($locale) {
                'de' => 'MAKLER/EIGENTÜMER',
                default => 'BROKER/OWNER',
            },
            'management' => 'MANAGEMENT',
            'professional' => match ($locale) {
                'en' => 'PROFESSIONALS',
                'de' => 'UNSERE PROFIS',
                default => 'PROFESYONELLER',
            },
            'coordination' => match ($locale) {
                'en' => 'COORDINATION',
                'de' => 'KOORDINATION',
                default => 'KOORDİNASYON',
            },
        ];
        $headings['management'] = $locale === 'tr' ? 'YÖNETİM' : 'MANAGEMENT';
        $groups = [];
        foreach (['broker', 'management', 'professional', 'coordination'] as $key) {
            if ($buckets[$key] === []) {
                continue;
            }
            $groups[] = ['heading' => $headings[$key], 'members' => $buckets[$key]];
        }

        return $groups;
    }

    /**
     * Owner-role members, in payload order. Office managers stay out of this list.
     *
     * @param  array<string, mixed>  $office
     * @param  list<array<string, mixed>>  $consultants
     * @return list<array<string, mixed>>
     */
    private function officeOwners(array $office, array $consultants, string $locale): array
    {
        $owners = [];
        foreach ($consultants as $row) {
            if (! is_array($row) || ConsultantPeople::isOfficeRow($row)) {
                continue;
            }
            if ($this->rawRole($row) !== 'owner') {
                continue;
            }
            $owners[] = $this->consultantCard($row, $locale);
        }

        return $owners !== [] ? $owners : $this->listedOwners($office, $locale);
    }

    /**
     * Owners attached to an office list row. `owners` wins; a lone owner_* set stays the first owner.
     *
     * @param  array<string, mixed>  $row
     * @return list<array<string, mixed>>
     */
    private function listedOwners(array $row, string $locale): array
    {
        $owners = [];
        foreach (is_array($row['owners'] ?? null) ? $row['owners'] : [] as $owner) {
            if (! is_array($owner)) {
                continue;
            }
            $role = $this->rawRole($owner);
            if ($role !== '' && $role !== 'owner') {
                continue;
            }
            $owners[] = $this->ownerCard($owner, $locale);
        }
        if ($owners !== []) {
            return $owners;
        }

        $id = (int) ($row['owner_id'] ?? 0);
        $first = trim((string) ($row['owner_first_name'] ?? ''));
        $last = trim((string) ($row['owner_last_name'] ?? ''));
        $email = trim((string) ($row['owner_email'] ?? ''));
        if ($id <= 0 && $first === '' && $last === '' && $email === '') {
            return [];
        }

        return [$this->ownerCard([
            'id' => $id,
            'first_name' => $first,
            'last_name' => $last,
            'email' => $email,
            'role' => 'owner',
        ], $locale)];
    }

    /** @param  array<string, mixed>  $row */
    private function ownerCard(array $row, string $locale): array
    {
        $first = trim((string) ($row['first_name'] ?? ''));
        $last = trim((string) ($row['last_name'] ?? ''));
        if (trim((string) ($row['name'] ?? '')) === '' && ($first !== '' || $last !== '')) {
            $row['name'] = trim($first.' '.$last);
        }
        if ($this->rawRole($row) === '') {
            $row['role'] = 'owner';
        }

        return $this->consultantCard($row, $locale);
    }

    /** @param  array<string, mixed>  $row */
    private function rawRole(array $row): string
    {
        return trim((string) ($row['role'] ?? ''));
    }

    /**
     * Agents stay with the professionals. Managers join the broker heading only when
     * their own title contains "Owner"; otherwise they stay above the professionals.
     */
    private function teamBucket(string $role, string $explicitTitle): string
    {
        $title = TurkishFold::fold($explicitTitle);
        if ($title !== '') {
            if (str_contains($title, 'asistan') || str_contains($title, 'koordin') || str_contains($title, 'sekreter') || str_contains($title, 'assistant')) {
                return 'coordination';
            }
            if (str_contains($title, 'direktor') || str_contains($title, 'mudur') || str_contains($title, 'yonetim') || str_contains($title, 'director') || str_contains($title, 'manager')) {
                return $this->titleHasOwner($explicitTitle) ? 'broker' : 'management';
            }
            if (str_contains($title, 'broker') || str_contains($title, 'owner')) {
                // "Saha Brokerı" stays with the professionals on the reference site.
                if (str_contains($title, 'saha')) {
                    return 'professional';
                }

                return 'broker';
            }
            if (str_contains($title, 'danisman') || str_contains($title, 'consultant') || str_contains($title, 'profesyonel')) {
                return 'professional';
            }
        }
        if ($role === 'agent') {
            return 'professional';
        }
        if (in_array($role, ['office_manager', 'manager'], true)) {
            return $this->titleHasOwner($explicitTitle) ? 'broker' : 'management';
        }

        return 'broker';
    }

    private function titleHasOwner(string $title): bool
    {
        return $title !== '' && mb_stripos($title, 'owner') !== false;
    }

    /** @param  array<string, mixed>  $row */
    private function explicitTitle(array $row): string
    {
        $title = $row['title'] ?? null;
        if (is_string($title) && trim($title) !== '') {
            return trim($title);
        }
        if (is_array($title)) {
            $name = $title['name'] ?? null;
            if (is_string($name) && trim($name) !== '') {
                return trim($name);
            }
        }
        $named = $row['title_name'] ?? null;

        return is_string($named) ? trim($named) : '';
    }

    /** @param  array<string, mixed>  $row */
    private function resolvedTitle(array $row): string
    {
        $explicit = $this->explicitTitle($row);
        if ($explicit !== '') {
            return $explicit;
        }

        return $this->roleLabel($this->rawRole($row));
    }

    private function roleLabel(string $role): string
    {
        return match ($role) {
            'owner', 'office_manager', 'manager' => 'Broker/Owner',
            'agent' => 'Gayrimenkul Danışmanı',
            default => $role,
        };
    }

    /** Role line on an office card inside the consultant directory. */
    private function officeConsultantTitle(string $locale): string
    {
        return match ($locale) {
            'en' => 'Real Estate Consultant',
            'de' => 'Immobilienberater',
            default => 'Gayrimenkul Danışmanı',
        };
    }

    private function emptyListingsLabel(string $locale): string
    {
        return match ($locale) {
            'en' => 'No Advertisement Has Been Posted Yet. Click the Button to See All Our Advertisements',
            'de' => 'Es wurde noch keine Werbung gepostet. Klicken Sie auf die Schaltfläche, um alle unsere Anzeigen anzuzeigen',
            default => 'Henüz İlan Girilmemiş. Tüm İlanlarımızı Görmek İçin Butona Tıklayınız',
        };
    }

    private function seeAllLabel(string $locale): string
    {
        return match ($locale) {
            'en' => 'See All Portfolios',
            'de' => 'Alle Portfolios anzeigen',
            default => 'Tüm Portföyleri Gör',
        };
    }

    private function homePath(string $locale): string
    {
        return $locale === 'tr' ? '/' : '/'.$locale;
    }

    private function homeLabel(string $locale): string
    {
        return match ($locale) {
            'en' => 'Home',
            'de' => 'Startseite',
            default => 'Anasayfa',
        };
    }

    private function officeListLabel(string $locale): string
    {
        return match ($locale) {
            'en' => 'Our Offices',
            'de' => 'Unsere buros',
            default => 'Ofislerimiz',
        };
    }

    /** Formats bare digits like the reference ("+90 (232) 812-1872"); ten digits are a Turkish number. */
    private function phoneLabel(string $phone): string
    {
        $digits = preg_replace('/\D+/', '', $phone) ?? '';
        if (! str_starts_with(trim($phone), '+') && str_starts_with($digits, '0') && strlen($digits) === 11) {
            $digits = substr($digits, 1);
        }
        $length = strlen($digits);
        if ($length < 10 || $length > 13) {
            return $phone;
        }
        $country = $length === 10 ? '90' : substr($digits, 0, $length - 10);
        $local = substr($digits, -10);

        return '+'.$country.' ('.substr($local, 0, 3).') '.substr($local, 3, 3).'-'.substr($local, 6);
    }

    /** Office cards show "City / District" like the reference list; detail pages keep the full address. */
    private function cardLocation(string $address): string
    {
        $parts = array_values(array_filter(array_map('trim', explode('/', $address)), fn ($part) => $part !== ''));

        return implode(' / ', array_slice($parts, 0, 2));
    }

    /** @param  array<string, mixed>  $row */
    private function cityDistrictLabel(array $row): string
    {
        $place = CatalogueListingFilters::splitCity($row);

        return trim($place['city'].($place['district'] !== '' ? ' / '.$place['district'] : ''));
    }

    /** @param  array<string, mixed>  $row */
    public function consultantCard(array $row, string $locale): array
    {
        if (ConsultantPeople::isOfficeRow($row)) {
            $officeId = (int) ($row['office_id'] ?? 0);
            if ($officeId <= 0) {
                $officeId = (int) ($row['id'] ?? 0);
            }
            $card = $this->officeCard(array_merge($row, ['id' => $officeId]), $locale);
            $card['role'] = $this->officeConsultantTitle($locale);
            $card['title'] = $card['role'];

            return $card;
        }
        $id = (int) ($row['id'] ?? 0);
        $name = (string) ($row['name'] ?? '');
        $phone = (string) ($row['phone'] ?? '');

        return [
            'externalId' => $id,
            'urlPath' => $this->detailPath('consultants', $locale, $id, $name),
            'name' => $name,
            'role' => $this->rawRole($row),
            'title' => $this->resolvedTitle($row),
            'image' => $this->catalogueImage('consultants', $row),
            'imageWebp' => '',
            'phoneHref' => $phone !== '' ? 'tel:'.preg_replace('/\D+/', '', $phone) : '',
            'phoneLabel' => $this->phoneLabel($phone),
            'email' => (string) ($row['email'] ?? ''),
            'location' => (string) ($row['office_name'] ?? ''),
            'variant' => 'consultant',
            'badges' => $this->badges($row),
            'rankBadges' => $this->rankBadges($row),
        ];
    }

    /** @param  array<string, mixed>  $row */
    public function listingCard(array $row, string $locale): array
    {
        $id = (int) ($row['id'] ?? 0);
        $title = (string) ($row['title'] ?? '');
        $prefixes = config('site.corporate.listings.detail_prefixes.'.$locale, []);
        $prefix = is_array($prefixes) && isset($prefixes[0]) ? (string) $prefixes[0] : '/'.$locale.'/portfoy';
        $slug = Str::slug($title) ?: 'kayit';

        $card = [
            'externalId' => $id,
            'urlPath' => $prefix.'/'.$id.'/'.$slug,
            'image' => $this->catalogueImage('portfolios', $row),
            'imageWebp' => '',
            'processType' => $this->processLabel(CatalogueListingFilters::scalarString($row['type'] ?? ''), $locale),
            'adSubType' => '',
            'adTypeIcon' => '',
            'adType' => (string) ($row['property_type'] ?? ''),
            'badgeImage' => '',
            'price' => $this->money($row['price'] ?? null, (string) ($row['currency'] ?? '')),
            'title' => $title,
            'location' => (string) ($row['address'] ?? ''),
            'updatedLabel' => '',
            'features' => $this->cardFeatures($row),
            'detailLabel' => '',
            'style' => 'style3',
            'has_watermarked_media' => WatermarkFlags::flag($row['has_watermarked_media'] ?? false),
            'publishBadge' => PublishBadge::label($row['publish_badge'] ?? null),
        ];

        return PublishBadge::scrub($card);
    }

    /**
     * Homepage map pins. Offices without a numeric latitude and longitude are skipped.
     *
     * Each pin also carries the office's city and district and its consultant count
     * (people only: consultant rows with type=office are left out, as in the header
     * counter). A missing value is '' or null so the card can hide it.
     *
     * @return list<array{id: int, name: string, urlPath: string, latitude: float, longitude: float, locationNeedsReview: bool, city: string, district: string, consultantCount: ?int}>
     */
    public function mapOffices(string $locale): array
    {
        $rows = $this->collection('offices');
        if (! is_array($rows)) {
            return [];
        }
        $consultants = $this->collection('consultants');
        $perOffice = null;
        if (is_array($consultants)) {
            $perOffice = [];
            foreach ($consultants as $person) {
                if (! is_array($person) || ConsultantPeople::isOfficeRow($person)) {
                    continue;
                }
                $officeId = (int) ($person['office_id'] ?? 0);
                if ($officeId > 0) {
                    $perOffice[$officeId] = ($perOffice[$officeId] ?? 0) + 1;
                }
            }
        }

        $pins = [];
        $skipped = 0;
        foreach ($rows as $row) {
            [$latitude, $longitude] = $this->coordinatePair($row['latitude'] ?? null, $row['longitude'] ?? null);
            if ($latitude === null || $longitude === null) {
                $skipped++;

                continue;
            }
            $card = $this->officeCard($row, $locale);
            $place = CatalogueListingFilters::splitCity($row);
            $pins[] = [
                'id' => (int) $card['externalId'],
                'name' => (string) $card['name'],
                'urlPath' => (string) $card['urlPath'],
                'latitude' => $latitude,
                'longitude' => $longitude,
                'locationNeedsReview' => $this->locationNeedsReview($row),
                'city' => $place['city'],
                'district' => $place['district'],
                'consultantCount' => $perOffice === null ? null : ($perOffice[(int) $card['externalId']] ?? 0),
            ];
        }

        if ($skipped > 0) {
            Log::info('Homepage map skipped offices without coordinates.', ['count' => $skipped]);
        }

        return $pins;
    }

    /** @param  array<string, mixed>  $row */
    private function locationNeedsReview(array $row): bool
    {
        $value = $row['location_needs_review'] ?? $row['locationNeedsReview'] ?? false;

        return $value === true || $value === 1 || $value === '1' || $value === 'true';
    }

    /**
     * @return array{0: ?float, 1: ?float}
     */
    private function coordinatePair(mixed $latitude, mixed $longitude): array
    {
        $lat = $this->coordinate($latitude);
        $lng = $this->coordinate($longitude);
        if ($lat === null || $lng === null || abs($lat) > 90) {
            return [null, null];
        }

        return [$lat, $lng];
    }

    private function coordinate(mixed $value): ?float
    {
        if (is_string($value)) {
            $value = trim($value);
            if (preg_match('/^-?\d+,\d+$/', $value)) {
                $value = str_replace(',', '.', $value);
            }
        }
        if (! is_numeric($value)) {
            return null;
        }
        $number = (float) $value;
        if (! is_finite($number) || $number < -180 || $number > 180 || ($number === 0.0 && trim((string) $value) === '')) {
            return null;
        }

        return $number;
    }

    /** @return array<string, mixed>|null */
    private function one(string $path): ?array
    {
        if (! $this->configured()) {
            return null;
        }

        try {
            $body = $this->reonix->get($path);
        } catch (ReonixException $e) {
            if ($e->status !== 404) {
                Log::warning('Portal catalogue record failed.', ['path' => $path, 'status' => $e->status]);
            }

            return null;
        }

        $data = $body['data'] ?? null;

        return is_array($data) ? $data : null;
    }

    private function detailPath(string $section, string $locale, int $id, string $name): string
    {
        $template = (string) config('site.corporate.'.$section.'.detail.'.$locale, '');
        $slug = Str::slug($name) ?: 'kayit';
        if ($template === '') {
            return '/'.$locale.'/'.$id.'/'.$slug;
        }

        return str_replace(['{id}', '{slug}'], [(string) $id, $slug], $template);
    }

    private function listPath(string $section, string $locale): string
    {
        $paths = config('site.corporate.'.$section.'.lists.'.$locale, []);

        return is_array($paths) && isset($paths[0]) && is_string($paths[0]) ? $paths[0] : '/'.$locale;
    }

    /** @return array<string, string> */
    private function alternates(string $section, int $id, string $name): array
    {
        $out = [];
        foreach (['tr', 'en', 'de'] as $locale) {
            $out[$locale] = $this->detailPath($section, $locale, $id, $name);
        }

        return $out;
    }

    private function processLabel(string $type, string $locale): string
    {
        return match ($type) {
            'sale' => match ($locale) {
                'en' => 'For Sale',
                'de' => 'Zu verkaufen',
                default => 'Satılık',
            },
            'rent' => match ($locale) {
                'en' => 'For Rent',
                'de' => 'Vermietung',
                default => 'Kiralık',
            },
            default => $type,
        };
    }

    /**
     * @param  array<string, mixed>  $row
     * @return list<array{label: string, value: string}>
     */
    private function specs(array $row): array
    {
        $out = [];
        foreach (is_array($row['specs'] ?? null) ? $row['specs'] : [] as $spec) {
            if (! is_array($spec) || ! is_string($spec['label'] ?? null) || ! is_string($spec['value'] ?? null)) {
                continue;
            }
            $label = trim($spec['label']);
            $value = trim($spec['value']);
            if ($label === '' || $value === '') {
                continue;
            }
            $out[] = ['label' => $label, 'value' => $value];
        }

        return $out;
    }

    /**
     * @param  array<string, mixed>  $row
     * @return list<array{heading: string, items: list<string>}>
     */
    private function featureGroups(array $row): array
    {
        $out = [];
        foreach (is_array($row['feature_groups'] ?? null) ? $row['feature_groups'] : [] as $group) {
            if (! is_array($group) || ! is_string($group['heading'] ?? null)) {
                continue;
            }
            $heading = trim($group['heading']);
            $items = [];
            foreach (is_array($group['items'] ?? null) ? $group['items'] : [] as $item) {
                if (! is_string($item) || trim($item) === '') {
                    continue;
                }
                $items[] = trim($item);
            }
            if ($heading === '' || $items === []) {
                continue;
            }
            $out[] = ['heading' => $heading, 'items' => $items];
        }

        return $out;
    }

    /** Escape, then one paragraph per blank line, with nl2br inside each paragraph. */
    private function descriptionHtml(string $description): string
    {
        if ($description === '') {
            return '';
        }

        $parts = preg_split('/\R\s*\R/u', e($description)) ?: [];
        $paragraphs = [];
        foreach ($parts as $part) {
            $part = trim($part);
            if ($part === '') {
                continue;
            }
            $paragraphs[] = '<p>'.nl2br($part).'</p>';
        }

        return implode('', $paragraphs);
    }

    /**
     * Card meta matches the reference listing cards: rooms, then area.
     *
     * @param  array<string, mixed>  $row
     * @return list<array{icon: string, text: string}>
     */
    private function cardFeatures(array $row): array
    {
        $features = [];
        $rooms = trim((string) ($row['rooms'] ?? ''));
        $area = trim((string) ($row['area'] ?? ''));
        if ($rooms !== '') {
            $features[] = ['icon' => 'flaticon-double-bed', 'text' => $rooms];
        }
        if ($area !== '') {
            $features[] = ['icon' => 'flaticon-square', 'text' => $area];
        }

        return $features;
    }

    private function money(mixed $price, string $currency): string
    {
        if ($price === null || $price === '') {
            return '';
        }

        return number_format((float) $price, 0, ',', '.').($currency !== '' ? ' '.$currency : '');
    }

    /**
     * @param  array<string, mixed>  $row
     * @return list<array{title: string, period: string}>
     */
    private function badges(array $row): array
    {
        $out = [];
        foreach (is_array($row['badges'] ?? null) ? $row['badges'] : [] as $badge) {
            if (! is_array($badge)) {
                continue;
            }
            $title = trim((string) ($badge['title'] ?? ''));
            if ($title === '') {
                continue;
            }
            $out[] = ['title' => $title, 'period' => trim((string) ($badge['period'] ?? ''))];
        }

        return $out;
    }

    /**
     * Office detail may put the table `office_rank_badges` beside the office row.
     *
     * @param  array<string, mixed>  $row
     * @param  array<string, mixed>|null  $envelope
     * @return array<string, mixed>
     */
    private function mergeRankBadgeSources(array $row, ?array $envelope = null): array
    {
        if ($this->rawRankBadges($row) !== []) {
            return $row;
        }
        if ($envelope === null) {
            return $row;
        }
        $extra = $this->rawRankBadges($envelope);
        if ($extra !== []) {
            $row['office_rank_badges'] = $extra;
        }

        return $row;
    }

    /**
     * First non-empty list. An empty `rankBadges` must not hide `office_rank_badges`.
     *
     * @param  array<string, mixed>  $row
     * @return list<mixed>
     */
    private function rawRankBadges(array $row): array
    {
        $found = [];
        foreach (['office_rank_badges', 'officeRankBadges', 'rankBadges', 'rank_badges'] as $key) {
            $value = $this->badgeList($row[$key] ?? null);
            if ($value === null) {
                continue;
            }
            if ($value !== []) {
                return $value;
            }
            $found = $value;
        }

        return $found;
    }

    /** @return list<mixed>|null */
    private function badgeList(mixed $value): ?array
    {
        if (is_string($value) && trim($value) !== '') {
            $decoded = json_decode($value, true);
            $value = is_array($decoded) ? $decoded : null;
        }
        if (! is_array($value)) {
            return null;
        }

        return array_values($value);
    }

    /**
     * Ciro / işlem / club icons from the portal catalogue. Year descending, ciro before işlem.
     *
     * @param  array<string, mixed>  $row
     * @return list<array{year: ?int, category: string, label: string, rank: ?int, imageUrl: string}>
     */
    private function rankBadges(array $row): array
    {
        $raw = $this->rawRankBadges($row);
        $out = [];
        foreach ($raw as $badge) {
            if (! is_array($badge)) {
                continue;
            }
            $category = mb_strtolower(trim((string) ($badge['category'] ?? '')));
            $category = match ($category) {
                'ciro' => 'ciro',
                'islem', 'işlem' => 'islem',
                'club' => 'club',
                default => '',
            };
            if ($category === '') {
                continue;
            }
            $label = trim((string) ($badge['label'] ?? ''));
            $image = trim((string) ($badge['imageUrl'] ?? $badge['image_url'] ?? $badge['url'] ?? $badge['src'] ?? ''));
            if ($label === '' || $image === '') {
                continue;
            }
            if (! preg_match('#^https?://#i', $image) && ! str_starts_with($image, '/')) {
                $image = MediaPath::absolute($image, 'club');
            }
            if ($image === '' || preg_match('#^(javascript|data):#i', $image)) {
                continue;
            }
            $year = $badge['year'] ?? null;
            $rank = $badge['rank'] ?? null;
            $out[] = [
                'year' => is_numeric($year) ? (int) $year : null,
                'category' => $category,
                'label' => $label,
                'rank' => $category === 'club' || ! is_numeric($rank) ? null : (int) $rank,
                'imageUrl' => $image,
            ];
        }
        $order = ['ciro' => 0, 'islem' => 1, 'club' => 2];
        usort($out, function (array $a, array $b) use ($order): int {
            $year = ((int) ($b['year'] ?? -1)) <=> ((int) ($a['year'] ?? -1));
            if ($year !== 0) {
                return $year;
            }

            return ($order[$a['category']] ?? 9) <=> ($order[$b['category']] ?? 9);
        });

        return $out;
    }

    /** @param  array<string, mixed>  $row */
    private function catalogueImage(string $kind, array $row): string
    {
        $id = (int) ($row['id'] ?? 0);
        $count = array_key_exists('image_count', $row)
            ? (int) $row['image_count']
            : (! empty($row['has_image']) ? 1 : 0);
        if ($id > 0 && $count > 0) {
            return '/api/v1/catalogue/media/'.$kind.'/'.$id;
        }

        $raw = $this->rowImage($row);
        if ($raw !== '') {
            return MediaPath::absolute($raw, match ($kind) {
                'offices' => 'officelogo',
                'consultants' => 'user',
                default => 'property',
            });
        }

        return '/img/catalogue-mark.svg';
    }

    /** @param  array<string, mixed>  $row */
    private function rowImage(array $row): string
    {
        foreach (['image', 'image_url', 'logo', 'avatar', 'avatar_path', 'photo', 'cover', 'thumbnail'] as $key) {
            $value = $row[$key] ?? null;
            if (is_string($value) && trim($value) !== '') {
                return trim($value);
            }
        }

        return '';
    }

    /**
     * @param  array<string, mixed>  $row
     * @return list<array{original: string, image: string, imageWebp: string, thumb: string, caption: string, is_watermarked: bool}>
     */
    private function gallery(array $row): array
    {
        $id = (int) ($row['id'] ?? 0);
        $count = min(60, max(0, (int) ($row['image_count'] ?? 0)));
        $flags = WatermarkFlags::imageFlags($row);
        $slides = [];
        for ($index = 0; $index < $count; $index++) {
            $url = '/api/v1/catalogue/media/portfolios/'.$id.'/'.$index;
            $slides[] = [
                'original' => $url,
                'image' => $url,
                'imageWebp' => '',
                'thumb' => $url,
                'caption' => '',
                'is_watermarked' => $flags[$index] ?? false,
            ];
        }

        return $slides;
    }

    /** @return array<string, string> */
    private function formPlaceholders(string $locale): array
    {
        return match ($locale) {
            'en' => ['Subject' => 'Subject', 'FullName' => 'Name Surname', 'Email' => 'Email', 'Phone' => '', 'Message' => 'Message'],
            'de' => ['Subject' => 'Thema', 'FullName' => 'Name', 'Email' => 'Email', 'Phone' => '', 'Message' => 'Nachricht'],
            default => ['Subject' => 'Konu', 'FullName' => 'Ad Soyad', 'Email' => 'Email', 'Phone' => '', 'Message' => 'Mesaj'],
        };
    }
}
