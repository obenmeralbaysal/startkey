<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Requests\TrainingApplicationRequest;
use App\Services\CaptchaVerifier;
use App\Services\ReonixContent;
use App\Services\ReonixException;
use App\Services\ReonixInboxRelay;
use App\Services\TrainingParticipantForwarder;
use Illuminate\Http\JsonResponse;

class TrainingApplicationController extends Controller
{
    public function __construct(
        private readonly CaptchaVerifier $captcha,
        private readonly ReonixInboxRelay $relay,
    ) {
    }

    /**
     * Relays a seminar pre-application. The training gate stays; no local application row is stored.
     */
    public function store(TrainingApplicationRequest $request, int $externalId): JsonResponse
    {
        if ((string) config('reonix.base_url') === '' || (string) config('reonix.portal_key') === '') {
            return $this->relay->unavailable();
        }

        $gate = app(ReonixContent::class)->trainingGate($externalId);
        if ($gate === null || ! $gate['published'] || $gate['group'] !== 'ongoing') {
            return response()->json(['message' => 'Not Found'], 404);
        }

        if (! $this->captcha->verify($request->input('captcha_token'), $request->ip(), null, 'training')) {
            $message = __('messages.captcha_failed');

            return response()->json([
                'message' => $message,
                'errors' => ['captcha_token' => [$message]],
            ], 422);
        }

        $name = trim($request->string('first_name')->value().' '.$request->string('last_name')->value());
        $email = mb_strtolower(trim($request->string('email')->value()));
        $phone = trim($request->string('phone')->value());

        try {
            $remote = $this->relay->deliver('inbox/training', [
                'full_name' => $name !== '' ? $name : $email,
                'email' => $email,
                'phone' => $phone !== '' ? $phone : null,
                'subject' => 'Eğitim başvurusu',
                'payload' => [
                    'locale' => $request->string('locale')->value(),
                    'gender_id' => $request->integer('gender_id'),
                    'training_external_id' => $externalId,
                ],
                'source_site' => 'startkey',
            ], $request->ip());
        } catch (ReonixException $exception) {
            return $this->relay->failed($exception);
        }

        app(TrainingParticipantForwarder::class)->forward(
            $externalId,
            trim($request->string('first_name')->value()),
            trim($request->string('last_name')->value()),
            $email,
            $phone,
        );

        return $this->relay->created($remote);
    }
}
