<?php

namespace App\Support;

/**
 * Public application forms: a phone must be a callable number.
 * Turkish numbers are 10 national digits starting with 2-5, optionally with
 * a leading 0, 90, +90 or 0090. Other countries are accepted only when the
 * number is written in international form (+ or 00) with 8-15 digits.
 */
final class ApplicationPhone
{
    public const MESSAGE = 'Geçerli bir telefon numarası girin (örn. 0532 123 45 67).';

    public static function isValid(mixed $phone): bool
    {
        if (! is_string($phone) && ! is_int($phone)) {
            return false;
        }
        $raw = trim((string) $phone);
        if ($raw === '' || preg_match('/[^\d\s()+\-.\/]/u', $raw) === 1) {
            return false;
        }
        $international = str_starts_with($raw, '+');
        $digits = preg_replace('/\D+/', '', $raw) ?? '';
        if (str_starts_with($digits, '00')) {
            $international = true;
            $digits = substr($digits, 2);
        }

        if (str_starts_with($digits, '90') && strlen($digits) === 12) {
            $national = substr($digits, 2);
        } elseif (str_starts_with($digits, '0') && strlen($digits) === 11) {
            $national = substr($digits, 1);
        } elseif (strlen($digits) === 10 && ! $international) {
            $national = $digits;
        } else {
            $national = null;
        }

        if ($national !== null && preg_match('/^[2-5]\d{9}$/', $national) === 1) {
            return true;
        }

        if ($international && ! str_starts_with($digits, '90')) {
            return strlen($digits) >= 8 && strlen($digits) <= 15;
        }

        return false;
    }

    /** @return \Closure(string, mixed, \Closure): void */
    public static function rule(): \Closure
    {
        return static function (string $attribute, mixed $value, \Closure $fail): void {
            if (! self::isValid($value)) {
                $fail(self::MESSAGE);
            }
        };
    }
}
