<?php

namespace Tests\Support;


trait SeedsFooterFixtures
{
    protected function seedFooterFixtures(): void
    {
        if ((string) config('reonix.base_url') === '' || (string) config('reonix.portal_key') === '') {
            config(['reonix.base_url' => ReonixMirror::HOST, 'reonix.portal_key' => 'mirror-key']);
        }
        ReonixMirror::load('seedFooterFixtures');
    }
}
