<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Services\ReonixClient;
use App\Services\ReonixException;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cache;

class PortalFinanceController extends Controller
{
    public function __construct(private readonly ReonixClient $reonix) {}

    public function invoices(Request $request): JsonResponse
    {
        $session = $this->gate($request);
        if ($session instanceof JsonResponse) {
            return $session;
        }
        $query = $this->only($request, [
            'office_id' => 'id',
            'status' => 'invoice_status',
            'date_from' => 'date',
            'date_to' => 'date',
            'amount_min' => 'amount',
            'amount_max' => 'amount',
            'include_passive' => 'flag',
            'page' => 'page',
            'per_page' => 'per_page',
        ]);
        if ($query instanceof JsonResponse) {
            return $query;
        }

        return $this->forward($session, 'get', 'desk/finance/invoices', $query);
    }

    public function invoice(Request $request, int $id): JsonResponse
    {
        $session = $this->gate($request);
        if ($session instanceof JsonResponse) {
            return $session;
        }

        return $this->forward($session, 'get', "desk/finance/invoices/{$id}");
    }

    public function cari(Request $request): JsonResponse
    {
        $session = $this->gate($request);
        if ($session instanceof JsonResponse) {
            return $session;
        }
        $query = $this->only($request, [
            'search' => 'search',
            'include_passive' => 'flag',
            'page' => 'page',
            'per_page' => 'per_page',
        ]);
        if ($query instanceof JsonResponse) {
            return $query;
        }

        return $this->forward($session, 'get', 'desk/finance/cari', $query);
    }

    public function statement(Request $request, int $officeId): JsonResponse
    {
        $session = $this->gate($request);
        if ($session instanceof JsonResponse) {
            return $session;
        }
        $query = $this->only($request, [
            'date_from' => 'date',
            'date_to' => 'date',
        ]);
        if ($query instanceof JsonResponse) {
            return $query;
        }

        return $this->forward($session, 'get', "desk/finance/cari/{$officeId}/statement", $query);
    }

    public function bankAccounts(Request $request): JsonResponse
    {
        $session = $this->gate($request);
        if ($session instanceof JsonResponse) {
            return $session;
        }

        return $this->forward($session, 'get', 'desk/finance/bank-accounts');
    }

    public function storeBankAccount(Request $request): JsonResponse
    {
        $session = $this->gate($request);
        if ($session instanceof JsonResponse) {
            return $session;
        }

        return $this->forward($session, 'post', 'desk/finance/bank-accounts', $this->bankBody($request), 201, 'Banka hesabı kaydedildi.');
    }

    public function updateBankAccount(Request $request, int $id): JsonResponse
    {
        $session = $this->gate($request);
        if ($session instanceof JsonResponse) {
            return $session;
        }

        return $this->forward($session, 'put', "desk/finance/bank-accounts/{$id}", $this->bankBody($request, true), 200, 'Banka hesabı güncellendi.');
    }

    public function toggleBankAccount(Request $request, int $id): JsonResponse
    {
        $session = $this->gate($request);
        if ($session instanceof JsonResponse) {
            return $session;
        }

        return $this->forward($session, 'post', "desk/finance/bank-accounts/{$id}/toggle", [], 200, 'Hesap durumu güncellendi.');
    }

    public function destroyBankAccount(Request $request, int $id): JsonResponse
    {
        $session = $this->gate($request);
        if ($session instanceof JsonResponse) {
            return $session;
        }

        return $this->forward($session, 'delete', "desk/finance/bank-accounts/{$id}", [], 200, 'Banka hesabı silindi.');
    }

    public function instruments(Request $request): JsonResponse
    {
        $session = $this->gate($request);
        if ($session instanceof JsonResponse) {
            return $session;
        }
        $query = $this->only($request, [
            'kind' => 'kind',
            'collection_status' => 'collection_status',
            'office_id' => 'id',
            'due_from' => 'date',
            'due_to' => 'date',
            'page' => 'page',
            'per_page' => 'per_page',
        ]);
        if ($query instanceof JsonResponse) {
            return $query;
        }

        return $this->forward($session, 'get', 'desk/finance/instruments', $query);
    }

    public function storeInstrument(Request $request): JsonResponse
    {
        $session = $this->gate($request);
        if ($session instanceof JsonResponse) {
            return $session;
        }
        $data = $request->validate([
            'kind' => ['required', 'in:cek,senet'],
            'debtor_name' => ['required', 'string', 'max:160'],
            'amount' => ['required', 'numeric', 'min:0.01', 'max:10000000'],
            'due_date' => ['required', 'date_format:Y-m-d'],
            'office_id' => ['nullable', 'integer', 'min:1'],
            'currency' => ['sometimes', 'in:TRY'],
            'issue_date' => ['nullable', 'date_format:Y-m-d'],
            'document_no' => ['nullable', 'string', 'max:64'],
            'bank_name' => ['nullable', 'string', 'max:120'],
            'document_status' => ['sometimes', 'in:portfoyde,bankada,ciro_edildi,iade_edildi'],
            'note' => ['nullable', 'string', 'max:500'],
        ]);
        $data['collection_status'] = 'beklemede';
        $data['currency'] = $data['currency'] ?? 'TRY';
        $data['document_status'] = $data['document_status'] ?? 'portfoyde';

        return $this->forward($session, 'post', 'desk/finance/instruments', $data, 201, 'Kayıt eklendi.');
    }

    public function updateInstrument(Request $request, int $id): JsonResponse
    {
        $session = $this->gate($request);
        if ($session instanceof JsonResponse) {
            return $session;
        }
        $data = $request->validate([
            'debtor_name' => ['sometimes', 'string', 'max:160'],
            'amount' => ['sometimes', 'numeric', 'min:0.01', 'max:10000000'],
            'due_date' => ['sometimes', 'date_format:Y-m-d'],
            'office_id' => ['nullable', 'integer', 'min:1'],
            'issue_date' => ['nullable', 'date_format:Y-m-d'],
            'document_no' => ['nullable', 'string', 'max:64'],
            'bank_name' => ['nullable', 'string', 'max:120'],
            'document_status' => ['sometimes', 'in:portfoyde,bankada,ciro_edildi,iade_edildi'],
            'collection_status' => ['sometimes', 'in:beklemede,tahsil_edildi,karsiliksiz'],
            'note' => ['nullable', 'string', 'max:500'],
        ]);
        if ($data === []) {
            return response()->json(['message' => 'Güncellenecek alan yok.'], 422);
        }

        return $this->forward($session, 'put', "desk/finance/instruments/{$id}", $data, 200, 'Kayıt güncellendi.');
    }

    public function instrumentEvents(Request $request, int $id): JsonResponse
    {
        $session = $this->gate($request);
        if ($session instanceof JsonResponse) {
            return $session;
        }

        return $this->forward($session, 'get', "desk/finance/instruments/{$id}/events");
    }

    public function collect(Request $request, int $id): JsonResponse
    {
        $session = $this->gate($request);
        if ($session instanceof JsonResponse) {
            return $session;
        }
        $data = $request->validate([
            'amount' => ['required', 'numeric', 'min:0.01', 'max:10000000'],
            'description' => ['nullable', 'string', 'max:255'],
            'method' => ['sometimes', 'in:eft,havale'],
        ]);

        return $this->forward($session, 'post', "dues/offices/{$id}/collections", $data, 201, 'Tahsilat kaydedildi.');
    }

    /**
     * @return array<string, mixed>
     */
    private function bankBody(Request $request, bool $partial = false): array
    {
        $presence = $partial ? 'sometimes' : 'required';
        $data = $request->validate([
            'bank_name' => [$presence, 'string', 'max:120'],
            'branch' => ['nullable', 'string', 'max:120'],
            'customer_no' => ['nullable', 'string', 'max:64'],
            'account_holder' => [$presence, 'string', 'max:160'],
            'iban' => [$presence, 'string', 'max:42'],
            'currency' => ['sometimes', 'string', 'size:3', 'regex:/^[A-Za-z]{3}$/'],
            'is_active' => ['sometimes', 'boolean'],
        ]);
        if (isset($data['iban']) && is_string($data['iban'])) {
            $data['iban'] = strtoupper((string) preg_replace('/\s+/', '', $data['iban']));
        }
        if (isset($data['currency']) && is_string($data['currency'])) {
            $data['currency'] = strtoupper($data['currency']);
        }

        return $data;
    }

    /**
     * @param  array<string, string>  $rules
     * @return array<string, string>|JsonResponse
     */
    private function only(Request $request, array $rules): array|JsonResponse
    {
        $query = [];
        $all = $request->query();
        if (! is_array($all)) {
            $all = [];
        }
        foreach ($rules as $key => $rule) {
            if (! array_key_exists($key, $all)) {
                continue;
            }
            $value = $all[$key];
            if (is_array($value) || is_object($value)) {
                return response()->json(['message' => 'Geçersiz filtre.'], 422);
            }
            $value = trim((string) $value);
            if ($value === '') {
                continue;
            }
            if (! $this->accepts($rule, $value)) {
                return response()->json(['message' => 'Geçersiz filtre.'], 422);
            }
            $query[$key] = $value;
        }

        return $query;
    }

    private function accepts(string $rule, string $value): bool
    {
        return match ($rule) {
            'id', 'page' => preg_match('/^[1-9]\d*$/', $value) === 1,
            'per_page' => preg_match('/^[1-9]\d*$/', $value) === 1 && (int) $value <= 100,
            'flag' => $value === '0' || $value === '1',
            'date' => $this->date($value),
            'amount' => preg_match('/^\d+(\.\d{1,2})?$/', $value) === 1,
            'invoice_status' => in_array($value, ['open', 'paid', 'overdue', 'cancelled'], true),
            'collection_status' => in_array($value, ['beklemede', 'tahsil_edildi', 'karsiliksiz'], true),
            'kind' => $value === 'cek' || $value === 'senet',
            'search' => mb_strlen($value) <= 80 && preg_match('/[<>]/', $value) !== 1,
            default => false,
        };
    }

    private function date(string $value): bool
    {
        $date = \DateTimeImmutable::createFromFormat('!Y-m-d', $value);

        return $date !== false && $date->format('Y-m-d') === $value;
    }

    /**
     * @param  array{token: string, user: array<string, mixed>}  $session
     * @param  array<string, mixed>  $data
     */
    private function forward(array $session, string $method, string $path, array $data = [], int $success = 200, ?string $message = null): JsonResponse
    {
        try {
            $remote = match ($method) {
                'post' => $this->reonix->post($path, $data, $session['token']),
                'put' => $this->reonix->put($path, $data, $session['token']),
                'delete' => $this->reonix->delete($path, $data, $session['token']),
                default => $this->reonix->get($path, $data, $session['token']),
            };
        } catch (ReonixException $e) {
            return $this->failure($e);
        }

        $body = ['data' => $remote['data'] ?? null];
        if ($message !== null) {
            $body['message'] = $message;
        }

        return response()->json($body, $success);
    }

    private function failure(ReonixException $e): JsonResponse
    {
        $status = $e->status >= 400 && $e->status < 600 ? $e->status : 422;
        if ($e->error === 'forbidden' || $e->error === 'read_only_role') {
            $status = 403;
        }
        $message = $status === 422 && is_string($e->upstreamMessage) && $e->upstreamMessage !== ''
            ? $e->upstreamMessage
            : $this->turkish($e->error === 'read_only_role' ? 'forbidden' : $e->error);

        return response()->json(['message' => $message], $status);
    }

    /**
     * @return array{token: string, user: array<string, mixed>}|JsonResponse
     */
    private function gate(Request $request): array|JsonResponse
    {
        $sessionId = $request->cookie('startkey_portal');
        $session = is_string($sessionId) && $sessionId !== '' ? Cache::get('portal-session:'.$sessionId) : null;
        if (! is_array($session) || ! is_string($session['token'] ?? null)) {
            return response()->json(['message' => __('messages.portal.forbidden')], 401);
        }
        $user = is_array($session['user'] ?? null) ? $session['user'] : [];
        if (! $this->hqAdmin($user)) {
            return response()->json(['message' => __('messages.portal.forbidden')], 403);
        }
        $session['user'] = $user;

        return $session;
    }

    /**
     * @param  array<string, mixed>  $user
     */
    private function hqAdmin(array $user): bool
    {
        $admin = $user['is_admin'] ?? false;
        if ($admin === true || $admin === 1 || $admin === '1') {
            return true;
        }

        return ($user['role'] ?? null) === 'franchise_admin';
    }

    private function turkish(string $error): string
    {
        $key = 'messages.portal.'.$error;
        $translated = __($key);

        return $translated === $key ? __('messages.portal.unavailable') : $translated;
    }
}
