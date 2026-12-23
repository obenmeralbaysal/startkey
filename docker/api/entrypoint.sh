#!/bin/sh
#
# Prepares the Laravel API before php-fpm takes over: dependencies and writable
# storage directories. There is no local database to migrate or seed. Every step
# is safe to repeat, so restarting the container does not change existing data.
#
set -e

cd /var/www/html

# Laravel reads .env even when every value is already supplied by the container.
# The file is gitignored; it is only created so the framework does not warn.
if [ ! -f .env ] && [ -f .env.example ]; then
    cp .env.example .env
fi

if [ ! -f vendor/autoload.php ]; then
    echo "[api] installing composer dependencies"
    composer install --no-interaction --prefer-dist --no-progress
fi

mkdir -p storage/framework/cache/data storage/framework/sessions storage/framework/views storage/logs bootstrap/cache
chmod -R ug+rwX storage bootstrap/cache || true

# StartKey keeps no local database: content and catalogue are read from Reonix.

php artisan config:clear >/dev/null 2>&1 || true

echo "[api] ready"
exec "$@"
