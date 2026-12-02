#!/usr/bin/env bash
# Dijalankan SETELAH symlink `current` menunjuk release baru (maupun setelah rollback).
# Kalau restart service atau health check gagal, keluar dengan kode 1 supaya caller bertindak aman.
set -euo pipefail

REL_ROOT="$(pwd)"
API_DIR="${API_DIR:-$REL_ROOT/apps/api}"
PORT="${WEB_PORT:-3100}"
TRIES="${HEALTH_TRIES:-30}"
SLEEP_SECS="${HEALTH_SLEEP:-2}"
SYSTEMCTL_BIN="${SYSTEMCTL_BIN:-systemctl}"
SYSTEMCTL_SCOPE="${SYSTEMCTL_SCOPE:---user}"
CURL_BIN="${CURL_BIN:-curl}"
PHP_BIN="${PHP_BIN:-php}"
WEB_HEALTH_URL="${WEB_HEALTH_URL:-http://127.0.0.1:$PORT/}"
API_HEALTH_URL="${API_HEALTH_URL:-http://127.0.0.1:8000/api/v1/health}"
REQUIRE_QUEUE_WORKER="${REQUIRE_QUEUE_WORKER:-0}"
REQUIRE_STACK_SERVICES="${REQUIRE_STACK_SERVICES:-0}"
ALLOW_NO_SYSTEMD="${ALLOW_NO_SYSTEMD:-0}"

log() { printf '[post-activate] %s\n' "$*" >&2; }
die() { printf '[post-activate FATAL] %s\n' "$*" >&2; exit 1; }

run_systemctl() {
  if [[ -n "$SYSTEMCTL_SCOPE" ]]; then
    "$SYSTEMCTL_BIN" "$SYSTEMCTL_SCOPE" "$@"
  else
    "$SYSTEMCTL_BIN" "$@"
  fi
}

UNIT_FILES_LIST=""
if ! UNIT_FILES_LIST="$(run_systemctl list-unit-files 2>&1)"; then
  if [[ "$ALLOW_NO_SYSTEMD" == "1" ]]; then
    log "PERINGATAN: systemctl tidak dapat diakses (ALLOW_NO_SYSTEMD=1); restart dilewati"
    UNIT_FILES_LIST=""
  else
    die "systemctl list-unit-files gagal: $UNIT_FILES_LIST"
  fi
fi

unit_exists() {
  local unit="$1"
  [[ -n "$UNIT_FILES_LIST" ]] && grep -q "^${unit//./\\.}" <<<"$UNIT_FILES_LIST"
}

verify_unit_active() {
  local unit="$1"
  if ! run_systemctl is-active --quiet "$unit"; then
    die "unit $unit tidak dalam status active setelah restart/reload"
  fi
}

# ------------------------------------------------------------------
# 1. Restart service web (systemd user unit, tanpa sudo)
# ------------------------------------------------------------------
if unit_exists "sistlabum-web.service"; then
  log "restart sistlabum-web.service"
  run_systemctl restart sistlabum-web.service || die "gagal me-restart sistlabum-web.service"
  verify_unit_active "sistlabum-web.service"
elif [[ "$REQUIRE_STACK_SERVICES" == "1" ]]; then
  die "unit sistlabum-web.service wajib ada tetapi tidak ditemukan"
else
  log "PERINGATAN: unit sistlabum-web.service tidak ditemukan; restart dilewati"
fi

# ------------------------------------------------------------------
# 1b. Reload PHP-FPM — WAJIB untuk membersihkan opcache bytecode lama.
# ------------------------------------------------------------------
if unit_exists "sistlabum-fpm.service"; then
  log "reload sistlabum-fpm.service (bersihkan opcache)"
  run_systemctl reload-or-restart sistlabum-fpm.service || die "gagal me-reload sistlabum-fpm.service"
  verify_unit_active "sistlabum-fpm.service"
elif [[ "$REQUIRE_STACK_SERVICES" == "1" ]]; then
  die "unit sistlabum-fpm.service wajib ada tetapi tidak ditemukan"
else
  log "PERINGATAN: unit sistlabum-fpm.service tidak ditemukan; opcache tidak dibersihkan"
fi

# ------------------------------------------------------------------
# 1c. Restart queue worker (sistlabum-queue.service)
#     Worker berjalan dengan --max-time=3600 di /var/www/sistlabum/current/apps/api;
#     tanpa restart, kode rilis lama terus dieksekusi hingga 1 jam.
# ------------------------------------------------------------------
if unit_exists "sistlabum-queue.service"; then
  if [[ -f "$API_DIR/artisan" ]]; then
    "$PHP_BIN" "$API_DIR/artisan" queue:restart >/dev/null 2>&1 || true
  fi
  log "restart sistlabum-queue.service"
  run_systemctl restart sistlabum-queue.service || die "gagal me-restart sistlabum-queue.service"
  verify_unit_active "sistlabum-queue.service"
  log "sistlabum-queue.service active pada release $(basename "$REL_ROOT")"
elif [[ "$REQUIRE_QUEUE_WORKER" == "1" || "$REQUIRE_STACK_SERVICES" == "1" ]]; then
  die "unit sistlabum-queue.service wajib ada tetapi tidak ditemukan"
else
  log "PERINGATAN: unit sistlabum-queue.service tidak ditemukan; restart dilewati"
fi

# ------------------------------------------------------------------
# 2. Health check web + API (database & redis ok)
# ------------------------------------------------------------------
code="000"
api_code="000"
api_body=""
for i in $(seq 1 "$TRIES"); do
  code=$("$CURL_BIN" -s -o /dev/null -w '%{http_code}' -m 3 "$WEB_HEALTH_URL" 2>/dev/null || echo 000)
  api_resp=$("$CURL_BIN" -s -w '\n%{http_code}' -m 3 "$API_HEALTH_URL" 2>/dev/null || printf '\n000')
  api_code="${api_resp##*$'\n'}"
  api_body="${api_resp%$'\n'*}"
  case "$code" in
    200|204|301|302|307|308)
      if [[ "$api_code" == "200" ]] \
         && grep -q '"database"[[:space:]]*:[[:space:]]*"ok"' <<<"$api_body" \
         && grep -q '"redis"[[:space:]]*:[[:space:]]*"ok"' <<<"$api_body"; then
        log "web sehat (HTTP $code) & API sehat (HTTP $api_code, database=ok, redis=ok) setelah ${i} percobaan"
        exit 0
      fi
      log "web OK tetapi API/dependensi belum sehat (HTTP $api_code) — percobaan ${i}"
      ;;
  esac
  sleep "$SLEEP_SECS"
done

die "web/API tidak sehat setelah $((TRIES * SLEEP_SECS)) detik (web: $code, api: $api_code)"
