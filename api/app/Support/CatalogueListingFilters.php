<?php

namespace App\Support;

/**
 * Filters a portal catalogue portfolio row with the public FilterDTO contract.
 *
 * Ad type ids (lookup Adtypes) match Turkish property text, not a numeric category id:
 * 1 Arsa → arsa, arazi, tarla, land
 * 2 Konut → konut, daire, villa, residence, mustakil, apartment
 * 4 Ticari → ticari, ofis, dukkan, isyeri, magaza, commercial
 * 6 Turistik Tesis → turistik, otel, hotel, pansiyon, resort
 *
 * Process type ids: 84 Satılık → sale, 85 Kiralık → rent.
 *
 * Currency ids are stable: TRY 1, USD 2, EUR 3, GBP 4, CHF 5. Any other ISO code
 * gets 1000 + (crc32(code) % 8000). District (mahalle) ids are crc32 of the folded
 * county label and neighbourhood name. When a county has no neighbourhood text in
 * the catalogue, the Mahalle lookup stays empty and the portfolio form hides that field.
 */
final class CatalogueListingFilters
{
    /** @var array<string, list<string>> */
    private const AD_TYPES = [
        '1' => ['arsa', 'arazi', 'tarla', 'land'],
        '2' => ['konut', 'daire', 'villa', 'residence', 'mustakil', 'apartment'],
        '4' => ['ticari', 'ofis', 'dukkan', 'isyeri', 'magaza', 'commercial'],
        '6' => ['turistik', 'otel', 'hotel', 'pansiyon', 'resort'],
    ];

    /** @var array<string, list<string>> */
    private const PROCESS_TYPES = [
        '84' => ['sale', 'satilik', 'for sale'],
        '85' => ['rent', 'kiralik', 'for rent'],
    ];

    /** @var array<string, string> */
    private const CURRENCIES = [
        'TRY' => '1',
        'USD' => '2',
        'EUR' => '3',
        'GBP' => '4',
        'CHF' => '5',
    ];

    /**
     * @param  array<string, mixed>  $row
     * @param  array<string, mixed>  $filters
     * @param  list<string>  $countyLabels  labels for the requested CountyIds
     */
    public static function matches(array $row, array $filters, array $countyLabels = []): bool
    {
        $keyword = self::keyword($filters);
        if ($keyword !== '' && ! self::keywordMatches($row, $keyword)) {
            return false;
        }

        $adType = self::scalar($filters, 'FilterDTO.AdTypeId') ?? '';
        if ($adType !== '' && ! self::adTypeMatches($row, $adType)) {
            return false;
        }

        $process = self::scalar($filters, 'FilterDTO.ProcessTypeId') ?? '';
        if ($process !== '' && ! self::processMatches($row, $process)) {
            return false;
        }

        $minPrice = self::number($filters, 'FilterDTO.MinPrice');
        $maxPrice = self::number($filters, 'FilterDTO.MaxPrice');
        if ($minPrice !== null || $maxPrice !== null) {
            $price = self::parseNumber($row['price'] ?? null);
            if ($price === null) {
                return false;
            }
            if ($minPrice !== null && $price < $minPrice) {
                return false;
            }
            if ($maxPrice !== null && $price > $maxPrice) {
                return false;
            }
        }

        $minArea = self::number($filters, 'FilterDTO.MinCleanArea');
        $maxArea = self::number($filters, 'FilterDTO.MaxCleanArea');
        if ($minArea !== null || $maxArea !== null) {
            $area = self::area($row);
            if ($area === null) {
                return false;
            }
            if ($minArea !== null && $area < $minArea) {
                return false;
            }
            if ($maxArea !== null && $area > $maxArea) {
                return false;
            }
        }

        $currency = self::scalar($filters, 'FilterDTO.CurrencyId') ?? '';
        if ($currency !== '' && ! self::currencyMatches($row, $currency)) {
            return false;
        }

        $country = self::scalar($filters, 'FilterDTO.CountryId') ?? '';
        if ($country !== '' && $country !== '212' && self::isTurkishRow($row)) {
            return false;
        }

        $cityId = self::scalar($filters, 'FilterDTO.CityId') ?? '';
        if ($cityId !== '' && ! self::cityMatches($row, $cityId)) {
            return false;
        }

        if ($countyLabels !== [] && ! self::countyMatches($row, $countyLabels)) {
            return false;
        }

        $districtIds = self::list($filters, 'FilterDTO.DistrictIds');
        if ($districtIds !== [] && ! self::districtMatches($row, $districtIds, $countyLabels)) {
            return false;
        }

        $officeId = self::scalar($filters, 'FilterDTO.OfficeId') ?? '';
        if ($officeId !== '' && (string) ($row['office_id'] ?? '') !== $officeId) {
            return false;
        }

        $userId = self::scalar($filters, 'FilterDTO.UserId') ?? '';
        if ($userId !== '' && ! self::userMatches($row, $userId)) {
            return false;
        }

        return true;
    }

    /**
     * @param  list<array<string, mixed>>  $rows
     * @return list<array{id: string, text: string}>
     */
    public static function currencyOptions(array $rows): array
    {
        $codes = [];
        foreach ($rows as $row) {
            if (! is_array($row)) {
                continue;
            }
            $code = strtoupper(trim((string) ($row['currency'] ?? '')));
            if ($code !== '') {
                $codes[$code] = true;
            }
        }
        if ($codes === []) {
            $codes['TRY'] = true;
        }
        $options = [];
        foreach (array_keys($codes) as $code) {
            $options[] = ['id' => self::currencyId($code), 'text' => $code];
        }
        usort($options, fn (array $left, array $right) => ((int) $left['id']) <=> ((int) $right['id']));

        return $options;
    }

    /**
     * Neighbourhood options for the selected counties. Empty when the catalogue
     * has no mahalle text for those counties — the portfolio form then hides Mahalle.
     *
     * @param  list<array<string, mixed>>  $rows
     * @param  list<string>  $countyLabels
     * @return list<array{id: string, text: string}>
     */
    public static function neighborhoodOptions(array $rows, array $countyLabels): array
    {
        $labels = array_values(array_filter($countyLabels, fn (string $label) => $label !== ''));
        if ($labels === []) {
            return [];
        }
        $options = [];
        foreach ($rows as $row) {
            if (! is_array($row)) {
                continue;
            }
            $district = self::districtName($row);
            $neighborhood = self::neighborhoodName($row);
            if ($district === '' || $neighborhood === '') {
                continue;
            }
            foreach ($labels as $label) {
                if (TurkishFold::fold($label) !== TurkishFold::fold($district)) {
                    continue;
                }
                $id = self::neighborhoodId($label, $neighborhood);
                $options[$id] = ['id' => $id, 'text' => $neighborhood];
            }
        }
        $list = array_values($options);
        if (class_exists(\Collator::class)) {
            $collator = new \Collator('tr_TR');
            usort($list, fn (array $left, array $right) => $collator->compare($left['text'], $right['text']));
        }

        return $list;
    }

    /** @param  list<array<string, mixed>>  $rows */
    public static function hasNeighborhood(array $rows): bool
    {
        foreach ($rows as $row) {
            if (is_array($row) && self::neighborhoodName($row) !== '') {
                return true;
            }
        }

        return false;
    }

    /**
     * Province, county, and neighbourhood tokens.
     * Accepts "İl , İlçe", "İl, İlçe", "İl,İlçe", "İl / İlçe", "İl/İlçe/Mahalle", and a bare "İl".
     * The province name is the first trimmed part.
     *
     * @return list<string>
     */
    public static function placeParts(string $value): array
    {
        $value = trim($value);
        if ($value === '') {
            return [];
        }
        $parts = preg_split('/\s*[,\/]\s*/u', $value) ?: [];
        $clean = [];
        foreach ($parts as $part) {
            $part = trim((string) $part);
            if ($part !== '') {
                $clean[] = $part;
            }
        }

        return $clean;
    }

    /**
     * City field split into province and county. An explicit district is kept.
     * plate_code and city_id are not read here.
     *
     * @param  array<string, mixed>  $row
     * @return array{city: string, district: string}
     */
    public static function splitCity(array $row): array
    {
        $district = trim((string) ($row['district'] ?? ''));
        $parts = self::placeParts((string) ($row['city'] ?? ''));
        $city = $parts[0] ?? '';
        if ($district === '' && isset($parts[1])) {
            $district = $parts[1];
        }

        return ['city' => $city, 'district' => $district];
    }

    /**
     * Keyword accepted on the listing query. First non-empty value wins.
     *
     * @param  array<string, mixed>  $filters
     */
    public static function keyword(array $filters): string
    {
        foreach (['FilterDTO.Keyword', 'FilterDTO.keyword', 'SearchText', 'searchText', 'keyword', 'Keyword', 'q'] as $key) {
            $value = self::scalar($filters, $key);
            if ($value !== null && $value !== '') {
                return $value;
            }
        }

        return '';
    }

    /**
     * @param  array<string, mixed>  $row
     * @return array{name: string, plate: string}
     */
    public static function province(array $row): array
    {
        $plate = ltrim(trim((string) ($row['plate_code'] ?? '')), '0');
        $name = self::splitCity($row)['city'];
        if ($name === '') {
            $name = self::addressParts($row)[0] ?? '';
        }
        if ($name === '') {
            $name = self::placeParts((string) ($row['location'] ?? ''))[0] ?? '';
        }
        if ($plate === '' && $name !== '') {
            $plate = ProvincePlates::plate($name) ?? '';
        }
        if ($name === '' && $plate !== '') {
            $name = ProvincePlates::name($plate) ?? '';
        }
        if ($plate === '') {
            $cityId = ltrim(trim((string) ($row['city_id'] ?? '')), '0');
            $mapped = $cityId === '' ? null : ProvincePlates::name($cityId);
            if ($mapped !== null && ($name === '' || TurkishFold::fold($name) === TurkishFold::fold($mapped))) {
                $plate = $cityId;
                $name = $name !== '' ? $name : $mapped;
            }
        }
        if ($plate !== '' && ProvincePlates::name($plate) !== null) {
            $name = ProvincePlates::name($plate) ?? $name;
        }

        return ['name' => $name, 'plate' => $plate];
    }

    public static function currencyId(string $code): string
    {
        $code = strtoupper(trim($code));
        if ($code === '') {
            return '';
        }
        if (isset(self::CURRENCIES[$code])) {
            return self::CURRENCIES[$code];
        }

        return (string) (1000 + (crc32($code) % 8000));
    }

    public static function neighborhoodId(string $countyLabel, string $neighborhood): string
    {
        $key = TurkishFold::fold($countyLabel).'|'.TurkishFold::fold($neighborhood);

        return (string) (crc32($key) & 0x7FFFFFFF);
    }

    /** @param  array<string, mixed>  $filters */
    public static function scalar(array $filters, string $key): ?string
    {
        $value = $filters[$key] ?? $filters[str_replace('.', '_', $key)] ?? null;
        if (is_array($value)) {
            $value = $value[0] ?? null;
        }

        return is_scalar($value) ? trim((string) $value) : null;
    }

    /**
     * A catalogue field as text. Lists and other non-scalars become "" so a
     * portfolio type such as ["sale"] cannot raise "Array to string conversion".
     * Sale/rent labels stay on real strings; a list is not read as a process.
     */
    public static function scalarString(mixed $value): string
    {
        if (is_string($value) || is_int($value) || is_float($value) || is_bool($value)) {
            return (string) $value;
        }

        return '';
    }

    /**
     * @param  array<string, mixed>  $filters
     * @return list<string>
     */
    public static function list(array $filters, string $key): array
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

    /** @param  array<string, mixed>  $filters */
    public static function number(array $filters, string $key): ?float
    {
        $value = self::scalar($filters, $key);
        if ($value === null || $value === '') {
            return null;
        }

        return self::parseNumber($value);
    }

    public static function parseNumber(mixed $value): ?float
    {
        if (is_int($value) || is_float($value)) {
            return (float) $value;
        }
        $raw = trim((string) $value);
        if ($raw === '' || ! preg_match('/\d/', $raw)) {
            return null;
        }
        if (is_numeric($raw)) {
            return (float) $raw;
        }
        if (! preg_match('/\d[\d.,]*/', $raw, $match)) {
            return null;
        }
        $token = $match[0];
        if (preg_match('/^\d{1,3}(\.\d{3})+(,\d+)?$/', $token)) {
            $token = str_replace('.', '', $token);
            $token = str_replace(',', '.', $token);
        } elseif (preg_match('/^\d{1,3}(,\d{3})+(\.\d+)?$/', $token)) {
            $token = str_replace(',', '', $token);
        } elseif (str_contains($token, ',') && ! str_contains($token, '.')) {
            $token = str_replace(',', '.', $token);
        }

        return is_numeric($token) ? (float) $token : null;
    }

    /** @param  array<string, mixed>  $row */
    private static function keywordMatches(array $row, string $keyword): bool
    {
        $trimmed = trim($keyword);
        $folded = TurkishFold::fold($trimmed);
        foreach (['id', 'listing_no', 'portfolio_no', 'number', 'external_id'] as $key) {
            $value = trim((string) ($row[$key] ?? ''));
            if ($value !== '' && ($value === $trimmed || TurkishFold::fold($value) === $folded)) {
                return true;
            }
        }
        if ($folded === '') {
            return false;
        }
        $words = preg_split('/\s+/u', $folded, -1, PREG_SPLIT_NO_EMPTY) ?: [];
        if ($words === []) {
            return false;
        }
        $haystack = TurkishFold::fold(implode(' ', [
            (string) ($row['title'] ?? ''),
            (string) ($row['address_detail'] ?? ''),
            (string) ($row['address'] ?? ''),
            (string) ($row['city'] ?? ''),
            (string) ($row['district'] ?? ''),
            (string) ($row['neighborhood'] ?? ''),
            (string) ($row['neighbourhood'] ?? ''),
            (string) ($row['mahalle'] ?? ''),
            (string) ($row['location'] ?? ''),
            (string) ($row['category'] ?? ''),
            (string) ($row['property_type'] ?? ''),
        ]));
        foreach ($words as $word) {
            if (! str_contains($haystack, $word)) {
                return false;
            }
        }

        return true;
    }

    /** @param  array<string, mixed>  $row */
    private static function adTypeMatches(array $row, string $adType): bool
    {
        $keywords = self::AD_TYPES[$adType] ?? null;
        if ($keywords === null) {
            return false;
        }
        $haystack = TurkishFold::fold(trim((string) ($row['property_type'] ?? '').' '.(string) ($row['category'] ?? '')));
        if ($haystack === '') {
            return false;
        }
        foreach ($keywords as $keyword) {
            if (str_contains($haystack, $keyword)) {
                return true;
            }
        }

        return false;
    }

    /** @param  array<string, mixed>  $row */
    private static function processMatches(array $row, string $process): bool
    {
        $needles = self::PROCESS_TYPES[$process] ?? null;
        if ($needles === null) {
            return false;
        }
        $haystack = TurkishFold::fold(self::scalarString($row['type'] ?? ''));
        foreach ($needles as $needle) {
            if ($haystack === TurkishFold::fold($needle) || ($haystack !== '' && str_contains($haystack, TurkishFold::fold($needle)))) {
                return true;
            }
        }

        return false;
    }

    /** @param  array<string, mixed>  $row */
    private static function currencyMatches(array $row, string $currencyId): bool
    {
        $code = strtoupper(trim((string) ($row['currency'] ?? '')));
        if ($code === '') {
            $code = 'TRY';
        }
        if (self::currencyId($code) === $currencyId) {
            return true;
        }

        return strtoupper($currencyId) === $code;
    }

    /** @param  array<string, mixed>  $row */
    private static function isTurkishRow(array $row): bool
    {
        $place = self::province($row);

        return $place['plate'] !== '' || ProvincePlates::plate($place['name']) !== null;
    }

    /** @param  array<string, mixed>  $row */
    public static function cityMatches(array $row, string $cityId): bool
    {
        if ((string) ($row['city_id'] ?? '') === $cityId) {
            return true;
        }
        $wantedPlate = ltrim(trim($cityId), '0');
        $rowPlate = ltrim(trim((string) ($row['plate_code'] ?? '')), '0');
        if ($wantedPlate !== '' && $rowPlate !== '' && $wantedPlate === $rowPlate) {
            return true;
        }
        $wantedName = ProvincePlates::name($cityId);
        if ($wantedName === null) {
            return false;
        }
        $place = self::province($row);
        if ($place['plate'] !== '' && ltrim($place['plate'], '0') === $wantedPlate) {
            return true;
        }

        return $place['name'] !== '' && TurkishFold::fold($place['name']) === TurkishFold::fold($wantedName);
    }

    /**
     * @param  array<string, mixed>  $row
     * @param  list<string>  $countyLabels
     */
    private static function countyMatches(array $row, array $countyLabels): bool
    {
        $district = TurkishFold::fold(self::districtName($row));
        if ($district === '') {
            return false;
        }
        foreach ($countyLabels as $label) {
            if ($label !== '' && TurkishFold::fold($label) === $district) {
                return true;
            }
        }

        return false;
    }

    /**
     * @param  array<string, mixed>  $row
     * @param  list<string>  $districtIds
     * @param  list<string>  $countyLabels
     */
    private static function districtMatches(array $row, array $districtIds, array $countyLabels): bool
    {
        $neighborhood = self::neighborhoodName($row);
        if ($neighborhood === '') {
            return false;
        }
        $labels = $countyLabels !== [] ? $countyLabels : [self::districtName($row)];
        foreach ($labels as $label) {
            if ($label === '') {
                continue;
            }
            if (in_array(self::neighborhoodId($label, $neighborhood), $districtIds, true)) {
                return true;
            }
        }

        return false;
    }

    /** @param  array<string, mixed>  $row */
    private static function userMatches(array $row, string $userId): bool
    {
        foreach (['user_id', 'consultant_id', 'created_by', 'agent_id'] as $key) {
            if ((string) ($row[$key] ?? '') === $userId) {
                return true;
            }
        }

        return false;
    }

    /** @param  array<string, mixed>  $row */
    private static function area(array $row): ?float
    {
        foreach (['area_m2', 'gross_area', 'net_area', 'clean_area', 'area'] as $key) {
            if (! array_key_exists($key, $row) || $row[$key] === '' || $row[$key] === null) {
                continue;
            }
            $number = self::parseNumber($row[$key]);
            if ($number !== null) {
                return $number;
            }
        }

        return null;
    }

    /** @param  array<string, mixed>  $row */
    private static function districtName(array $row): string
    {
        $name = self::splitCity($row)['district'];
        if ($name !== '') {
            return $name;
        }

        return self::addressParts($row)[1] ?? '';
    }

    /** @param  array<string, mixed>  $row */
    private static function neighborhoodName(array $row): string
    {
        foreach (['neighborhood', 'neighbourhood', 'mahalle'] as $key) {
            $name = trim((string) ($row[$key] ?? ''));
            if ($name !== '') {
                return $name;
            }
        }
        $fromCity = self::placeParts((string) ($row['city'] ?? ''));
        if (isset($fromCity[2])) {
            return $fromCity[2];
        }

        return self::addressParts($row)[2] ?? '';
    }

    /**
     * @param  array<string, mixed>  $row
     * @return list<string>
     */
    private static function addressParts(array $row): array
    {
        return self::placeParts((string) ($row['address_detail'] ?? $row['address'] ?? ''));
    }
}
