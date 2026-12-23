<?php

namespace App\Services;

use App\Support\MediaPath;
use Illuminate\Support\Carbon;

/**
 * Reads StartKey news, blog, announcements, trainings and champions from Reonix.
 * These page types have no local database fallback.
 */
class ReonixContent
{
    public function __construct(private readonly ReonixClient $client) {}

    /**
     * @return array{matched: bool, payload: array<string, mixed>|null}
     */
    public function resolve(string $locale, string $path, int $page, string $search): array
    {
        $listKind = $this->listKind($locale, $path);
        if ($listKind !== null) {
            return ['matched' => true, 'payload' => $this->safe(fn () => $this->listPayload($listKind, $locale, $page, $search))];
        }

        $detail = $this->detailRef($locale, $path);
        if ($detail !== null) {
            return ['matched' => true, 'payload' => $this->safe(fn () => $this->detailPayload($detail['kind'], $detail['id'], $locale))];
        }

        return ['matched' => false, 'payload' => null];
    }

    /**
     * @return array{group: string, published: bool}|null
     */
    public function trainingGate(int $externalId): ?array
    {
        try {
            $body = $this->client->get('content/trainings/'.$externalId, ['locale' => 'tr']);
        } catch (ReonixException) {
            return null;
        }
        $data = $body['data'] ?? null;
        if (! is_array($data)) {
            return null;
        }

        return [
            'group' => (string) ($data['group'] ?? 'completed'),
            'published' => ($data['status'] ?? '') === 'published',
        ];
    }

    private function listKind(string $locale, string $path): ?string
    {
        foreach (config('site.corporate.article_types') as $type => $spec) {
            if (in_array($path, $spec['lists'][$locale] ?? [], true)) {
                return (string) $type;
            }
        }
        if (in_array($path, config('site.corporate.trainings.lists.'.$locale, []), true)) {
            return 'training';
        }
        if (in_array($path, config('site.corporate.champions.lists.'.$locale, []), true)) {
            return 'champion';
        }

        return null;
    }

    /**
     * @return array{kind: string, id: string}|null
     */
    private function detailRef(string $locale, string $path): ?array
    {
        foreach (config('site.corporate.article_types') as $type => $spec) {
            foreach ($spec['detail_prefixes'][$locale] ?? [] as $prefix) {
                $id = $this->idAfterPrefix($path, (string) $prefix);
                if ($id !== null) {
                    return ['kind' => (string) $type, 'id' => (string) $id];
                }
            }
        }
        foreach (config('site.corporate.trainings.detail_prefixes.'.$locale, []) as $prefix) {
            $id = $this->idAfterPrefix($path, (string) $prefix);
            if ($id !== null) {
                return ['kind' => 'training', 'id' => (string) $id];
            }
        }

        return null;
    }

    /**
     * @param  array<string, mixed>  $query
     * @return array<string, mixed>
     */
    private function collect(string $path, array $query): array
    {
        $page = 1;
        $rows = [];
        $list = null;
        $last = 1;
        do {
            $body = $this->client->get($path, $query + ['page' => $page, 'per_page' => 50]);
            foreach ($body['data'] ?? [] as $row) {
                if (is_array($row)) {
                    $rows[] = $row;
                }
            }
            if (is_array($body['list'] ?? null)) {
                $list = $body['list'];
            }
            $last = max(1, (int) ($body['meta']['last_page'] ?? 1));
            $page++;
        } while ($page <= $last && $page <= 20);

        return [
            'data' => $rows,
            'list' => $list,
            'meta' => [
                'current_page' => 1,
                'per_page' => max(1, count($rows)),
                'total' => count($rows),
                'last_page' => 1,
            ],
        ];
    }

    /**
     * @return array<string, mixed>|null
     */
    private function listPayload(string $kind, string $locale, int $page, string $search): ?array
    {
        if ($kind === 'training') {
            return $this->mapTrainingList($this->collect('content/trainings', ['locale' => $locale]));
        }
        if ($kind === 'champion') {
            return $this->mapChampions($this->collect('content/champions', ['locale' => $locale]), $locale);
        }

        $body = $this->client->get('content/articles', [
            'type' => $kind,
            'locale' => $locale,
            'page' => $page,
            'search' => $search,
        ]);

        return $this->mapArticleList($kind, $body, $search);
    }

    /**
     * @return array<string, mixed>|null
     */
    private function detailPayload(string $kind, string $id, string $locale): ?array
    {
        if ($kind === 'training') {
            $body = $this->client->get('content/trainings/'.$id, ['locale' => $locale]);

            return $this->mapTrainingDetail($body['data'] ?? null);
        }

        $body = $this->client->get('content/articles/'.$id, ['type' => $kind, 'locale' => $locale]);

        return $this->mapArticleDetail($body['data'] ?? null);
    }

    /**
     * @param  array<string, mixed>  $body
     * @return array<string, mixed>|null
     */
    private function mapArticleList(string $type, array $body, string $search): ?array
    {
        $list = $body['list'] ?? null;
        if (! is_array($list)) {
            return null;
        }
        $spec = config('site.corporate.article_types.'.$type, []);
        $meta = is_array($body['meta'] ?? null) ? $body['meta'] : [];
        $items = [];
        foreach ($body['data'] ?? [] as $row) {
            if (! is_array($row)) {
                continue;
            }
            $locale = is_array($row['locale'] ?? null) ? $row['locale'] : [];
            $document = is_array($locale['document'] ?? null) ? $locale['document'] : [];
            $items[] = [
                'externalId' => (int) ($row['external_key'] ?? 0),
                'urlPath' => (string) ($document['url_path'] ?? ''),
                'title' => (string) ($locale['title'] ?? ''),
                'dateLabel' => self::paddedDateLabel((string) ($document['date_label'] ?? '')),
                'category' => (string) ($document['category'] ?? ''),
                'image' => $this->contentImage(($document['list_image'] ?? '') !== '' ? $document['list_image'] : ($document['image'] ?? '')),
                'imageWebp' => $this->contentImage(($document['list_image_webp'] ?? '') !== '' ? $document['list_image_webp'] : ($document['image_webp'] ?? '')),
                'width' => $document['list_width'] ?? null,
                'height' => $document['list_height'] ?? null,
                'imageAlt' => $spec['list_image_alt'] ?? '',
            ];
        }

        $pageIndex = (int) ($meta['current_page'] ?? 1);
        $perPage = (int) ($meta['per_page'] ?? ($list['per_page'] ?? 9));
        $total = (int) ($meta['total'] ?? count($items));
        $totalPages = (int) ($meta['last_page'] ?? 1);
        $searchQuery = $search !== '' ? '&searchText='.rawurlencode($search) : '';
        $sidebar = null;
        $searchBox = null;
        if ($type === 'blog') {
            $stored = is_array($list['sidebar'] ?? null) ? $list['sidebar'] : [];
            $popular = (isset($stored['popular']) && is_array($stored['popular']) && $stored['popular'] !== [])
                ? $stored['popular']
                : (is_array($list['popular'] ?? null) ? $list['popular'] : []);
            $sidebar = [
                'searchPlaceholder' => $stored['searchPlaceholder'] ?? '',
                'searchAction' => $stored['searchAction'] ?? (string) ($list['url_path'] ?? ''),
                'popularHeading' => $stored['popularHeading'] ?? '',
                'popular' => array_map(function ($item) {
                    if (! is_array($item)) {
                        return $item;
                    }
                    if (array_key_exists('image', $item)) {
                        $item['image'] = $this->contentImage($item['image']);
                    }
                    if (array_key_exists('imageWebp', $item)) {
                        $item['imageWebp'] = $this->contentImage($item['imageWebp']);
                    }

                    return $item;
                }, array_values($popular)),
            ];
            $searchBox = [
                'action' => (string) ($list['url_path'] ?? ''),
                'placeholder' => $stored['searchPlaceholder'] ?? '',
                'value' => $search,
            ];
        }

        return [
            'kind' => 'article-list',
            'type' => $type,
            'layout' => $spec['list_layout'] ?? 'three-col',
            'heading' => (string) ($list['heading'] ?? ''),
            'continueLabel' => (string) ($list['continue_label'] ?? ''),
            'breadcrumb' => $list['breadcrumb'] ?? ['heading' => $list['heading'] ?? '', 'trail' => []],
            'meta' => $list['meta'] ?? [],
            'items' => $items,
            'pagination' => [
                'pageIndex' => $pageIndex,
                'perPage' => $perPage,
                'total' => $total,
                'totalPages' => $totalPages,
                'basePath' => (string) ($list['pager_base'] ?? $list['url_path'] ?? ''),
                'searchText' => $search,
                'searchQuery' => $searchQuery,
            ],
            'sidebar' => $sidebar,
            'search' => $searchBox,
            'alternates' => is_array($list['alternates'] ?? null) ? $list['alternates'] : [],
        ];
    }

    /**
     * @return array<string, mixed>|null
     */
    private function mapArticleDetail(mixed $row): ?array
    {
        if (! is_array($row)) {
            return null;
        }
        $type = (string) ($row['kind'] ?? 'news');
        $spec = config('site.corporate.article_types.'.$type, []);
        $locale = is_array($row['locale'] ?? null) ? $row['locale'] : [];
        $document = is_array($locale['document'] ?? null) ? $locale['document'] : [];

        return [
            'kind' => 'article-detail',
            'type' => $type,
            'layout' => $spec['detail_layout'] ?? 'wide',
            'imageAlt' => $spec['detail_image_alt'] ?? '',
            'externalId' => (int) ($row['external_key'] ?? 0),
            'urlPath' => (string) ($document['url_path'] ?? ''),
            'title' => (string) ($locale['title'] ?? ''),
            'dateLabel' => self::paddedDateLabel((string) ($document['date_label'] ?? '')),
            'category' => (string) ($document['category'] ?? ''),
            'bodyHtml' => (string) ($locale['body'] ?? ''),
            'image' => $this->contentImage($document['image'] ?? ''),
            'imageWebp' => $this->contentImage($document['image_webp'] ?? ''),
            'shareLabel' => (string) ($document['share_label'] ?? ''),
            'breadcrumb' => $document['breadcrumb'] ?? ['heading' => $locale['title'] ?? '', 'trail' => []],
            'meta' => $document['meta'] ?? [],
            'sidebar' => $type === 'blog' ? ($document['sidebar'] ?? null) : null,
            'continueLabel' => (string) ($document['continue_label'] ?? ''),
            'alternates' => is_array($document['alternates'] ?? null) ? $document['alternates'] : [],
        ];
    }

    /**
     * @param  array<string, mixed>  $body
     * @return array<string, mixed>|null
     */
    private function mapTrainingList(array $body): ?array
    {
        $list = $body['list'] ?? null;
        if (! is_array($list)) {
            return null;
        }
        $sections = [];
        foreach ($list['sections'] ?? [] as $section) {
            if (! is_array($section)) {
                continue;
            }
            $group = (string) ($section['group'] ?? '');
            $upcoming = $sections === [];
            $items = [];
            foreach ($body['data'] ?? [] as $row) {
                if (! is_array($row) || ($row['group'] ?? '') !== $group) {
                    continue;
                }
                if (! $this->trainingIsListed($row, $upcoming)) {
                    continue;
                }
                $locale = is_array($row['locale'] ?? null) ? $row['locale'] : [];
                $document = is_array($locale['document'] ?? null) ? $locale['document'] : [];
                $items[] = [
                    'externalId' => (int) ($row['external_key'] ?? 0),
                    'urlPath' => (string) (($document['card_url_path'] ?? '') !== '' ? $document['card_url_path'] : ($document['url_path'] ?? '')),
                    'detailUrlPath' => (string) (($document['url_path'] ?? '') !== '' ? $document['url_path'] : ($document['card_url_path'] ?? '')),
                    'title' => (string) ($locale['title'] ?? ''),
                    'image' => $this->contentImage($document['list_image'] ?? ''),
                    'infoLines' => $document['info_lines'] ?? [],
                    'detailLabel' => (string) ($document['detail_label'] ?? ''),
                ];
            }
            $sections[] = [
                'group' => $group,
                'heading' => $section['heading'] ?? '',
                'headingStyle' => $section['headingStyle'] ?? '',
                'sectionStyle' => $section['sectionStyle'] ?? '',
                'items' => $items,
            ];
        }

        return [
            'kind' => 'training-list',
            'heading' => (string) ($list['heading'] ?? ''),
            'detailLabel' => (string) ($list['continue_label'] ?? ''),
            'breadcrumb' => $list['breadcrumb'] ?? ['heading' => $list['heading'] ?? '', 'trail' => []],
            'meta' => $list['meta'] ?? [],
            'sections' => $sections,
            'alternates' => is_array($list['alternates'] ?? null) ? $list['alternates'] : [],
        ];
    }

    /**
     * @return array<string, mixed>|null
     */
    private function mapTrainingDetail(mixed $row): ?array
    {
        if (! is_array($row)) {
            return null;
        }
        $locale = is_array($row['locale'] ?? null) ? $row['locale'] : [];
        $document = is_array($locale['document'] ?? null) ? $locale['document'] : [];
        $form = is_array($document['form'] ?? null) ? $document['form'] : [];
        $group = (string) ($row['group'] ?? 'completed');
        $hasForm = $group === 'ongoing' && trim((string) ($form['submitLabel'] ?? '')) !== '';

        return [
            'kind' => 'training-detail',
            'externalId' => (int) ($row['external_key'] ?? 0),
            'group' => $group,
            'urlPath' => (string) ($document['url_path'] ?? ''),
            'title' => (string) ($locale['title'] ?? ''),
            'image' => $this->contentImage(($document['image'] ?? '') !== '' ? $document['image'] : ($document['list_image'] ?? '')),
            'datePrefix' => (string) ($document['date_prefix'] ?? ''),
            'dateValue' => (string) ($document['date_value'] ?? ''),
            'timePrefix' => (string) ($document['time_prefix'] ?? ''),
            'timeValue' => (string) ($document['time_value'] ?? ''),
            'pricePrefix' => (string) ($document['price_prefix'] ?? ''),
            'priceValue' => (string) ($document['price_value'] ?? ''),
            'locationHeading' => (string) ($document['location_heading'] ?? ''),
            'locationValue' => (string) ($document['location_value'] ?? ''),
            'descriptionHeading' => (string) ($document['description_heading'] ?? ''),
            'descriptionHtml' => (string) ($locale['body'] ?? ''),
            'formHeading' => $hasForm ? (string) ($document['form_heading'] ?? '') : '',
            'hasApplicationForm' => $hasForm,
            'form' => [
                'placeholders' => $hasForm ? ($form['placeholders'] ?? []) : [],
                'required' => $hasForm ? ($form['required'] ?? []) : [],
                'genders' => $hasForm ? ($form['genders'] ?? []) : [],
                'submitLabel' => $hasForm ? ($form['submitLabel'] ?? '') : '',
                'captchaError' => $hasForm ? ($form['captchaError'] ?? '') : '',
                'paymentHtml' => $hasForm ? ($form['paymentHtml'] ?? '') : '',
            ],
            'relatedHeading' => (string) ($document['related_heading'] ?? ''),
            'related' => $document['related'] ?? [],
            'breadcrumb' => $document['breadcrumb'] ?? ['heading' => $locale['title'] ?? '', 'trail' => []],
            'meta' => $document['meta'] ?? [],
            'alternates' => is_array($document['alternates'] ?? null) ? $document['alternates'] : [],
        ];
    }

    /**
     * @param  array<string, mixed>  $body
     * @return array<string, mixed>|null
     */
    private function mapChampions(array $body, string $locale): ?array
    {
        $list = $body['list'] ?? null;
        if (! is_array($list)) {
            return null;
        }
        $groups = [];
        foreach ($body['data'] ?? [] as $row) {
            if (! is_array($row)) {
                continue;
            }
            $local = is_array($row['locale'] ?? null) ? $row['locale'] : [];
            $document = is_array($local['document'] ?? null) ? $local['document'] : [];
            $photos = [];
            foreach (is_array($document['photos'] ?? null) ? $document['photos'] : [] as $photo) {
                if (is_string($photo) && $photo !== '') {
                    $photos[] = $photo;
                }
            }
            $groups[] = [
                'kicker' => (string) ($document['kicker'] ?? ''),
                'title' => (string) ($local['title'] ?? ''),
                'photos' => $photos,
            ];
        }

        return [
            'kind' => 'champions',
            'heading' => (string) ($list['heading'] ?? ''),
            'breadcrumb' => $list['breadcrumb'] ?? ['heading' => $list['heading'] ?? '', 'trail' => []],
            'meta' => $list['meta'] ?? [],
            'groups' => $this->fillChampionPhotos($groups, $locale),
            'alternates' => is_array($list['alternates'] ?? null) ? $list['alternates'] : [],
        ];
    }

    /**
     * Groups stored with a title and no photos still render as headings only.
     * The reference photo set in the corporate seed fills those empty groups.
     *
     * @param  list<array{kicker: string, title: string, photos: list<string>}>  $groups
     * @return list<array{kicker: string, title: string, photos: list<string>}>
     */
    private function fillChampionPhotos(array $groups, string $locale): array
    {
        $missing = false;
        foreach ($groups as $group) {
            if (($group['photos'] ?? []) === []) {
                $missing = true;
                break;
            }
        }
        if (! $missing) {
            return $groups;
        }
        $path = database_path('data/corporate-seed.json');
        if (! is_file($path)) {
            return $groups;
        }
        $data = json_decode((string) file_get_contents($path), true);
        $seed = is_array($data['championGroups'][$locale] ?? null) ? $data['championGroups'][$locale] : [];
        foreach ($groups as $index => $group) {
            if (($group['photos'] ?? []) !== []) {
                continue;
            }
            $photos = [];
            foreach (is_array($seed[$index]['photos'] ?? null) ? $seed[$index]['photos'] : [] as $photo) {
                if (is_string($photo) && $photo !== '') {
                    $photos[] = $photo;
                }
            }
            $groups[$index]['photos'] = $photos;
        }

        return $groups;
    }

    /**
     * @param  callable(): (array<string, mixed>|null)  $callback
     * @return array<string, mixed>|null
     */
    private function safe(callable $callback): ?array
    {
        try {
            return $callback();
        } catch (ReonixException) {
            return null;
        }
    }

    /**
     * Upcoming items are the first training section. A machine-readable date on
     * the row or its document drops a past last day. Info-line display strings
     * are left to Reonix.
     *
     * @param  array<string, mixed>  $row
     */
    private function trainingIsListed(array $row, bool $upcoming): bool
    {
        $status = $row['status'] ?? null;
        if (is_string($status) && $status !== '' && $status !== 'published') {
            return false;
        }
        if (! $upcoming) {
            return true;
        }
        $lastDay = $this->trainingLastDay($row);
        if ($lastDay === null) {
            return true;
        }

        return $lastDay->greaterThanOrEqualTo(now()->startOfDay());
    }

    /**
     * Last calendar day of a training. End fields win, then `date_value`, then
     * an ISO start field. Dotted dates and same-month ranges count; month-name
     * prose does not.
     *
     * @param  array<string, mixed>  $row
     */
    private function trainingLastDay(array $row): ?Carbon
    {
        $locale = is_array($row['locale'] ?? null) ? $row['locale'] : [];
        $document = is_array($locale['document'] ?? null) ? $locale['document'] : [];
        $keys = ['ends_at', 'end_at', 'end_date', 'date_end', 'ends_on', 'date_value', 'starts_at', 'start_at', 'event_at', 'event_date', 'occurs_at', 'occurs_on'];
        foreach ($keys as $key) {
            foreach ([$document, $row] as $source) {
                $day = $this->lastCalendarDay($source[$key] ?? null);
                if ($day !== null) {
                    return $day;
                }
            }
        }

        return null;
    }

    private function lastCalendarDay(mixed $value): ?Carbon
    {
        if (! is_string($value) || trim($value) === '') {
            return null;
        }

        $found = [];
        if (preg_match_all('/(?<!\d)(\d{4})-(\d{2})-(\d{2})(?!\d)/', $value, $matches, PREG_SET_ORDER)) {
            foreach ($matches as $match) {
                $day = $this->calendarDay((int) $match[1], (int) $match[2], (int) $match[3]);
                if ($day !== null) {
                    $found[] = $day;
                }
            }
        }
        if (preg_match_all('/(?<!\d)(\d{1,2})\s*[-–—]\s*(\d{1,2})\.(\d{1,2})\.(\d{4})(?!\d)/u', $value, $matches, PREG_SET_ORDER)) {
            foreach ($matches as $match) {
                $day = $this->calendarDay((int) $match[4], (int) $match[3], (int) $match[2]);
                if ($day !== null) {
                    $found[] = $day;
                }
            }
        }
        if (preg_match_all('/(?<!\d)(\d{1,2})\.(\d{1,2})\.(\d{4})(?!\d)/', $value, $matches, PREG_SET_ORDER)) {
            foreach ($matches as $match) {
                $day = $this->calendarDay((int) $match[3], (int) $match[2], (int) $match[1]);
                if ($day !== null) {
                    $found[] = $day;
                }
            }
        }
        if ($found === []) {
            return null;
        }
        usort($found, fn (Carbon $left, Carbon $right) => $left->getTimestamp() <=> $right->getTimestamp());

        return $found[array_key_last($found)];
    }

    private function calendarDay(int $year, int $month, int $day): ?Carbon
    {
        if (! checkdate($month, $day, $year)) {
            return null;
        }

        $day = Carbon::create($year, $month, $day, 0, 0, 0, config('app.timezone'));

        return $day instanceof Carbon ? $day : null;
    }

    /** "3.9.2026" -> "03.09.2026"; other labels stay unchanged. */
    public static function paddedDateLabel(string $label): string
    {
        $trimmed = trim($label);
        if (! preg_match('/^(\d{1,2})\.(\d{1,2})\.(\d{4})$/', $trimmed, $m)) {
            return $label;
        }

        return str_pad($m[1], 2, '0', STR_PAD_LEFT).'.'.str_pad($m[2], 2, '0', STR_PAD_LEFT).'.'.$m[3];
    }

    private function contentImage(mixed $value): string
    {
        return MediaPath::absolute(is_string($value) ? $value : '', 'content');
    }

    private function idAfterPrefix(string $path, string $prefix): ?int
    {
        $prefix = '/'.trim($prefix, '/');
        if ($prefix === '/' || $path === $prefix || ! str_starts_with($path, $prefix.'/')) {
            return null;
        }
        $rest = substr($path, strlen($prefix) + 1);
        if (! preg_match('/^(\d+)(?:\/|$)/', $rest, $match)) {
            return null;
        }

        return (int) $match[1];
    }
}
