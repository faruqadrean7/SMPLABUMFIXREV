# BATCH 1–6 FINAL INTEGRITY & PRODUCTION AUDIT

- **Audit Date:** 2026-11-30 (`12:30` WIB / `05:30` UTC)
- **Repository:** `faruqadrean7/SMPLABUMFIXREV`
- **Target Branch:** `develop`
- **Audit Mode:** Strictly Read-Only (zero file mutations, zero staging/commits/pushes, zero GitHub Settings changes, zero production DB/server/service mutations)

---

## A. Executive Verdict

**`NOT READY — LOCAL CHANGES NOT COMMITTED`**

- **Implementation (Code & Local Tests Batch 1–6A):** Verified **PASS** for Batch 1, Batch 3, Batch 4, Batch 5A, Batch 5B, and Batch 6A; Batch 2 is **PASS** on all core isolation/ownership controls with 2 minor low-risk pre-existing teacher-portal residuals (`TeacherHomeroomController::storeStudentPoint/storeTicket` & `TeacherExamController` null-`school_id` fallback UUID, `TeacherDashboardController::classStudents` missing `left_at` pivot filter).
- **Git & GitHub Sync Status:**
  - **Batch 1–3 (`c31a2d8`, `289da4f`, `f30b977`):** Committed **and** pushed to `origin/develop`.
  - **Batch 4 (`144c3e2`, `3c6f0c6`, `8c835fc`):** Committed locally (**3 commits ahead of `origin/develop`**), **NOT PUSHED** to GitHub.
  - **Batch 5A, Batch 5B, Batch 6A:** **UNCOMMITTED / UNTRACKED** in the local working tree (**NOT COMMITTED**, **NOT PUSHED**).
- **CI/CD & Live Production Status (`https://smplab.fadrean.web.id` / `/var/www/sistlabum/`):**
  - GitHub Actions (`CI` run `46292497306`, `Deploy` run `46292497325`), GitHub Environment `production` deployment (`8149237396`), and live server symlink (`/var/www/sistlabum/current -> /var/www/sistlabum/releases/20261129181206-f30b977`) are **ALL still at Batch 3 (`f30b9773850c317f440bd120a4e0599da51fd5e8`)**.
  - **Batch 4, Batch 5A, Batch 5B, and Batch 6A are NOT live in production.**

---

## B. Git Status

| Item | Actual Status | Evidence |
|---|---|---|
| Current branch | `develop` | `git branch -vv`: `* develop 8c835fc [origin/develop: di depan 3]` |
| Local `HEAD` | `8c835fc2375f1bfa218517f2c4d84570a9df3773` (Batch 4C) | `git rev-parse HEAD` & `git log -10 --oneline` |
| GitHub `develop` SHA (`origin/develop`) | `f30b9773850c317f440bd120a4e0599da51fd5e8` (Batch 3) | `git ls-remote origin refs/heads/develop` & `GET /repos/faruqadrean7/SMPLABUMFIXREV/branches/develop` |
| GitHub `main` SHA (`origin/main`) | `7c2fd1bf77e9ec0425f2f7ea93e13f15e8758979` | `git ls-remote origin refs/heads/main` & `GET /repos/faruqadrean7/SMPLABUMFIXREV/branches/main` |
| Batch 1 committed | **YES** (Committed & Pushed) | `c31a2d895767b48e31a5f3cb2aecd5282b645466` (`in_HEAD=YES`, `in_origin=YES`) |
| Batch 2 committed | **YES** (Committed & Pushed) | `289da4f324f4f1373bd9ede2584a0bf17d166fdb` (`in_HEAD=YES`, `in_origin=YES`) |
| Batch 3 committed | **YES** (Committed & Pushed) | `f30b9773850c317f440bd120a4e0599da51fd5e8` (`in_HEAD=YES`, `in_origin=YES`) |
| Batch 4 committed | **YES** (Local ONLY — 3 commits ahead) | `144c3e21b2d1cf9cb232cfe242f2eb42972edfb7`, `3c6f0c6670901e22bf60c49527e205519ce1519b`, `8c835fc2375f1bfa218517f2c4d84570a9df3773` (`in_HEAD=YES`, `in_origin=NO`) |
| Batch 5 committed (5A + 5B) | **NO** (Working tree only) | Unstaged changes in `.github/workflows/{ci,deploy}.yml`, `deploy/{README,OPERATIONS}.md`, `deploy/hooks/*`, `deploy/kit/*`; untracked `deploy/bin/`, `deploy/ci/`, `deploy/tests/`, `docs/security/BATCH-5*.md` |
| Batch 6 committed (6A) | **NO** (Working tree only) | Unstaged changes in `ImportCbtExamPackage.php`, `TeacherHomeroomController.php`, `QuestionImportService.php`, `QuestionBankService.php`, `ApprovalService.php`, `BookingService.php`, `Tier2PostgreSqlConcurrencyTest.php`, `worker.php`; untracked `Batch6aP1RemediationTest.php`, `docs/security/BATCH-6*.md` |
| All changes pushed | **NO** | `git log origin/develop..HEAD` lists 3 local-only Batch 4 commits + uncommitted Batch 5A/5B/6A working tree |
| Uncommitted changes | **YES** | `git status --short`: 18 modified tracked files (including pre-existing `M docs/security/BATCH-2-FINAL-RELEASE-GATE.md`) + untracked `Batch6aP1RemediationTest.php`, `deploy/{bin,ci,tests}/`, and Batch 1–6 security docs; `git diff --cached --stat` is empty |
| Remote ahead (`HEAD..origin/develop`) | **NO** (`0` commits) | `git log HEAD..origin/develop --oneline` empty |

---

## C. Implementation Status (Code + Evidence Verification)

| Batch | Requirement Scope | Actual Implementation (Verified in Source) | Test Evidence | Remaining Findings | Verdict |
|---|---|---|---|---|---|
| **Batch 1** | `ADMIN_GATEWAY_SECRET` fail-closed (no deterministic fallback), `Asia/Jakarta` timezone, open-redirect sanitizer, `/lapor` route, HttpOnly/SameSite cookies & no token `localStorage` | `apps/web/src/lib/auth/admin-session-cookie.ts`, `middleware.ts`, `api/admin-session/route.ts`, `safe-redirect.ts`, `(public)/lapor/page.tsx`, `ManagesRefreshCookies.php`, `token-storage.ts`, `apps/api/config/app.php` | Backend targeted suites + full PHPUnit (`Unit,Feature`) verified on current tree; frontend tests historical at `8c835fc` | None | **PASS** *(pushed & live on prod)* |
| **Batch 2** | Journal IDOR, private materials & LMS signed URLs, `QuestionBankService` ownership/scope, Guest signature token (DB persist, 12h expiry, single-use), CBT device fingerprint & session lock, teacher portal scope, `FileStorageService` multi-school isolation | `AcademicJournalService`, `TeachingMaterialService`, `LmsService`, `QuestionBankService`, `GuestService` + migration `2026_11_29_000058_add_signature_token_to_guests_table.php`, `ExamSessionService`, `TeacherExamController`, `FileStorageService` | `JournalTest`, `LmsTest`, `QuestionBankTest`, `Batch2MultiSchoolIsolationTest`, `Batch6aP1RemediationTest` verified passing on current tree | Low pre-existing teacher-portal residuals outside Batch 6A scope (`TeacherHomeroomController::storeStudentPoint/storeTicket` & `TeacherExamController` null-`school_id` fallback UUID; `TeacherDashboardController::classStudents` missing `left_at` filter) | **PARTIAL (Core PASS)** *(pushed & live on prod)* |
| **Batch 3** | Extracurricular read/write authz, coach/member/guardian scope, attendance/notes/member privacy, file ownership/downloads, `ProgramKhusus` integrity & parent `Student::lockForUpdate()` | `ExtracurricularService`, `ExtracurricularController`, `DownloadService`, `FileStorageService`, `ProgramKhususService`, `MeStudentController` | `Batch3SecurityHardeningTest`, `Tier2PostgreSqlConcurrencyTest` (15/15) passing on current tree | None | **PASS** *(pushed & live on prod)* |
| **Batch 4** | F-04 null relations, F-05 ekskul `school_id` scope, F-06 centralized `authorizeFileAttachment()`, F-07 Tahfidz list scoping, L1 `(class_id, subject_id)` scope, L2 centralized signed URL resolution, route authz & frontend Vitest debt | `ExtracurricularService`, `Store/UpdateExtracurricularRequest`, `ProgramKhususService`, `GuardianChildPolicy`, `LmsService`, `TeacherLmsController`, `ComplaintService`, `FileStorageService`, `routes/api/auth.php`, 4 Vitest files | `Batch4SecurityHardeningTest`, `ApiRouteAuthorizationAuditTest`, `Tier2PostgreSqlConcurrencyTest` passing on current tree; Vitest 122/122 (1061/1061), `tsc` 0, `lint` 0, `next build` exit 0 verified on `8c835fc` (`apps/web` unchanged since `8c835fc`) | Not pushed; not deployed | **PASS** *(committed locally only)* |
| **Batch 5A** | `flock` timeout, `.deploy_state`, `previous_release` tracking, `activated=1` post-swap only, `rollback.sh --if-activated --target`, verified shared-root backup (`pg_restore --list`, `umask 077`, `chmod 600`, SHA-256 manifest), `pre-activate` backup before `migrate`, `post-activate` `sistlabum-queue` restart/`is-active` + `/api/v1/health` (`db`+`redis`), migration compatibility | `deploy/kit/lib/common.sh`, `deploy/kit/bin/{release,rollback}.sh`, `deploy/hooks/{pre,post}-activate.sh`, `deploy/bin/sistlabum-backup.sh`, `deploy/{README,OPERATIONS}.md` | `deploy/tests/test_deployment_safety.sh`: **24 passed, 0 failed** on current tree | 1 doc typo in `BATCH-5A-DEPLOYMENT-SAFETY-REMEDIATION.md:44` (misnames `000058` guest token migration); not committed/pushed/deployed | **PASS** *(uncommitted local only)* |
| **Batch 5B** | `workflow_run` on CI (`push`, `success`, `develop|main`), `workflow_dispatch` 40-hex SHA + `.github/workflows/ci.yml` check, `EXPECTED_SHA` check, global `deploy-production` concurrency (`cancel-in-progress: false`), SHA-pinned actions, minimal `permissions`, timeouts, zero `continue-on-error`, isolated DB + `os.path.abspath` PHPUnit 12 XML, 27-item P2/P3 manifest gate | `.github/workflows/{ci,deploy}.yml`, `deploy/ci/check-test-debt.php`, `deploy/ci/backend-test-debt-manifest.json`, `deploy/tests/test_workflow_governance.sh` | `test_workflow_governance.sh`: **4 passed, 0 failed**; `php -l`: 0 errors; real `-c /tmp/phpunit-ci-verify.xml`: **145/145**; `check-test-debt.php` vs full 1712 tests: **27/27 matched, 0 unexpected (`PASS`)** | Open non-blocking `Low-3` (`check-test-debt.php:68-73` dead loop) & `Low-4` (`test_workflow_governance.sh:26-40` optional PyYAML); GitHub Environment/Branch protection rules require GitHub Admin setup; not committed/pushed/deployed | **PASS** *(uncommitted local only)* |
| **Batch 6A** | Booking `Asia/Jakarta` normalization, `DB::transaction()` + deterministic `Facility -> Booking` `lockForUpdate()`, double-booking `409`/`422`, scopeless/cross-school booking fail-closed (`403` / `1=0` incl. `getSummary` & `getPendingApprovals`), `QuestionBankService` permission `cbt.bank.write` (no role shortcut, subject-school check on create+update, fail-closed scopeless check), safe CLI import `trusted_cli_import` | `BookingService`, `TeacherHomeroomController`, `ApprovalService`, `QuestionBankService`, `QuestionImportService`, `ImportCbtExamPackage` | Pint `passed` (9 PHP files); targeted + Batch 6A suite: **145/145** (`Batch6aP1RemediationTest` 5/5); `--testsuite=Concurrency`: **15/15**; full `Unit,Feature`: **1712 total, 1685 passed, 27 P2/P3 debt, 0 new failures** | Not committed/pushed/deployed | **PASS** *(uncommitted local only)* |

### Test Evidence Scope Note (Audit C)
- **Verified on current working tree (Batch 5A/5B/6A on top of `8c835fc`):**
  - `deploy/tests/test_deployment_safety.sh` (**24/24 pass**), `deploy/tests/test_workflow_governance.sh` (**4/4 pass**), `php -l deploy/ci/check-test-debt.php` (**pass**), Laravel Pint `--test` (**9/9 pass**), Targeted PHPUnit via `/tmp/phpunit-ci-verify.xml` (**145/145 pass**, 937 assertions), PostgreSQL Concurrency `--testsuite=Concurrency` (**15/15 pass**, 178 assertions), Full `--testsuite=Unit,Feature` (**1712 tests: 1685 passed, 17 pre-existing failures, 10 pre-existing errors, 0 skipped, 14768 assertions**) + `check-test-debt.php` (**27/27 matched manifest, sunset `2026-12-14`, 0 unexpected failures/errors**).
  - Manifest audit: all 27 entries in `backend-test-debt-manifest.json` use exact `Class::method` identifiers (zero wildcards), only `P2`/`P3` priorities (`check-test-debt.php:50` rejects `P0`/`P1`), and hard-enforces `sunset_date: "2026-12-14"`.
- **Historical on committed Batch 4 HEAD `8c835fc` ([BATCH-4-TEST-RESULTS.md](file:///home/j1nkisaragi/projects/SMPLABUMFIXREV/docs/security/BATCH-4-TEST-RESULTS.md), not re-run in this read-only audit; zero `apps/web` changes since `8c835fc`):**
  - Frontend Vitest: **122/122 files, 1,061/1,061 tests**, TypeScript: **0 errors**, ESLint (`next lint`): **0 errors**, Next.js production build: **exit 0**.

---

## D. CI/CD Status (GitHub REST API Read-Only Evidence)

Queried from `https://api.github.com/repos/faruqadrean7/SMPLABUMFIXREV` on `2026-11-30`:

- **Default Branch:** `develop`
- **Latest CI Run on Remote `origin/develop`:**
  - **CI Run ID:** `46292497306` (`CI`)
  - **CI SHA:** `f30b9773850c317f440bd120a4e0599da51fd5e8` (**Batch 3**)
  - **CI Trigger / Branch:** `push` / `develop`
  - **CI Conclusion:** `success` (`created_at: 2026-11-29T17:57:48Z`)
- **Latest Deploy Run on Remote `origin/develop`:**
  - **Deploy Run ID:** `46292497325` (`Deploy`)
  - **Deploy SHA:** `f30b9773850c317f440bd120a4e0599da51fd5e8` (**Batch 3**, triggered simultaneously on `push`, prior to Batch 5B governance changes)
  - **Deploy Conclusion:** `success` (`created_at: 2026-11-29T17:57:48Z`)
- **Latest GitHub Deployment Record:**
  - **Deployment ID:** `8149237396`
  - **Environment:** `production`
  - **Deployment SHA / Ref:** `f30b9773850c317f440bd120a4e0599da51fd5e8` / `develop`
  - **Deployment Timestamp:** `2026-11-29T18:11:54Z` (`2026-11-30 01:11:54` WIB)
- **Batch 4 (`8c835fc`) & Batch 5A/5B/6A CI/Deploy Runs:** **NONE** (not pushed to GitHub).
- **GitHub Environment `production` Configuration (`GET /environments/production`):**
  - `protection_rules`: `[]` (**0 required reviewers / wait timers**).
  - `deployment_branch_policy`: `null` (**unrestricted branch policy**).
  - `can_admins_bypass`: `true`.
- **Branch Protection (`develop` & `main`):**
  - `/branches/develop` & `/branches/main` report `"protected": false`.
  - `/branches/{develop,main}/protection` returned `HTTP 401 Unauthorized` without an admin token, consistent with `"protected": false` above (exact ruleset details require authenticated admin access: **NOT VERIFIED**).

---

## E. Production Status (`https://smplab.fadrean.web.id` & `/var/www/sistlabum/`)

- **DNS & TLS:** `smplab.fadrean.web.id` resolves cleanly via Cloudflare edge (`server: cloudflare`, `via: 1.1 Caddy`); Let's Encrypt certificate (`CN=fadrean.web.id`, valid `Nov 21 2026` – `Feb 19 2027`).
- **Website Root (`GET /` & `/lapor`):** `HTTP/2 200` (`strict-transport-security`, `x-frame-options: SAMEORIGIN`, `x-content-type-options: nosniff`); `/lapor` returns `HTTP 200`. (`/login` returns `404` as expected because login route is `/masuk` / `/admin-masuk`).
- **API Health (`GET /api/v1/health`):** `HTTP 200` — `{"status":"ok","timestamp":"2026-11-30T12:26:48+07:00","services":{"database":"ok","redis":"ok"},"version":"1.1.0"}`.
- **Active Release on Server (`/var/www/sistlabum/current`):**
  - `readlink -f /var/www/sistlabum/current` -> `/var/www/sistlabum/releases/20261129181206-f30b977`
  - `.previous` -> `/var/www/sistlabum/releases/20261129130908-78249ac`
  - `.deploy_state` -> **Does not exist** (Batch 5A not deployed).
  - **Active Release ID:** `20261129181206-f30b977`
  - **Production Commit SHA:** `f30b9773850c317f440bd120a4e0599da51fd5e8` (**Batch 3**)
  - **Release Content Spot-Checks on `current`:** `deploy/bin` does not exist; `Batch4SecurityHardeningTest.php` does not exist; `BookingService::parseAppTimestamp` does not exist.
- **Five Systemd Services (`systemctl --user is-active`):**
  - `sistlabum-caddy.service`: `active`
  - `sistlabum-fpm.service`: `active`
  - `sistlabum-pg.service`: `active`
  - `sistlabum-queue.service`: `active` (worker `artisan queue:work --max-time=3600` restarted at `Nov 30 11:33:15 2026` under current Batch 3 release)
  - `sistlabum-web.service`: `active` (`next-server v14.2.15`)
- **Half-Activated Release Check:** No deployment lock contention or half-activated release observed; `current` points cleanly to `20261129181206-f30b977`.
- **Are ALL Batch 1–6 changes live on production?** **NO — only Batch 1–3 (`f30b977`) are live; Batch 4, Batch 5A, Batch 5B, and Batch 6A are NOT active in production.**

---

## F. Outstanding Risks & Discrepancies

- **Critical:**
  1. **Production Exposure Gap:** Production (`20261129181206-f30b977`) is running Batch 3 only; Batch 4 security fixes (F-04..F-07, L1/L2), Batch 5A deployment safety (pre-migrate verified backup, queue lifecycle, activation-aware rollback), Batch 5B CI/CD gates, and Batch 6A P1 fixes (facility double-booking/timezone/deadlock & permission-driven QuestionBank RBAC) are **not yet live**.
- **High:**
  - **Implementation:** None (`0` remaining in Batch 1–6A code).
  - **Release Governance:** GitHub `production` environment currently has `protection_rules: []`, `deployment_branch_policy: null`, `can_admins_bypass: true`, and branches `develop`/`main` show `protected: false`. (Even after pushing Batch 5B workflow changes, GitHub server-side environment/branch protections still require manual GitHub Admin configuration.)
- **Medium:**
  - Pre-existing modified `docs/security/BATCH-2-FINAL-RELEASE-GATE.md` remains unstaged in working tree and must be reviewed/reverted or included intentionally before staging.
- **Low:**
  1. **Low-3 (Open):** `deploy/ci/check-test-debt.php:68-73` retains an unused `foreach ($xml->xpath('//testsuite') ...)` loop (non-blocking).
  2. **Low-4 (Open):** `deploy/tests/test_workflow_governance.sh:26-40` silently skips `yaml.safe_load` structure validation if `PyYAML` is absent.
  3. **Batch 2 Teacher-Portal Minor Residuals (Pre-existing, outside Batch 6A scope):** `TeacherHomeroomController::storeStudentPoint()`/`storeTicket()` and `TeacherExamController` retain fallback `'00000000-0000-0000-0000-000000000001'` when `user->school_id` is null, and `TeacherDashboardController::classStudents()` loads students without `wherePivotNull('left_at')`.
  4. **Documentation Discrepancy (`Audit F`):** `docs/security/BATCH-5A-DEPLOYMENT-SAFETY-REMEDIATION.md:44` misnames migration `000058` as `2026_11_29_000058_add_institution_and_target_person_to_guests_table.php`; actual repo migration is `apps/api/database/migrations/2026_11_29_000058_add_signature_token_to_guests_table.php` (`signature_token_hash`, `signature_token_expires_at`).
- **Test Debt:**
  - **27** bounded `P2`/`P3` items remain in `deploy/ci/backend-test-debt-manifest.json` (`sunset_date: 2026-12-14`) across `UatSeederTest` (9 errors), `ScheduledJobsTest` (2), `ExamPublishGradebookTest` (4), `AdminTrustedDeviceTest` (4), `RbacAuditDriftTest` (2), `AcademicIntegrationAuditTest` (2), `FixInput01Test` (1), `MePortalApiTest` (1), `RbacTest` (1), `UserControllerTest` (1). All P0/P1 failures are resolved and strictly blocked by CI.
- **Belum Terverifikasi (`NOT VERIFIED`):**
  - Authenticated GitHub rulesets/protection details beyond `"protected": false` (`HTTP 401` on `/protection` endpoints without GitHub token).
  - Live execution of the new Batch 5B `deploy.yml` workflow on GitHub Actions self-hosted runner (cannot occur until commits are pushed).
  - Fresh re-run of `apps/web` Vitest / `next build` on this audit pass (last verified at committed Batch 4 HEAD `8c835fc`, with zero `apps/web` edits afterwards).

---

## G. Next Action

**Rekomendasi tunggal berikutnya:** **Review & persetujuan operator untuk staging + commit perubahan lokal Batch 5A, 5B, dan 6A (serta perbaikan minor typo nama migrasi pada `BATCH-5A-DEPLOYMENT-SAFETY-REMEDIATION.md` dan status `BATCH-2-FINAL-RELEASE-GATE.md`)** secara bersih menjadi commit terstruktur di `develop`, lalu:
1. Konfigurasikan **GitHub Environment `production`** (required reviewers + branch policy) dan **branch protection `develop`/`main`** sebelum mengaktifkan deploy otomatis.
2. Lakukan `git push origin develop` (mencakup Batch 4 + Batch 5A + 5B + 6A), verifikasi **CI** (`backend`, `web`, `deploy-governance`) lulus 100% di GitHub Actions pada SHA terbaru.
3. Lakukan deployment terkontrol melalui `Deploy` workflow yang sudah tervalidasi SHA + pre-migrate backup, lalu verifikasi ulang `readlink -f /var/www/sistlabum/current` dan `.deploy_state` menunjuk ke SHA terbaru.
