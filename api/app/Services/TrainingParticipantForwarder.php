<?php

namespace App\Services;

use App\Models\TrainingApplication;
use Illuminate\Support\Facades\Log;

class TrainingParticipantForwarder
{
    public function forward(TrainingApplication $application): void
    {
        if ((string) config('reonix.base_url') === '' || (string) config('reonix.portal_key') === '') {
            return;
        }

        $application->loadMissing('training');
        $externalId = $application->training?->external_id;
        if ($externalId === null || $externalId === '') {
            return;
        }

        try {
            app(ReonixClient::class)->post('content/trainings/'.$externalId.'/applications', [
                'first_name' => $application->first_name,
                'last_name' => $application->last_name,
                'email' => $application->email,
                'phone' => $application->phone,
            ]);
        } catch (ReonixException) {
            Log::warning('Training application was not forwarded.', [
                'training_application_id' => $application->id,
                'external_id' => $externalId,
            ]);
        }
    }
}
