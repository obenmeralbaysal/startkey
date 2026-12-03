<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use Illuminate\Http\Client\Response as UpstreamResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Http;
use Symfony\Component\HttpFoundation\Response;

class PortalHqController extends Controller
{
    public function users(Request $request): JsonResponse
    {
        $session = $this->session($request);
        if ($session === null) {
            return $this->unauthenticated();
        }
        $query = [];
        foreach (['q', 'office_id', 'role', 'status', 'page', 'per_page'] as $key) {
            $value = $request->query($key);
            if (! is_scalar($value)) {
                continue;
            }
            $value = trim((string) $value);
            if ($value === '') {
                continue;
            }
            if ($key === 'status' && ! in_array($value, ['active', 'passive', 'all'], true)) {
                return $this->invalid(['status' => ['Durum aktif, pasif veya hepsi olmalı.']]);
            }
            if (in_array($key, ['office_id', 'page', 'per_page'], true) && preg_match('/^\d+$/', $value) !== 1) {
                return $this->invalid([$key => ['Sayı olmalı.']]);
            }
            $query[$key] = $value;
        }

        return $this->relay('get', 'desk/team', $query, $session['token']);
    }

    public function updateProfile(Request $request, int $id): JsonResponse
    {
        $session = $this->session($request);
        if ($session === null) {
            return $this->unauthenticated();
        }
        $payload = $this->profilePayload($request);
        if ($payload instanceof JsonResponse) {
            return $payload;
        }

        return $this->relay('put', "desk/offices/{$id}/profile", $payload, $session['token']);
    }

    public function showProfile(Request $request, int $id): JsonResponse
    {
        $session = $this->session($request);
        if ($session === null) {
            return $this->unauthenticated();
        }

        return $this->relay('get', "desk/offices/{$id}/profile", [], $session['token']);
    }

    public function updateMembership(Request $request, int $officeId, int $userId): JsonResponse
    {
        $session = $this->session($request);
        if ($session === null) {
            return $this->unauthenticated();
        }
        $payload = $this->membershipPayload($request);
        if ($payload instanceof JsonResponse) {
            return $payload;
        }

        return $this->relay('put', "desk/offices/{$officeId}/users/{$userId}/membership", $payload, $session['token']);
    }

    public function inventory(Request $request, int $officeId, int $userId): JsonResponse
    {
        $session = $this->session($request);
        if ($session === null) {
            return $this->unauthenticated();
        }

        return $this->relay('get', "desk/offices/{$officeId}/users/{$userId}/inventory", [], $session['token']);
    }

    public function suspend(Request $request, int $officeId, int $userId): JsonResponse
    {
        $session = $this->session($request);
        if ($session === null) {
            return $this->unauthenticated();
        }
        $action = $request->input('portfolio_action');
        $errors = [];
        if (! in_array($action, ['transfer', 'keep'], true)) {
            $errors['portfolio_action'] = ['Portföyleri ne yapalım?'];
        }
        $target = $request->input('transfer_to_user_id');
        if ($action === 'transfer' && $this->positiveInt($target) === null) {
            $errors['transfer_to_user_id'] = ['Devredilecek danışmanı seçin.'];
        }
        $reason = $request->input('reason');
        if ($reason !== null && (! is_string($reason) || mb_strlen($reason) > 500)) {
            $errors['reason'] = ['Neden en fazla 500 karakter olabilir.'];
        }
        if ($errors !== []) {
            return $this->invalid($errors);
        }
        $payload = ['portfolio_action' => $action];
        if ($action === 'transfer') {
            $payload['transfer_to_user_id'] = $this->positiveInt($target);
        }
        if (is_string($reason) && trim($reason) !== '') {
            $payload['reason'] = trim($reason);
        }

        return $this->relay('post', "desk/offices/{$officeId}/users/{$userId}/suspend", $payload, $session['token']);
    }

    public function reactivate(Request $request, int $officeId, int $userId): JsonResponse
    {
        $session = $this->session($request);
        if ($session === null) {
            return $this->unauthenticated();
        }

        return $this->relay('post', "desk/offices/{$officeId}/users/{$userId}/reactivate", [], $session['token']);
    }

    public function offboard(Request $request, int $officeId, int $userId): JsonResponse
    {
        $session = $this->session($request);
        if ($session === null) {
            return $this->unauthenticated();
        }
        $payload = [];
        if ($request->exists('transfer_to_user_id') && $request->input('transfer_to_user_id') !== null && $request->input('transfer_to_user_id') !== '') {
            $target = $this->positiveInt($request->input('transfer_to_user_id'));
            if ($target === null) {
                return $this->invalid(['transfer_to_user_id' => ['Devredilecek danışmanı seçin.']]);
            }
            $payload['transfer_to_user_id'] = $target;
        }
        $reason = $request->input('reason');
        if ($reason !== null && $reason !== '') {
            if (! is_string($reason) || mb_strlen($reason) > 500) {
                return $this->invalid(['reason' => ['Neden en fazla 500 karakter olabilir.']]);
            }
            $payload['reason'] = trim($reason);
        }

        return $this->relay('post', "desk/offices/{$officeId}/users/{$userId}/offboard", $payload, $session['token']);
    }

    public function transferPreview(Request $request, int $officeId): JsonResponse
    {
        $session = $this->session($request);
        if ($session === null) {
            return $this->unauthenticated();
        }
        $payload = $this->transferPayload($request);
        if ($payload instanceof JsonResponse) {
            return $payload;
        }

        return $this->relay('get', "desk/offices/{$officeId}/portfolio-transfer/preview", $payload, $session['token']);
    }

    public function transferPortfolios(Request $request, int $officeId): JsonResponse
    {
        $session = $this->session($request);
        if ($session === null) {
            return $this->unauthenticated();
        }
        $from = $this->positiveInt($request->query('from_user_id'));
        if ($from === null) {
            return $this->invalid(['from_user_id' => ['Eski portföy sahibini seçin.']]);
        }
        $query = ['from_user_id' => $from];
        foreach (['page', 'per_page'] as $key) {
            $value = $request->query($key);
            if ($value === null || $value === '') {
                continue;
            }
            if (! is_string($value) || preg_match('/^\d+$/', $value) !== 1) {
                return $this->invalid([$key => [$key === 'per_page' ? 'En fazla 50.' : 'Sayı olmalı.']]);
            }
            $number = (int) $value;
            if ($number < 1 || ($key === 'per_page' && $number > 50)) {
                return $this->invalid([$key => [$key === 'per_page' ? 'En fazla 50.' : 'Sayı olmalı.']]);
            }
            $query[$key] = $number;
        }
        $term = $request->query('q');
        if ($term !== null && $term !== '') {
            if (! is_string($term)) {
                return $this->invalid(['q' => ['Arama en fazla 100 karakter olabilir.']]);
            }
            $term = trim($term);
            if (mb_strlen($term) > 100) {
                return $this->invalid(['q' => ['Arama en fazla 100 karakter olabilir.']]);
            }
            if ($term !== '') {
                $query['q'] = $term;
            }
        }

        return $this->relay('get', "desk/offices/{$officeId}/portfolio-transfer/portfolios", $query, $session['token']);
    }

    public function transfer(Request $request, int $officeId): JsonResponse
    {
        $session = $this->session($request);
        if ($session === null) {
            return $this->unauthenticated();
        }
        $payload = $this->transferPayload($request);
        if ($payload instanceof JsonResponse) {
            return $payload;
        }

        return $this->relay('post', "desk/offices/{$officeId}/portfolio-transfer", $payload, $session['token']);
    }

    public function showMyk(Request $request, int $userId): JsonResponse
    {
        $session = $this->session($request);
        if ($session === null) {
            return $this->unauthenticated();
        }

        return $this->relay('get', "desk/users/{$userId}/myk-document", [], $session['token']);
    }

    public function storeMyk(Request $request, int $userId): JsonResponse|Response
    {
        $session = $this->session($request);
        if ($session === null) {
            return $this->unauthenticated();
        }
        $file = $request->file('file');
        if (! $file instanceof UploadedFile || ! $file->isValid()) {
            return $this->invalid(['file' => ['pdf, jpg veya png dosyası seçin.']]);
        }
        $extension = strtolower($file->getClientOriginalExtension());
        if (! in_array($extension, ['pdf', 'jpg', 'jpeg', 'png'], true)) {
            return $this->invalid(['file' => ['Belge pdf, jpg veya png olmalı.']]);
        }
        if ($file->getSize() > 10 * 1024 * 1024) {
            return $this->invalid(['file' => ['Belge en fazla 10 MB olabilir.']]);
        }
        $fields = [];
        if ($request->filled('valid_until')) {
            $date = $request->input('valid_until');
            if (! is_string($date) || preg_match('/^\d{4}-\d{2}-\d{2}$/', $date) !== 1) {
                return $this->invalid(['valid_until' => ['Tarih YYYY-AA-GG biçiminde olmalı.']]);
            }
            $fields['valid_until'] = $date;
        }
        if ($request->filled('myk_no')) {
            $number = $request->input('myk_no');
            if (! is_string($number) || mb_strlen(trim($number)) > 40) {
                return $this->invalid(['myk_no' => ['MYK no en fazla 40 karakter olabilir.']]);
            }
            $fields['myk_no'] = trim($number);
        }
        $realPath = $file->getRealPath();
        $contents = is_string($realPath) ? file_get_contents($realPath) : false;
        if ($contents === false) {
            return $this->invalid(['file' => ['Dosya okunamadı.']]);
        }

        return $this->exchangeJson('post', "desk/users/{$userId}/myk-document", $fields, [
            'file' => [
                'contents' => $contents,
                'filename' => $file->getClientOriginalName(),
                'type' => $file->getMimeType() ?: 'application/octet-stream',
            ],
        ], $session['token']);
    }

    public function downloadMyk(Request $request, int $userId): Response
    {
        $session = $this->session($request);
        if ($session === null) {
            return $this->unauthenticated();
        }
        $upstream = $this->callReonix('get', "desk/users/{$userId}/myk-document/download", $session['token'], [], [], true);
        if ($upstream instanceof JsonResponse) {
            return $upstream;
        }
        if ($upstream->failed()) {
            $raw = $upstream->json();

            return $this->upstreamResponse($upstream->status(), is_array($raw) ? $raw : null);
        }
        $disposition = $upstream->header('Content-Disposition');
        if (! is_string($disposition) || $disposition === '' || preg_match('/[\r\n]/', $disposition) === 1) {
            $disposition = 'attachment; filename="myk-belgesi"';
        }
        $type = $upstream->header('Content-Type');

        return response($upstream->body(), 200, [
            'Content-Type' => is_string($type) && $type !== '' ? $type : 'application/octet-stream',
            'Content-Disposition' => $disposition,
        ]);
    }

    public function destroyMyk(Request $request, int $userId): JsonResponse
    {
        $session = $this->session($request);
        if ($session === null) {
            return $this->unauthenticated();
        }

        return $this->relay('delete', "desk/users/{$userId}/myk-document", [], $session['token']);
    }

    public function titles(Request $request): JsonResponse
    {
        $session = $this->session($request);
        if ($session === null) {
            return $this->unauthenticated();
        }

        return $this->relay('get', 'desk/titles/managed', [], $session['token']);
    }

    public function updateTitle(Request $request, int $id): JsonResponse
    {
        $session = $this->session($request);
        if ($session === null) {
            return $this->unauthenticated();
        }
        $name = $request->input('name');
        if (! is_string($name) || trim($name) === '' || mb_strlen(trim($name)) > 100) {
            return $this->invalid(['name' => ['Ünvan adı zorunlu ve en fazla 100 karakter.']]);
        }
        $payload = ['name' => trim($name)];
        if ($request->exists('translations')) {
            $translations = $this->translations($request->input('translations'));
            if ($translations instanceof JsonResponse) {
                return $translations;
            }
            $payload['translations'] = $translations;
        }

        return $this->relay('put', "desk/titles/{$id}", $payload, $session['token']);
    }

    public function orderTitles(Request $request): JsonResponse
    {
        $session = $this->session($request);
        if ($session === null) {
            return $this->unauthenticated();
        }
        $ids = $this->idList($request->input('ids'), 'ids');
        if ($ids instanceof JsonResponse) {
            return $ids;
        }

        return $this->relay('put', 'desk/titles/order', ['ids' => $ids], $session['token']);
    }

    public function regions(Request $request): JsonResponse
    {
        $session = $this->session($request);
        if ($session === null) {
            return $this->unauthenticated();
        }

        return $this->relay('get', 'desk/regions', [], $session['token']);
    }

    public function storeRegion(Request $request): JsonResponse
    {
        $session = $this->session($request);
        if ($session === null) {
            return $this->unauthenticated();
        }
        $payload = $this->regionPayload($request);
        if ($payload instanceof JsonResponse) {
            return $payload;
        }

        return $this->relay('post', 'desk/regions', $payload, $session['token']);
    }

    public function updateRegion(Request $request, int $id): JsonResponse
    {
        $session = $this->session($request);
        if ($session === null) {
            return $this->unauthenticated();
        }
        $payload = $this->regionPayload($request);
        if ($payload instanceof JsonResponse) {
            return $payload;
        }

        return $this->relay('put', "desk/regions/{$id}", $payload, $session['token']);
    }

    public function destroyRegion(Request $request, int $id): JsonResponse
    {
        $session = $this->session($request);
        if ($session === null) {
            return $this->unauthenticated();
        }

        return $this->relay('delete', "desk/regions/{$id}", [], $session['token']);
    }

    /**
     * @param  array<string, mixed>  $data
     */
    private function relay(string $method, string $path, array $data, string $token): JsonResponse
    {
        return $this->jsonFromUpstream($this->callReonix($method, $path, $token, $data));
    }

    /**
     * @param  array<string, mixed>  $fields
     * @param  array<string, array{contents: string, filename: string, type: string}>  $files
     */
    private function exchangeJson(string $method, string $path, array $fields, array $files, string $token): JsonResponse
    {
        return $this->jsonFromUpstream($this->callReonix($method, $path, $token, $fields, $files));
    }

    /**
     * Reonix portal vekili. JSON 15s, dosya ve indirme 60s, bağlantı 3s.
     *
     * @param  array<string, mixed>  $data
     * @param  array<string, array{contents: string, filename: string, type: string}>  $files
     */
    private function callReonix(string $method, string $path, string $token, array $data = [], array $files = [], bool $download = false): UpstreamResponse|JsonResponse
    {
        $base = rtrim((string) config('reonix.base_url'), '/');
        $key = (string) config('reonix.portal_key');
        if ($base === '' || $key === '') {
            return response()->json(['error' => 'unavailable', 'message' => __('messages.portal.unavailable')], 422);
        }

        $pending = Http::withToken($token)
            ->withHeaders([
                'X-Portal-Key' => $key,
                'Accept' => 'application/json',
            ])
            ->connectTimeout(3)
            ->timeout($files !== [] || $download ? 60 : 15);
        $url = $base.'/api/v1/integrations/portal/'.$path;

        try {
            if ($files !== []) {
                foreach ($files as $name => $file) {
                    $pending = $pending->attach($name, $file['contents'], $file['filename'], ['Content-Type' => $file['type']]);
                }
                $parts = [];
                foreach ($data as $name => $value) {
                    if (is_array($value)) {
                        $parts[] = ['name' => (string) $name, 'contents' => json_encode($value) ?: ''];

                        continue;
                    }
                    if ($value === null) {
                        continue;
                    }
                    $parts[] = ['name' => (string) $name, 'contents' => is_bool($value) ? ($value ? '1' : '0') : (string) $value];
                }

                return $pending->send(strtoupper($method), $url, ['multipart' => $parts]);
            }

            if ($download || $method === 'get') {
                return $data === [] ? $pending->get($url) : $pending->get($url, $data);
            }

            return $pending->asJson()->{$method}($url, $data);
        } catch (\Throwable) {
            return response()->json(['error' => 'unavailable', 'message' => __('messages.portal.unavailable')], 422);
        }
    }

    private function jsonFromUpstream(UpstreamResponse|JsonResponse $upstream): JsonResponse
    {
        if ($upstream instanceof JsonResponse) {
            return $upstream;
        }
        $body = $upstream->json();
        if ($upstream->failed() || ! is_array($body)) {
            return $this->upstreamResponse($upstream->status(), is_array($body) ? $body : null);
        }

        return $this->dataResponse($body);
    }

    /**
     * @param  array<string, mixed>  $remote
     */
    private function dataResponse(array $remote): JsonResponse
    {
        $body = ['data' => $remote['data'] ?? null];
        if (array_key_exists('meta', $remote)) {
            $body['meta'] = $remote['meta'];
        }
        if (array_key_exists('pagination', $remote)) {
            $body['pagination'] = $remote['pagination'];
        }

        return response()->json($body);
    }

    /**
     * @param  array<string, mixed>|null  $raw
     */
    private function upstreamResponse(int $status, ?array $raw): JsonResponse
    {
        $code = is_array($raw) && is_string($raw['error'] ?? null) ? $raw['error'] : 'unavailable';
        $errors = is_array($raw) && is_array($raw['errors'] ?? null) ? $raw['errors'] : [];
        $resolved = $status >= 400 && $status < 600 ? $status : 422;

        return $this->errorBody($code, $errors, $resolved);
    }

    /**
     * @param  array<string, mixed>  $errors
     */
    private function errorBody(string $error, array $errors, int $status): JsonResponse
    {
        $detail = $this->firstErrorText($errors);
        $body = ['error' => $error, 'message' => $detail !== '' ? $detail : $this->message($error)];
        if ($errors !== []) {
            $body['errors'] = $errors;
        }

        return response()->json($body, $status);
    }

    private function firstErrorText(mixed $value): string
    {
        if (is_string($value)) {
            return trim($value);
        }
        if (is_array($value)) {
            foreach ($value as $item) {
                $text = $this->firstErrorText($item);
                if ($text !== '') {
                    return $text;
                }
            }
        }

        return '';
    }

    /**
     * @param  array<string, list<string>>  $errors
     */
    private function invalid(array $errors): JsonResponse
    {
        return response()->json([
            'error' => 'validation',
            'message' => 'İşlem tamamlanamadı.',
            'errors' => $errors,
        ], 422);
    }

    private function unauthenticated(): JsonResponse
    {
        return response()->json(['error' => 'unauthenticated', 'message' => __('messages.portal.forbidden')], 401);
    }

    /**
     * @return array<string, mixed>|JsonResponse
     */
    private function profilePayload(Request $request): array|JsonResponse
    {
        $input = $request->all();
        $errors = [];
        $out = [];
        if (array_key_exists('name', $input)) {
            $name = is_string($input['name']) ? trim($input['name']) : '';
            if ($name === '' || mb_strlen($name) > 150) {
                $errors['name'] = ['Ofis adı zorunlu ve en fazla 150 karakter.'];
            } else {
                $out['name'] = $name;
            }
        }
        foreach (['legal_title' => 255, 'tax_office' => 255] as $key => $max) {
            if (! array_key_exists($key, $input)) {
                continue;
            }
            $value = $input[$key];
            if ($value === null || $value === '') {
                $out[$key] = null;
                continue;
            }
            if (! is_string($value) || mb_strlen(trim($value)) > $max) {
                $errors[$key] = ['En fazla '.$max.' karakter olabilir.'];
                continue;
            }
            $out[$key] = trim($value);
        }
        if (array_key_exists('tax_number', $input)) {
            $tax = $input['tax_number'];
            if ($tax === null || $tax === '') {
                $out['tax_number'] = null;
            } elseif (! is_string($tax) || preg_match('/^\d{10,11}$/', trim($tax)) !== 1) {
                $errors['tax_number'] = ['Vergi numarası 10 veya 11 rakam olmalı.'];
            } else {
                $out['tax_number'] = trim($tax);
            }
        }
        if (array_key_exists('phone', $input)) {
            $phone = is_string($input['phone']) ? trim($input['phone']) : '';
            $phoneError = $this->phoneError($input['phone'] ?? null);
            if ($phoneError !== null) {
                $errors['phone'] = [$phoneError];
            } else {
                $out['phone'] = $phone === '' ? null : $phone;
            }
        }
        if (array_key_exists('email', $input)) {
            $email = is_string($input['email']) ? trim($input['email']) : '';
            if ($email === '') {
                $out['email'] = null;
            } elseif (filter_var($email, FILTER_VALIDATE_EMAIL) === false) {
                $errors['email'] = ['Geçerli bir e-posta girin.'];
            } else {
                $out['email'] = $email;
            }
        }
        if (array_key_exists('address', $input)) {
            $address = $input['address'];
            if ($address === null || $address === '') {
                $out['address'] = null;
            } elseif (! is_string($address) || mb_strlen(trim($address)) > 500) {
                $errors['address'] = ['Adres en fazla 500 karakter olabilir.'];
            } else {
                $out['address'] = trim($address);
            }
        }
        if (array_key_exists('office_code', $input)) {
            $code = is_string($input['office_code']) ? strtoupper(trim($input['office_code'])) : '';
            if ($input['office_code'] === null || $code === '') {
                $out['office_code'] = null;
            } elseif (preg_match('/^OF\d{3,8}$/', $code) !== 1) {
                $errors['office_code'] = ['Ofis kodu OF ile başlar ve 3–8 rakam içerir.'];
            } else {
                $out['office_code'] = $code;
            }
        }
        if (array_key_exists('founded_at', $input)) {
            $date = $input['founded_at'];
            if ($date === null || $date === '') {
                $out['founded_at'] = null;
            } elseif (! is_string($date) || preg_match('/^\d{4}-\d{2}-\d{2}$/', $date) !== 1 || $date > now()->toDateString()) {
                $errors['founded_at'] = ['Kuruluş tarihi bugün veya daha eski bir gün olmalı.'];
            } else {
                $out['founded_at'] = $date;
            }
        }
        if (array_key_exists('region_id', $input)) {
            if ($input['region_id'] === null || $input['region_id'] === '') {
                $out['region_id'] = null;
            } else {
                $region = $this->positiveInt($input['region_id']);
                if ($region === null) {
                    $errors['region_id'] = ['Bölge seçin.'];
                } else {
                    $out['region_id'] = $region;
                }
            }
        }
        if ($errors !== []) {
            return $this->invalid($errors);
        }

        return $out;
    }

    /**
     * @return array<string, mixed>|JsonResponse
     */
    private function membershipPayload(Request $request): array|JsonResponse
    {
        $input = $request->all();
        $errors = [];
        $out = [];
        if (array_key_exists('role_id', $input)) {
            $role = $this->positiveInt($input['role_id']);
            if ($role === null) {
                $errors['role_id'] = ['Yetki seçin.'];
            } else {
                $out['role_id'] = $role;
            }
        }
        foreach (['title_id', 'branch_id'] as $key) {
            if (! array_key_exists($key, $input)) {
                continue;
            }
            if ($input[$key] === null || $input[$key] === '') {
                $out[$key] = null;
                continue;
            }
            $id = $this->positiveInt($input[$key]);
            if ($id === null) {
                $errors[$key] = ['Seçim geçersiz.'];
            } else {
                $out[$key] = $id;
            }
        }
        foreach (['ttbs_no', 'myk_no'] as $key) {
            if (! array_key_exists($key, $input)) {
                continue;
            }
            $value = $input[$key];
            if ($value === null || $value === '') {
                $out[$key] = null;
                continue;
            }
            if (! is_string($value) || mb_strlen(trim($value)) > 40) {
                $errors[$key] = ['En fazla 40 karakter olabilir.'];
            } else {
                $out[$key] = trim($value);
            }
        }
        if (array_key_exists('can_publish_without_approval', $input)) {
            $value = $input['can_publish_without_approval'];
            if ($value === null || $value === '') {
                $out['can_publish_without_approval'] = null;
            } elseif (is_bool($value)) {
                $out['can_publish_without_approval'] = $value;
            } else {
                $errors['can_publish_without_approval'] = ['Ofis kuralı, evet veya hayır seçin.'];
            }
        }
        if ($errors !== []) {
            return $this->invalid($errors);
        }

        return $out;
    }

    /**
     * @return array<string, mixed>|JsonResponse
     */
    private function transferPayload(Request $request): array|JsonResponse
    {
        $from = $this->positiveInt($request->input('from_user_id'));
        $to = $this->positiveInt($request->input('to_user_id'));
        $errors = [];
        if ($from === null) {
            $errors['from_user_id'] = ['Eski portföy sahibini seçin.'];
        }
        if ($to === null) {
            $errors['to_user_id'] = ['Yeni portföy sahibini seçin.'];
        }
        if ($from !== null && $to !== null && $from === $to) {
            $errors['to_user_id'] = ['Yeni sahip eskiden farklı olmalı.'];
        }
        $ids = null;
        if ($request->exists('portfolio_ids')) {
            $raw = $request->input('portfolio_ids');
            if (is_array($raw) && $raw === []) {
                $errors['portfolio_ids'] = ['En az bir portföy seçin.'];
            } else {
                $ids = $this->idList($raw, 'portfolio_ids');
                if ($ids instanceof JsonResponse) {
                    return $ids;
                }
            }
        }
        if ($errors !== []) {
            return $this->invalid($errors);
        }
        $payload = ['from_user_id' => $from, 'to_user_id' => $to];
        if (is_array($ids)) {
            $payload['portfolio_ids'] = $ids;
        }

        return $payload;
    }

    /**
     * @return array<string, mixed>|JsonResponse
     */
    private function regionPayload(Request $request): array|JsonResponse
    {
        $name = $request->input('name');
        if (! is_string($name) || trim($name) === '' || mb_strlen(trim($name)) > 120) {
            return $this->invalid(['name' => ['Bölge adı zorunlu ve en fazla 120 karakter.']]);
        }
        $payload = ['name' => trim($name)];
        foreach (['province', 'district'] as $key) {
            if (! $request->exists($key)) {
                continue;
            }
            $value = $request->input($key);
            if ($value === null || $value === '') {
                $payload[$key] = null;
                continue;
            }
            if (! is_string($value) || mb_strlen(trim($value)) > 120) {
                return $this->invalid([$key => ['En fazla 120 karakter olabilir.']]);
            }
            $payload[$key] = trim($value);
        }
        if ($request->exists('office_ids')) {
            $ids = $this->idList($request->input('office_ids') ?? [], 'office_ids');
            if ($ids instanceof JsonResponse) {
                return $ids;
            }
            $payload['office_ids'] = $ids;
        }

        return $payload;
    }

    /**
     * @return array<string, string|null>|JsonResponse
     */
    private function translations(mixed $value): array|JsonResponse
    {
        if (! is_array($value)) {
            return $this->invalid(['translations' => ['Çeviriler nesne olmalı.']]);
        }
        $out = [];
        foreach (['tr', 'en', 'de', 'ru'] as $lang) {
            if (! array_key_exists($lang, $value)) {
                continue;
            }
            $text = $value[$lang];
            if ($text === null || $text === '') {
                $out[$lang] = null;
                continue;
            }
            if (! is_string($text) || mb_strlen(trim($text)) > 100) {
                return $this->invalid(["translations.{$lang}" => ['Çeviri en fazla 100 karakter olabilir.']]);
            }
            $out[$lang] = trim($text);
        }

        return $out;
    }

    /**
     * @return list<int>|JsonResponse
     */
    private function idList(mixed $value, string $key): array|JsonResponse
    {
        if (! is_array($value)) {
            return $this->invalid([$key => ['Liste olmalı.']]);
        }
        $ids = [];
        foreach ($value as $item) {
            $id = $this->positiveInt($item);
            if ($id === null) {
                return $this->invalid([$key => ['Kimlikler sayı olmalı.']]);
            }
            $ids[] = $id;
        }

        return $ids;
    }

    private function phoneError(mixed $value): ?string
    {
        if ($value === null || $value === '') {
            return null;
        }
        if (! is_string($value)) {
            return 'Geçerli bir Türkiye telefonu girin.';
        }
        $raw = trim($value);
        if ($raw === '') {
            return null;
        }
        if (mb_strlen($raw) > 40) {
            return 'Telefon en fazla 40 karakter olabilir.';
        }
        $compact = preg_replace('/[\s()\-]/', '', $raw) ?? '';
        if (preg_match('/^(?:\+90|90|0)?5\d{9}$/', $compact) === 1) {
            return null;
        }
        if (preg_match('/^(?:\+90|90|0)\d{10}$/', $compact) === 1) {
            return null;
        }

        return 'Geçerli bir Türkiye telefonu girin.';
    }

    private function positiveInt(mixed $value): ?int
    {
        if (is_int($value) && $value > 0) {
            return $value;
        }
        if (is_string($value) && preg_match('/^\d+$/', $value) === 1) {
            $number = (int) $value;

            return $number > 0 ? $number : null;
        }

        return null;
    }

    /**
     * @return array{token: string, user?: mixed}|null
     */
    private function session(Request $request): ?array
    {
        $sessionId = $request->cookie('startkey_portal');
        if (! is_string($sessionId) || $sessionId === '') {
            return null;
        }
        $session = Cache::get('portal-session:'.$sessionId);

        return is_array($session) && is_string($session['token'] ?? null) ? $session : null;
    }

    private function message(string $error): string
    {
        $key = 'messages.portal.'.$error;
        $translated = __($key);

        return $translated === $key ? __('messages.portal.unavailable') : $translated;
    }
}
