<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use Illuminate\Support\Facades\Storage;
use Symfony\Component\HttpFoundation\Response;

class CmsMediaController extends Controller
{
    public function show(string $file): Response
    {
        if (preg_match('/^[a-zA-Z0-9][a-zA-Z0-9._-]*\.(jpe?g|png|webp)$/i', $file) !== 1) {
            return response()->json(['message' => 'Not Found'], 404);
        }

        $disk = Storage::disk('public');
        $path = 'cms/'.$file;
        if (! $disk->exists($path)) {
            return response()->json(['message' => 'Not Found'], 404);
        }

        $mime = $disk->mimeType($path) ?: 'application/octet-stream';
        if (! str_starts_with((string) $mime, 'image/')) {
            return response()->json(['message' => 'Not Found'], 404);
        }

        return response($disk->get($path), 200, [
            'Content-Type' => $mime,
            'Cache-Control' => 'public, max-age=86400',
            'X-Content-Type-Options' => 'nosniff',
        ]);
    }
}
