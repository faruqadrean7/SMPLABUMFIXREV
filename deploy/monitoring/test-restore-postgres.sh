#!/usr/bin/env bash
set -euo pipefail

# SISTLABUM · Uji restore bulanan ke database sementara terisolasi.
# Penggunaan: ./test-restore-postgres.sh /path/to/backup.dump

DUMP_FILE="${1:-}"
if [[ -z "$DUMP_FILE" || ! -f "$DUMP_FILE" ]]; then
  echo "Penggunaan: $0 /path/to/backup.dump" >&2
  exit 1
fi

: "${PGHOST:?Set PGHOST}"
: "${PGPORT:=5432}"
: "${PGUSER:?Set PGUSER}"

TEST_DB="${TEST_RESTORE_DB:-sistlabum_restore_test_$(date -u +%Y%m%d%H%M%S)}"
if [[ "$TEST_DB" == "sistlabum" || "$TEST_DB" == "postgres" ]]; then
  echo "ERROR: Dilarang menjalankan uji restore ke database '$TEST_DB'" >&2
  exit 1
fi

if [[ -f "${DUMP_FILE}.sha256" ]]; then
  echo "[restore-test] verifikasi checksum..."
  sha256sum -c "${DUMP_FILE}.sha256"
fi

cleanup() {
  echo "[restore-test] menghapus DB sementara ${TEST_DB}"
  dropdb --if-exists --host="$PGHOST" --port="$PGPORT" --username="$PGUSER" "$TEST_DB" || true
}
trap cleanup EXIT

echo "[restore-test] membuat DB sementara ${TEST_DB}"
createdb --host="$PGHOST" --port="$PGPORT" --username="$PGUSER" "$TEST_DB"

echo "[restore-test] menjalankan pg_restore..."
pg_restore --no-owner --no-privileges --host="$PGHOST" --port="$PGPORT" --username="$PGUSER" --dbname="$TEST_DB" "$DUMP_FILE"

TABLE_COUNT="$(psql --tuples-only --no-align --host="$PGHOST" --port="$PGPORT" --username="$PGUSER" --dbname="$TEST_DB" -c "SELECT count(*) FROM information_schema.tables WHERE table_schema = 'public';")"
echo "[restore-test] OK — jumlah tabel publik: ${TABLE_COUNT}"
