#!/usr/bin/env bash
# Backup SISTLABUM: database + shared storage + shared .env, with path and dump integrity verification.
# Supports daily scheduled backup as well as --pre-migrate deployment snapshots.
set -euo pipefail
umask 077

PG_DUMP_BIN="${PG_DUMP_BIN:-/usr/lib/postgresql/17/bin/pg_dump}"
PG_RESTORE_BIN="${PG_RESTORE_BIN:-/usr/lib/postgresql/17/bin/pg_restore}"
DB="${DB_DATABASE:-sistlabum_db}"
PG_HOST="${DB_HOST:-127.0.0.1}"
PG_PORT="${DB_PORT:-5433}"
PG_USER="${DB_USERNAME:-postgres}"

SHARED_ROOT="${SHARED_ROOT:-/var/www/sistlabum/shared}"
CURRENT_ROOT="${CURRENT_ROOT:-/var/www/sistlabum/current}"
DEST="${BACKUP_DEST:-/home/j1nkisaragi/.local/share/sistlabum/backups}"
KEEP_DAYS="${KEEP_DAYS:-14}"

PRE_MIGRATE=0
RELEASE_ID="scheduled"
MIGRATION_TARGET="none"

while [[ $# -gt 0 ]]; do
  case "$1" in
    --pre-migrate)
      PRE_MIGRATE=1
      shift
      ;;
    --release-id)
      RELEASE_ID="${2:-}"
      shift 2
      ;;
    --migration-target)
      MIGRATION_TARGET="${2:-}"
      shift 2
      ;;
    --shared-root)
      SHARED_ROOT="${2:-}"
      shift 2
      ;;
    --current-root)
      CURRENT_ROOT="${2:-}"
      shift 2
      ;;
    --dest)
      DEST="${2:-}"
      shift 2
      ;;
    --db)
      DB="${2:-}"
      shift 2
      ;;
    --pg-host)
      PG_HOST="${2:-}"
      shift 2
      ;;
    --pg-port)
      PG_PORT="${2:-}"
      shift 2
      ;;
    --pg-user)
      PG_USER="${2:-}"
      shift 2
      ;;
    *)
      echo "Unknown option: $1" >&2
      exit 2
      ;;
  esac
done

log() { printf '[backup %s] %s\n' "$(date +%H:%M:%S)" "$*" >&2; }
die() { printf '[backup FATAL] %s\n' "$*" >&2; exit 1; }

[[ -n "$RELEASE_ID" ]] || die "release_id cannot be empty"
[[ "$RELEASE_ID" =~ ^[A-Za-z0-9._-]{1,64}$ ]] || die "invalid release_id: $RELEASE_ID"
[[ -x "$PG_DUMP_BIN" ]] || command -v "$PG_DUMP_BIN" >/dev/null 2>&1 || die "pg_dump binary not found: $PG_DUMP_BIN"
[[ -x "$PG_RESTORE_BIN" ]] || command -v "$PG_RESTORE_BIN" >/dev/null 2>&1 || die "pg_restore binary not found: $PG_RESTORE_BIN"

# Validate shared root and ensure paths do not escape allowed base directory via symlinks.
[[ -d "$SHARED_ROOT" ]] || die "shared root not found: $SHARED_ROOT"
SHARED_REAL="$(readlink -f "$SHARED_ROOT")"
[[ -n "$SHARED_REAL" && -d "$SHARED_REAL" ]] || die "cannot resolve shared root: $SHARED_ROOT"

validate_within_shared() {
  local rel_path="$1" kind="$2" full_path resolved
  full_path="$SHARED_REAL/$rel_path"
  if [[ "$kind" == "file" ]]; then
    [[ -f "$full_path" ]] || die "required shared file missing: $full_path"
  else
    [[ -d "$full_path" ]] || die "required shared directory missing: $full_path"
  fi
  resolved="$(readlink -f "$full_path" 2>/dev/null || true)"
  [[ -n "$resolved" ]] || die "cannot resolve path: $full_path"
  if [[ "$resolved" != "$SHARED_REAL/"* && "$resolved" != "$SHARED_REAL" ]]; then
    die "path escapes allowed shared directory: $full_path -> $resolved"
  fi
}

validate_within_shared "api.env" "file"
validate_within_shared "api-storage" "dir"

INCLUDE_FILES=("api.env" "api-storage")
if [[ -e "$SHARED_REAL/web.env" ]]; then
  validate_within_shared "web.env" "file"
  INCLUDE_FILES+=("web.env")
fi

# Verify current symlink only if present (never fall back to working copy).
CURRENT_REAL="none"
if [[ -L "$CURRENT_ROOT" || -d "$CURRENT_ROOT" ]]; then
  CURRENT_REAL="$(readlink -f "$CURRENT_ROOT" 2>/dev/null || echo "unresolved")"
fi

STAMP="$(date -u +%Y%m%d-%H%M%S)"
if [[ $PRE_MIGRATE -eq 1 ]]; then
  PREFIX="pre-migrate-${STAMP}-${RELEASE_ID}"
else
  PREFIX="${STAMP}"
fi

mkdir -p "$DEST"
chmod 700 "$DEST"
TMP="$(mktemp -d "$DEST/.tmp-${PREFIX}.XXXXXX")"
trap 'rm -rf "$TMP"' EXIT

DUMP_NAME="db-${PREFIX}.dump"
STORAGE_NAME="storage-${PREFIX}.tar.gz"
MANIFEST_NAME="MANIFEST-${PREFIX}"

# 1. Database dump (never print DB password or env secrets to logs).
log "pg_dump database=$DB host=$PG_HOST port=$PG_PORT release=$RELEASE_ID"
DUMP_PATH="$TMP/$DUMP_NAME"
if ! "$PG_DUMP_BIN" -h "$PG_HOST" -p "$PG_PORT" -U "$PG_USER" -Fc -Z 6 -f "$DUMP_PATH" "$DB"; then
  die "pg_dump failed for database $DB"
fi

# 2. Verify dump exists, is non-empty, and has a valid readable TOC.
[[ -s "$DUMP_PATH" ]] || die "database dump is empty: $DUMP_PATH"
TOC_FILE="$TMP/toc.list"
if ! "$PG_RESTORE_BIN" --list "$DUMP_PATH" > "$TOC_FILE"; then
  die "pg_restore --list verification failed (dump corrupt): $DUMP_PATH"
fi
TOC_LINES="$(wc -l < "$TOC_FILE" | tr -d ' ')"
[[ "$TOC_LINES" -gt 0 ]] || die "database dump TOC is empty: $DUMP_PATH"
DUMP_BYTES="$(wc -c < "$DUMP_PATH" | tr -d ' ')"
DUMP_SHA256="$(sha256sum "$DUMP_PATH" | cut -d' ' -f1)"
log "dump verified (${DUMP_BYTES} bytes, ${TOC_LINES} TOC entries, sha256=${DUMP_SHA256:0:12}...)"

# 3. Archive actual shared storage & shared env files (never working copy).
log "archiving shared state from $SHARED_REAL"
tar -czf "$TMP/$STORAGE_NAME" -C "$SHARED_REAL" "${INCLUDE_FILES[@]}"
[[ -s "$TMP/$STORAGE_NAME" ]] || die "storage archive is empty"

# 4. Write manifest with release & migration metadata (no secrets).
{
  printf 'timestamp=%s\n' "$STAMP"
  printf 'mode=%s\n' "$([[ $PRE_MIGRATE -eq 1 ]] && echo pre-migrate || echo scheduled)"
  printf 'release_id=%s\n' "$RELEASE_ID"
  printf 'migration_target=%s\n' "$MIGRATION_TARGET"
  printf 'database=%s\n' "$DB"
  printf 'dump_file=%s\n' "$DUMP_NAME"
  printf 'dump_bytes=%s\n' "$DUMP_BYTES"
  printf 'dump_sha256=%s\n' "$DUMP_SHA256"
  printf 'toc_entries=%s\n' "$TOC_LINES"
  printf 'storage_archive=%s\n' "$STORAGE_NAME"
  printf 'shared_root=%s\n' "$SHARED_REAL"
  printf 'current_release=%s\n' "$CURRENT_REAL"
  printf 'host=%s\n' "$(hostname)"
} > "$TMP/$MANIFEST_NAME"

# 5. Atomic publish into backup destination with restrictive permissions.
chmod 600 "$TMP/$DUMP_NAME" "$TMP/$STORAGE_NAME" "$TMP/$MANIFEST_NAME"
mv -f "$TMP/$DUMP_NAME" "$DEST/$DUMP_NAME"
mv -f "$TMP/$STORAGE_NAME" "$DEST/$STORAGE_NAME"
mv -f "$TMP/$MANIFEST_NAME" "$DEST/$MANIFEST_NAME"
cp -f "$DEST/$MANIFEST_NAME" "$DEST/MANIFEST"
chmod 600 "$DEST/MANIFEST"
log "backup published: $DEST/$DUMP_NAME"

# 6. Retention pruning (only on scheduled runs so pre-migrate snapshots remain identifiable).
if [[ $PRE_MIGRATE -eq 0 ]]; then
  find "$DEST" -maxdepth 1 -name 'db-*.dump' -mtime +"$KEEP_DAYS" -delete
  find "$DEST" -maxdepth 1 -name 'storage-*.tar.gz' -mtime +"$KEEP_DAYS" -delete
  find "$DEST" -maxdepth 1 -name 'MANIFEST-*' -mtime +"$KEEP_DAYS" -delete
fi
