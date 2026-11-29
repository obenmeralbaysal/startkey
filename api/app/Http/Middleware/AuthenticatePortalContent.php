<?php

namespace App\Http\Middleware;

use App\Support\CmsContentAccess;
use Closure;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cache;
use Symfony\Component\HttpFoundation\Response;

class AuthenticatePortalContent
{
    public function handle(Request $request, Closure $next): Response
    {
        $sessionId = $request->cookie('startkey_portal');
        $session = is_string($sessionId) && $sessionId !== ''
            ? Cache::get('portal-session:'.$sessionId)
            : null;

        if (! is_array($session) || ! is_string($session['token'] ?? null)) {
            return response()->json(['message' => __('messages.portal.forbidden')], 401);
        }

        $user = is_array($session['user'] ?? null) ? $session['user'] : [];
        if (! CmsContentAccess::canRead($user)) {
            return response()->json(['message' => __('messages.portal.forbidden')], 403);
        }

        $safe = in_array($request->getMethod(), ['GET', 'HEAD', 'OPTIONS'], true);
        if (! $safe && ! CmsContentAccess::canWrite($user)) {
            return response()->json(['message' => __('messages.portal.forbidden')], 403);
        }

        $request->attributes->set('portal_user', $user);
        $request->attributes->set('portal_session', $session);

        return $next($request);
    }
}
