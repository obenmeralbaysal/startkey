<?php

namespace Tests\Support;


trait SeedsOfficesFixtures
{
    protected function seedOfficesFixtures(): void
    {
        if ((string) config('reonix.base_url') === '' || (string) config('reonix.portal_key') === '') {
            config(['reonix.base_url' => ReonixMirror::HOST, 'reonix.portal_key' => 'mirror-key']);
        }
        ReonixMirror::load('seedOfficesFixtures');
    }

    /**
     * @param  array<string, array{name: string, path: string, short: string}>  $translations
     */

    /**
     * @param  array<string, array{name: string, role: string, path: string}>  $translations
     */
}
