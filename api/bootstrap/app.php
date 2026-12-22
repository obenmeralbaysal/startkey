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
        // Public application forms answer in the form language; Laravel appends
        // an English "(and N more errors)" suffix to the summary message.
        $exceptions->render(function (\Illuminate\Validation\ValidationException $e, \Illuminate\Http\Request $request) {
            $path = trim($request->path(), '/');
            if (! $request->expectsJson() || ! in_array($path, ['api/v1/franchise/applications', 'api/v1/consultant-applications'], true)) {
                return null;
            }
            $errors = $e->errors();
            $first = null;
            $count = 0;
            foreach ($errors as $messages) {
                foreach ((array) $messages as $message) {
                    $first ??= (string) $message;
                    $count++;
                }
            }
            $message = $first ?? $e->getMessage();
            if ($count > 1) {
                $locale = app()->getLocale();
                $more = $count - 1;
                $message .= match ($locale) {
                    'en' => ' (and '.$more.' more '.($more === 1 ? 'error' : 'errors').')',
                    'de' => ' (und '.$more.' weitere '.($more === 1 ? 'Fehler' : 'Fehler').')',
                    default => ' (ve '.$more.' hata daha)',
                };
            }

            return response()->json(['message' => $message, 'errors' => $errors], $e->status);
        });
        $exceptions->render(function (\Symfony\Component\HttpKernel\Exception\NotFoundHttpException $e, \Illuminate\Http\Request $request) {
            if (! \App\Support\PortalTurkishErrors::isPortalApi($request)) {
                return null;
            }

            return response()->json(['message' => \App\Support\PortalTurkishErrors::ROUTE_NOT_FOUND], 404);
        });
    })->create();
