<?php

namespace Tests\Support;


trait SeedsHomepageFixtures
{
    /**
     * A small, deterministic slice of the homepage data used by the API tests.
     * Production still loads the full reference snapshot through ReferenceDataSeeder.
     */
    protected function seedHomepageFixtures(): void
    {
        if ((string) config('reonix.base_url') === '' || (string) config('reonix.portal_key') === '') {
            config(['reonix.base_url' => ReonixMirror::HOST, 'reonix.portal_key' => 'mirror-key']);
        }
        ReonixMirror::load('seedHomepageFixtures');
    }

}
