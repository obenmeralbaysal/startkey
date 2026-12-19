<?php

namespace App\Services;

use GuzzleHttp\Client;
use Illuminate\Http\Client\PendingRequest;
use Illuminate\Http\Client\Response;
use Illuminate\Support\Facades\Http;

class ReonixClient
{
    private static ?Client $http = null;

    public static function userAgent(): string
    {
        $agent = trim((string) config('reonix.user_agent'));

        return $agent !== '' ? $agent : 'StartKey/1.0';
    }

    public function get(string $path, array $data = [], ?string $token = null): array
    {
        return $this->send('get', $path, $data, $token);
    }

    /**
     * @param  array<string, mixed>  $data
     * @param  array<string, array{contents: string, filename: string, type: string}>  $files
     */
    public function post(string $path, array $data = [], ?string $token = null, array $files = []): array
    {
        return $this->send('post', $path, $data, $token, $files);
    }

    public function put(string $path, array $data = [], ?string $token = null): array
    {
        return $this->send('put', $path, $data, $token);
    }

    public function delete(string $path, array $data = [], ?string $token = null): array
    {
        return $this->send('delete', $path, $data, $token);
    }

    /**
     * @param  array<string, mixed>  $data
     * @param  array<string, array{contents: string, filename: string, type: string}>  $files
     */
    private function send(string $method, string $path, array $data, ?string $token, array $files = []): array
    {
        $base = (string) config('reonix.base_url');
        $key = (string) config('reonix.portal_key');
        if ($base === '' || $key === '') {
            throw new ReonixException('unavailable');
        }

        $request = $this->pending($files === [] ? 15 : 60)
            ->withHeaders(['X-Portal-Key' => $key]);
        if ($token) {
            $request = $request->withToken($token);
        }

        $url = $base.'/api/v1/integrations/portal/'.ltrim($path, '/');

        try {
            if ($files !== []) {
                foreach ($files as $name => $file) {
                    $request = $request->attach($name, $file['contents'], $file['filename'], ['Content-Type' => $file['type']]);
                }
                $response = $request->send(strtoupper($method), $url, [
                    'multipart' => $this->fields($data),
                ]);
            } else {
                $response = $request->asJson()->{$method}($url, $data);
            }
        } catch (\Throwable $e) {
            throw new ReonixException('unavailable');
        }

        return $this->decode($response);
    }

    /**
     * @param  array<string, mixed>  $query
     * @param  array<string, mixed>|null  $json
     * @param  array<string, array{contents: string, filename: string, type: string}>  $files
     */
    public function exchange(string $method, string $path, array $query = [], ?array $json = null, array $files = [], ?string $token = null, ?string $officeId = null): Response
    {
        $base = (string) config('reonix.base_url');
        if ($base === '') {
            throw new ReonixException('unavailable');
        }

        $pending = $this->pending($files === [] ? 20 : 60);
        if ($token) {
            $pending = $pending->withToken($token);
        }
        $headers = [];
        if ($officeId !== null && $officeId !== '') {
            $headers['X-Office-Id'] = $officeId;
        }
        $cleanPath = ltrim($path, '/');
        if (str_starts_with($cleanPath, 'integrations/portal')) {
            $key = (string) config('reonix.portal_key');
            if ($key === '') {
                throw new ReonixException('unavailable');
            }
            $headers['X-Portal-Key'] = $key;
        }
        if ($headers !== []) {
            $pending = $pending->withHeaders($headers);
        }

        $url = $base.'/api/v1/'.$cleanPath;
        if ($query !== []) {
            $url .= '?'.http_build_query($query);
        }

        try {
            if ($files !== []) {
                foreach ($files as $name => $file) {
                    $pending = $pending->attach($name, $file['contents'], $file['filename'], ['Content-Type' => $file['type']]);
                }

                return $pending->send(strtoupper($method), $url, [
                    'multipart' => $this->fields($json ?? []),
                ]);
            }

            $options = [];
            if ($json !== null) {
                $pending = $pending->asJson();
                $options['json'] = $json;
            }

            return $pending->send(strtoupper($method), $url, $options);
        } catch (\Throwable $e) {
            throw new ReonixException('unavailable');
        }
    }

    /**
     * Office user API multipart forward. Token and X-Office-Id match OfficeProxyController.
     *
     * @param  array<string, array{contents: string, filename: string, type: string}>  $files
     */
    public function forwardFile(string $method, string $path, array $files, ?string $token, ?string $officeId): Response
    {
        $base = (string) config('reonix.base_url');
        if ($base === '') {
            throw new ReonixException('unavailable');
        }

        $pending = $this->pending(60);
        if ($token) {
            $pending = $pending->withToken($token);
        }
        if ($officeId !== null && $officeId !== '') {
            $pending = $pending->withHeaders(['X-Office-Id' => $officeId]);
        }
        foreach ($files as $name => $file) {
            $pending = $pending->attach($name, $file['contents'], $file['filename'], ['Content-Type' => $file['type']]);
        }

        try {
            return $pending->send(strtoupper($method), $base.'/api/v1/'.ltrim($path, '/'), [
                'multipart' => [],
            ]);
        } catch (\Throwable $e) {
            throw new ReonixException('unavailable');
        }
    }

    /**
     * HQ desk group: portal key plus the session token. Returns the raw response so xlsx can pass through.
     *
     * @param  array<string, scalar>  $query
     * @param  array<string, string>  $headers
     */
    public function portalRaw(string $method, string $path, array $query = [], ?string $token = null, array $headers = []): Response
    {
        $base = (string) config('reonix.base_url');
        $key = (string) config('reonix.portal_key');
        if ($base === '' || $key === '') {
            throw new ReonixException('unavailable');
        }

        $pending = $this->pending(60)->withHeaders(array_merge(['X-Portal-Key' => $key], $headers));
        if ($token) {
            $pending = $pending->withToken($token);
        }
        $url = $base.'/api/v1/integrations/portal/'.ltrim($path, '/');
        if ($query !== []) {
            $url .= '?'.http_build_query($query);
        }

        try {
            return $pending->send(strtoupper($method), $url);
        } catch (\Throwable $e) {
            throw new ReonixException('unavailable');
        }
    }

    private function pending(int $timeout): PendingRequest
    {
        $pending = Http::acceptJson()
            ->withUserAgent(self::userAgent())
            ->connectTimeout(3)
            ->timeout($timeout);
        if (app()->runningUnitTests()) {
            return $pending;
        }

        self::$http ??= new Client([
            'http_errors' => false,
            'headers' => ['User-Agent' => self::userAgent()],
            'connect_timeout' => 3,
            'curl' => [
                CURLOPT_TCP_KEEPALIVE => 1,
                CURLOPT_TCP_KEEPIDLE => 20,
                CURLOPT_TCP_KEEPINTVL => 10,
            ],
        ]);

        return $pending->setClient(self::$http);
    }

    /**
     * @param  array<string, mixed>  $fields
     * @return list<array{name: string, contents: string}>
     */
    private function fields(array $fields): array
    {
        $out = [];
        foreach ($fields as $name => $value) {
            if (is_array($value)) {
                $out[] = ['name' => (string) $name, 'contents' => json_encode($value) ?: ''];

                continue;
            }
            if ($value === null) {
                continue;
            }
            $out[] = ['name' => (string) $name, 'contents' => is_bool($value) ? ($value ? '1' : '0') : (string) $value];
        }

        return $out;
    }

    private function decode(Response $response): array
    {
        $body = $response->json();
        if (! is_array($body)) {
            throw new ReonixException('unavailable', $response->status());
        }
        if ($response->failed()) {
            $error = is_string($body['error'] ?? null) ? $body['error'] : 'unavailable';
            $upstream = is_string($body['message'] ?? null) ? $body['message'] : null;
            throw new ReonixException($error, $response->status(), $upstream);
        }

        return $body;
    }
}
