<?php

namespace App\Http\Middleware;

use App\Support\PortalNetworkAccess;
use Closure;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cache;
use Symfony\Component\HttpFoundation\Response;

class AuthenticatePortalSession
{
    public function handle(Request $request, Closure $next): Response
    {
        $sessionId = $request->cookie('startkey_portal');
        $session = is_string($sessionId) && $sessionId !== ''
            ? Cache::get('portal-session:'.$sessionId)
            : null;

        if (! is_array($session) || ! is_string($session['token'] ?? null)) {
            return response()->json(['message' => \App\Support\PortalTurkishErrors::UNAUTHENTICATED], 401);
        }

        $user = is_array($session['user'] ?? null) ? $session['user'] : [];
        $p4 = str_starts_with(trim($request->path(), '/'), 'api/v1/portal/p4/');
        if (! $p4
            && ! in_array($request->getMethod(), ['GET', 'HEAD', 'OPTIONS'], true)
            && PortalNetworkAccess::isReader($user)
            && ! PortalNetworkAccess::canWriteFinance($user, $request->path())
            && ! PortalNetworkAccess::canWriteHqReview($user, $request->path())
            && ! PortalNetworkAccess::canWriteBulkNotifications($user, $request->path())
            && ! PortalNetworkAccess::canWriteHqDesk($user, $request->path())
            && ! PortalNetworkAccess::canUploadTurnoverInvoice($user, $request->getMethod(), $request->path(), $request->input('type'))) {
            return response()->json(['message' => \App\Support\PortalTurkishErrors::FORBIDDEN], 403);
        }

        return $next($request);
    }
}
