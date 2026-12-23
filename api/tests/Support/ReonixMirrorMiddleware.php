<?php

namespace Tests\Support;

use Closure;
use Illuminate\Http\Request;

class ReonixMirrorMiddleware
{
    public function handle(Request $request, Closure $next)
    {
        ReonixMirror::boot();

        return $next($request);
    }
}
