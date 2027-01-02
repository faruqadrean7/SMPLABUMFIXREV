#!/usr/bin/env bash
set -euo pipefail

# SISTLABUM · Backup PostgreSQL harian terkompresi + checksum + upload off-site (opsional S3/R2 via rclone)
# Wajib jalankan dari cron dengan env file terproteksi (chmod 600), tanpa rahasia hardcoded.

: "${PGHOST:?Set PGHOST}"
: "${PGPORT:=5432}"
: "${PGUSER:?Set PGUSER}"
: "${PGDATABASE:?Set PGDATABASE}"

BACKUP_DIR="${BACKUP_DIR:-/var/backups/sistlabum/postgres}"
RETENTION_DAYS="${RETENTION_DAYS:-14}"
OFFSITE_REMOTE="${OFFSITE_REMOTE:-}" # Contoh: r2:sistlabum-backups/postgres

mkdir -p "$BACKUP_DIR"
chmod 700 "$BACKUP_DIR"

STAMP="$(date -u +%Y%m%dT%H%M%SZ)"
DUMP_FILE="${BACKUP_DIR}/${PGDATABASE}_${STAMP}.dump"
SUM_FILE="${DUMP_FILE}.sha256"

echo "[backup] memulai pg_dump ${PGDATABASE} -> ${DUMP_FILE}"
pg_dump \
  --format=custom \
  --compress=6 \
  --no-owner \
  --no-privileges \
  --host="$PGHOST" \
  --port="$PGPORT" \
  --username="$PGUSER" \
  --dbname="$PGDATABASE" \
  --file="$DUMP_FILE"

sha256sum "$DUMP_FILE" > "$SUM_FILE"
chmod 600 "$DUMP_FILE" "$SUM_FILE"
echo "[backup] checksum tersimpan: ${SUM_FILE}"

if [[ -n "$OFFSITE_REMOTE" ]]; then
  command -v rclone >/dev/null 2>&1 || { echo "[backup] ERROR: rclone tidak ditemukan untuk upload off-site" >&2; exit 1; }
  echo "[backup] mengunggah ke off-site: ${OFFSITE_REMOTE}"
  rclone copy "$DUMP_FILE" "$OFFSITE_REMOTE"
  rclone copy "$SUM_FILE" "$OFFSITE_REMOTE"
  echo "[backup] upload off-site selesai"
else
  echo "[backup] peringatan: OFFSITE_REMOTE kosong, backup hanya tersimpan lokal"
fi

echo "[backup] membersihkan arsip lokal > ${RETENTION_DAYS} hari"
find "$BACKUP_DIR" -type f \( -name "*.dump" -o -name "*.dump.sha256" \) -mtime "+${RETENTION_DAYS}" -delete
echo "[backup] selesai sukses"
