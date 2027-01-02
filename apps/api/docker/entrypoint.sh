#!/usr/bin/env sh
set -eu

# Cache konfigurasi & rute saat boot agar request pertama langsung cepat
if [ "${APP_ENV:-production}" = "production" ]; then
  php artisan storage:link --no-interaction 2>/dev/null || true
  php artisan config:cache
  php artisan route:cache
  php artisan view:cache
fi

# Bila dijalankan sebagai worker/scheduler (command custom), eksekusi langsung
if [ "$#" -gt 0 ]; then
  exec "$@"
fi

# Mode default API: PHP-FPM (non-root www-data) + Nginx di port 8000
php-fpm -D
exec nginx -g "daemon off;"
