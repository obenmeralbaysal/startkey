# Portal route packages

Each feature package adds its own `api/routes/portal/<paket>.php`.

The file is loaded, in sorted path order, inside the `v1` prefix and the `AuthenticatePortalSession` group. Write ordinary `Route::...` lines. They inherit that prefix and middleware.

Do not edit `api/routes/api.php` again. The catch-all `portal/office/{path}` stays after these files, so a more specific route in a package file is registered first.
