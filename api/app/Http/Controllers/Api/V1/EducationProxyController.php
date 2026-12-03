<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use Illuminate\Http\Exceptions\HttpResponseException;
use Illuminate\Http\Request;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Http;
use Symfony\Component\HttpFoundation\Response;

class EducationProxyController extends Controller
{
    private const LOCALES = ['tr', 'en', 'de', 'ru', 'ar'];

    private const XLSX = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

    public function indexTrainings(Request $request): Response
    {
        return $this->read($request, 'desk/trainings', $this->listRules([
            'kind' => ['sometimes', 'in:egitim,seminer,aktivite'],
            'status' => ['sometimes', 'in:active,completed,cancelled'],
            'country' => ['sometimes', 'string', 'max:120'],
            'city' => ['sometimes', 'string', 'max:120'],
            'district' => ['sometimes', 'string', 'max:120'],
            'date_from' => ['sometimes', 'date_format:Y-m-d'],
            'date_to' => ['sometimes', 'date_format:Y-m-d'],
            'show_on_web' => ['sometimes', 'in:0,1'],
        ]));
    }

    public function storeTraining(Request $request): Response
    {
        return $this->write($request, 'post', 'desk/trainings', $this->trainingRules(true), false, ['status' => 'active']);
    }

    public function showTraining(Request $request, int $id): Response
    {
        return $this->read($request, "desk/trainings/{$id}", []);
    }

    public function updateTraining(Request $request, int $id): Response
    {
        return $this->write($request, 'put', "desk/trainings/{$id}", $this->trainingRules(false));
    }

    public function destroyTraining(Request $request, int $id): Response
    {
        return $this->remove($request, "desk/trainings/{$id}");
    }

    public function participants(Request $request, int $id): Response
    {
        return $this->read($request, "desk/trainings/{$id}/participants", $this->participantFilters(true));
    }

    public function exportParticipants(Request $request, int $id): Response
    {
        return $this->read($request, "desk/trainings/{$id}/participants/export", $this->participantFilters(false), true);
    }

    public function storeParticipant(Request $request, int $id): Response
    {
        return $this->write($request, 'post', "desk/trainings/{$id}/participants", [
            'first_name' => ['required', 'string', 'max:100'],
            'last_name' => ['required', 'string', 'max:100'],
            'email' => ['nullable', 'email', 'max:200'],
            'phone' => ['nullable', 'string', 'max:40'],
            'office_id' => ['nullable', 'integer', 'min:1'],
            'user_id' => ['nullable', 'integer', 'min:1'],
            'notes' => ['nullable', 'string', 'max:2000'],
            'source' => ['sometimes', 'in:hq,web,inbox,office'],
            'status' => ['sometimes', 'in:applied,approved,attended,rejected,cancelled'],
        ], false, ['source' => 'hq']);
    }

    public function updateParticipant(Request $request, int $id, int $pid): Response
    {
        return $this->write($request, 'put', "desk/trainings/{$id}/participants/{$pid}", [
            'status' => ['required_without:notes', 'in:applied,approved,attended,rejected,cancelled'],
            'notes' => ['required_without:status', 'nullable', 'string', 'max:2000'],
        ]);
    }

    public function destroyParticipant(Request $request, int $id, int $pid): Response
    {
        return $this->remove($request, "desk/trainings/{$id}/participants/{$pid}");
    }

    public function indexVideoCategories(Request $request): Response
    {
        return $this->read($request, 'desk/education-video-categories', $this->listRules([
            'is_active' => ['sometimes', 'in:0,1'],
        ]));
    }

    public function storeVideoCategory(Request $request): Response
    {
        return $this->write($request, 'post', 'desk/education-video-categories', $this->categoryRules(true));
    }

    public function updateVideoCategory(Request $request, int $id): Response
    {
        return $this->write($request, 'put', "desk/education-video-categories/{$id}", $this->categoryRules(false));
    }

    public function destroyVideoCategory(Request $request, int $id): Response
    {
        return $this->remove($request, "desk/education-video-categories/{$id}");
    }

    public function indexVideos(Request $request): Response
    {
        return $this->read($request, 'desk/education-videos', $this->listRules([
            'category_id' => ['sometimes', 'integer', 'min:1'],
            'language' => ['sometimes', 'in:tr,en,ru,ar,de'],
            'is_active' => ['sometimes', 'in:0,1'],
        ]));
    }

    public function storeVideo(Request $request): Response
    {
        return $this->write($request, 'post', 'desk/education-videos', $this->videoRules(true));
    }

    public function showVideo(Request $request, int $id): Response
    {
        return $this->read($request, "desk/education-videos/{$id}", []);
    }

    public function updateVideo(Request $request, int $id): Response
    {
        return $this->write($request, 'put', "desk/education-videos/{$id}", $this->videoRules(false));
    }

    public function destroyVideo(Request $request, int $id): Response
    {
        return $this->remove($request, "desk/education-videos/{$id}");
    }

    public function indexClubs(Request $request): Response
    {
        return $this->read($request, 'desk/clubs', $this->listRules([
            'show_on_web' => ['sometimes', 'in:0,1'],
        ]));
    }

    public function storeClub(Request $request): Response
    {
        return $this->write($request, 'post', 'desk/clubs', $this->clubRules(true), true);
    }

    public function showClub(Request $request, int $id): Response
    {
        return $this->read($request, "desk/clubs/{$id}", []);
    }

    public function updateClub(Request $request, int $id): Response
    {
        return $this->write($request, 'put', "desk/clubs/{$id}", $this->clubRules(false), true);
    }

    public function destroyClub(Request $request, int $id): Response
    {
        return $this->remove($request, "desk/clubs/{$id}");
    }

    public function members(Request $request, int $id): Response
    {
        return $this->read($request, "desk/clubs/{$id}/members", $this->listRules());
    }

    public function storeMember(Request $request, int $id): Response
    {
        return $this->write($request, 'post', "desk/clubs/{$id}/members", [
            'office_id' => ['required_without:user_id', 'nullable', 'integer', 'min:1'],
            'user_id' => ['required_without:office_id', 'nullable', 'integer', 'min:1'],
        ]);
    }

    public function destroyMember(Request $request, int $id, int $mid): Response
    {
        return $this->remove($request, "desk/clubs/{$id}/members/{$mid}");
    }

    public function indexAwardCategories(Request $request): Response
    {
        return $this->read($request, 'desk/award-categories', $this->listRules([
            'award_type' => ['sometimes', 'in:office,agent'],
            'is_active' => ['sometimes', 'in:0,1'],
        ]));
    }

    public function storeAwardCategory(Request $request): Response
    {
        return $this->write($request, 'post', 'desk/award-categories', $this->awardCategoryRules(true));
    }

    public function updateAwardCategory(Request $request, int $id): Response
    {
        return $this->write($request, 'put', "desk/award-categories/{$id}", $this->awardCategoryRules(false));
    }

    public function destroyAwardCategory(Request $request, int $id): Response
    {
        return $this->remove($request, "desk/award-categories/{$id}");
    }

    public function indexAwards(Request $request): Response
    {
        return $this->read($request, 'desk/awards', $this->listRules([
            'tab' => ['sometimes', 'in:active_published,active_unpublished,completed,past_completed,past_incomplete'],
            'show_on_web' => ['sometimes', 'in:0,1'],
        ]));
    }

    public function storeAward(Request $request): Response
    {
        return $this->write($request, 'post', 'desk/awards', $this->awardRules(true), false, [], $this->awardTitleMessages(), $this->normalizeAwardTitle(...));
    }

    public function showAward(Request $request, int $id): Response
    {
        return $this->read($request, "desk/awards/{$id}", []);
    }

    public function updateAward(Request $request, int $id): Response
    {
        return $this->write($request, 'put', "desk/awards/{$id}", $this->awardRules(false), false, [], $this->awardTitleMessages(), $this->normalizeAwardTitle(...));
    }

    public function destroyAward(Request $request, int $id): Response
    {
        return $this->remove($request, "desk/awards/{$id}");
    }

    public function indexGrants(Request $request, int $id): Response
    {
        return $this->read($request, "desk/awards/{$id}/grants", $this->listRules([]));
    }

    public function storeGrant(Request $request, int $id): Response
    {
        return $this->write($request, 'post', "desk/awards/{$id}/grants", [
            'office_id' => ['required_without:user_id', 'nullable', 'integer', 'min:1'],
            'user_id' => ['required_without:office_id', 'nullable', 'integer', 'min:1'],
            'notes' => ['nullable', 'string', 'max:2000'],
        ]);
    }

    public function destroyGrant(Request $request, int $id, int $grant): Response
    {
        return $this->remove($request, "desk/awards/{$id}/grants/{$grant}");
    }

    public function indexRankings(Request $request): Response
    {
        return $this->read($request, 'desk/ranking-titles', $this->listRules([
            'metric' => ['sometimes', 'in:ciro,islem'],
            'scope' => ['sometimes', 'in:brand,club'],
            'show_on_web' => ['sometimes', 'in:0,1'],
        ]));
    }

    public function storeRanking(Request $request): Response
    {
        return $this->write($request, 'post', 'desk/ranking-titles', $this->rankingRules(true), false, [
            'period' => 'yearly',
            'rank_count' => 25,
        ]);
    }

    public function showRanking(Request $request, int $id): Response
    {
        return $this->read($request, "desk/ranking-titles/{$id}", []);
    }

    public function updateRanking(Request $request, int $id): Response
    {
        return $this->write($request, 'put', "desk/ranking-titles/{$id}", $this->rankingRules(false));
    }

    public function destroyRanking(Request $request, int $id): Response
    {
        return $this->remove($request, "desk/ranking-titles/{$id}");
    }

    /**
     * @param  array<string, mixed>  $rules
     */
    private function read(Request $request, string $path, array $rules, bool $file = false): Response
    {
        $session = $this->gate($request, false);
        $query = $rules === [] ? [] : $request->validate($rules);

        return $this->send($session, 'GET', $path, $query, null, [], $file, $file ? $request->header('Accept') : null);
    }

    /**
     * @param  array<string, mixed>  $rules
     * @param  array<string, mixed>  $defaults
     * @param  array<string, string>  $messages
     */
    private function write(Request $request, string $method, string $path, array $rules, bool $logo = false, array $defaults = [], array $messages = [], ?callable $prepare = null): Response
    {
        $session = $this->gate($request, true);
        $this->blanks($request);
        if ($prepare !== null) {
            $prepare($request);
        }
        if ($logo && $request->hasFile('logo')) {
            $request->validate([
                'logo' => ['required', 'file', 'mimes:jpg,jpeg,png,webp', 'max:2048'],
            ]);
        }
        $json = $request->validate($rules, $messages) + $defaults;
        $locked = $this->lockRefusal($session, $json);
        if ($locked !== null) {
            return $locked;
        }

        return $this->send($session, $method, $path, [], $json, $this->logoFile($request, $logo), false, null);
    }

    private function remove(Request $request, string $path): Response
    {
        $session = $this->gate($request, true);

        return $this->send($session, 'DELETE', $path, [], null, [], false, null);
    }

    /**
     * @return array{token: string, user: array<string, mixed>}
     */
    private function gate(Request $request, bool $write): array
    {
        $sessionId = $request->cookie('startkey_portal');
        $session = is_string($sessionId) && $sessionId !== '' ? Cache::get('portal-session:'.$sessionId) : null;
        $user = is_array($session) && is_array($session['user'] ?? null) ? $session['user'] : [];
        if (! is_array($session) || ! is_string($session['token'] ?? null)) {
            throw new HttpResponseException(response()->json(['message' => __('messages.portal.forbidden')], 401));
        }
        if (! $this->hq($user) || ($write && ! $this->writer($user))) {
            throw new HttpResponseException(response()->json(['message' => __('messages.portal.forbidden')], 403));
        }

        return $session;
    }

    /**
     * @param  array<string, mixed>  $user
     */
    private function hq(array $user): bool
    {
        if (($user['is_admin'] ?? false) === true) {
            return true;
        }
        $role = $user['role'] ?? null;

        return $role === 'franchise_admin' || $role === 'franchise_staff' || ($user['context'] ?? null) === 'network';
    }

    /**
     * @param  array<string, mixed>  $user
     */
    private function writer(array $user): bool
    {
        return ($user['is_admin'] ?? false) === true || ($user['role'] ?? null) === 'franchise_admin';
    }

    /**
     * @param  array{token: string, user?: mixed}  $session
     * @param  array<string, mixed>  $json
     */
    private function lockRefusal(array $session, array $json): ?Response
    {
        if (! array_key_exists('period_locked', $json) || $json['period_locked'] !== false) {
            return null;
        }
        $user = is_array($session['user'] ?? null) ? $session['user'] : [];
        if (($user['is_admin'] ?? false) === true) {
            return null;
        }

        return response()->json([
            'status' => 'error',
            'message' => 'Geçmiş dönem kilidini yalnız süper admin açabilir.',
            'error' => 'period_locked',
        ], 422);
    }

    /**
     * @param  array<string, mixed>  $extra
     * @return array<string, mixed>
     */
    private function listRules(array $extra = []): array
    {
        return $extra + [
            'page' => ['sometimes', 'integer', 'min:1'],
            'per_page' => ['sometimes', 'integer', 'min:1', 'max:100'],
            'q' => ['sometimes', 'string', 'max:200'],
        ];
    }

    /**
     * @return array<string, mixed>
     */
    private function participantFilters(bool $paged): array
    {
        $rules = [
            'status' => ['sometimes', 'in:applied,approved,attended,rejected,cancelled'],
            'q' => ['sometimes', 'string', 'max:200'],
        ];
        if ($paged) {
            return $this->listRules($rules);
        }

        return $rules;
    }

    /**
     * @return array<string, mixed>
     */
    private function trainingRules(bool $create): array
    {
        $need = $create ? 'required' : 'sometimes';

        return [
            'kind' => [$need, 'in:egitim,seminer,aktivite'],
            'title' => [$need, 'array'],
            'title.tr' => [$create ? 'required' : 'required_with:title', 'string', 'max:200'],
            'title.en' => ['nullable', 'string', 'max:200'],
            'title.de' => ['nullable', 'string', 'max:200'],
            'title.ru' => ['nullable', 'string', 'max:200'],
            'title.ar' => ['nullable', 'string', 'max:200'],
            'description' => ['nullable', 'array'],
            'description.tr' => ['nullable', 'string', 'max:5000'],
            'description.en' => ['nullable', 'string', 'max:5000'],
            'description.de' => ['nullable', 'string', 'max:5000'],
            'description.ru' => ['nullable', 'string', 'max:5000'],
            'description.ar' => ['nullable', 'string', 'max:5000'],
            'country' => ['nullable', 'string', 'max:120'],
            'city' => ['nullable', 'string', 'max:120'],
            'district' => ['nullable', 'string', 'max:120'],
            'address' => ['nullable', 'string', 'max:500'],
            'is_online' => ['sometimes', 'boolean'],
            'online_url' => ['nullable', 'string', 'max:500', 'starts_with:https://'],
            'starts_at' => [$need, 'date'],
            'ends_at' => array_values(array_filter([$need, 'date', $create ? 'after_or_equal:starts_at' : null])),
            'application_starts_at' => ['nullable', 'date_format:Y-m-d'],
            'application_ends_at' => ['nullable', 'date_format:Y-m-d'],
            'capacity' => ['nullable', 'integer', 'min:1', 'max:100000'],
            'status' => ['sometimes', 'in:active,completed,cancelled'],
            'cover_path' => ['nullable', 'string', 'max:500'],
            'show_on_web' => ['sometimes', 'boolean'],
        ];
    }

    /**
     * @return array<string, mixed>
     */
    private function categoryRules(bool $create): array
    {
        $need = $create ? 'required' : 'sometimes';

        return $this->named($need) + [
            'position' => ['sometimes', 'integer', 'min:0', 'max:10000'],
            'is_active' => ['sometimes', 'boolean'],
        ];
    }

    /**
     * @return array<string, mixed>
     */
    private function videoRules(bool $create): array
    {
        $need = $create ? 'required' : 'sometimes';

        return [
            'title' => [$need, 'array'],
            'title.tr' => [$create ? 'required' : 'required_with:title', 'string', 'max:200'],
            'title.en' => ['nullable', 'string', 'max:200'],
            'title.de' => ['nullable', 'string', 'max:200'],
            'title.ru' => ['nullable', 'string', 'max:200'],
            'title.ar' => ['nullable', 'string', 'max:200'],
            'video_url' => [$need, 'string', 'max:500', 'starts_with:https://', 'not_regex:/[<>]|script/i'],
            'language' => [$need, 'in:tr,en,ru,ar,de'],
            'category_id' => ['nullable', 'integer', 'min:1'],
            'position' => ['sometimes', 'integer', 'min:0', 'max:10000'],
            'is_active' => ['sometimes', 'boolean'],
            'thumbnail_path' => ['nullable', 'string', 'max:500'],
            'published_at' => ['nullable', 'date'],
        ];
    }

    /**
     * @return array<string, mixed>
     */
    private function clubRules(bool $create): array
    {
        $need = $create ? 'required' : 'sometimes';

        return $this->named($need) + [
            'description' => ['nullable', 'array'],
            'description.tr' => ['nullable', 'string', 'max:5000'],
            'description.en' => ['nullable', 'string', 'max:5000'],
            'description.de' => ['nullable', 'string', 'max:5000'],
            'description.ru' => ['nullable', 'string', 'max:5000'],
            'description.ar' => ['nullable', 'string', 'max:5000'],
            'kind' => [$need, 'in:unlimited,periodic'],
            'period_start' => ['nullable', 'date_format:Y-m-d', 'required_if:kind,periodic'],
            'period_end' => ['nullable', 'date_format:Y-m-d', 'required_if:kind,periodic'],
            'position' => ['sometimes', 'integer', 'min:0', 'max:10000'],
            'is_active' => ['sometimes', 'boolean'],
            'show_on_web' => ['sometimes', 'boolean'],
            'logo_path' => ['nullable', 'string', 'max:500'],
        ];
    }

    /**
     * @return array<string, mixed>
     */
    private function awardCategoryRules(bool $create): array
    {
        $need = $create ? 'required' : 'sometimes';

        return $this->named($need) + [
            'award_type' => [$need, 'in:office,agent'],
            'calc_type' => [$need, 'in:top_gci,top_closings,manual'],
            'transaction_type' => ['nullable', 'string', 'max:80'],
            'roles' => ['nullable', 'array'],
            'roles.*' => ['string', 'max:80'],
            'position' => ['sometimes', 'integer', 'min:0', 'max:10000'],
            'is_active' => ['sometimes', 'boolean'],
        ];
    }

    /**
     * @return array<string, mixed>
     */
    private function awardRules(bool $create): array
    {
        $need = $create ? 'required' : 'sometimes';

        return [
            'title' => [$need, 'array'],
            'title.tr' => [$create ? 'required' : 'required_with:title', 'string', 'max:200'],
            'title.en' => ['nullable', 'string', 'max:200'],
            'title.de' => ['nullable', 'string', 'max:200'],
            'title.ru' => ['nullable', 'string', 'max:200'],
            'title.ar' => ['nullable', 'string', 'max:200'],
            'category_id' => ['nullable', 'integer', 'min:1'],
            'show_on_web' => ['sometimes', 'boolean'],
            'position' => ['sometimes', 'integer', 'min:0', 'max:10000'],
            'period_start' => ['nullable', 'date_format:Y-m-d'],
            'period_end' => ['nullable', 'date_format:Y-m-d'],
            'period_locked' => ['sometimes', 'boolean'],
        ];
    }

    /**
     * @return array<string, string>
     */
    private function awardTitleMessages(): array
    {
        $messages = [
            'title.required' => 'Ödül başlığı (Türkçe) gerekli.',
            'title.array' => 'Ödül başlığı geçersiz.',
            'title.tr.required' => 'Ödül başlığı (Türkçe) gerekli.',
            'title.tr.required_with' => 'Ödül başlığı (Türkçe) gerekli.',
            'title.tr.string' => 'Ödül başlığı geçersiz.',
            'title.tr.max' => 'Ödül başlığı en fazla 200 karakter olabilir.',
        ];
        foreach (['en', 'de', 'ru', 'ar'] as $locale) {
            $messages['title.'.$locale.'.string'] = 'Ödül başlığı geçersiz.';
            $messages['title.'.$locale.'.max'] = 'Ödül başlığı en fazla 200 karakter olabilir.';
        }

        return $messages;
    }

    private function normalizeAwardTitle(Request $request): void
    {
        if (! $request->exists('title') && ! $request->exists('title_i18n')) {
            return;
        }

        $bag = [];
        $parsed = false;
        if ($request->exists('title_i18n')) {
            $fromI18n = $this->localeStrings($request->input('title_i18n'));
            if ($fromI18n['parsed']) {
                $bag = $fromI18n['bag'];
                $parsed = true;
            }
        }
        if (! $parsed) {
            $fromTitle = $this->localeStrings($request->input('title'));
            if ($fromTitle['parsed']) {
                $bag = $fromTitle['bag'];
                $parsed = true;
            }
        }

        $rawTitle = $request->input('title');
        $filledFromString = false;
        if (is_string($rawTitle)) {
            $text = trim($rawTitle);
            $tr = trim((string) ($bag['tr'] ?? ''));
            if ($text !== '' && $tr === '' && ! $this->jsonArray($rawTitle)) {
                $bag['tr'] = $text;
                $filledFromString = true;
            }
        }

        if (! $parsed && ! $filledFromString) {
            return;
        }

        $request->merge(['title' => $bag]);
        $this->forgetInput($request, 'title_i18n');
    }

    /**
     * @return array{parsed: bool, bag: array<string, string>}
     */
    private function localeStrings(mixed $value): array
    {
        if (is_string($value)) {
            $decoded = json_decode($value, true);
            if (! is_array($decoded)) {
                return ['parsed' => false, 'bag' => []];
            }
            $value = $decoded;
        }
        if (! is_array($value)) {
            return ['parsed' => false, 'bag' => []];
        }

        $bag = [];
        foreach (self::LOCALES as $locale) {
            $item = $value[$locale] ?? null;
            if (! is_string($item)) {
                continue;
            }
            $item = trim($item);
            if ($item !== '') {
                $bag[$locale] = $item;
            }
        }

        return ['parsed' => true, 'bag' => $bag];
    }

    private function jsonArray(string $value): bool
    {
        $decoded = json_decode($value, true);

        return is_array($decoded);
    }

    private function forgetInput(Request $request, string $key): void
    {
        $request->request->remove($key);
        $request->query->remove($key);
        $json = $request->json();
        if (is_object($json) && method_exists($json, 'remove')) {
            $json->remove($key);
        }
    }

    /**
     * @return array<string, mixed>
     */
    private function rankingRules(bool $create): array
    {
        $need = $create ? 'required' : 'sometimes';

        return $this->named($need) + [
            'metric' => [$need, 'in:ciro,islem'],
            'scope' => [$need, 'in:brand,club'],
            'club_id' => ['nullable', 'integer', 'min:1', 'required_if:scope,club'],
            'listing_type' => ['nullable', 'string', 'max:80'],
            'transaction_type' => ['nullable', 'string', 'max:80'],
            'period' => ['sometimes', 'in:yearly'],
            'rank_count' => ['sometimes', 'integer', 'min:1', 'max:100'],
            'position' => ['sometimes', 'integer', 'min:0', 'max:10000'],
            'is_active' => ['sometimes', 'boolean'],
            'show_on_web' => ['sometimes', 'boolean'],
            'period_locked' => ['sometimes', 'boolean'],
        ];
    }

    /**
     * @return array<string, mixed>
     */
    private function named(string $need): array
    {
        return [
            'name' => [$need, 'array'],
            'name.tr' => [$need === 'required' ? 'required' : 'required_with:name', 'string', 'max:200'],
            'name.en' => ['nullable', 'string', 'max:200'],
            'name.de' => ['nullable', 'string', 'max:200'],
            'name.ru' => ['nullable', 'string', 'max:200'],
            'name.ar' => ['nullable', 'string', 'max:200'],
        ];
    }

    private function blanks(Request $request): void
    {
        $merge = [];
        foreach (['online_url', 'email', 'phone', 'cover_path', 'logo_path', 'notes', 'address', 'country', 'city', 'district', 'capacity', 'category_id', 'office_id', 'user_id', 'club_id', 'listing_type', 'transaction_type', 'thumbnail_path', 'published_at', 'period_start', 'period_end', 'application_starts_at', 'application_ends_at'] as $key) {
            if ($request->exists($key) && $request->input($key) === '') {
                $merge[$key] = null;
            }
        }
        foreach (['title', 'name', 'description', 'title_i18n', 'roles'] as $key) {
            $value = $request->input($key);
            if (! is_string($value) || $value === '') {
                continue;
            }
            $decoded = json_decode($value, true);
            if (is_array($decoded)) {
                $merge[$key] = $decoded;
            }
        }
        if ($merge !== []) {
            $request->merge($merge);
        }
    }

    /**
     * @return array<string, array{contents: string, filename: string, type: string}>
     */
    private function logoFile(Request $request, bool $logo): array
    {
        if (! $logo || ! $request->hasFile('logo')) {
            return [];
        }
        $file = $request->file('logo');
        if (! $file instanceof UploadedFile || ! $file->isValid()) {
            return [];
        }
        $realPath = $file->getRealPath();
        $contents = is_string($realPath) ? file_get_contents($realPath) : false;
        if ($contents === false) {
            throw new HttpResponseException(response()->json([
                'status' => 'error',
                'message' => 'Logo okunamadı.',
                'error' => 'logo',
            ], 422));
        }

        return [
            'logo' => [
                'contents' => $contents,
                'filename' => $file->getClientOriginalName(),
                'type' => $file->getMimeType() ?: 'application/octet-stream',
            ],
        ];
    }

    /**
     * @param  array{token: string, user?: mixed}  $session
     * @param  array<string, mixed>  $query
     * @param  array<string, mixed>|null  $json
     * @param  array<string, array{contents: string, filename: string, type: string}>  $files
     */
    private function send(array $session, string $method, string $path, array $query, ?array $json, array $files, bool $fileResponse, ?string $accept): Response
    {
        $base = rtrim((string) config('reonix.base_url'), '/');
        $key = (string) config('reonix.portal_key');
        if ($base === '' || $key === '') {
            return $this->unavailable();
        }

        $url = $base.'/api/v1/integrations/portal/'.ltrim($path, '/');
        $pending = Http::withToken($session['token'])
            ->withHeaders([
                'X-Portal-Key' => $key,
                'Accept' => $fileResponse ? ($accept ?: self::XLSX) : 'application/json',
            ])
            ->connectTimeout(3)
            ->timeout($files === [] ? 20 : 60);

        try {
            if ($files !== []) {
                foreach ($files as $name => $file) {
                    $pending = $pending->attach($name, $file['contents'], $file['filename'], ['Content-Type' => $file['type']]);
                }
                $upstream = $pending->send(strtoupper($method), $url, [
                    'multipart' => $this->parts($json ?? []),
                ]);
            } elseif ($json !== null) {
                $upstream = $pending->asJson()->send(strtoupper($method), $url, ['json' => $json]);
            } else {
                $target = $query === [] ? $url : $url.'?'.http_build_query($query);
                $upstream = $pending->send(strtoupper($method), $target);
            }
        } catch (\Throwable) {
            return $this->unavailable();
        }

        return $this->relay($upstream, $fileResponse);
    }

    private function relay(\Illuminate\Http\Client\Response $upstream, bool $fileResponse): Response
    {
        $type = strtolower((string) $upstream->header('Content-Type'));
        $jsonBody = str_contains($type, 'json') || str_contains($type, 'text/');
        if ($fileResponse && ! $jsonBody && $upstream->body() !== '') {
            $media = strtok($type, ';') ?: self::XLSX;

            return response($upstream->body(), $upstream->status(), array_filter([
                'Content-Type' => $media,
                'Content-Disposition' => $this->disposition((string) $upstream->header('Content-Disposition')),
            ]));
        }
        if (trim($upstream->body()) === '') {
            return response()->noContent($upstream->status() >= 400 ? $upstream->status() : 204);
        }
        $json = $upstream->json();
        if (! is_array($json)) {
            return $this->unavailable($upstream->status() >= 400 ? $upstream->status() : 422);
        }
        if ($upstream->status() >= 400 && is_string($json['message'] ?? null)) {
            $json['message'] = $this->plainValidationMessage($json['message']);
        }

        return response()->json($json, $upstream->status());
    }

    private function plainValidationMessage(string $message): string
    {
        $matched = preg_match('/^The (.+?) field must be an array\.$/', $message, $match) === 1
            || preg_match('/^The (.+?) field must be a string\.$/', $message, $match) === 1
            || preg_match('/^The (.+?) must be a string\.$/', $message, $match) === 1
            || preg_match('/^The (.+?) field is required\.$/', $message, $match) === 1
            || preg_match('/^The (.+?) is required\.$/', $message, $match) === 1;
        if (! $matched) {
            return $message;
        }

        return $this->fieldLabel($match[1]).' alanı geçersiz.';
    }

    private function fieldLabel(string $attribute): string
    {
        $labels = [
            'title' => 'Başlık',
            'name' => 'Ad',
            'period_start' => 'Dönem başlangıcı',
            'period_end' => 'Dönem bitişi',
            'category_id' => 'Kategori',
        ];
        $key = str_replace(' ', '_', strtolower(trim($attribute)));
        if (isset($labels[$key])) {
            return $labels[$key];
        }
        $head = explode('.', $key)[0];
        if (isset($labels[$head])) {
            return $labels[$head];
        }

        return trim($attribute);
    }

    private function unavailable(int $status = 422): Response
    {
        return response()->json([
            'status' => 'error',
            'message' => __('messages.portal.unavailable'),
            'error' => 'unavailable',
        ], $status >= 400 && $status < 600 ? $status : 422);
    }

    private function disposition(string $value): ?string
    {
        if ($value === '' || preg_match('/[\r\n]/', $value) === 1) {
            return null;
        }

        return $value;
    }

    /**
     * @param  array<string, mixed>  $fields
     * @return list<array{name: string, contents: string}>
     */
    private function parts(array $fields, string $prefix = ''): array
    {
        $out = [];
        foreach ($fields as $key => $value) {
            $name = $prefix === '' ? (string) $key : $prefix.'['.$key.']';
            if (is_array($value)) {
                foreach ($this->parts($value, $name) as $part) {
                    $out[] = $part;
                }
                continue;
            }
            if ($value === null) {
                continue;
            }
            $out[] = [
                'name' => $name,
                'contents' => is_bool($value) ? ($value ? '1' : '0') : (string) $value,
            ];
        }

        return $out;
    }
}
