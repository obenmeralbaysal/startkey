<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Services\ReonixClient;
use App\Services\ReonixException;
use App\Support\PortalPayload;
use App\Support\PortalSettings;
use Illuminate\Http\Request;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Cache;
use Symfony\Component\HttpFoundation\Response;

class PortalCustomerImportController extends Controller
{
    /** @var list<string> */
    private const QUERY = [
        'q', 'id', 'first_name', 'last_name', 'type', 'source_type', 'stage', 'nationality',
        'contact_language', 'gender', 'city_id', 'district_id', 'neighborhood_id', 'email', 'phone',
        'income_min', 'income_max', 'income_currency', 'investment_budget_min', 'investment_budget_max',
        'rent_budget_min', 'rent_budget_max', 'assigned_to', 'created_by', 'age_min', 'age_max',
        'children_min', 'children_max',
    ];

    public function __construct(private readonly ReonixClient $reonix) {}

    public function preview(Request $request): Response
    {
        $ready = $this->ready($request, 'POST', 'contacts/import/preview');
        if ($ready instanceof Response) {
            return $ready;
        }

        $file = $request->file('file');
        if (! $file instanceof UploadedFile || ! $file->isValid()) {
            return $this->error('Dosya seçin.', 'file');
        }
        if ($file->getSize() > 5 * 1024 * 1024) {
            return $this->error('Dosya 5 MB sınırını aşıyor.', 'file');
        }
        $ext = strtolower($file->getClientOriginalExtension());
        if (! in_array($ext, ['xlsx', 'csv'], true)) {
            return $this->error('Yalnızca xlsx veya csv yükleyin.', 'file');
        }
        $path = $file->getRealPath();
        $contents = is_string($path) ? file_get_contents($path) : false;
        if ($contents === false) {
            return $this->error('Dosya okunamadı.', 'file');
        }

        try {
            $upstream = $this->reonix->forwardFile('post', 'contacts/import/preview', [
                'file' => [
                    'contents' => $contents,
                    'filename' => $file->getClientOriginalName(),
                    'type' => $file->getMimeType() ?: 'application/octet-stream',
                ],
            ], $ready['token'], $ready['office']);
        } catch (ReonixException) {
            return response()->json(['message' => __('messages.portal.unavailable')], 422);
        }

        return $this->upstream($upstream);
    }

    public function template(Request $request): Response
    {
        return $this->pass($request, 'GET', 'contacts/import/template', []);
    }

    public function errors(Request $request, int $batch): Response
    {
        return $this->pass($request, 'GET', 'contacts/import/'.$batch.'/errors', []);
    }

    public function export(Request $request): Response
    {
        return $this->pass($request, 'GET', 'contacts/export', $this->query($request));
    }

    /**
     * @param  array<string, string>  $query
     */
    private function pass(Request $request, string $method, string $path, array $query): Response
    {
        $ready = $this->ready($request, $method, $path);
        if ($ready instanceof Response) {
            return $ready;
        }

        try {
            $upstream = $this->reonix->exchange(strtolower($method), $path, $query, null, [], $ready['token'], $ready['office']);
        } catch (ReonixException) {
            return response()->json(['message' => __('messages.portal.unavailable')], 422);
        }

        return $this->upstream($upstream);
    }

    /**
     * @return array{token: string, office: string}|Response
     */
    private function ready(Request $request, string $method, string $path): array|Response
    {
        $session = $this->session($request);
        if ($session === null) {
            return response()->json(['message' => __('messages.portal.forbidden')], 401);
        }
        $office = $request->header('X-Portal-Office');
        if (! is_string($office) || ! ctype_digit($office) || ! in_array((int) $office, $this->officeIds($session['user']), true)) {
            return response()->json(['message' => __('messages.portal.forbidden')], 403);
        }
        if (PortalSettings::denies($method, $path, $session['user'], $office)) {
            return response()->json(['message' => PortalSettings::message()], 403);
        }

        return ['token' => $session['token'], 'office' => $office];
    }

    /**
     * @return array<string, string>
     */
    private function query(Request $request): array
    {
        $out = [];
        foreach (self::QUERY as $key) {
            $value = $request->query($key);
            if (! is_scalar($value)) {
                continue;
            }
            $text = trim((string) $value);
            if ($text !== '') {
                $out[$key] = $text;
            }
        }

        return $out;
    }

    private function upstream(\Illuminate\Http\Client\Response $upstream): Response
    {
        $type = strtolower(trim(strtok((string) $upstream->header('Content-Type'), ';') ?: ''));
        $binary = $type === 'application/octet-stream'
            || $type === 'application/vnd.ms-excel'
            || $type === 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
        if ($binary) {
            return response($upstream->body(), $upstream->status(), array_filter([
                'Content-Type' => $type,
                'Content-Disposition' => $this->disposition((string) $upstream->header('Content-Disposition')),
            ]));
        }
        $json = $upstream->json();
        if (! is_array($json)) {
            return response()->json(['message' => __('messages.portal.unavailable')], $upstream->status() >= 400 ? $upstream->status() : 422);
        }
        $body = PortalPayload::scrub($json);

        return response()->json(is_array($body) ? $body : ['message' => __('messages.portal.unavailable')], $upstream->status());
    }

    private function disposition(string $value): ?string
    {
        if ($value === '' || preg_match('/[\r\n]/', $value) === 1) {
            return null;
        }

        return $value;
    }

    private function error(string $message, string $code): Response
    {
        return response()->json(['status' => 'error', 'message' => $message, 'error' => $code], 422);
    }

    /**
     * @return array{token: string, user: array<string, mixed>}|null
     */
    private function session(Request $request): ?array
    {
        $sessionId = $request->cookie('startkey_portal');
        if (! is_string($sessionId) || $sessionId === '') {
            return null;
        }
        $session = Cache::get('portal-session:'.$sessionId);
        if (! is_array($session) || ! is_string($session['token'] ?? null) || ! is_array($session['user'] ?? null)) {
            return null;
        }

        return $session;
    }

    /**
     * @param  array<string, mixed>  $user
     * @return list<int>
     */
    private function officeIds(array $user): array
    {
        $ids = [];
        $offices = $user['offices'] ?? null;
        if (! is_array($offices)) {
            return [];
        }
        foreach ($offices as $office) {
            if (! is_array($office)) {
                continue;
            }
            $key = $office['office_id'] ?? $office['id'] ?? null;
            if (is_numeric($key)) {
                $ids[] = (int) $key;
            }
        }

        return $ids;
    }
}
