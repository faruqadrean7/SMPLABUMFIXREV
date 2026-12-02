#!/usr/bin/env bash
# Automated test suite for Batch 5A: Deployment safety, activation-aware rollback,
# queue worker lifecycle, and pre-migration backup verification.
# Runs strictly in an isolated temporary directory without touching production.
set -euo pipefail

REPO_ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
PASS_COUNT=0
FAIL_COUNT=0
TMP_BASE="$(mktemp -d /tmp/sistlabum-b5a-test.XXXXXX)"
trap 'rm -rf "$TMP_BASE"' EXIT

pass() {
  PASS_COUNT=$((PASS_COUNT + 1))
  printf 'PASS: %s\n' "$1"
}

fail() {
  FAIL_COUNT=$((FAIL_COUNT + 1))
  printf 'FAIL: %s\n' "$1" >&2
}

assert_eq() {
  local expected="$1" actual="$2" msg="$3"
  if [[ "$expected" == "$actual" ]]; then
    pass "$msg"
  else
    fail "$msg (expected='$expected', actual='$actual')"
  fi
}

setup_app_fixture() {
  local name="$1"
  local base="$TMP_BASE/$name"
  local root="$base/www/sistlabum"
  local shared="$root/shared"
  local bins="$base/mockbin"
  local backups="$base/backups"
  local logs="$base/logs"

  mkdir -p "$root/releases/rel-001/apps/api/database/migrations" \
           "$root/releases/rel-001/apps/web" \
           "$root/releases/rel-001/deploy/kit/bin" \
           "$root/releases/rel-001/deploy/kit/lib" \
           "$root/releases/rel-001/deploy/bin" \
           "$root/releases/rel-001/deploy/hooks" \
           "$root/releases/rel-002/apps/api/database/migrations" \
           "$root/releases/rel-002/apps/web" \
           "$root/releases/rel-002/deploy/kit/bin" \
           "$root/releases/rel-002/deploy/kit/lib" \
           "$root/releases/rel-002/deploy/bin" \
           "$root/releases/rel-002/deploy/hooks" \
           "$root/releases/rel-003/apps/api/database/migrations" \
           "$root/releases/rel-003/apps/web" \
           "$root/releases/rel-003/deploy/kit/bin" \
           "$root/releases/rel-003/deploy/kit/lib" \
           "$root/releases/rel-003/deploy/bin" \
           "$root/releases/rel-003/deploy/hooks" \
           "$shared/api-storage/app/public" \
           "$shared/api-storage/framework/cache" \
           "$shared/api-storage/framework/sessions" \
           "$shared/api-storage/framework/views" \
           "$shared/api-storage/logs" \
           "$bins" "$backups" "$logs"

  printf 'APP_ENV=testing\nDB_DATABASE=sistlabum_testing\nDB_PASSWORD=super_secret_do_not_log\n' > "$shared/api.env"
  printf 'NEXT_PUBLIC_API_BASE_URL=/api/v1\n' > "$shared/web.env"
  printf 'storage_marker=shared_actual\n' > "$shared/api-storage/app/marker.txt"

  for rel in rel-001 rel-002 rel-003; do
    cp -a "$REPO_ROOT/deploy/kit/." "$root/releases/$rel/deploy/kit/"
    cp -a "$REPO_ROOT/deploy/bin/." "$root/releases/$rel/deploy/bin/"
    cp -a "$REPO_ROOT/deploy/hooks/." "$root/releases/$rel/deploy/hooks/"
    touch "$root/releases/$rel/apps/api/artisan"
    touch "$root/releases/$rel/apps/api/database/migrations/2026_11_29_000058_test.php"
  done

  ln -sfn "$root/releases/rel-002" "$root/current"
  printf '%s\n' "$root/releases/rel-001" > "$root/.previous"

  # Default mock binaries
  cat > "$bins/php" <<'EOF'
#!/usr/bin/env bash
echo "php $*" >> "${MOCK_LOG:?}"
if [[ "${MOCK_PHP_FAIL_MIGRATE:-0}" == "1" && "$*" == *"migrate"* ]]; then
  echo "simulated migration failure" >&2
  exit 1
fi
exit 0
EOF
  cat > "$bins/composer" <<'EOF'
#!/usr/bin/env bash
echo "composer $*" >> "${MOCK_LOG:?}"
if [[ "${MOCK_COMPOSER_FAIL:-0}" == "1" ]]; then
  echo "simulated composer failure" >&2
  exit 1
fi
exit 0
EOF
  cat > "$bins/npm" <<'EOF'
#!/usr/bin/env bash
echo "npm $*" >> "${MOCK_LOG:?}"
if [[ "${MOCK_NPM_FAIL_BUILD:-0}" == "1" && "$*" == *"build"* ]]; then
  echo "simulated next build failure" >&2
  exit 1
fi
exit 0
EOF
  cat > "$bins/pg_dump" <<'EOF'
#!/usr/bin/env bash
echo "pg_dump $*" >> "${MOCK_LOG:?}"
if [[ "${MOCK_PG_DUMP_FAIL:-0}" == "1" ]]; then
  exit 1
fi
out=""
while [[ $# -gt 0 ]]; do
  if [[ "$1" == "-f" ]]; then out="$2"; shift 2; else shift; fi
done
if [[ "${MOCK_PG_DUMP_EMPTY:-0}" == "1" ]]; then
  : > "$out"
elif [[ "${MOCK_PG_DUMP_CORRUPT:-0}" == "1" ]]; then
  printf 'CORRUPT' > "$out"
else
  printf 'PGDMP_MOCK_VALID_CONTENT\n' > "$out"
fi
exit 0
EOF
  cat > "$bins/pg_restore" <<'EOF'
#!/usr/bin/env bash
echo "pg_restore $*" >> "${MOCK_LOG:?}"
file="${@: -1}"
content="$(cat "$file" 2>/dev/null || true)"
if [[ "$content" == "PGDMP_MOCK_VALID_CONTENT" ]]; then
  printf '1; 0 0 TABLE public migrations postgres\n'
  exit 0
fi
exit 1
EOF
  cat > "$bins/systemctl" <<'EOF'
#!/usr/bin/env bash
echo "systemctl $*" >> "${MOCK_LOG:?}"
args="$*"
if [[ "$args" == *"list-unit-files"* ]]; then
  if [[ "${MOCK_SYSTEMCTL_LIST_FAIL:-0}" == "1" ]]; then
    echo "System has not been booted with systemd" >&2
    exit 1
  fi
  if [[ "${MOCK_QUEUE_UNIT_MISSING:-0}" == "1" ]]; then
    printf 'sistlabum-web.service enabled\nsistlabum-fpm.service enabled\n'
  else
    printf 'sistlabum-web.service enabled\nsistlabum-fpm.service enabled\nsistlabum-queue.service enabled\n'
  fi
  exit 0
fi
if [[ "$args" == *"restart sistlabum-queue.service"* && "${MOCK_QUEUE_RESTART_FAIL:-0}" == "1" ]]; then
  exit 1
fi
if [[ "$args" == *"is-active"* && "$args" == *"sistlabum-queue.service"* && "${MOCK_QUEUE_INACTIVE:-0}" == "1" ]]; then
  exit 3
fi
exit 0
EOF
  cat > "$bins/curl" <<'EOF'
#!/usr/bin/env bash
echo "curl $*" >> "${MOCK_LOG:?}"
url="${@: -1}"
if [[ "${MOCK_HEALTH_FAIL:-0}" == "1" ]]; then
  if [[ "$url" == *"/health"* ]]; then
    printf '{"status":"degraded","services":{"database":"unreachable","redis":"ok"}}\n503'
  else
    printf '502'
  fi
  exit 0
fi
if [[ "$url" == *"/health"* ]]; then
  printf '{"status":"ok","services":{"database":"ok","redis":"ok"}}\n200'
else
  printf '200'
fi
exit 0
EOF
  chmod +x "$bins"/*
  printf '%s' "$base"
}

run_release() {
  local base="$1" rel="$2"
  shift 2
  env \
    DEPLOY_ROOT="$base/www" \
    SHARED_ROOT="$base/www/sistlabum/shared" \
    BACKUP_DEST="$base/backups" \
    MOCK_LOG="$base/logs/calls.log" \
    PHP_BIN="$base/mockbin/php" \
    COMPOSER_BIN="$base/mockbin/composer" \
    NPM_BIN="$base/mockbin/npm" \
    PG_DUMP_BIN="$base/mockbin/pg_dump" \
    PG_RESTORE_BIN="$base/mockbin/pg_restore" \
    SYSTEMCTL_BIN="$base/mockbin/systemctl" \
    CURL_BIN="$base/mockbin/curl" \
    HEALTH_TRIES=1 \
    HEALTH_SLEEP=0 \
    DEPLOY_LOCK_TIMEOUT=1 \
    "$@" \
    "$REPO_ROOT/deploy/kit/bin/release.sh" sistlabum "$rel" --skip-build
}

run_rollback() {
  local base="$1"
  shift
  env \
    DEPLOY_ROOT="$base/www" \
    SHARED_ROOT="$base/www/sistlabum/shared" \
    BACKUP_DEST="$base/backups" \
    MOCK_LOG="$base/logs/calls.log" \
    PHP_BIN="$base/mockbin/php" \
    SYSTEMCTL_BIN="$base/mockbin/systemctl" \
    CURL_BIN="$base/mockbin/curl" \
    HEALTH_TRIES=1 \
    HEALTH_SLEEP=0 \
    DEPLOY_LOCK_TIMEOUT=1 \
    "$REPO_ROOT/deploy/kit/bin/rollback.sh" sistlabum "$@"
}

# 1. Fail before migration (composer install fails)
b="$(setup_app_fixture t01_fail_before_migrate)"
if run_release "$b" rel-003 MOCK_COMPOSER_FAIL=1 >/dev/null 2>&1; then
  fail "t01 expected release.sh to fail"
else
  run_rollback "$b" --if-activated --target rel-003 >/dev/null 2>&1
  assert_eq "rel-002" "$(basename "$(readlink -f "$b/www/sistlabum/current")")" "t01 pre-migration failure keeps current at rel-002 (no downgrade to rel-001)"
  if grep -q "php .*migrate" "$b/logs/calls.log" 2>/dev/null; then
    fail "t01 migrate should not have run"
  else
    pass "t01 migrate did not run when composer failed"
  fi
fi

# 2. Fail during migration
b="$(setup_app_fixture t02_fail_migrate)"
if run_release "$b" rel-003 MOCK_PHP_FAIL_MIGRATE=1 >/dev/null 2>&1; then
  fail "t02 expected release.sh to fail on migrate"
else
  run_rollback "$b" --if-activated --target rel-003 >/dev/null 2>&1
  assert_eq "rel-002" "$(basename "$(readlink -f "$b/www/sistlabum/current")")" "t02 migration failure keeps current at rel-002"
fi

# 3. Fail after migration but before activation (next build fails)
b="$(setup_app_fixture t03_fail_after_migrate_before_swap)"
if run_release "$b" rel-003 MOCK_NPM_FAIL_BUILD=1 >/dev/null 2>&1; then
  fail "t03 expected release.sh to fail on next build"
else
  run_rollback "$b" --if-activated --target rel-003 >/dev/null 2>&1
  assert_eq "rel-002" "$(basename "$(readlink -f "$b/www/sistlabum/current")")" "t03 post-migration pre-activation failure keeps rel-002 (never rolls back to rel-001)"
fi

# 4. Fail right after activation (queue restart fails in post-activate) -> rollback to exact rel-002 & restart queue on rel-002
b="$(setup_app_fixture t04_fail_post_activate_queue)"
if run_release "$b" rel-003 MOCK_QUEUE_RESTART_FAIL=1 >/dev/null 2>&1; then
  fail "t04 expected release.sh to fail on queue restart"
else
  run_rollback "$b" --if-activated --target rel-003 >/dev/null 2>&1
  assert_eq "rel-002" "$(basename "$(readlink -f "$b/www/sistlabum/current")")" "t04 post-activation failure rolls back strictly to rel-002"
  assert_eq "2" "$(grep -c "systemctl --user restart sistlabum-queue.service" "$b/logs/calls.log")" "t04 queue worker restarted again during rollback"
fi

# 5. Fail on post-activation health check -> rollback to rel-002
b="$(setup_app_fixture t05_fail_health)"
if run_release "$b" rel-003 MOCK_HEALTH_FAIL=1 >/dev/null 2>&1; then
  fail "t05 expected release.sh to fail on health check"
else
  run_rollback "$b" --if-activated --target rel-003 >/dev/null 2>&1
  assert_eq "rel-002" "$(basename "$(readlink -f "$b/www/sistlabum/current")")" "t05 health check failure rolls back to rel-002"
fi

# 6. Rollback called twice -> second call is safe no-op, does not flip back to rel-003
run_rollback "$b" --if-activated --target rel-003 >/dev/null 2>&1
assert_eq "rel-002" "$(basename "$(readlink -f "$b/www/sistlabum/current")")" "t06 double rollback does not re-activate broken rel-003"

# 7. Missing / invalid previous release -> rollback refuses cleanly without breaking current
b="$(setup_app_fixture t07_missing_previous)"
rm -rf "$b/www/sistlabum/releases/rel-001"
if run_rollback "$b" >/dev/null 2>&1; then
  fail "t07 expected rollback to fail when previous release is missing"
else
  assert_eq "rel-002" "$(basename "$(readlink -f "$b/www/sistlabum/current")")" "t07 missing previous release leaves current intact at rel-002"
fi

# 8. Two concurrent deployments -> second fails on lock without corrupting symlink
b="$(setup_app_fixture t08_concurrent_lock)"
(
  exec 9>"$b/www/sistlabum/.deploy.lock"
  flock -x 9
  sleep 2
) &
LOCK_PID=$!
sleep 0.2
if run_release "$b" rel-003 >/dev/null 2>&1; then
  fail "t08 concurrent deploy should fail while lock is held"
else
  assert_eq "rel-002" "$(basename "$(readlink -f "$b/www/sistlabum/current")")" "t08 concurrent deploy blocked by flock without mutating current"
fi
wait "$LOCK_PID" || true

# 9. Queue worker happy path & inactive failure
b="$(setup_app_fixture t09_queue_lifecycle)"
run_release "$b" rel-003 >/dev/null 2>&1
assert_eq "rel-003" "$(basename "$(readlink -f "$b/www/sistlabum/current")")" "t09 happy path activates rel-003"
if grep -q "systemctl --user is-active --quiet sistlabum-queue.service" "$b/logs/calls.log"; then
  pass "t09 queue worker verified active after restart"
else
  fail "t09 missing queue is-active check"
fi

b="$(setup_app_fixture t10_queue_inactive)"
if ( cd "$b/www/sistlabum/releases/rel-003" && \
     API_DIR="$b/www/sistlabum/releases/rel-003/apps/api" \
     SYSTEMCTL_BIN="$b/mockbin/systemctl" \
     CURL_BIN="$b/mockbin/curl" \
     PHP_BIN="$b/mockbin/php" \
     MOCK_LOG="$b/logs/calls.log" \
     MOCK_QUEUE_INACTIVE=1 \
     HEALTH_TRIES=1 HEALTH_SLEEP=0 \
     "$REPO_ROOT/deploy/hooks/post-activate.sh" ) >/dev/null 2>&1; then
  fail "t10 expected post-activate to fail when queue worker stays inactive"
else
  pass "t10 post-activate fails when queue worker is inactive after restart"
fi

# 11. Backup tests: success, shared path validation, symlink escape, missing api.env, pg_dump fail, empty/corrupt dump, manifest metadata & no secret leak
b="$(setup_app_fixture t11_backup_success)"
run_release "$b" rel-003 >/dev/null 2>&1
manifest_file="$(ls -1 "$b/backups"/MANIFEST-pre-migrate-*-rel-003 | head -n 1)"
if [[ -f "$manifest_file" ]] \
   && grep -q '^release_id=rel-003$' "$manifest_file" \
   && grep -q '^migration_target=2026_11_29_000058_test$' "$manifest_file" \
   && ! grep -q 'super_secret_do_not_log' "$manifest_file" \
   && ! grep -q 'super_secret_do_not_log' "$b/logs/calls.log"; then
  pass "t11 pre-migrate backup manifest records release & migration target without leaking secrets"
else
  fail "t11 backup manifest or secret check failed"
fi

archive_file="$(ls -1 "$b/backups"/storage-pre-migrate-*-rel-003.tar.gz | head -n 1)"
if tar -tzf "$archive_file" | grep -q 'api-storage/app/marker.txt' && tar -tzf "$archive_file" | grep -q 'api.env'; then
  pass "t11 backup archive uses actual shared storage and shared api.env"
else
  fail "t11 backup archive missing shared files"
fi

# 12. Backup fails (pg_dump failure) -> migration MUST NOT run
b="$(setup_app_fixture t12_backup_pgdump_fail)"
if run_release "$b" rel-003 MOCK_PG_DUMP_FAIL=1 >/dev/null 2>&1; then
  fail "t12 expected release to fail when pg_dump fails"
else
  if grep -q "php .*migrate" "$b/logs/calls.log" 2>/dev/null; then
    fail "t12 migrate ran despite pg_dump failure"
  else
    pass "t12 migrate blocked when pg_dump fails"
  fi
fi

# 13. Backup empty/corrupt -> migration MUST NOT run
b="$(setup_app_fixture t13_backup_corrupt)"
if run_release "$b" rel-003 MOCK_PG_DUMP_EMPTY=1 >/dev/null 2>&1; then
  fail "t13a expected release to fail on empty dump"
elif grep -q "php .*migrate" "$b/logs/calls.log" 2>/dev/null; then
  fail "t13a migrate ran despite empty dump"
else
  pass "t13a migrate blocked on empty dump"
fi

b="$(setup_app_fixture t13b_backup_corrupt)"
if run_release "$b" rel-003 MOCK_PG_DUMP_CORRUPT=1 >/dev/null 2>&1; then
  fail "t13b expected release to fail on corrupt dump"
elif grep -q "php .*migrate" "$b/logs/calls.log" 2>/dev/null; then
  fail "t13b migrate ran despite corrupt dump"
else
  pass "t13b migrate blocked on corrupt dump"
fi

# 14. Missing shared api.env & symlink escape blocked
b="$(setup_app_fixture t14_missing_env_and_escape)"
rm -f "$b/www/sistlabum/shared/api.env"
if env PG_DUMP_BIN="$b/mockbin/pg_dump" PG_RESTORE_BIN="$b/mockbin/pg_restore" MOCK_LOG="$b/logs/calls.log" \
   "$REPO_ROOT/deploy/bin/sistlabum-backup.sh" --shared-root "$b/www/sistlabum/shared" --dest "$b/backups" >/dev/null 2>&1; then
  fail "t14a expected backup to fail when api.env missing"
else
  pass "t14a backup fails when shared/api.env is missing"
fi

printf 'outside\n' > "$b/outside_secret.env"
ln -sfn "$b/outside_secret.env" "$b/www/sistlabum/shared/api.env"
if env PG_DUMP_BIN="$b/mockbin/pg_dump" PG_RESTORE_BIN="$b/mockbin/pg_restore" MOCK_LOG="$b/logs/calls.log" \
   "$REPO_ROOT/deploy/bin/sistlabum-backup.sh" --shared-root "$b/www/sistlabum/shared" --dest "$b/backups" >/dev/null 2>&1; then
  fail "t14b expected backup to reject symlink escaping shared_root"
else
  pass "t14b backup rejects symlink escaping shared_root"
fi

# 15. Strict stack service checks (Medium #5) fail closed when queue unit is missing or systemctl fails
b="$(setup_app_fixture t15_strict_services)"
if ( cd "$b/www/sistlabum/releases/rel-003" && \
     API_DIR="$b/www/sistlabum/releases/rel-003/apps/api" \
     SYSTEMCTL_BIN="$b/mockbin/systemctl" \
     CURL_BIN="$b/mockbin/curl" \
     PHP_BIN="$b/mockbin/php" \
     MOCK_LOG="$b/logs/calls.log" \
     REQUIRE_STACK_SERVICES=1 \
     MOCK_QUEUE_UNIT_MISSING=1 \
     HEALTH_TRIES=1 HEALTH_SLEEP=0 \
     "$REPO_ROOT/deploy/hooks/post-activate.sh" ) >/dev/null 2>&1; then
  fail "t15a expected post-activate to fail with REQUIRE_STACK_SERVICES=1 when queue unit missing"
else
  pass "t15a REQUIRE_STACK_SERVICES=1 fails closed when queue unit missing"
fi

if ( cd "$b/www/sistlabum/releases/rel-003" && \
     API_DIR="$b/www/sistlabum/releases/rel-003/apps/api" \
     SYSTEMCTL_BIN="$b/mockbin/systemctl" \
     CURL_BIN="$b/mockbin/curl" \
     PHP_BIN="$b/mockbin/php" \
     MOCK_LOG="$b/logs/calls.log" \
     REQUIRE_STACK_SERVICES=1 \
     MOCK_SYSTEMCTL_LIST_FAIL=1 \
     HEALTH_TRIES=1 HEALTH_SLEEP=0 \
     "$REPO_ROOT/deploy/hooks/post-activate.sh" ) >/dev/null 2>&1; then
  fail "t15b expected post-activate to fail when systemctl list-unit-files fails"
else
  pass "t15b post-activate fails closed when systemctl list-unit-files errors"
fi

# 16. Pre-release failure (no state file created) + rollback --if-activated --target rel-999 exits 0 cleanly (Low #10)
b="$(setup_app_fixture t16_rollback_unregistered_target)"
if run_rollback "$b" --if-activated --target rel-999 >/dev/null 2>&1; then
  assert_eq "rel-002" "$(basename "$(readlink -f "$b/www/sistlabum/current")")" "t16 unregistered target leaves rel-002 active"
  pass "t16 rollback --if-activated skips cleanly on unregistered target"
else
  fail "t16 expected rollback --if-activated with unregistered target to exit 0 cleanly"
fi

printf '\nSummary: %d passed, %d failed\n' "$PASS_COUNT" "$FAIL_COUNT"
[[ $FAIL_COUNT -eq 0 ]]
