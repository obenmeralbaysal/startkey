<?php

namespace App\Support;

/**
 * Country of a catalogue office. The Reonix office row has no country column, so the
 * country is read from an explicit field when present, otherwise from the city:
 * foreign cities map to the country ids of the EnteredOfficeCountries lookup
 * (82 Greece, 212 Türkiye, 220 United Kingdom); every other city is Türkiye.
 */
final class OfficeCountries
{
    public const TURKIYE = '212';

    /** @var array<string, string> folded city => country id */
    private const FOREIGN_CITIES = [
        'athens' => '82',
        'atina' => '82',
        'london' => '220',
    ];

    /** @var array<string, string> folded country name => country id */
    private const NAMES = [
        'greece' => '82',
        'yunanistan' => '82',
        'turkiye' => '212',
        'turkey' => '212',
        'united kingdom' => '220',
        'birlesik krallik' => '220',
        'uk' => '220',
    ];

    /**
     * @param  array<string, mixed>  $row
     * @param  callable(array<string, mixed>): list<array{city: string, district: string}>  $locations
     */
    public static function idForRow(array $row, callable $locations): string
    {
        foreach (['country_id', 'countryId'] as $key) {
            $value = trim((string) ($row[$key] ?? ''));
            if ($value !== '') {
                return $value;
            }
        }
        $country = $row['country'] ?? '';
        if (is_array($country)) {
            $country = $country['name'] ?? '';
        }
        $folded = TurkishFold::fold(trim((string) $country));
        if ($folded !== '') {
            return self::NAMES[$folded] ?? (ctype_digit($folded) ? $folded : self::TURKIYE);
        }
        foreach ($locations($row) as $place) {
            $city = TurkishFold::fold((string) ($place['city'] ?? ''));
            if (isset(self::FOREIGN_CITIES[$city])) {
                return self::FOREIGN_CITIES[$city];
            }
        }

        return self::TURKIYE;
    }

    /** @return list<array{id: string, name: string}> */
    public static function options(string $locale): array
    {
        return match ($locale) {
            'en' => [['id' => '82', 'name' => 'Greece'], ['id' => '212', 'name' => 'Türkiye'], ['id' => '220', 'name' => 'United Kingdom']],
            'de' => [['id' => '82', 'name' => 'Griechenland'], ['id' => '212', 'name' => 'Türkei'], ['id' => '220', 'name' => 'Vereinigtes Königreich']],
            default => [['id' => '82', 'name' => 'Yunanistan'], ['id' => '212', 'name' => 'Türkiye'], ['id' => '220', 'name' => 'Birleşik Krallık']],
        };
    }
}
