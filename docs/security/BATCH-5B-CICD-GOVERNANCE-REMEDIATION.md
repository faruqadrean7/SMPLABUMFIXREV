# Batch 5B — CI/CD Workflow Governance Remediation Report

- **Repository:** `faruqadrean7/SMPLABUMFIXREV`
- **Branch / Local Baseline:** `develop` (`8c835fc2375f1bfa218517f2c4d84570a9df3773`; `origin/develop` at `f30b9773850c317f440bd120a4e0599da51fd5e8`)
- **Production / GitHub Settings Status:** **NOT DEPLOYED / NOT PUSHED / GITHUB SETTINGS UNMODIFIED** (local workflow, gate script, and test files only)
- **Date:** 2026-11-30

---

## 1. Summary of Batch 5B Governance Controls Implemented

### 1.1 Exact-SHA CI-Before-Deploy Enforcement (`.github/workflows/deploy.yml`)
- **Automated trigger:** `workflow_run` restricted to `workflows: ["CI"]`, `event == 'push'`, `conclusion == 'success'`, and target branches `develop` / `main`.
- **Manual trigger (`workflow_dispatch`):** Validates `^[0-9a-f]{40}$` on `target_sha` (or resolves ref tip), queries GitHub Actions API strictly by workflow path `.github/workflows/ci.yml` + `head_sha == target_sha` + `conclusion == 'success'` and verifies required CI jobs (`backend`, `web`, `deploy-governance`) passed before allowing the run to proceed.
- **Checkout integrity guard:** `deploy` job checks out `needs.ci_gate.outputs.target_sha` directly and asserts `git rev-parse HEAD == EXPECTED_SHA`.

### 1.2 Concurrency, Minimal Permissions & Verified Action SHA Pinning
- Global deployment serialization in `.github/workflows/deploy.yml`:
  ```yaml
  concurrency:
    group: deploy-production
    cancel-in-progress: false
  ```
- Explicit least-privilege `permissions:` (`contents: read`, plus `actions: read` only in `ci_gate` where needed for API run lookup).
- Explicit `timeout-minutes` configured on jobs in both `.github/workflows/ci.yml` and `.github/workflows/deploy.yml`.
- All GitHub Actions pinned to verified 40-hex commit SHAs:
  - `actions/checkout@3d3c42e5aac5ba805825da76410c181273ba90b1 # v7.0.1`
  - `shivammathur/setup-php@eb7c497e18156a6bbabfef1d3a82760b9eda3962 # v2`
  - `actions/cache@55cc8345863c7cc4c66a329aec7e433d2d1c52a9 # v6.1.0`
  - `actions/setup-node@949feb2413d6458794dcd2491c4babbbce0c15c1 # v7.1.0`
- Zero `continue-on-error: true` bypasses remain anywhere in `.github/workflows/`.
- Added Batch 2/3/4/6A security suites, Teacher/SAR/CBT/Integration suites, `deploy/tests/test_deployment_safety.sh`, and `deploy/tests/test_workflow_governance.sh` to `.github/workflows/ci.yml` and `.github/workflows/deploy.yml`.

### 1.3 Isolated Per-Run Database Override & PHPUnit 12 Path Resolution
- In `.github/workflows/deploy.yml`, `test` job creates isolated ephemeral databases (`sistlabum_test_${RUN_ID}_${RUN_ATTEMPT}` and `sistlabum_conc_${RUN_ID}_${RUN_ATTEMPT}`) cleaned up on `EXIT`.
- Generates `$PHPUNIT_CI_CFG` (`mktemp /tmp/phpunit-ci-XXXXXX.xml`) overriding both `<env>` and `<server>` `force="true"` attributes (`DB_HOST`, `DB_PORT`, `DB_DATABASE`, `DB_USERNAME`, `DB_PASSWORD`) AND rewrites `bootstrap`, `./testsuites//directory|file`, and `./source//directory|file` via `os.path.abspath(...)` so PHPUnit 12 resolves `vendor/autoload.php`, `tests/*`, and `app` cleanly relative to `apps/api`.
- Job-level `env:` on `deploy` sets `REQUIRE_QUEUE_WORKER: "1"` and `REQUIRE_STACK_SERVICES: "1"` for both release activation and `--if-activated --target "$REL"` rollback.

### 1.4 Bounded Transitional P2/P3 Test-Debt Gate (No-New-Failure)
- **`deploy/ci/backend-test-debt-manifest.json`:** Bounded manifest containing **27** pre-existing P2/P3 failures/errors with `sunset_date: "2026-12-14"`. Explicitly excludes all P0/P1 suites (including Batch 6A fixes).
- **`deploy/ci/check-test-debt.php`:** Parses PHPUnit JUnit XML and:
  - Fails immediately (`exit 1`) if `today > sunset_date`.
  - Fails immediately (`exit 1`) on any failure or error not matching the 27-item P2/P3 manifest.
  - Blocks deploy/CI on any P0/P1 regression or new failure.

---

## 2. Verification Results

Executed after all final Batch 5B edits:
- **`bash deploy/tests/test_workflow_governance.sh`:** **4 passed, 0 failed**
  - Validates YAML structure (`ci.yml`, `deploy.yml`), 40-hex SHA pinning across all `uses:`, `group: deploy-production`, `cancel-in-progress: false`, absence of `continue-on-error: true`, `workflow_run:`, `--if-activated`, `os.path.abspath` XML rewrite, `REQUIRE_STACK_SERVICES: "1"`, and 27-item P2/P3 manifest (`check-test-debt.php` pass on known debt, fail on new/P1 regression, fail on expired sunset).
- **`php -l deploy/ci/check-test-debt.php`:** `No syntax errors detected` (`exit 0`).
- **Real PHPUnit `-c /tmp/phpunit-ci-verify.xml` execution against PostgreSQL `127.0.0.1:5433`:** **145 passed / 145 tests (937 assertions)**.
- **Full `Unit,Feature` + `check-test-debt.php`:** **1712 testcases evaluated**, **27 / 27** matched known P2/P3 manifest items, **0 unexpected failures/errors** (`PASS: Zero new failures outside bounded P2/P3 transitional manifest (expires 2026-12-14)`).
- **Independent Review Gate (Batch 5B):** **PASS** (0 Critical, 0 High, 0 Medium; `Low-3` and `Low-4` subsequently closed in final pre-commit remediation).

---

## 3. Repository Settings Outside Code Scope (GitHub Admin Action Required)
Because GitHub UI/API settings mutation is prohibited during this local task, a repository administrator must still apply in GitHub Settings after PR/merge:
1. Environment `production`: configure required reviewers, deployment branch restriction (`main` / tag or controlled `develop`), and disable self-approval/admin bypass per `docs/security/BATCH-5-DEPLOYMENT-GOVERNANCE-AUDIT.md`.
2. Branch protection / ruleset on `main` & `develop`: require PR approvals and required status checks matching `.github/workflows/ci.yml` (`Backend (PostgreSQL & Concurrency)`, `Frontend (Typecheck, Lint & Build)`).
