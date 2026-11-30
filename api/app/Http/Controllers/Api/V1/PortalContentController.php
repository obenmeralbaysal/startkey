<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Models\CmsArticle;
use App\Models\CmsArticleTranslation;
use App\Models\CmsPage;
use App\Models\CmsPageTranslation;
use App\Support\CmsContentAccess;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

class PortalContentController extends Controller
{
    public function pages(): JsonResponse
    {
        $pages = CmsPage::query()->with('translations')->orderBy('position')->orderBy('id')->get();

        return response()->json(['data' => $pages->map(fn (CmsPage $page) => $this->presentPage($page))->all()]);
    }

    public function showPage(int $id): JsonResponse
    {
        $page = CmsPage::query()->with('translations')->find($id);
        if ($page === null) {
            return response()->json(['message' => 'Not Found'], 404);
        }

        return response()->json(['data' => $this->presentPage($page)]);
    }

    public function storePage(Request $request): JsonResponse
    {
        $data = $this->validatedPage($request, null);
        $page = CmsPage::query()->create([
            'key' => $data['key'],
            'published' => $data['published'],
            'position' => $data['position'],
        ]);
        $this->syncPageTranslations($page, $data['translations']);

        return response()->json(['data' => $this->presentPage($page->fresh('translations'))], 201);
    }

    public function updatePage(Request $request, int $id): JsonResponse
    {
        $page = CmsPage::query()->with('translations')->find($id);
        if ($page === null) {
            return response()->json(['message' => 'Not Found'], 404);
        }
        $data = $this->validatedPage($request, $page);
        $page->update([
            'published' => $data['published'],
            'position' => $data['position'],
        ]);
        $this->syncPageTranslations($page, $data['translations']);

        return response()->json(['data' => $this->presentPage($page->fresh('translations'))]);
    }

    public function articles(Request $request): JsonResponse
    {
        $type = (string) $request->query('type', '');
        if (! in_array($type, CmsContentAccess::ARTICLE_TYPES, true)) {
            return response()->json(['message' => 'type news, announcement or blog is required'], 422);
        }
        $articles = CmsArticle::query()->ofType($type)->with('translations')->orderBy('position')->orderByDesc('id')->get();

        return response()->json(['data' => $articles->map(fn (CmsArticle $article) => $this->presentArticle($article))->all()]);
    }

    public function showArticle(int $id): JsonResponse
    {
        $article = CmsArticle::query()->with('translations')->find($id);
        if ($article === null) {
            return response()->json(['message' => 'Not Found'], 404);
        }

        return response()->json(['data' => $this->presentArticle($article)]);
    }

    public function storeArticle(Request $request): JsonResponse
    {
        $data = $this->validatedArticle($request, null);
        $max = (int) CmsArticle::query()->where('type', $data['type'])->max('external_id');
        $article = CmsArticle::query()->create([
            'type' => $data['type'],
            'external_id' => CmsContentAccess::nextExternalId($max),
            'published' => $data['published'],
            'position' => $data['position'],
        ]);
        $this->syncArticleTranslations($article, $data['translations']);

        return response()->json(['data' => $this->presentArticle($article->fresh('translations'))], 201);
    }

    public function updateArticle(Request $request, int $id): JsonResponse
    {
        $article = CmsArticle::query()->with('translations')->find($id);
        if ($article === null) {
            return response()->json(['message' => 'Not Found'], 404);
        }
        $data = $this->validatedArticle($request, $article);
        $article->update([
            'published' => $data['published'],
            'position' => $data['position'],
        ]);
        $this->syncArticleTranslations($article, $data['translations']);

        return response()->json(['data' => $this->presentArticle($article->fresh('translations'))]);
    }

    public function storeMedia(Request $request): JsonResponse
    {
        $request->validate([
            'file' => ['required', 'file', 'max:5120', 'mimes:jpg,jpeg,png,webp'],
        ]);
        $file = $request->file('file');
        $name = Str::lower(Str::random(40).'.'.$file->getClientOriginalExtension());
        Storage::disk('public')->putFileAs('cms', $file, $name);
        $path = '/media/cms/'.$name;

        return response()->json(['data' => ['path' => $path]], 201);
    }

    /**
     * @return array{key: string, published: bool, position: int, translations: array<string, array<string, mixed>>}
     */
    private function validatedPage(Request $request, ?CmsPage $existing): array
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
            $rules['key'] = ['nullable', 'string', 'max:80', 'regex:/^[a-z0-9]+(?:-[a-z0-9]+)*$/', Rule::unique('cms_pages', 'key')];
        }
        $data = $request->validate($rules);
        $published = (bool) ($data['published'] ?? $existing?->published ?? false);
        $translations = is_array($data['translations'] ?? null) ? $data['translations'] : [];
        $this->assertPublishable($published, $translations, 'heading');
        $this->assertUniquePaths($translations, $existing?->id, 'page');
        $key = $existing?->key ?? (string) ($data['key'] ?? '');
        if ($key === '') {
            $key = $this->makePageKey($translations);
        }

        return [
            'key' => $key,
            'published' => $published,
            'position' => (int) ($data['position'] ?? $existing?->position ?? 0),
            'translations' => $translations,
        ];
    }

    /**
     * @return array{type: string, published: bool, position: int, translations: array<string, array<string, mixed>>}
     */
    private function validatedArticle(Request $request, ?CmsArticle $existing): array
    {
        $rules = [
            'published' => ['sometimes', 'boolean'],
            'position' => ['sometimes', 'integer', 'min:0'],
            'translations' => ['sometimes', 'array'],
        ];
        if ($existing === null) {
            $rules['type'] = ['required', Rule::in(CmsContentAccess::ARTICLE_TYPES)];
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
        $published = (bool) ($data['published'] ?? $existing?->published ?? false);
        $translations = is_array($data['translations'] ?? null) ? $data['translations'] : [];
        $this->assertPublishable($published, $translations, 'title');
        $this->assertUniquePaths($translations, $existing?->id, 'article');

        return [
            'type' => $existing?->type ?? (string) $data['type'],
            'published' => $published,
            'position' => (int) ($data['position'] ?? $existing?->position ?? 0),
            'translations' => $translations,
        ];
    }

    /**
     * @param  array<string, array<string, mixed>>  $translations
     */
    private function assertPublishable(bool $published, array $translations, string $titleKey): void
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

        throw ValidationException::withMessages([
            'published' => ['Yayın için en az bir dilde başlık ve yol gerekir.'],
        ]);
    }

    /**
     * @param  array<string, array<string, mixed>>  $translations
     */
    private function assertUniquePaths(array $translations, ?int $ignoreId, string $kind): void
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
            $pageQuery = CmsPageTranslation::query()->where('url_path', $path);
            $articleQuery = CmsArticleTranslation::query()->where('url_path', $path);
            if ($kind === 'page' && $ignoreId) {
                $pageQuery->where('cms_page_id', '!=', $ignoreId);
            }
            if ($kind === 'article' && $ignoreId) {
                $articleQuery->where('cms_article_id', '!=', $ignoreId);
            }
            if ($pageQuery->exists() || $articleQuery->exists()) {
                throw ValidationException::withMessages([
                    "translations.$locale.url_path" => ['Bu yol zaten kullanılıyor.'],
                ]);
            }
        }
    }

    /**
     * @param  array<string, array<string, mixed>>  $translations
     */
    private function makePageKey(array $translations): string
    {
        foreach (CmsContentAccess::LOCALES as $locale) {
            $path = CmsContentAccess::normalizePath((string) ($translations[$locale]['url_path'] ?? ''));
            if ($path !== '') {
                $slug = Str::slug(basename($path));
                if ($slug !== '' && ! CmsPage::query()->where('key', $slug)->exists()) {
                    return $slug;
                }
            }
        }
        do {
            $key = 'page-'.Str::lower(Str::random(8));
        } while (CmsPage::query()->where('key', $key)->exists());

        return $key;
    }

    /**
     * @param  array<string, array<string, mixed>>  $translations
     */
    private function syncPageTranslations(CmsPage $page, array $translations): void
    {
        foreach (CmsContentAccess::LOCALES as $locale) {
            if (! array_key_exists($locale, $translations) || ! is_array($translations[$locale])) {
                continue;
            }
            $row = $translations[$locale];
            $path = CmsContentAccess::normalizePath((string) ($row['url_path'] ?? ''));
            $heading = (string) ($row['heading'] ?? '');
            $body = (string) ($row['body_html'] ?? '');
            if ($path === '' && $heading === '' && $body === '') {
                $page->translations()->where('locale', $locale)->delete();
                continue;
            }
            $page->translations()->updateOrCreate(
                ['locale' => $locale],
                [
                    'url_path' => $path !== '' ? $path : '/'.$locale.'/sayfa/'.$page->key,
                    'heading' => $heading,
                    'body_html' => $body,
                    'meta' => is_array($row['meta'] ?? null) ? $row['meta'] : null,
                    'breadcrumb' => is_array($row['breadcrumb'] ?? null) ? $row['breadcrumb'] : null,
                ],
            );
        }
    }

    /**
     * @param  array<string, array<string, mixed>>  $translations
     */
    private function syncArticleTranslations(CmsArticle $article, array $translations): void
    {
        foreach (CmsContentAccess::LOCALES as $locale) {
            if (! array_key_exists($locale, $translations) || ! is_array($translations[$locale])) {
                continue;
            }
            $row = $translations[$locale];
            $path = CmsContentAccess::normalizePath((string) ($row['url_path'] ?? ''));
            $title = (string) ($row['title'] ?? '');
            $body = (string) ($row['body_html'] ?? '');
            if ($path === '' && $title === '' && $body === '') {
                $article->translations()->where('locale', $locale)->delete();
                continue;
            }
            $article->translations()->updateOrCreate(
                ['locale' => $locale],
                [
                    'url_path' => $path !== '' ? $path : '/'.$locale.'/'.$article->type.'/'.$article->external_id,
                    'title' => $title,
                    'body_html' => $body !== '' ? $body : null,
                    'date_label' => (string) ($row['date_label'] ?? ''),
                    'category' => (string) ($row['category'] ?? ''),
                    'image' => (string) ($row['image'] ?? ''),
                    'list_image' => (string) ($row['list_image'] ?? ''),
                    'meta' => is_array($row['meta'] ?? null) ? $row['meta'] : null,
                    'breadcrumb' => is_array($row['breadcrumb'] ?? null) ? $row['breadcrumb'] : null,
                ],
            );
        }
    }

    /**
     * @return array<string, mixed>
     */
    private function presentPage(CmsPage $page): array
    {
        return [
            'id' => $page->id,
            'key' => $page->key,
            'published' => (bool) $page->published,
            'position' => (int) $page->position,
            'updated_at' => $page->updated_at?->toIso8601String(),
            'translations' => $this->presentTranslations($page->translations, 'heading'),
        ];
    }

    /**
     * @return array<string, mixed>
     */
    private function presentArticle(CmsArticle $article): array
    {
        return [
            'id' => $article->id,
            'type' => $article->type,
            'external_id' => (int) $article->external_id,
            'published' => (bool) $article->published,
            'position' => (int) $article->position,
            'updated_at' => $article->updated_at?->toIso8601String(),
            'translations' => $this->presentTranslations($article->translations, 'title'),
        ];
    }

    /**
     * @param  iterable<int, CmsPageTranslation|CmsArticleTranslation>  $rows
     * @return array<string, array<string, mixed>>
     */
    private function presentTranslations(iterable $rows, string $titleKey): array
    {
        $out = [];
        foreach ($rows as $row) {
            $item = [
                'locale' => $row->locale,
                'url_path' => $row->url_path,
                $titleKey => $row->{$titleKey},
                'body_html' => $row->body_html,
                'meta' => $row->meta,
                'breadcrumb' => $row->breadcrumb,
            ];
            if ($row instanceof CmsArticleTranslation) {
                $item['date_label'] = $row->date_label;
                $item['category'] = $row->category;
                $item['image'] = $row->image;
                $item['list_image'] = $row->list_image;
            }
            $out[$row->locale] = $item;
        }

        return $out;
    }
}
