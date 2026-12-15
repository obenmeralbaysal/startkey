<?php

use Illuminate\Foundation\Application;
use Illuminate\Foundation\Configuration\Exceptions;
use Illuminate\Foundation\Configuration\Middleware;

return Application::configure(basePath: dirname(__DIR__))
    ->withRouting(
        web: __DIR__.'/../routes/web.php',
        api: __DIR__.'/../routes/api.php',
        commands: __DIR__.'/../routes/console.php',
        health: '/up',
    )
    ->withMiddleware(function (Middleware $middleware): void {
        //
    })
    ->withExceptions(function (Exceptions $exceptions): void {
        // Portal API errors are always Turkish, independent of APP_LOCALE.
        $exceptions->render(function (\Illuminate\Validation\ValidationException $e, \Illuminate\Http\Request $request) {
            if (! \App\Support\PortalTurkishErrors::isPortalApi($request)) {
                return null;
            }

            return \App\Support\PortalTurkishErrors::validation($e);
        });
        $exceptions->render(function (\Symfony\Component\HttpKernel\Exception\NotFoundHttpException $e, \Illuminate\Http\Request $request) {
            if (! \App\Support\PortalTurkishErrors::isPortalApi($request)) {
                return null;
            }

            return response()->json(['message' => \App\Support\PortalTurkishErrors::ROUTE_NOT_FOUND], 404);
        });
    })->create();
