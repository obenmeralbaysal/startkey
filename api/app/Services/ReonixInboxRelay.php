<?php

namespace App\Services;

use App\Support\PiiMask;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Storage;

/**
 * Copies a public form to Reonix after the local row is stored.
 * A remote failure stays on the local row and is not shown to the visitor.
 */
class ReonixInboxRelay
{
    public function __construct(private readonly ReonixClient $reonix) {}

    /**
     * @param  array<string, mixed>  $payload
     */
    public function inbox(Model $record, string $type, array $payload): void
    {
        $this->send($record, 'inbox/'.$type, $payload, []);
    }

    /**
     * @param  array<string, mixed>  $fields
     */
    public function career(Model $record, array $fields, ?string $cvPath, ?string $cvName): void
    {
        $files = [];
        if (is_string($cvPath) && $cvPath !== '' && Storage::disk('local')->exists($cvPath)) {
            $contents = Storage::disk('local')->get($cvPath);
            $files['cv'] = [
                'contents' => $contents,
                'filename' => $cvName !== null && $cvName !== '' ? $cvName : 'cv.pdf',
                'type' => 'application/octet-stream',
            ];
        }
        $this->send($record, 'career-applications', $fields, $files);
    }

    /**
     * @param  array<string, mixed>  $fields
     */
    public function appraisal(Model $record, array $fields): void
    {
        $this->send($record, 'appraisal-requests', $fields, []);
    }

    /**
     * Portal key posts to integrations/portal. An empty key leaves the local row and does not call out.
     *
     * @param  array<string, mixed>  $json
     * @param  array<string, array{contents: string, filename: string, type: string}>  $files
     */
    private function send(Model $record, string $path, array $json, array $files): void
    {
        unset($json['network_id'], $json['network_slug']);
        $ip = $record->getAttribute('ip_address');
        if (is_string($ip) && $ip !== '') {
            $json['client_ip'] = $ip;
        }

        if ((string) config('reonix.base_url') === '' || (string) config('reonix.portal_key') === '') {
            return;
        }

        try {
            $this->reonix->post($path, $json, null, $files);
        } catch (ReonixException $exception) {
            $this->logFailure($path, $json, $exception->status);

            return;
        }

        try {
            $record->forceFill(['reonix_synced_at' => now()])->save();
        } catch (\Throwable $exception) {
            Log::warning('Public form copy was stored but the local sync mark was not.', [
                'path' => $path,
                'message' => $exception->getMessage(),
            ]);
        }
    }

    /**
     * @param  array<string, mixed>  $json
     */
    private function logFailure(string $path, array $json, int $status): void
    {
        Log::warning('Public form was kept locally; the portal copy was not stored.', [
            'path' => $path,
            'status' => $status,
            'email' => PiiMask::email(is_string($json['email'] ?? null) ? $json['email'] : null),
            'phone' => PiiMask::phone(is_string($json['phone'] ?? null) ? $json['phone'] : (is_string($json['mobile'] ?? null) ? $json['mobile'] : null)),
        ]);
    }
}
