<?php

namespace App\Services;

use Illuminate\Support\Facades\Log;

/**
 * Forwards a public training application to the Reonix participant endpoint.
 * Nothing is stored locally; a Reonix failure is logged and does not change the public response.
 */
class TrainingParticipantForwarder
{
    public function forward(int $externalId, string $firstName, string $lastName, string $email, string $phone): void
    {
        if ((string) config('reonix.base_url') === '' || (string) config('reonix.portal_key') === '') {
            return;
        }

        try {
            app(ReonixClient::class)->post('content/trainings/'.$externalId.'/applications', [
                'first_name' => $firstName,
                'last_name' => $lastName,
                'email' => $email,
                'phone' => $phone,
            ]);
        } catch (ReonixException $exception) {
            Log::warning('Training application was not forwarded.', [
                'external_id' => $externalId,
                'status' => $exception->getCode(),
            ]);
        }
    }
}
