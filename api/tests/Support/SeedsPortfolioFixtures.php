<?php

namespace Tests\Support;


trait SeedsPortfolioFixtures
{
    protected function seedPortfolioFixtures(): void
    {
        if ((string) config('reonix.base_url') === '' || (string) config('reonix.portal_key') === '') {
            config(['reonix.base_url' => ReonixMirror::HOST, 'reonix.portal_key' => 'mirror-key']);
        }
        ReonixMirror::load('seedPortfolioFixtures');
    }

    /**
     * @param  array<string, mixed>  $fields
     */
}
