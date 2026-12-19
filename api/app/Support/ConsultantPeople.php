<?php

namespace App\Support;

/**
 * People in the public consultant catalogue.
 *
 * Office rows are not people. The same person may appear once per office;
 * the list and the homepage counter both keep one entry per person.
 */
final class ConsultantPeople
{
    /**
     * A catalogue type may be a string, number, bool, null, or a nested list.
     * The row is an office when any text or number inside it is "office"
     * after trim and lower case. Null, an empty list, and every other value
     * are a person. Non-scalars are never cast, so a list cannot raise
     * "Array to string conversion".
     *
     * @param  array<string, mixed>  $row
     */
    public static function isOfficeRow(array $row): bool
    {
        return self::typeMarksOffice($row['type'] ?? null);
    }

    private static function typeMarksOffice(mixed $type): bool
    {
        if (is_array($type)) {
            foreach ($type as $value) {
                if (self::typeMarksOffice($value)) {
                    return true;
                }
            }

            return false;
        }

        if (! is_string($type) && ! is_int($type) && ! is_float($type) && ! is_bool($type)) {
            return false;
        }

        return mb_strtolower(trim((string) $type), 'UTF-8') === 'office';
    }

    /** @param  array<string, mixed>  $row */
    public static function personKey(array $row): string
    {
        $userId = (int) ($row['user_id'] ?? 0);
        if ($userId <= 0 && preg_match('/^(\d+)-\d+$/', (string) ($row['id'] ?? ''), $match)) {
            $userId = (int) $match[1];
        }

        return $userId > 0 ? (string) $userId : trim((string) ($row['id'] ?? ''));
    }

    /**
     * Office rows are left out. Rows that share a person key count once.
     * A row with no key stays its own person, matching the list.
     *
     * @param  array<mixed>  $rows
     */
    public static function count(array $rows): int
    {
        $seen = [];
        $total = 0;
        foreach ($rows as $row) {
            if (! is_array($row) || self::isOfficeRow($row)) {
                continue;
            }
            $key = self::personKey($row);
            if ($key === '') {
                $total++;

                continue;
            }
            if (isset($seen[$key])) {
                continue;
            }
            $seen[$key] = true;
            $total++;
        }

        return $total;
    }
}
