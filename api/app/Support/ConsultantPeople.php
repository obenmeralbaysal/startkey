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
    /** @param  array<string, mixed>  $row */
    public static function isOfficeRow(array $row): bool
    {
        return mb_strtolower(trim((string) ($row['type'] ?? '')), 'UTF-8') === 'office';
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
