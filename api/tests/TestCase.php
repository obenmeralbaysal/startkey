<?php

namespace Tests;

use Illuminate\Foundation\Testing\TestCase as BaseTestCase;
use Tests\Support\ReonixMirror;

abstract class TestCase extends BaseTestCase
{
    protected function setUp(): void
    {
        parent::setUp();
        ReonixMirror::reset();
        ReonixMirror::$booted = false;
        app('router')->pushMiddlewareToGroup('api', \Tests\Support\ReonixMirrorMiddleware::class);
    }
}
