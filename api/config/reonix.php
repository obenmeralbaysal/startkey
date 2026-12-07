<?php

return [
    'base_url' => rtrim((string) env('REONIX_BASE_URL', ''), '/'),
    'portal_key' => env('REONIX_PORTAL_KEY', ''),
    'user_agent' => env('REONIX_USER_AGENT', 'StartKey/1.0'),
    'network_slug' => env('REONIX_NETWORK_SLUG', 'startkey'),
    'media_cache_ttl' => (int) env('REONIX_MEDIA_CACHE_TTL', 21600),
];
