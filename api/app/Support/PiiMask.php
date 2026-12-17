<?php

namespace App\Support;

final class PiiMask
{
    public static function email(?string $email): ?string
    {
        if ($email === null || $email === '') {
            return null;
        }
        $parts = explode('@', $email, 2);
        $local = $parts[0];
        $domain = $parts[1] ?? '';
        $head = mb_substr($local, 0, 1);

        return $domain === '' ? $head.'***' : $head.'***@'.$domain;
    }

    public static function phone(?string $phone): ?string
    {
        if ($phone === null || $phone === '') {
            return null;
        }
        $digits = preg_replace('/\D+/', '', $phone) ?? '';
        if ($digits === '') {
            return '***';
        }

        return '***'.substr($digits, -2);
    }

    public static function ip(?string $ip): ?string
    {
        if ($ip === null || $ip === '') {
            return null;
        }
        if (str_contains($ip, ':')) {
            $pieces = explode(':', $ip);

            return ($pieces[0] ?? '').':***';
        }
        $pieces = explode('.', $ip);
        if (count($pieces) === 4) {
            return $pieces[0].'.'.$pieces[1].'.'.$pieces[2].'.***';
        }

        return '***';
    }
}
