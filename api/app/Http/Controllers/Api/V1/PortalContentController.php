<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Services\ReonixClient;
use App\Services\ReonixException;
use App\Services\ReonixSiteRecords;
use App\Support\CmsContentAccess;
use Illuminate\Http\Client\Response as ClientResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

/**
 * Content desk (pages, news, announcements, blog, content images).
 *
 * Every read and write goes to Reonix network content with the signed-in
 * user's token (#3040). Pages are kind `page`; articles keep their kind.
 * StartKey stores nothing. The response shape is the one the desk already uses.
 */
class PortalContentController extends Controller
{
    public function __construct(
        private readonly ReonixClient $reonix,
        private readonly ReonixSiteRecords $records,
    ) {}

    public function pages(Request $request): JsonResponse
    {
        $rows = $this->listKind($request, 'page');
        if ($rows instanceof JsonResponse) {
            return $rows;
        }

        return response()->json(['data' => array_map(fn (array $row) => $this->presentPage($row), $rows)]);
    }

    public function showPage(Request $request, int $id): JsonResponse
    {
        $row = $this->find($request, $id, ['page']);
        if ($row instanceof JsonResponse) {
            return $row;
        }

        return response()->json(['data' => $this->presentPage($row)]);
    }

    public function storePage(Request $request): JsonResponse
    {
        $data = $this->validatedPage($request, null);
        $existingPages = $this->listKind($request, 'page');
        if ($existingPages instanceof JsonResponse) {
            return $existingPages;
        }
        $this->assertUniquePaths($request, $data['translations'], null);
        $key = $data['key'] !== '' ? $data['key'] : $this->makePageKey($data['translations'], $existingPages);
        foreach ($existingPages as $page) {
            if (($page['external_key'] ?? null) === $key) {
                throw ValidationException::withMessages(['key' => ['Bu anahtar zaten kullanılıyor.']]);
            }
        }
        $locales = $this->pageLocales($data['translations'], $key, null);
        if ($locales === []) {
            throw ValidationException::withMessages(['translations' => ['En az bir dilde başlık gerekir.']]);
        }

        $saved = $this->write($request, 'post', 'admin/network-content', [
            'kind' => 'page',
            'external_key' => $key,
            'status' => $data['published'] ? 'published' : 'draft',
            'position' => $data['position'],
            'locales' => $locales,
        ]);
        if ($saved instanceof JsonResponse) {
            return $saved;
        }
        $this->records->forgetPages();

        return response()->json(['data' => $this->presentPage($saved)], 201);
    }

    public function updatePage(Request $request, int $id): JsonResponse
    {
        $row = $this->find($request, $id, ['page']);
        if ($row instanceof JsonResponse) {
            return $row;
        }
        $data = $this->validatedPage($request, $row);
        $this->assertUniquePaths($request, $data['translations'], $id);
        $body = [
            'status' => $data['published'] ? 'published' : 'draft',
            'position' => $data['position'],
        ];
        $locales = $this->pageLocales($data['translations'], (string) $row['external_key'], $row);
        if ($locales !== []) {
            $body['locales'] = $locales;
        }

        $saved = $this->write($request, 'put', 'admin/network-content/'.$id, $body);
        if ($saved instanceof JsonResponse) {
            return $saved;
        }
        $this->records->forgetPages();

        return response()->json(['data' => $this->presentPage($saved)]);
    }

    public function articles(Request $request): JsonResponse
    {
        $type = (string) $request->query('type', '');
        if (! in_array($type, CmsContentAccess::ARTICLE_TYPES, true)) {
            return response()->json(['message' => 'type news, announcement or blog is required'], 422);
        }
        $rows = $this->listKind($request, $type);
        if ($rows instanceof JsonResponse) {
            return $rows;
        }

        return response()->json(['data' => array_map(fn (array $row) => $this->presentArticle($row), $rows)]);
    }

    public function showArticle(Request $request, int $id): JsonResponse
    {
        $row = $this->find($request, $id, CmsContentAccess::ARTICLE_TYPES);
        if ($row instanceof JsonResponse) {
            return $row;
        }

        return response()->json(['data' => $this->presentArticle($row)]);
    }

    public function storeArticle(Request $request): JsonResponse
    {
        $data = $this->validatedArticle($request, null);
        $this->assertUniquePaths($request, $data['translations'], null);
        $key = 'panel-'.Str::lower(Str::random(12));
        $locales = $this->articleLocales($data['translations'], $data['type'], $key, null);
        if ($locales === []) {
            throw ValidationException::withMessages(['translations' => ['En az bir dilde başlık gerekir.']]);
        }

        $saved = $this->write($request, 'post', 'admin/network-content', [
            'kind' => $data['type'],
            'external_key' => $key,
            'status' => $data['published'] ? 'published' : 'draft',
            'position' => $data['position'],
            'locales' => $locales,
        ]);
        if ($saved instanceof JsonResponse) {
            return $saved;
        }

        return response()->json(['data' => $this->presentArticle($saved)], 201);
    }

    public function updateArticle(Request $request, int $id): JsonResponse
    {
        $row = $this->find($request, $id, CmsContentAccess::ARTICLE_TYPES);
        if ($row instanceof JsonResponse) {
            return $row;
        }
        $data = $this->validatedArticle($request, $row);
        $this->assertUniquePaths($request, $data['translations'], $id);
        $body = [
            'status' => $data['published'] ? 'published' : 'draft',
            'position' => $data['position'],
        ];
        $locales = $this->articleLocales($data['translations'], (string) $row['kind'], (string) $row['external_key'], $row);
        if ($locales !== []) {
            $body['locales'] = $locales;
        }

        $saved = $this->write($request, 'put', 'admin/network-content/'.$id, $body);
        if ($saved instanceof JsonResponse) {
            return $saved;
        }

        return response()->json(['data' => $this->presentArticle($saved)]);
    }

    public function destroyPage(Request $request, int $id): JsonResponse
    {
        return $this->destroy($request, $id, ['page']);
    }

    public function destroyArticle(Request $request, int $id): JsonResponse
    {
        return $this->destroy($request, $id, CmsContentAccess::ARTICLE_TYPES);
    }

    /**
     * Deletes one content row of the portal network. The row is looked up first
     * so a page cannot be deleted through the article route (and vice versa);
     * Reonix limits the delete to networks the caller administers.
     *
     * @param  list<string>  $kinds
     */
    private function destroy(Request $request, int $id, array $kinds): JsonResponse
    {
        $row = $this->find($request, $id, $kinds);
        if ($row instanceof JsonResponse) {
            return $row;
        }

        try {
            $upstream = $this->reonix->exchange('delete', 'admin/network-content/'.$id, [
                'network_slug' => $this->networkSlug(),
            ], null, [], $this->token($request));
        } catch (ReonixException) {
            return $this->unavailable();
        }
        if (in_array($upstream->status(), [401, 403], true)) {
            return response()->json(['message' => __('messages.portal.forbidden')], 403);
        }
        if ($upstream->status() === 404) {
            return response()->json(['message' => 'Not Found'], 404);
        }
        if ($upstream->failed()) {
            return $this->unavailable();
        }
        if (in_array('page', $kinds, true)) {
            $this->records->forgetPages();
        }

        return response()->json(['data' => ['id' => $id, 'deleted' => true]]);
    }

    public function storeMedia(Request $request): JsonResponse
    {
        $request->validate([
            'file' => ['required', 'file', 'max:5120', 'mimes:jpg,jpeg,png,webp'],
        ]);
        $file = $request->file('file');
        if (! $file instanceof UploadedFile) {
            throw ValidationException::withMessages(['file' => ['Dosya okunamadı.']]);
        }

        try {
            $upstream = $this->reonix->exchange('post', 'admin/network-content/media', [], [
                'network_slug' => $this->networkSlug(),
            ], [
                'file' => [
                    'contents' => (string) $file->get(),
                    'filename' => basename(str_replace('\\', '/', $file->getClientOriginalName())) ?: 'upload',
                    'type' => $file->getMimeType() ?: 'application/octet-stream',
                ],
            ], $this->token($request));
        } catch (ReonixException) {
            return $this->unavailable();
        }
        $data = $this->dataOrFailure($upstream);
        if ($data instanceof JsonResponse) {
            return $data;
        }
        $url = (string) ($data['url'] ?? '');
        if ($url === '') {
            return $this->unavailable();
        }

        return response()->json(['data' => ['path' => $url]], 201);
    }

    /**
     * @return array{key: string, published: bool, position: int, translations: array<string, array<string, mixed>>}
     */
    private function validatedPage(Request $request, ?array $existing): array
    {
        $rules = [
            'published' => ['sometimes', 'boolean'],
            'position' => ['sometimes', 'integer', 'min:0'],
            'translations' => ['sometimes', 'array'],
        ];
        foreach (CmsContentAccess::LOCALES as $locale) {
            $rules["translations.$locale"] = ['sometimes', 'array'];
            $rules["translations.$locale.url_path"] = ['nullable', 'string', 'max:255'];
            $rules["translations.$locale.heading"] = ['nullable', 'string', 'max:255'];
            $rules["translations.$locale.body_html"] = ['nullable', 'string'];
            $rules["translations.$locale.meta"] = ['nullable', 'array'];
            $rules["translations.$locale.breadcrumb"] = ['nullable', 'array'];
        }
        if ($existing === null) {
            $rules['key'] = ['nullable', 'string', 'max:80', 'regex:/^[a-z0-9]+(?:-[a-z0-9]+)*$/'];
        }
        $data = $request->validate($rules);
        $published = (bool) ($data['published'] ?? ($existing !== null ? ($existing['status'] ?? '') === 'published' : false));
        $translations = is_array($data['translations'] ?? null) ? $data['translations'] : [];
        $this->assertPublishable($published, $translations, 'heading', $existing);

        return [
            'key' => $existing !== null ? (string) $existing['external_key'] : (string) ($data['key'] ?? ''),
            'published' => $published,
            'position' => (int) ($data['position'] ?? $existing['position'] ?? 0),
            'translations' => $translations,
        ];
    }

    /**
     * @return array{type: string, published: bool, position: int, translations: array<string, array<string, mixed>>}
     */
    private function validatedArticle(Request $request, ?array $existing): array
    {
        $rules = [
            'published' => ['sometimes', 'boolean'],
            'position' => ['sometimes', 'integer', 'min:0'],
            'translations' => ['sometimes', 'array'],
        ];
        if ($existing === null) {
            $rules['type'] = ['required', 'in:'.implode(',', CmsContentAccess::ARTICLE_TYPES)];
        }
        foreach (CmsContentAccess::LOCALES as $locale) {
            $rules["translations.$locale"] = ['sometimes', 'array'];
            $rules["translations.$locale.url_path"] = ['nullable', 'string', 'max:255'];
            $rules["translations.$locale.title"] = ['nullable', 'string', 'max:255'];
            $rules["translations.$locale.body_html"] = ['nullable', 'string'];
            $rules["translations.$locale.date_label"] = ['nullable', 'string', 'max:80'];
            $rules["translations.$locale.category"] = ['nullable', 'string', 'max:80'];
            $rules["translations.$locale.image"] = ['nullable', 'string', 'max:255'];
            $rules["translations.$locale.list_image"] = ['nullable', 'string', 'max:255'];
            $rules["translations.$locale.meta"] = ['nullable', 'array'];
            $rules["translations.$locale.breadcrumb"] = ['nullable', 'array'];
        }
        $data = $request->validate($rules);
        $published = (bool) ($data['published'] ?? ($existing !== null ? ($existing['status'] ?? '') === 'published' : false));
        $translations = is_array($data['translations'] ?? null) ? $data['translations'] : [];
        $this->assertPublishable($published, $translations, 'title', $existing);

        return [
            'type' => $existing !== null ? (string) $existing['kind'] : (string) $data['type'],
            'published' => $published,
            'position' => (int) ($data['position'] ?? $existing['position'] ?? 0),
            'translations' => $translations,
        ];
    }

    /**
     * Publishing needs a title and a path in at least one locale, from the
     * request or from the stored row.
     *
     * @param  array<string, array<string, mixed>>  $translations
     */
    private function assertPublishable(bool $published, array $translations, string $titleKey, ?array $existing): void
    {
        if (! $published) {
            return;
        }
        foreach ($translations as $row) {
            $title = trim((string) ($row[$titleKey] ?? ''));
            $path = CmsContentAccess::normalizePath(isset($row['url_path']) ? (string) $row['url_path'] : '');
            if ($title !== '' && $path !== '') {
                return;
            }
        }
        if ($translations === [] && $existing !== null) {
            foreach ($existing['locales'] ?? [] as $local) {
                $path = (string) ($local['document']['url_path'] ?? '');
                if (trim((string) ($local['title'] ?? '')) !== '' && $path !== '') {
                    return;
                }
            }
        }

        throw ValidationException::withMessages([
            'published' => ['Yayın için en az bir dilde başlık ve yol gerekir.'],
        ]);
    }

    /**
     * A path may be used once across pages and articles, in any locale.
     *
     * @param  array<string, array<string, mixed>>  $translations
     */
    private function assertUniquePaths(Request $request, array $translations, ?int $ignoreId): void
    {
        $paths = [];
        foreach ($translations as $locale => $row) {
            $path = CmsContentAccess::normalizePath(isset($row['url_path']) ? (string) $row['url_path'] : '');
            if ($path === '') {
                continue;
            }
            if (isset($paths[$path])) {
                throw ValidationException::withMessages([
                    "translations.$locale.url_path" => ['Bu yol başka bir dilde kullanılıyor.'],
                ]);
            }
            $paths[$path] = $locale;
        }
        if ($paths === []) {
            return;
        }

        $taken = [];
        foreach (['page', ...CmsContentAccess::ARTICLE_TYPES] as $kind) {
            $rows = $this->listKind($request, $kind);
            if ($rows instanceof JsonResponse) {
                throw ValidationException::withMessages(['translations' => [__('messages.portal.unavailable')]]);
            }
            foreach ($rows as $row) {
                if ($ignoreId !== null && (int) ($row['id'] ?? 0) === $ignoreId) {
                    continue;
                }
                foreach ($row['locales'] ?? [] as $local) {
                    $used = (string) ($local['document']['url_path'] ?? '');
                    if ($used !== '') {
                        $taken[$used] = true;
                    }
                }
            }
        }
        foreach ($paths as $path => $locale) {
            if (isset($taken[$path])) {
                throw ValidationException::withMessages([
                    "translations.$locale.url_path" => ['Bu yol zaten kullanılıyor.'],
                ]);
            }
        }
    }

    /**
     * @param  array<string, array<string, mixed>>  $translations
     * @param  list<array<string, mixed>>  $existingPages
     */
    private function makePageKey(array $translations, array $existingPages): string
    {
        $used = array_flip(array_map(fn (array $row) => (string) ($row['external_key'] ?? ''), $existingPages));
        foreach (CmsContentAccess::LOCALES as $locale) {
            $path = CmsContentAccess::normalizePath((string) ($translations[$locale]['url_path'] ?? ''));
            if ($path !== '') {
                $slug = Str::slug(basename($path));
                if ($slug !== '' && ! isset($used[$slug])) {
                    return $slug;
                }
            }
        }
        do {
            $key = 'page-'.Str::lower(Str::random(8));
        } while (isset($used[$key]));

        return $key;
    }

    /**
     * Reonix locale rows for a page. The stored document (for example the
     * contact or franchise form payload) is kept and only edited keys change.
     *
     * @param  array<string, array<string, mixed>>  $translations
     * @return list<array<string, mixed>>
     */
    private function pageLocales(array $translations, string $key, ?array $existing): array
    {
        $out = [];
        foreach (CmsContentAccess::LOCALES as $locale) {
            if (! is_array($translations[$locale] ?? null)) {
                continue;
            }
            $row = $translations[$locale];
            $stored = $this->storedLocale($existing, $locale);
            $path = CmsContentAccess::normalizePath((string) ($row['url_path'] ?? ''));
            $heading = trim((string) ($row['heading'] ?? ''));
            $body = (string) ($row['body_html'] ?? '');
            if ($path === '' && $heading === '' && $body === '') {
                continue;
            }
            $document = is_array($stored['document'] ?? null) ? $stored['document'] : [];
            $document['url_path'] = $path !== '' ? $path : '/'.$locale.'/sayfa/'.$key;
            $document['meta'] = is_array($row['meta'] ?? null) ? $row['meta'] : ($document['meta'] ?? null);
            $document['breadcrumb'] = is_array($row['breadcrumb'] ?? null) ? $row['breadcrumb'] : ($document['breadcrumb'] ?? null);
            // Reonix needs a title; a page saved without a heading keeps the
            // key as title and is marked to render with no heading.
            if ($heading === '') {
                $document['page_heading'] = '';
            } else {
                unset($document['page_heading']);
            }
            $out[] = [
                'locale' => $locale,
                'title' => $heading !== '' ? $heading : $key,
                'slug' => Str::slug(basename($document['url_path'])) ?: $key,
                'body' => $body !== '' ? $body : null,
                'document' => $document,
            ];
        }

        return $out;
    }

    /**
     * @param  array<string, array<string, mixed>>  $translations
     * @return list<array<string, mixed>>
     */
    private function articleLocales(array $translations, string $type, string $key, ?array $existing): array
    {
        $out = [];
        foreach (CmsContentAccess::LOCALES as $locale) {
            if (! is_array($translations[$locale] ?? null)) {
                continue;
            }
            $row = $translations[$locale];
            $stored = $this->storedLocale($existing, $locale);
            $path = CmsContentAccess::normalizePath((string) ($row['url_path'] ?? ''));
            $title = trim((string) ($row['title'] ?? ''));
            $body = (string) ($row['body_html'] ?? '');
            if ($path === '' && $title === '' && $body === '') {
                continue;
            }
            $document = is_array($stored['document'] ?? null) ? $stored['document'] : [];
            $document['url_path'] = $path !== '' ? $path : '/'.$locale.'/'.$type.'/'.$key;
            foreach (['date_label', 'category', 'image', 'list_image'] as $field) {
                if (array_key_exists($field, $row)) {
                    $document[$field] = (string) ($row[$field] ?? '');
                }
            }
            $document['meta'] = is_array($row['meta'] ?? null) ? $row['meta'] : ($document['meta'] ?? null);
            $document['breadcrumb'] = is_array($row['breadcrumb'] ?? null) ? $row['breadcrumb'] : ($document['breadcrumb'] ?? null);
            $out[] = [
                'locale' => $locale,
                'title' => $title !== '' ? $title : ((string) ($stored['title'] ?? '') ?: $key),
                'slug' => Str::slug(basename($document['url_path'])) ?: null,
                'body' => $body !== '' ? $body : null,
                'document' => $document,
            ];
        }

        return $out;
    }

    /**
     * @return array<string, mixed>|null
     */
    private function storedLocale(?array $existing, string $locale): ?array
    {
        foreach ($existing['locales'] ?? [] as $local) {
            if (is_array($local) && ($local['locale'] ?? null) === $locale) {
                return $local;
            }
        }

        return null;
    }

    /**
     * Every row of one kind from Reonix, in Reonix order.
     *
     * @return list<array<string, mixed>>|JsonResponse
     */
    private function listKind(Request $request, string $kind): array|JsonResponse
    {
        $rows = [];
        $page = 1;
        do {
            try {
                $upstream = $this->reonix->exchange('get', 'admin/network-content', [
                    'kind' => $kind,
                    'per_page' => 50,
                    'page' => $page,
                    'network_slug' => $this->networkSlug(),
                ], null, [], $this->token($request));
            } catch (ReonixException) {
                return $this->unavailable();
            }
            $data = $this->dataOrFailure($upstream);
            if ($data instanceof JsonResponse) {
                return $data;
            }
            $items = $data['items'] ?? [];
            $chunk = is_array($items['data'] ?? null) ? $items['data'] : [];
            foreach ($chunk as $row) {
                if (is_array($row)) {
                    $rows[] = $row;
                }
            }
            $last = (int) ($items['last_page'] ?? 1);
            $page++;
        } while ($page <= $last && $page <= 20);

        return $rows;
    }

    /**
     * @param  list<string>  $kinds
     * @return array<string, mixed>|JsonResponse
     */
    private function find(Request $request, int $id, array $kinds): array|JsonResponse
    {
        try {
            $upstream = $this->reonix->exchange('get', 'admin/network-content/'.$id, [
                'network_slug' => $this->networkSlug(),
            ], null, [], $this->token($request));
        } catch (ReonixException) {
            return $this->unavailable();
        }
        if (in_array($upstream->status(), [403, 404], true)) {
            return response()->json(['message' => 'Not Found'], 404);
        }
        $data = $this->dataOrFailure($upstream);
        if ($data instanceof JsonResponse) {
            return $data;
        }
        if (! in_array((string) ($data['kind'] ?? ''), $kinds, true)) {
            return response()->json(['message' => 'Not Found'], 404);
        }

        return $data;
    }

    /**
     * @param  array<string, mixed>  $body
     * @return array<string, mixed>|JsonResponse
     */
    private function write(Request $request, string $method, string $path, array $body): array|JsonResponse
    {
        try {
            $upstream = $this->reonix->exchange($method, $path, [], $body + [
                'network_slug' => $this->networkSlug(),
            ], [], $this->token($request));
        } catch (ReonixException) {
            return $this->unavailable();
        }

        return $this->dataOrFailure($upstream);
    }

    /**
     * @return array<string, mixed>|JsonResponse
     */
    private function dataOrFailure(ClientResponse $upstream): array|JsonResponse
    {
        $json = $upstream->json();
        if ($upstream->status() === 401 || $upstream->status() === 403) {
            return response()->json(['message' => __('messages.portal.forbidden')], 403);
        }
        if ($upstream->status() === 422) {
            $message = is_array($json) && is_string($json['message'] ?? null) ? $json['message'] : __('messages.portal.unavailable');
            $errors = is_array($json) && is_array($json['errors'] ?? null) ? $json['errors'] : ['translations' => [$message]];

            return response()->json(['message' => $message, 'errors' => $errors], 422);
        }
        if ($upstream->status() === 404) {
            return response()->json(['message' => 'Not Found'], 404);
        }
        if ($upstream->failed() || ! is_array($json) || ! is_array($json['data'] ?? null)) {
            return $this->unavailable();
        }

        return $json['data'];
    }

    private function unavailable(): JsonResponse
    {
        return response()->json(['message' => __('messages.portal.unavailable')], 503);
    }

    private function token(Request $request): string
    {
        $session = $request->attributes->get('portal_session');

        return is_array($session) && is_string($session['token'] ?? null) ? $session['token'] : '';
    }

    private function networkSlug(): string
    {
        return (string) config('reonix.network_slug', 'startkey');
    }

    /**
     * @param  array<string, mixed>  $row
     * @return array<string, mixed>
     */
    private function presentPage(array $row): array
    {
        return [
            'id' => (int) ($row['id'] ?? 0),
            'key' => (string) ($row['external_key'] ?? ''),
            'published' => ($row['status'] ?? '') === 'published',
            'position' => (int) ($row['position'] ?? 0),
            'updated_at' => $row['updated_at'] ?? null,
            'translations' => $this->presentTranslations($row, 'heading', false),
        ];
    }

    /**
     * @param  array<string, mixed>  $row
     * @return array<string, mixed>
     */
    private function presentArticle(array $row): array
    {
        return [
            'id' => (int) ($row['id'] ?? 0),
            'type' => (string) ($row['kind'] ?? ''),
            'external_id' => (string) ($row['external_key'] ?? ''),
            'published' => ($row['status'] ?? '') === 'published',
            'position' => (int) ($row['position'] ?? 0),
            'updated_at' => $row['updated_at'] ?? null,
            'translations' => $this->presentTranslations($row, 'title', true),
        ];
    }

    /**
     * @param  array<string, mixed>  $row
     * @return array<string, array<string, mixed>>
     */
    private function presentTranslations(array $row, string $titleKey, bool $article): array
    {
        $out = [];
        foreach ($row['locales'] ?? [] as $local) {
            if (! is_array($local) || ! is_string($local['locale'] ?? null)) {
                continue;
            }
            $document = is_array($local['document'] ?? null) ? $local['document'] : [];
            $title = (string) ($local['title'] ?? '');
            if (! $article && is_string($document['page_heading'] ?? null)) {
                $title = $document['page_heading'];
            }
            $item = [
                'locale' => $local['locale'],
                'url_path' => (string) ($document['url_path'] ?? ''),
                $titleKey => $title,
                'body_html' => $local['body'] ?? null,
                'meta' => $document['meta'] ?? null,
                'breadcrumb' => $document['breadcrumb'] ?? null,
            ];
            if ($article) {
                $item['date_label'] = (string) ($document['date_label'] ?? '');
                $item['category'] = (string) ($document['category'] ?? '');
                $item['image'] = (string) ($document['image'] ?? '');
                $item['list_image'] = (string) ($document['list_image'] ?? '');
            }
            $out[$local['locale']] = $item;
        }

        return $out;
    }
}
