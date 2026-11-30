# Independent Final Review — Batch 5A, Batch 5B & Batch 6A

- **Repository:** `faruqadrean7/SMPLABUMFIXREV`
- **Branch / Commit Baseline:** `develop` (`HEAD=8c835fc2375f1bfa218517f2c4d84570a9df3773`, `origin/develop=f30b9773850c317f440bd120a4e0599da51fd5e8`)
- **Review Method:** Independent read-only review + targeted re-verification after all follow-up fixes, backed by post-edit re-execution of every test, lint, and static-style suite
- **Production Status:** **NOT DEPLOYED** (zero commits, zero staging, zero pushes, zero production server/DB/GitHub settings modifications)
- **Date:** 2026-11-30

---

## 1. Final Release Gate Verdicts

| Batch | Scope | Verdict | Remaining Blockers |
|---|---|---|---|
| **Batch 5A** | Activation-aware rollback, `sistlabum-queue.service` lifecycle, strict service verification, verified pre-migrate shared-path backup, migration audit | **PASS** | 0 Critical, 0 High, 0 Medium |
| **Batch 5B** | CI-before-deploy (`workflow_run` + `workflow_dispatch`), exact-SHA checkout, `deploy-production` concurrency, SHA-pinned actions, `phpunit-ci.xml` isolation + path rewrite, No-New-Failure gate (`check-test-debt.php`) | **PASS** | 0 Critical, 0 High, 0 Medium |
| **Batch 6A** | Teacher facility booking timezone normalization & concurrency serialization, deterministic `Facility -> Booking` lock ordering, permission-driven `QuestionBankService` RBAC (`cbt.bank.write`), scopeless/null-school fail-closed tenant isolation, `cbt:import-package` CLI compatibility | **PASS** | 0 Critical, 0 High, 0 Medium |

---

## 2. Independent Review Findings & Resolution Log

### High Findings Resolved (1 -> 0)
- **High-1 (`deploy.yml` `$PHPUNIT_CI_CFG` in `/tmp` breaking PHPUnit 12 relative paths) — RESOLVED:**
  - Updated `.github/workflows/deploy.yml` Python generator to rewrite `bootstrap` and all `./testsuites//directory|file` and `./source//directory|file` elements via `os.path.abspath(...)`.
  - Verified locally by generating `/tmp/phpunit-ci-verify.xml` and executing `./vendor/bin/phpunit -c /tmp/phpunit-ci-verify.xml`: **145 passed / 145 tests (937 assertions)**.
  - Added regression assertion in `deploy/tests/test_workflow_governance.sh`.

### Medium Findings Resolved (4 new/remediation + 1 pre-existing workspace observation)
- **Medium-2 (Pre-existing untouched diff `docs/security/BATCH-2-FINAL-RELEASE-GATE.md`) — PRESERVED AS INSTRUCTED:** Present before Batch 5/6A began; left untouched per safety boundary rules.
- **Medium-3 (`QuestionBankService::updateQuestionBank` missing cross-school `subject_id` validation) — RESOLVED:** Extracted `assertSubjectSchoolIntegrity()` and enforced it in both `createQuestionBank()` and `updateQuestionBank()`. Covered in `Batch6aP1RemediationTest.php`.
- **Medium-4 & Medium-1 (`TeacherHomeroomController`, `BookingService`, `ApprovalService` scopeless / null-school booking & summary/pending isolation) — RESOLVED:**
  - Enforced fail-closed `403` (`whereRaw('1 = 0')` for lists/summaries/pending queues) for scopeless non-`super_admin` accounts when `School::query()->exists()`.
  - Closed shared-facility (`facility.school_id IS NULL`) summary count leakage in `BookingService::getSummary()` and cross-school null-`school_id` booking approvals/decisions in `BookingService` and `ApprovalService`. Covered in `Batch6aP1RemediationTest.php`.
- **Medium-5 (`post-activate.sh` `systemctl list-unit-files` error suppression & strict service verification) — RESOLVED:** Fail-closed check with `REQUIRE_STACK_SERVICES=1` (explicit `ALLOW_NO_SYSTEMD=1` escape hatch only for non-systemd mock testing). Covered by `t15a`/`t15b` in `deploy/tests/test_deployment_safety.sh`.
- **Medium-6 (`ci.yml` / `deploy.yml` coverage gaps for Batch 2/3/4/6A and deployment/governance test scripts) — RESOLVED:** Added all 18 security/regression/integration PHPUnit paths and both bash test scripts to CI & deploy test gates.

### Low Findings Resolved vs Informational Remaining
- **Low-7 (`sistlabum-backup.sh` restrictive permissions):** `umask 077`, `chmod 700 "$DEST"`, `chmod 600` on backup artifacts & manifests — **RESOLVED**.
- **Low-8 (`BookingService::decideBooking` & `ApprovalService::reviewApproval` lock inversion):** Standardized global `Facility -> Booking` lock acquisition order across `createBooking`, `decideBooking`, `reviewApproval`, and `storeFacilityBooking` — **RESOLVED**.
- **Low-9 (`deploy.yml` 40-hex SHA workflow lookup):** Validated `^[0-9a-f]{40}$` and `.github/workflows/ci.yml` + `head_sha` lookup — **RESOLVED**.
- **Low-10 (`rollback.sh --if-activated --target` for unregistered releases):** Clean skip (`exit 0`) without mutating `current` — **RESOLVED** (`t16` in `test_deployment_safety.sh`).
- **Low-1 (`QuestionBankService` scopeless fail-closed check on `applyBankScopeToQuery` & `assertBankSchoolIntegrity`):** Added `School::query()->exists()` fail-closed guard — **RESOLVED**.
- **Low-2 (`deploy.yml` job-level `REQUIRE_QUEUE_WORKER` & `REQUIRE_STACK_SERVICES`):** Promoted to `deploy` job-level `env:` covering both activation and rollback — **RESOLVED**.
- **Low-5 (`deploy/README.md` stale checklist):** Updated to accurately reflect implemented Batch 5A/5B controls — **RESOLVED**.
- **Non-blocking informational notes remaining (Low):**
  - `Low-3`: Minor unused `foreach ($xml->xpath('//testsuite') ...)` loop in `deploy/ci/check-test-debt.php:68-73`.
  - `Low-4`: `test_workflow_governance.sh` falls back cleanly if `PyYAML` is absent (`python3-yaml` recommended on runner for full dict-level YAML parse).

### Regression Verification Summary
- **`ImportCbtExamPackage` CLI regression (`BeCbtImportMtk01Test` & `CbtImportMtk01ExamFlowTest`):** Resolved cleanly via internal request attribute `trusted_cli_import === true` on `path() === 'cli/cbt-import'` without opening any HTTP permission bypass.

---

## 3. Final Post-Edit Verification Evidence

| Check | Scope | Result |
|---|---|---|
| `bash deploy/tests/test_deployment_safety.sh` | Batch 5A release/rollback/queue/backup simulations | **24 passed, 0 failed** |
| `bash deploy/tests/test_workflow_governance.sh` | Batch 5B YAML, SHA pinning, concurrency, permissions, 27-item debt gate | **4 passed, 0 failed** |
| `php -l deploy/ci/check-test-debt.php` | CI debt-gate PHP syntax | **No syntax errors (`exit 0`)** |
| `./vendor/bin/pint --test` (9 modified/created PHP files) | Laravel Pint code style | **passed (`exit 0`)** |
| Targeted PHPUnit via `/tmp/phpunit-ci-verify.xml` (DB `127.0.0.1:5433`) | Batch 6A, CBT Import, Teacher Booking, SAR Booking, Isolation, Authz Audit, Approval | **145 / 145 passed (937 assertions)** |
| `./vendor/bin/phpunit --testsuite=Concurrency` (`PG_CONCURRENCY_REQUIRED=1`) | Multi-process PostgreSQL locking | **15 / 15 passed (178 assertions)** |
| `./vendor/bin/phpunit --testsuite=Unit,Feature` + `check-test-debt.php` | Full backend regression + bounded No-New-Failure gate | **1712 tests evaluated: 1685 passed, 17 failures & 10 errors = 27 / 27 matched manifest, 0 unexpected (`PASS`)** |
| Independent Review (`31091da9`) | Code, workflow, shell, RBAC, isolation & concurrency audit | **Batch 5A PASS, Batch 5B PASS, Batch 6A PASS** |
