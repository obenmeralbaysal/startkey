<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Services\ReonixClient;
use App\Services\ReonixException;
use App\Support\WatermarkFlags;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Str;

class PortalSessionController extends Controller
{
    public function __construct(private readonly ReonixClient $reonix) {}

    public function forgotPassword(Request $request): JsonResponse
    {
        $data = $request->validate([
            'email' => ['required', 'email'],
        ]);

        try {
            $this->reonix->post('forgot-password', [
                'email' => mb_strtolower($data['email']),
            ]);
        } catch (ReonixException) {
            return response()->json(['message' => __('messages.portal.unavailable')], 422);
        }

        return response()->json(['message' => __('messages.portal.password_reset_sent')]);
    }

    public function resetPassword(Request $request): JsonResponse
    {
        $data = $request->validate([
            'token' => ['required', 'string'],
            'password' => ['required', 'string', 'min:8', 'confirmed'],
            'password_confirmation' => ['required', 'string'],
        ]);

        try {
            $this->reonix->post('reset-password', [
                'token' => $data['token'],
                'password' => $data['password'],
                'password_confirmation' => $data['password_confirmation'],
            ]);
        } catch (ReonixException $e) {
            return response()->json(['message' => $this->message($e->error)], 422);
        }

        return response()->json(['message' => __('messages.portal.password_reset_done')]);
    }

    public function store(Request $request): JsonResponse
    {
        $data = $request->validate([
            'email' => ['required', 'email'],
            'password' => ['required', 'string'],
        ]);

        try {
            $remote = $this->reonix->post('session', [
                'email' => mb_strtolower($data['email']),
                'password' => $data['password'],
            ]);
        } catch (ReonixException $e) {
            return response()->json(['message' => $this->message($e->error)], 422);
        }

        $user = $remote['data']['user'] ?? null;
        $token = $remote['data']['token'] ?? null;
        if (! is_array($user) || ! is_string($token) || $token === '') {
            return response()->json(['message' => __('messages.portal.unavailable')], 422);
        }

        $sessionId = Str::random(40);
        Cache::put($this->cacheKey($sessionId), [
            'token' => $token,
            'user' => $user,
        ], now()->addHours(12));

        return response()->json(['data' => ['user' => $user]])
            ->cookie('startkey_portal', $sessionId, 60 * 12, '/', null, false, true, false, 'lax');
    }

    public function show(Request $request): JsonResponse
    {
        $session = $this->session($request);
        if ($session === null) {
            return response()->json(['message' => trans('messages.portal.forbidden', [], 'tr')], 401);
        }

        return response()->json(['data' => ['user' => $session['user']]]);
    }

    public function destroy(Request $request): JsonResponse
    {
        $sessionId = $request->cookie('startkey_portal');
        if (is_string($sessionId) && $sessionId !== '') {
            Cache::forget($this->cacheKey($sessionId));
        }

        return response()->json(['data' => ['ok' => true]])->withoutCookie('startkey_portal');
    }

    public function applications(Request $request): JsonResponse
    {
        return $this->proxy($request, 'get', 'applications');
    }

    public function openOffice(Request $request, int $id): JsonResponse
    {
        $data = $request->validate([
            'office_name' => ['required', 'string', 'max:200'],
            'package' => ['nullable', 'string', 'max:80'],
        ]);

        return $this->proxy($request, 'post', "applications/{$id}/open-office", $data);
    }

    public function packages(Request $request): JsonResponse
    {
        return $this->proxy($request, 'get', 'packages');
    }

    public function updatePackage(Request $request, int $id): JsonResponse
    {
        $data = $request->validate([
            'package' => ['required', 'string', 'max:80'],
        ]);

        return $this->proxy($request, 'put', "offices/{$id}/package", $data);
    }

    public function consultantApplications(Request $request): JsonResponse
    {
        return $this->proxy($request, 'get', 'consultant-applications');
    }

    public function acceptConsultant(Request $request, int $id): JsonResponse
    {
        return $this->proxy($request, 'post', "consultant-applications/{$id}/accept");
    }

    public function storeBroker(Request $request, int $id): JsonResponse
    {
        return $this->storeMember($request, $id, 'brokers');
    }

    public function storeAgent(Request $request, int $id): JsonResponse
    {
        return $this->storeMember($request, $id, 'agents');
    }

    public function officeUsers(Request $request, int $id): JsonResponse
    {
        return $this->proxy($request, 'get', "offices/{$id}/users");
    }

    public function updateOfficeUser(Request $request, int $officeId, int $userId): JsonResponse
    {
        $data = $request->validate([
            'first_name' => ['required', 'string', 'max:100'],
            'last_name' => ['required', 'string', 'max:100'],
            'email' => ['required', 'email', 'max:200'],
            'phone' => ['nullable', 'string', 'max:40'],
        ]);

        return $this->proxy($request, 'put', "offices/{$officeId}/users/{$userId}", $data);
    }

    public function updateOfficeUserPassword(Request $request, int $officeId, int $userId): JsonResponse
    {
        $data = $request->validate([
            'password' => ['required', 'string', 'min:8', 'max:200'],
        ]);

        return $this->proxy($request, 'put', "offices/{$officeId}/users/{$userId}/password", $data);
    }

    public function deskOffices(Request $request): JsonResponse
    {
        return $this->proxy($request, 'get', 'desk/offices');
    }

    public function deskStoreOffice(Request $request): JsonResponse
    {
        $data = $request->validate([
            'office_name' => ['required', 'string', 'max:200'],
            'phone' => ['nullable', 'string', 'max:40'],
            'email' => ['nullable', 'email', 'max:200'],
            'address' => ['nullable', 'string', 'max:500'],
            'owner_first_name' => ['nullable', 'string', 'max:100'],
            'owner_last_name' => ['nullable', 'string', 'max:100'],
            'owner_email' => ['nullable', 'email', 'max:200'],
            'owner_phone' => ['nullable', 'string', 'max:40'],
            'package' => ['nullable', 'string', 'max:80'],
        ]);

        return $this->proxyCreated($request, 'desk/offices', $data, 'Ofis eklendi.');
    }

    public function deskStoreConsultant(Request $request): JsonResponse
    {
        $data = $request->validate([
            'office_id' => ['required', 'integer', 'min:1'],
            'first_name' => ['required', 'string', 'max:100'],
            'last_name' => ['required', 'string', 'max:100'],
            'email' => ['required', 'email', 'max:200'],
            'phone' => ['nullable', 'string', 'max:40'],
            'role' => ['nullable', 'in:owner,office_manager,agent'],
            'role_id' => ['nullable', 'integer', 'min:1'],
            'title_id' => ['nullable', 'integer', 'min:1'],
        ]);

        return $this->proxyCreated($request, 'desk/consultants', $data, 'Danışman eklendi.');
    }

    public function deskRoles(Request $request): JsonResponse
    {
        return $this->deskIndex($request, 'desk/roles', ['office_id']);
    }

    public function deskRolePermissions(Request $request): JsonResponse
    {
        return $this->proxy($request, 'get', 'desk/role-permissions');
    }

    public function deskStoreRole(Request $request): JsonResponse
    {
        $data = $request->validate([
            'name' => ['required', 'string', 'max:100'],
            'scope_type' => ['nullable', 'in:network,office'],
            'scope_id' => ['nullable', 'integer', 'min:1'],
            'permissions' => ['nullable', 'array'],
            'permissions.*' => ['string', 'max:100'],
        ]);

        return $this->proxyCreated($request, 'desk/roles', $data, 'Rol eklendi.');
    }

    public function deskTitles(Request $request): JsonResponse
    {
        return $this->proxy($request, 'get', 'desk/titles');
    }

    public function deskStoreTitle(Request $request): JsonResponse
    {
        $data = $request->validate([
            'name' => ['required', 'string', 'max:100'],
        ]);

        return $this->proxyCreated($request, 'desk/titles', $data, 'Ünvan eklendi.');
    }

    public function deskStats(Request $request): JsonResponse
    {
        return $this->proxy($request, 'get', 'desk/stats');
    }

    public function deskConsultants(Request $request): JsonResponse
    {
        return $this->deskIndex($request, 'desk/consultants', ['page', 'per_page', 'q', 'office_id']);
    }

    public function deskPortfolios(Request $request): JsonResponse
    {
        return $this->deskIndex($request, 'desk/portfolios', ['page', 'per_page', 'q', 'office_id', 'status'], true);
    }

    public function deskPortfolioCounts(Request $request): JsonResponse
    {
        $session = $this->session($request);
        if ($session === null) {
            return response()->json(['message' => trans('messages.portal.forbidden', [], 'tr')], 401);
        }

        try {
            $remote = $this->reonix->get('desk/portfolios/counts', [], $session['token']);
        } catch (ReonixException $e) {
            return $this->proxyFailure($e);
        }

        return response()->json([
            'counts' => $this->portfolioCounts($remote) ?? [
                'pending' => 0,
                'listed' => 0,
                'held' => 0,
            ],
        ]);
    }

    public function deskPortfolioApprove(Request $request, int $id): JsonResponse
    {
        return $this->proxy($request, 'post', "desk/portfolios/{$id}/approve");
    }

    public function deskPortfolioCatalogueBatch(Request $request): JsonResponse
    {
        $data = $request->validate([
            'ids' => ['required', 'array', 'min:1'],
            'ids.*' => ['integer', 'min:1'],
            'action' => ['required', 'in:approve,hold'],
        ]);

        return $this->proxy($request, 'post', 'desk/portfolios/catalogue-batch', [
            'ids' => array_values($data['ids']),
            'action' => $data['action'],
        ]);
    }

    public function deskImportReviews(Request $request): JsonResponse
    {
        return $this->deskIndex($request, 'desk/portfolios/import-reviews', [
            'review',
            'decision',
            'kind',
            'office_id',
            'q',
            'page',
            'per_page',
        ], true, ['pending', 'reviewed']);
    }

    public function deskPortfolioImportReview(Request $request, int $id): JsonResponse
    {
        return $this->proxy($request, 'post', "desk/portfolios/{$id}/import-review");
    }

    public function deskPortfolioImportReviewBatch(Request $request): JsonResponse
    {
        $data = $request->validate([
            'ids' => ['required', 'array', 'min:1', 'max:200'],
            'ids.*' => ['integer', 'min:1'],
            'dry_run' => ['sometimes', 'boolean'],
        ]);

        $payload = ['ids' => array_values($data['ids'])];
        if (array_key_exists('dry_run', $data)) {
            $payload['dry_run'] = (bool) $data['dry_run'];
        }

        return $this->proxy($request, 'post', 'desk/portfolios/import-review-batch', $payload);
    }


    public function officeLogo(Request $request, int $id): JsonResponse
    {
        return $this->proxyUpload($request, "offices/{$id}/logo", 'logo');
    }

    public function deleteOfficeLogo(Request $request, int $id): JsonResponse
    {
        return $this->proxyDelete($request, "offices/{$id}/logo", 'Görsel kaldırıldı.');
    }

    public function officeUserPhoto(Request $request, int $officeId, int $userId): JsonResponse
    {
        return $this->proxyUpload($request, "offices/{$officeId}/users/{$userId}/photo", 'photo');
    }

    public function deleteOfficeUserPhoto(Request $request, int $officeId, int $userId): JsonResponse
    {
        return $this->proxyDelete($request, "offices/{$officeId}/users/{$userId}/photo", 'Görsel kaldırıldı.');
    }

    public function officePresence(Request $request, int $id): JsonResponse
    {
        $data = $request->validate([
            'presence' => ['required', 'in:active,hidden,passive,archived'],
        ]);

        return $this->proxy($request, 'put', "offices/{$id}/presence", $data);
    }

    public function officeCurrency(Request $request, int $id): JsonResponse
    {
        $data = $request->validate([
            'currency' => ['required', 'in:TRY,USD,EUR,GBP,AZN'],
        ]);

        return $this->proxy($request, 'put', "offices/{$id}/currency", $data);
    }

    public function officeLocation(Request $request, int $id): JsonResponse
    {
        $data = $request->validate([
            'latitude' => ['present', 'nullable', 'numeric', 'between:-90,90', 'required_with:longitude'],
            'longitude' => ['present', 'nullable', 'numeric', 'between:-180,180', 'required_with:latitude'],
        ]);

        return $this->proxy($request, 'put', "offices/{$id}/location", $data);
    }

    public function portfolioCatalogue(Request $request, int $id): JsonResponse
    {
        $data = $request->validate(['held' => ['required', 'boolean']]);

        return $this->proxy($request, 'post', "portfolios/{$id}/catalogue", $data);
    }

    public function storeInvoice(Request $request, int $id): JsonResponse
    {
        $data = $request->validate([
            'description' => ['required', 'string', 'max:190'],
            'amount' => ['required', 'numeric', 'min:0.01', 'max:10000000'],
            'due_in_days' => ['nullable', 'integer', 'min:1', 'max:90'],
        ]);

        return $this->proxy($request, 'post', "offices/{$id}/invoices", $data);
    }

    public function payInvoice(Request $request, int $id): JsonResponse
    {
        $data = $request->validate([
            'amount' => ['required', 'numeric', 'min:0.01', 'max:10000000'],
        ]);

        return $this->proxy($request, 'post', "invoices/{$id}/payments", $data);
    }

    public function storeLimitRequest(Request $request, int $id): JsonResponse
    {
        $data = $request->validate([
            'resource' => ['required', 'in:portfolios,users,contacts,branches'],
            'quantity' => ['required', 'integer', 'min:1', 'max:10000'],
            'note' => ['required', 'string', 'max:500'],
        ]);

        return $this->proxy($request, 'post', "offices/{$id}/limit-requests", $data);
    }


    public function duesSettings(Request $request): JsonResponse
    {
        return $this->proxy($request, 'get', 'dues/settings');
    }

    public function updateDuesSettings(Request $request): JsonResponse
    {
        $data = $request->validate([
            'default_royalty_rate' => ['sometimes', 'numeric', 'min:0', 'max:100'],
            'default_office_monthly_fee' => ['sometimes', 'numeric', 'min:0'],
            'late_fee_monthly_percent' => ['sometimes', 'numeric', 'min:0', 'max:100'],
            'vat_rate' => ['sometimes', 'numeric', 'min:0', 'max:100'],
            'dues_scheduler_enabled' => ['sometimes', 'boolean'],
        ]);

        $response = $this->proxy($request, 'put', 'dues/settings', $data);
        if ($response->getStatusCode() >= 200 && $response->getStatusCode() < 300) {
            $payload = json_decode($response->getContent(), true);
            if (is_array($payload)) {
                $payload['message'] = 'Ayarlar kaydedildi.';

                return response()->json($payload);
            }
        }

        return $response;
    }

    public function duesOffices(Request $request): JsonResponse
    {
        return $this->proxy($request, 'get', 'dues/offices');
    }

    public function duesOffice(Request $request, int $id): JsonResponse
    {
        return $this->proxy($request, 'get', "dues/offices/{$id}");
    }

    public function updateDuesOfficeFee(Request $request, int $id): JsonResponse
    {
        $data = $request->validate([
            'monthly_dues' => ['present', 'nullable', 'numeric', 'min:0'],
        ]);
        $response = $this->proxy($request, 'put', "dues/offices/{$id}", $data);
        if ($response->getStatusCode() >= 200 && $response->getStatusCode() < 300) {
            $payload = json_decode($response->getContent(), true);
            if (is_array($payload)) {
                $payload['message'] = 'Ofis aidatı kaydedildi.';

                return response()->json($payload);
            }
        }

        return $response;
    }

    public function duesCharge(Request $request, int $id): JsonResponse
    {
        $data = $request->validate([
            'amount' => ['required', 'numeric', 'min:0.01', 'max:10000000'],
            'description' => ['required', 'string', 'max:255'],
            'type' => ['sometimes', 'in:dues,royalty,late_fee'],
            'due_in_days' => ['sometimes', 'integer', 'min:0', 'max:365'],
        ]);

        return $this->proxyCreated($request, "dues/offices/{$id}/charges", $data, 'Borçlandırma kaydedildi.');
    }

    public function duesCollect(Request $request, int $id): JsonResponse
    {
        $data = $request->validate([
            'amount' => ['required', 'numeric', 'min:0.01', 'max:10000000'],
            'description' => ['nullable', 'string', 'max:255'],
            'method' => ['sometimes', 'in:eft,havale'],
        ]);

        return $this->proxyCreated($request, "dues/offices/{$id}/collections", $data, 'Tahsilat kaydedildi.');
    }

    public function duesAdjust(Request $request, int $id): JsonResponse
    {
        $data = $request->validate([
            'amount' => ['required', 'numeric', 'min:0.01', 'max:10000000'],
            'direction' => ['required', 'in:debit,credit'],
            'description' => ['required', 'string', 'max:255'],
        ]);

        return $this->proxyCreated($request, "dues/offices/{$id}/adjustments", $data, 'Düzeltme kaydedildi.');
    }

    private function storeMember(Request $request, int $id, string $kind): JsonResponse
    {
        $data = $request->validate([
            'first_name' => ['required', 'string', 'max:100'],
            'last_name' => ['required', 'string', 'max:100'],
            'email' => ['required', 'email', 'max:200'],
            'phone' => ['nullable', 'string', 'max:40'],
        ]);

        return $this->proxy($request, 'post', "offices/{$id}/{$kind}", $data);
    }

    /**
     * Desk lists keep upstream pagination. `proxy()` returns only `data`,
     * so portfolio `counts` are copied here when Reonix sends them.
     *
     * @param  list<string>  $keys
     * @param  list<string>|null  $countKeys
     */
    private function deskIndex(Request $request, string $path, array $keys, bool $withCounts = false, ?array $countKeys = null): JsonResponse
    {
        $session = $this->session($request);
        if ($session === null) {
            return response()->json(['message' => trans('messages.portal.forbidden', [], 'tr')], 401);
        }

        $query = [];
        foreach ($keys as $key) {
            $value = $request->query($key);
            if (! is_scalar($value)) {
                continue;
            }
            $value = trim((string) $value);
            if ($value === '') {
                continue;
            }
            $query[$key] = $value;
        }

        try {
            $remote = $this->reonix->get($path, $query, $session['token']);
        } catch (ReonixException $e) {
            return $this->proxyFailure($e);
        }

        $rows = $remote['data'] ?? [];
        if (! is_array($rows) || array_is_list($rows) === false) {
            $rows = [];
        }

        $pagination = is_array($remote['pagination'] ?? null) ? $remote['pagination'] : [
            'current_page' => 1,
            'per_page' => 20,
            'total_items' => 0,
            'total_pages' => 0,
        ];

        $body = [
            'data' => $rows,
            'pagination' => $pagination,
        ];
        if ($withCounts) {
            $counts = $countKeys === null
                ? $this->portfolioCounts($remote)
                : $this->namedCounts($remote, $countKeys);
            if ($counts !== null) {
                $body['counts'] = $counts;
            }
        }

        return response()->json($body);
    }

    /**
     * @param  array<string, mixed>  $remote
     * @param  list<string>  $keys
     * @return array<string, int>|null
     */
    private function namedCounts(array $remote, array $keys): ?array
    {
        $source = $remote['counts'] ?? null;
        if (! is_array($source)) {
            return null;
        }

        $counts = [];
        foreach ($keys as $key) {
            $counts[$key] = $this->countValue($source[$key] ?? 0);
        }

        return $counts;
    }

    /**
     * @param  array<string, mixed>  $remote
     * @return array{pending: int, listed: int, held: int}|null
     */
    private function portfolioCounts(array $remote): ?array
    {
        $sources = [];
        if (is_array($remote['counts'] ?? null)) {
            $sources[] = $remote['counts'];
        }
        $data = $remote['data'] ?? null;
        if (is_array($data) && array_is_list($data) === false) {
            if (is_array($data['counts'] ?? null)) {
                $sources[] = $data['counts'];
            }
            $sources[] = $data;
        }

        foreach ($sources as $source) {
            $counts = $this->normalizePortfolioCounts($source);
            if ($counts !== null) {
                return $counts;
            }
        }

        return null;
    }

    /**
     * @param  array<string, mixed>  $source
     * @return array{pending: int, listed: int, held: int}|null
     */
    private function normalizePortfolioCounts(array $source): ?array
    {
        $keys = ['pending', 'listed', 'held'];
        $present = false;
        foreach ($keys as $key) {
            if (array_key_exists($key, $source)) {
                $present = true;
                break;
            }
        }
        if (! $present) {
            return null;
        }

        $counts = [];
        foreach ($keys as $key) {
            $counts[$key] = $this->countValue($source[$key] ?? 0);
        }

        return $counts;
    }

    private function countValue(mixed $value): int
    {
        if (is_int($value)) {
            return max(0, $value);
        }
        if (is_float($value) || (is_string($value) && is_numeric($value))) {
            return max(0, (int) $value);
        }

        return 0;
    }

    private function proxyCreated(Request $request, string $path, array $data, string $message): JsonResponse
    {
        $response = $this->proxy($request, 'post', $path, $data);
        if ($response->getStatusCode() < 200 || $response->getStatusCode() >= 300) {
            return $response;
        }

        $payload = json_decode($response->getContent(), true);
        if (! is_array($payload)) {
            return $response;
        }
        $payload['message'] = $message;

        return response()->json($payload, 201);
    }


    private function proxyUpload(Request $request, string $path, string $fileField): JsonResponse
    {
        $session = $this->session($request);
        if ($session === null) {
            return response()->json(['message' => trans('messages.portal.forbidden', [], 'tr')], 401);
        }
        $file = $request->file($fileField) ?? $request->file('file');
        if (! $file instanceof UploadedFile || ! $file->isValid()) {
            return response()->json(['message' => 'Görsel gerekli.'], 422);
        }
        $realPath = $file->getRealPath();
        $contents = is_string($realPath) ? file_get_contents($realPath) : false;
        if ($contents === false) {
            return response()->json(['message' => 'Görsel okunamadı.'], 422);
        }
        $files = [
            $fileField => [
                'contents' => $contents,
                'filename' => $file->getClientOriginalName(),
                'type' => $file->getMimeType() ?: 'application/octet-stream',
            ],
        ];
        try {
            $upstream = $this->reonix->exchange('post', $path, [], [], $files, $session['token']);
        } catch (ReonixException) {
            return response()->json(['message' => __('messages.portal.unavailable')], 422);
        }
        $payload = $upstream->json();
        $payload = is_array($payload) ? $payload : [];
        $status = $upstream->status();
        if ($status < 200 || $status >= 300) {
            $error = is_string($payload['error'] ?? null) ? $payload['error'] : 'unavailable';
            $message = is_string($payload['message'] ?? null) ? $payload['message'] : $this->message($error);

            return response()->json(['message' => $message], $status >= 400 && $status < 600 ? $status : 422);
        }
        if (! isset($payload['message'])) {
            $payload['message'] = 'Kaydedildi.';
        }

        return response()->json($payload, $status);
    }

    private function proxyDelete(Request $request, string $path, string $fallbackMessage): JsonResponse
    {
        $session = $this->session($request);
        if ($session === null) {
            return response()->json(['message' => trans('messages.portal.forbidden', [], 'tr')], 401);
        }
        try {
            $remote = $this->reonix->delete($path, [], $session['token']);
        } catch (ReonixException $e) {
            $status = $e->error === 'forbidden' ? 403 : ($e->status >= 400 && $e->status < 600 ? $e->status : 422);

            return response()->json(['message' => $this->message($e->error)], $status);
        }
        if (! isset($remote['message'])) {
            $remote['message'] = $fallbackMessage;
        }

        return response()->json($remote);
    }

    private function proxy(Request $request, string $method, string $path, array $data = []): JsonResponse
    {
        $session = $this->session($request);
        if ($session === null) {
            return response()->json(['message' => trans('messages.portal.forbidden', [], 'tr')], 401);
        }

        try {
            $remote = $this->reonix->{$method}($path, $data, $session['token']);
        } catch (ReonixException $e) {
            return $this->proxyFailure($e);
        }

        $payload = $remote['data'] ?? null;
        if (is_array($payload) && str_contains($path, 'portfolio')) {
            $ensured = WatermarkFlags::ensure($payload, null, str_contains($path, '/media'));
            if (is_array($ensured)) {
                $payload = $ensured;
            }
        }

        return response()->json(['data' => $payload]);
    }

    private function session(Request $request): ?array
    {
        $sessionId = $request->cookie('startkey_portal');
        if (! is_string($sessionId) || $sessionId === '') {
            return null;
        }
        $session = Cache::get($this->cacheKey($sessionId));

        return is_array($session) && is_string($session['token'] ?? null) ? $session : null;
    }

    private function cacheKey(string $sessionId): string
    {
        return 'portal-session:'.$sessionId;
    }

    /**
     * Desk/portal proxy errors in Turkish. Reonix's own message is passed on when
     * it is Turkish; otherwise a Turkish fallback is used. Status is kept.
     */
    private function proxyFailure(ReonixException $e): JsonResponse
    {
        $forbidden = $e->error === 'forbidden' || $e->error === 'read_only_role' || $e->status === 403;
        $status = $forbidden ? 403 : ($e->status >= 400 && $e->status < 600 ? $e->status : 422);
        $upstream = is_string($e->upstreamMessage) ? trim($e->upstreamMessage) : '';
        $turkishUpstream = $upstream !== '' && preg_match('/[çğıöşüÇĞİÖŞÜ]/u', $upstream) === 1;

        if ($status === 403) {
            $message = trans('messages.portal.forbidden', [], 'tr');
        } elseif ($status === 404) {
            $message = $turkishUpstream ? $upstream : trans('messages.portal.not_found', [], 'tr');
        } elseif ($status === 422) {
            $known = trans('messages.portal.'.$e->error, [], 'tr');
            $hasKnown = $known !== 'messages.portal.'.$e->error && $e->error !== 'unavailable';
            $message = $turkishUpstream ? $upstream : ($hasKnown ? $known : 'Gönderilen bilgiler geçersiz.');
        } else {
            $message = $turkishUpstream ? $upstream : $this->message($e->error);
        }

        return response()->json(['message' => $message], $status);
    }

    private function message(string $error): string
    {
        $key = 'messages.portal.'.$error;
        $translated = trans($key, [], 'tr');

        return $translated === $key ? trans('messages.portal.unavailable', [], 'tr') : $translated;
    }
}
