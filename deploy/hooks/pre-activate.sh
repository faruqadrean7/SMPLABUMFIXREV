#!/usr/bin/env bash
# Dijalankan di dalam release baru, SEBELUM symlink `current` dipindah.
# Kalau skrip ini gagal, swap dibatalkan dan versi lama tetap melayani user.
set -euo pipefail

REL_ROOT="$(pwd)"
SHARED="${SHARED_ROOT:-/var/www/sistlabum/shared}"
API="${API_DIR:-$REL_ROOT/apps/api}"
WEB="${WEB_DIR:-$REL_ROOT/apps/web}"
PHP_BIN="${PHP_BIN:-php}"
COMPOSER_BIN="${COMPOSER_BIN:-composer}"
NPM_BIN="${NPM_BIN:-npm}"
BACKUP_SCRIPT="${BACKUP_SCRIPT:-$REL_ROOT/deploy/bin/sistlabum-backup.sh}"
BACKUP_DEST="${BACKUP_DEST:-/home/j1nkisaragi/.local/share/sistlabum/backups}"
REL_ID="${DEPLOY_RELEASE_ID:-$(basename "$REL_ROOT")}"

log() { printf '[pre-activate] %s\n' "$*" >&2; }
die() { printf '[pre-activate FATAL] %s\n' "$*" >&2; exit 1; }

read_env_value() {
  local file="$1" want_key="$2" line key val
  [[ -f "$file" ]] || return 0
  while IFS= read -r line || [[ -n "$line" ]]; do
    case "$line" in ''|\#*) continue ;; esac
    [[ "$line" == *=* ]] || continue
    key="${line%%=*}"
    val="${line#*=}"
    if [[ "$key" == "$want_key" ]]; then
      val="${val%\"}"; val="${val#\"}"
      val="${val%\'}"; val="${val#\'}"
      printf '%s' "$val"
      return 0
    fi
  done < "$file"
}

# ------------------------------------------------------------------
# 1. Validasi & tautkan shared state (.env & storage)
# ------------------------------------------------------------------
[[ -d "$SHARED" ]] || die "shared directory tidak ada: $SHARED"
SHARED_REAL="$(readlink -f "$SHARED")"
mkdir -p "$SHARED_REAL/api-storage/app/public" "$SHARED_REAL/api-storage/framework"/{cache,sessions,views} "$SHARED_REAL/api-storage/logs"

[[ -f "$SHARED_REAL/api.env" ]] || die "$SHARED_REAL/api.env belum ada"
[[ -f "$SHARED_REAL/web.env" ]] || die "$SHARED_REAL/web.env belum ada"

api_env_real="$(readlink -f "$SHARED_REAL/api.env")"
web_env_real="$(readlink -f "$SHARED_REAL/web.env")"
storage_real="$(readlink -f "$SHARED_REAL/api-storage")"
[[ "$api_env_real" == "$SHARED_REAL/"* ]] || die "api.env mengarah ke luar shared directory"
[[ "$web_env_real" == "$SHARED_REAL/"* ]] || die "web.env mengarah ke luar shared directory"
[[ "$storage_real" == "$SHARED_REAL/"* ]] || die "api-storage mengarah ke luar shared directory"

ln -sfn "$SHARED_REAL/api.env" "$API/.env"
rm -rf "$API/storage"
ln -sfn "$SHARED_REAL/api-storage" "$API/storage"
ln -sfn "$SHARED_REAL/web.env" "$WEB/.env.production"
log "shared state terpasang"

# ------------------------------------------------------------------
# 2. Backend Laravel: install dependensi terlebih dahulu
# ------------------------------------------------------------------
cd "$API"
if [[ "${SKIP_COMPOSER_INSTALL:-0}" != "1" ]]; then
  log "composer install"
  "$COMPOSER_BIN" install --no-dev --prefer-dist --no-interaction --optimize-autoloader --no-progress
fi

# ------------------------------------------------------------------
# 3. Backup DB pra-migrasi (wajib berhasil sebelum artisan migrate)
# ------------------------------------------------------------------
[[ -x "$BACKUP_SCRIPT" ]] || die "backup script tidak ditemukan atau tidak executable: $BACKUP_SCRIPT"

db_name="${DB_DATABASE:-$(read_env_value "$SHARED_REAL/api.env" "DB_DATABASE")}"
db_host="${DB_HOST:-$(read_env_value "$SHARED_REAL/api.env" "DB_HOST")}"
db_port="${DB_PORT:-$(read_env_value "$SHARED_REAL/api.env" "DB_PORT")}"
db_user="${DB_USERNAME:-$(read_env_value "$SHARED_REAL/api.env" "DB_USERNAME")}"
db_pass="${DB_PASSWORD:-$(read_env_value "$SHARED_REAL/api.env" "DB_PASSWORD")}"

db_name="${db_name:-sistlabum_db}"
db_host="${db_host:-127.0.0.1}"
db_port="${db_port:-5433}"
db_user="${db_user:-postgres}"

migration_target="$(ls -1 "$API/database/migrations" 2>/dev/null | sort | tail -n 1 || echo "unknown")"
migration_target="${migration_target%.php}"

log "pre-migration backup (release=$REL_ID, target=${migration_target:-unknown})"
if [[ -n "$db_pass" ]]; then
  PGPASSWORD="$db_pass" "$BACKUP_SCRIPT" \
    --pre-migrate \
    --release-id "$REL_ID" \
    --migration-target "${migration_target:-unknown}" \
    --shared-root "$SHARED_REAL" \
    --dest "$BACKUP_DEST" \
    --db "$db_name" \
    --pg-host "$db_host" \
    --pg-port "$db_port" \
    --pg-user "$db_user"
else
  "$BACKUP_SCRIPT" \
    --pre-migrate \
    --release-id "$REL_ID" \
    --migration-target "${migration_target:-unknown}" \
    --shared-root "$SHARED_REAL" \
    --dest "$BACKUP_DEST" \
    --db "$db_name" \
    --pg-host "$db_host" \
    --pg-port "$db_port" \
    --pg-user "$db_user"
fi

log "migrate"
"$PHP_BIN" artisan migrate --force

log "warm cache"
"$PHP_BIN" artisan config:cache
"$PHP_BIN" artisan route:cache
"$PHP_BIN" artisan view:cache
"$PHP_BIN" artisan storage:link >/dev/null 2>&1 || true

# ------------------------------------------------------------------
# 4. Frontend Next.js (build di release baru, bukan di folder live)
# ------------------------------------------------------------------
if [[ "${SKIP_WEB_BUILD:-0}" != "1" ]]; then
  cd "$WEB"
  log "npm ci"
  "$NPM_BIN" ci --no-audit --no-fund

  log "next build"
  # Muat env web tanpa `source` — .env bukan skrip shell yang aman di-source.
  load_env() {
    local f="$1" line key val
    while IFS= read -r line || [[ -n "$line" ]]; do
      case "$line" in ''|\#*) continue ;; esac
      [[ "$line" == *=* ]] || continue
      key="${line%%=*}"
      val="${line#*=}"
      [[ "$key" =~ ^[A-Za-z_][A-Za-z0-9_]*$ ]] || continue
      val="${val%\"}"; val="${val#\"}"
      export "$key=$val"
    done < "$f"
  }
  load_env "$SHARED_REAL/web.env"
  NODE_ENV=production "$NPM_BIN" run build
fi

log "release siap dipindah"
