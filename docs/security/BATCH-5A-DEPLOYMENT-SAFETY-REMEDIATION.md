# Batch 5A — Production Deployment Safety Remediation Report

- **Repository:** `faruqadrean7/SMPLABUMFIXREV`
- **Branch / Local Baseline:** `develop` (`8c835fc2375f1bfa218517f2c4d84570a9df3773`, unpaid/unpushed local Batch 4 commits intact; `origin/develop` at `f30b9773850c317f440bd120a4e0599da51fd5e8`)
- **Production Status:** **NOT DEPLOYED** (local workspace remediation only; zero `git add`, `git commit`, `git push`, GitHub Settings mutation, or production server execution)
- **Date:** 2026-11-30

---

## 1. Summary of Batch 5A Controls Implemented

### 1.1 Activation-Aware Rollback & Concurrency Locking
- **`deploy/kit/lib/common.sh`:**
  - Added `DEPLOY_LOCK_TIMEOUT` (using `flock` on deployment lock file to serialize concurrent `release.sh` / `rollback.sh` executions against the `current` symlink).
  - Added `state_file_path()`, `validate_release_dir()`, `write_deploy_state()`, and `read_deploy_state_value()` to track deterministic deployment state on disk.
- **`deploy/kit/bin/release.sh`:**
  - Records `previous_active_dir` / `previous_active_rel` at deployment start before any mutation.
  - Writes `.deploy_state` with `activated=0` during pre-activation/build/migration and flips `activated=1` only after `swap_current` completes and is verified, transitioning to `completed` after `post-activate`.
- **`deploy/kit/bin/rollback.sh`:**
  - Implements `--if-activated` and `--target <release-id>`.
  - Aborts/skips cleanly (`exit 0` without mutating `current`) if `--if-activated` is set and `.deploy_state` is missing, `activated != 1`, `state_target_rel != expected_target`, or `current_rel != expected_target` (preventing pre-activation failures from downgrading active release `N-1` to `N-2`).
  - Guards against duplicate rollback via `rolled_back=1` idempotency state.
  - Validates the recorded `previous_dir` via `validate_release_dir()` before restoring `current`, avoiding blind `.previous` reads.
  - Invokes `post-activate.sh` with `ROLLBACK_MODE=1` and propagates failures cleanly.

### 1.2 Queue Worker Lifecycle & Strict Stack Health Checks
- **`deploy/hooks/post-activate.sh`:**
  - Restarts `sistlabum-web.service` and reloads `sistlabum-fpm.service`.
  - Runs `php artisan queue:restart`, restarts `sistlabum-queue.service`, and verifies `systemctl ... is-active --quiet sistlabum-queue.service`.
  - Honors `REQUIRE_QUEUE_WORKER` and `REQUIRE_STACK_SERVICES` (set to `"1"` at the `deploy` job level in `.github/workflows/deploy.yml` covering both activation and rollback) and supports controlled local sandbox bypass only via `ALLOW_NO_SYSTEMD=1`; fails closed (`die`) if `systemctl list-unit-files` errors or required unit files are missing.
  - Verifies frontend availability and API `/api/v1/health` JSON payload (`"database":"ok"` and `"redis":"ok"`).

### 1.3 Verified Pre-Migration Shared-Path Backup
- **`deploy/bin/sistlabum-backup.sh`:**
  - Enforces `umask 077`, `chmod 700 "$DEST"`, and `chmod 600` on dumps, tarballs, timestamped manifests, and `MANIFEST`.
  - Validates `SHARED_ROOT` paths (`api.env`, `web.env`, `api-storage`) against symlink escapes outside `SHARED_ROOT`.
  - Supports `--pre-migrate --release-id <rel> --migration-target <target>`.
  - Validates PostgreSQL custom-format dump integrity using `pg_restore --list` (requiring non-empty TOC > 0 lines) and records SHA-256 checksums in `MANIFEST` without logging/writing secret values.
- **`deploy/hooks/pre-activate.sh`:**
  - Validates shared storage/env paths inside `SHARED_ROOT` and executes `sistlabum-backup.sh --pre-migrate` **before** `php artisan migrate --force`, blocking migrations if backup creation or verification fails.

### 1.4 Migration Backward-Compatibility Audit (Batch 1–4)
- Reviewed `apps/api/database/migrations/2026_11_28_*` and `2026_11_29_000058*`.
- Confirmed additive / backward-compatible structure (e.g. `2026_11_29_000058_add_signature_token_to_guests_table.php` adds two nullable columns `signature_token_hash` and `signature_token_expires_at` to `guests` without destructive column drops or renames in a single release).

### 1.5 Documentation Updates
- Updated `deploy/README.md` and `deploy/OPERATIONS.md` to document `.deploy_state`, activation-aware `--if-activated` rollback, `sistlabum-queue.service`, verified pre-migrate backups, and `/api/v1/health` checks.

---

## 2. Verification Results

Executed after the final Batch 5A script/doc edits:
- **`bash deploy/tests/test_deployment_safety.sh`:** **24 passed, 0 failed**
  - Covers `t01`–`t16`: pre-migration composer failure, migration failure, post-migration/pre-activation failure, post-activation failure rollback strictly to `rel-002`, health-check failure rollback, double-rollback idempotency, missing previous release protection, concurrent `flock` exclusion, happy path + `sistlabum-queue.service` `is-active` verification, inactive queue failure, pre-migrate backup manifest & zero secret leakage, `pg_dump` fail / empty dump / corrupt dump blocking `migrate`, missing `api.env` / symlink escape rejection, `REQUIRE_STACK_SERVICES=1` fail-closed missing unit / `systemctl list-unit-files` failure, and `rollback.sh --if-activated --target rel-999` clean exit (`0`) on unregistered target.
- **Independent Review Gate (Batch 5A):** **PASS** (0 Critical, 0 High, 0 Medium).
