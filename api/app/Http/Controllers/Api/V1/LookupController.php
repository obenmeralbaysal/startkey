<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Models\LookupItem;
use App\Services\LookupLabel;
use App\Services\ReonixCatalogue;
use App\Services\ReonixSiteRecords;
use App\Support\CatalogueListingFilters;
use App\Support\Locale;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Symfony\Component\HttpKernel\Exception\NotFoundHttpException;

class LookupController extends Controller
{
    public function __construct(
        private readonly ReonixCatalogue $catalogue,
        private readonly ReonixSiteRecords $records,
    ) {}

    /**
     * Options for one homepage search bar dropdown.
     *
     * The response mirrors the reference website's lookup format, because the theme
     * runtime feeds it straight into select2: a localised empty placeholder followed by
     * the options, or – when select2 sends a search term in `q` – only the matching
     * options without the placeholder.
     */
    public function __invoke(Request $request, string $endpoint): JsonResponse
    {
        $locale = Locale::fromRequest($request);
        $definition = config('site.lookups')[strtolower($endpoint)] ?? null;

        if ($definition === null) {
            throw new NotFoundHttpException(__('messages.unknown_lookup'));
        }

        $term = $request->query('q');
        $term = is_string($term) ? trim($term) : '';

        $options = $this->options($definition, $request, $locale);

        if ($term !== '') {
            return response()->json(['items' => $this->search($options, $term, $locale)]);
        }

        return response()->json([
            'items' => array_merge(
                [['id' => '', 'text' => config("site.lookup_placeholders.{$locale}", '')]],
                $options,
            ),
        ]);
    }

    private function options(array $definition, Request $request, string $locale): array
    {
        $remote = $this->catalogueOptions($definition, $request);
        if (is_array($remote)) {
            return $remote;
        }

        $parents = $definition['parent'] !== null
            ? $this->parentIds($request->query($definition['parent']), $definition['parent_fallback'])
            : null;
        if ($parents === []) {
            return [];
        }

        // Dropdown options are stored in Reonix (#3040). The seeded local rows
        // are read only while Reonix has no options for the group.
        $stored = $this->records->lookupOptions((string) $definition['group'], $locale, $parents);
        if (is_array($stored)) {
            return $stored;
        }

        $query = LookupItem::query()
            ->where('group', $definition['group'])
            ->with(['translations' => fn ($relation) => $relation->where('locale', $locale)])
            ->orderBy('position');

        if ($definition['parent'] !== null) {
            $parentIds = $this->parentIds($request->query($definition['parent']), $definition['parent_fallback']);

            if ($parentIds === []) {
                return [];
            }

            $query->whereIn('parent_external_id', $parentIds);
        }

        return $query->get()
            ->map(fn (LookupItem $item) => [
                'id' => $item->external_id,
                'text' => $item->translations->first()?->label ?? '',
            ])
            ->all();
    }

    /**
     * @param  array<string, mixed>  $definition
     * @return list<array{id: string, text: string}>|null
     */
    private function catalogueOptions(array $definition, Request $request): ?array
    {
        $group = (string) ($definition['group'] ?? '');
        if (in_array($group, ['currencies', 'districts'], true)) {
            $portfolios = $this->catalogue->collection('portfolios');
            if (! is_array($portfolios)) {
                return null;
            }
            if ($group === 'currencies') {
                // An empty catalogue has no codes. Keep the Reonix dropdown
                // (or the seeded rows) instead of inventing TRY.
                if ($portfolios === []) {
                    return null;
                }

                return CatalogueListingFilters::currencyOptions($portfolios);
            }
            $countyIds = $this->repeatedQuery($request, (string) ($definition['parent'] ?? 'countyIds'));

            return CatalogueListingFilters::neighborhoodOptions($portfolios, array_values($this->lookupLabels('counties', $countyIds)));
        }
        if (! in_array($group, ['offices', 'consultants'], true)) {
            return null;
        }

        $rows = $this->catalogue->collection($group === 'offices' ? 'offices' : 'consultants');
        if (! is_array($rows)) {
            return null;
        }

        if ($group === 'consultants' && $definition['parent'] !== null) {
            $parents = $this->parentIds($request->query($definition['parent']), $definition['parent_fallback']);
            if ($parents === []) {
                return [];
            }
            $rows = array_values(array_filter(
                $rows,
                fn (array $row) => in_array((string) ($row['office_id'] ?? ''), $parents, true),
            ));
        }

        return array_map(fn (array $row) => [
            'id' => (string) ($row['id'] ?? ''),
            'text' => (string) ($row['name'] ?? ''),
        ], $rows);
    }

    /**
     * Case-insensitive "contains" match, as observed on the reference website.
     *
     * The Turkish version compares with Turkish casing rules – "İstanbul" is found by
     * "ist" and "İst" but not by "IST", because "I" lowercases to "ı" – while the
     * English and German versions compare with invariant casing.
     */
    private function search(array $options, string $term, string $locale): array
    {
        $needle = $this->fold($term, $locale);

        return array_values(array_filter(
            $options,
            fn (array $option) => str_contains($this->fold($option['text'], $locale), $needle),
        ));
    }

    private function fold(string $value, string $locale): string
    {
        if ($locale === 'tr') {
            $value = str_replace(['I', 'İ'], ['ı', 'i'], $value);
        }

        return mb_strtolower($value, 'UTF-8');
    }

    /**
     * Dependent dropdowns on the listing filter send one parent id, or several
     * `countyIds=` values when more than one county is selected.
     *
     * @return list<string>
     */
    private function parentIds(mixed $parent, mixed $fallback): array
    {
        $values = [];
        if (is_array($parent)) {
            $values = $parent;
        } elseif (is_string($parent) && $parent !== '') {
            $values = [$parent];
        } elseif ($fallback !== null) {
            $values = [(string) $fallback];
        }

        $ids = [];
        foreach ($values as $value) {
            if (! is_scalar($value)) {
                continue;
            }
            foreach (explode(',', (string) $value) as $part) {
                $part = trim($part);
                if ($part !== '') {
                    $ids[] = $part;
                }
            }
        }

        return array_values(array_unique($ids));
    }

    /**
     * @return list<string>
     */
    private function repeatedQuery(Request $request, string $key): array
    {
        $found = [];
        foreach (explode('&', (string) $request->server('QUERY_STRING', '')) as $pair) {
            if ($pair === '' || ! str_contains($pair, '=')) {
                continue;
            }
            [$name, $value] = explode('=', $pair, 2);
            $name = urldecode(str_replace('+', ' ', $name));
            $name = preg_replace('/\[\]$/', '', $name) ?? $name;
            if ($name !== $key) {
                continue;
            }
            foreach (explode(',', urldecode(str_replace('+', ' ', $value))) as $part) {
                $part = trim($part);
                if ($part !== '') {
                    $found[] = $part;
                }
            }
        }

        return $found !== [] ? array_values(array_unique($found)) : $this->parentIds($request->query($key), null);
    }

    /**
     * @param  list<string>  $ids
     * @return array<string, string>
     */
    private function lookupLabels(string $group, array $ids): array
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
            $label = $lookup->find($group, (int) $id, 'tr');
            if (is_string($label) && $label !== '') {
                $labels[(string) $id] = $label;
            }
        }

        return $labels;
    }
}
