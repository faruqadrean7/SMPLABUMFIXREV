#!/usr/bin/env bash
set -Eeuo pipefail

# BE-CBT-09 backup/restore verification for staging or a disposable database.
# Both URLs must be supplied explicitly; this script never drops a database.
: "${CBT_DATABASE_URL:?Set CBT_DATABASE_URL to the staging source database}"
: "${CBT_RESTORE_DATABASE_URL:?Set CBT_RESTORE_DATABASE_URL to an empty disposable restore database}"

if ! command -v pg_dump >/dev/null || ! command -v pg_restore >/dev/null || ! command -v psql >/dev/null; then
  echo "pg_dump, pg_restore, dan psql wajib tersedia." >&2
  exit 2
fi

work_dir="$(mktemp -d "${TMPDIR:-/tmp}/sistlabum-cbt-backup.XXXXXX")"
cleanup() { rm -rf "${work_dir}"; }
trap cleanup EXIT

umask 077
dump_file="${work_dir}/cbt.dump"
pg_dump --format=custom --no-owner --no-privileges --file="${dump_file}" "${CBT_DATABASE_URL}"
pg_restore --list "${dump_file}" >/dev/null
pg_restore --clean --if-exists --no-owner --no-privileges --dbname="${CBT_RESTORE_DATABASE_URL}" "${dump_file}"

table_count="$(psql "${CBT_RESTORE_DATABASE_URL}" --tuples-only --no-align --command="SELECT count(*) FROM information_schema.tables WHERE table_schema = 'public' AND table_name LIKE 'cbt_%';")"
if [[ "${table_count//[[:space:]]/}" -lt 7 ]]; then
  echo "Restore tidak lengkap: hanya ${table_count} tabel cbt_* ditemukan." >&2
  exit 1
fi

echo "Backup/restore lulus: dump dapat dibaca dan ${table_count} tabel cbt_* tersedia pada database restore."
