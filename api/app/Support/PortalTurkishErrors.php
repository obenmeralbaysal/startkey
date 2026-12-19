<?php

namespace App\Support;

use Illuminate\Http\Request;
use Illuminate\Validation\ValidationException;
use Symfony\Component\HttpFoundation\Response;

/**
 * Fixed Turkish error texts for portal API paths. They do not depend on APP_LOCALE.
 */
final class PortalTurkishErrors
{
    public const UNAUTHENTICATED = 'Oturum bulunamadı. Lütfen yeniden giriş yapın.';

    public const FORBIDDEN = 'Bu işlem için yetkiniz yok.';

    public const ROUTE_NOT_FOUND = 'İstenen adres bulunamadı.';

    public const INVALID = 'Gönderilen bilgiler geçersiz.';

    /** @var array<string, string> */
    private const ATTRIBUTES = [
        'ids' => 'Kayıtlar',
        'ids.*' => 'Kayıt',
        'action' => 'İşlem',
        'dry_run' => 'Kuru çalışma',
        'review' => 'İnceleme durumu',
        'decision' => 'Karar',
        'kind' => 'Tür',
        'office_id' => 'Ofis',
        'q' => 'Arama',
        'page' => 'Sayfa',
        'per_page' => 'Sayfa boyutu',
        'email' => 'E-posta',
        'password' => 'Şifre',
        'name' => 'Ad',
    ];

    public static function isPortalApi(Request $request): bool
    {
        return str_starts_with(trim($request->path(), '/'), 'api/v1/portal');
    }

    public static function validation(ValidationException $e): Response
    {
        $errors = [];
        foreach ($e->validator->failed() as $attribute => $rules) {
            foreach ($rules as $rule => $parameters) {
                $errors[$attribute][] = self::ruleMessage((string) $attribute, (string) $rule, (array) $parameters);
            }
        }

        if ($errors === []) {
            foreach ($e->errors() as $attribute => $messages) {
                foreach ((array) $messages as $message) {
                    $errors[$attribute][] = self::isTurkish((string) $message) ? (string) $message : self::INVALID;
                }
            }
        }

        $first = null;
        foreach ($errors as $messages) {
            $first = $messages[0] ?? null;
            break;
        }

        return response()->json([
            'message' => $first ?? self::INVALID,
            'errors' => $errors,
        ], $e->status);
    }

    /**
     * @param  list<mixed>  $parameters
     */
    private static function ruleMessage(string $attribute, string $rule, array $parameters): string
    {
        $name = self::ATTRIBUTES[$attribute] ?? self::ATTRIBUTES[preg_replace('/\.\d+$/', '.*', $attribute) ?? $attribute] ?? $attribute;
        $p = static fn (int $i): string => isset($parameters[$i]) ? (string) $parameters[$i] : '';
        return match (strtolower($rule)) {
            'required', 'required_if', 'required_unless', 'required_with', 'required_without', 'present', 'filled' => $name.' alanı zorunludur.',
            'array' => $name.' liste olmalıdır.',
            'integer' => $name.' tam sayı olmalıdır.',
            'numeric' => $name.' sayı olmalıdır.',
            'string' => $name.' metin olmalıdır.',
            'boolean' => $name.' doğru ya da yanlış olmalıdır.',
            'email' => $name.' geçerli bir e-posta adresi olmalıdır.',
            'in', 'enum' => 'Seçilen '.$name.' geçersiz.',
            'confirmed' => $name.' tekrarı eşleşmiyor.',
            'min' => $name.' en az '.$p(0).' olmalıdır.',
            'max' => $name.' en fazla '.$p(0).' olabilir.',
            'between' => $name.' '.$p(0).' ile '.$p(1).' arasında olmalıdır.',
            'size' => $name.' '.$p(0).' olmalıdır.',
            default => self::INVALID,
        };
    }

    private static function isTurkish(string $message): bool
    {
        return preg_match('/[çğıöşüÇĞİÖŞÜ]/u', $message) === 1;
    }
}
