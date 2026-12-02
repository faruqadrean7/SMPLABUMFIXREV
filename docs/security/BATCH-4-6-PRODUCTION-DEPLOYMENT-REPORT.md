# Batch 4–6 Production Deployment Verification Report

- **Repository:** `faruqadrean7/SMPLABUMFIXREV`
- **Branch:** `develop`
- **Production URL:** `https://smplab.fadrean.web.id`
- **Production Path:** `/var/www/sistlabum/`
- **Target Commit SHA:** `6e5772410d409c215682c4f63a550c6e099d0661`
- **Final Verdict:** **`LIVE — PUSHED, CI PASSED, DEPLOYMENT VERIFIED`**

---

## 1. Pre-Push Gate & Baseline
- **Pre-Push Gate:** **PASS**
  - Branch aktif: `develop`
  - Local `HEAD` sebelum push: `6e5772410d409c215682c4f63a550c6e099d0661`
  - Remote `origin/develop` sebelum push (`git ls-remote origin refs/heads/develop`): `f30b9773850c317f440bd120a4e0599da51fd5e8`
  - `git diff --cached --stat`: kosong (`0` staged files)
  - Pemindaian rahasia pada diff `f30b977..HEAD`: `NO_SECRETS_IN_7_COMMITS`
  - Artefak historis pra-ada (`M docs/security/BATCH-2-FINAL-RELEASE-GATE.md` + 8 laporan *untracked* Batch 1–6) tetap dipertahankan tanpa modifikasi.

## 2. Push Result & Remote Verification
- **Perintah Push:** `git push origin develop` (tanpa `--force` / `--force-with-lease`)
- **Hasil Push:** Exit code **`0`** (`f30b977..6e57724  develop -> develop`)
- **Remote SHA Pasca-Push (`git ls-remote origin refs/heads/develop`):** `6e5772410d409c215682c4f63a550c6e099d0661` (cocok tepat dengan `HEAD`)

### Daftar 7 Commit yang Terkirim ke `origin/develop`
1. **Batch 4A:** `144c3e21b2d1cf9cb232cfe242f2eb42972edfb7` — `security(api): complete batch 4 authorization and file hardening`
2. **Batch 4B:** `3c6f0c6670901e22bf60c49527e205519ce1519b` — `test: resolve batch 4 backend and frontend test debt`
3. **Batch 4C:** `8c835fc2375f1bfa218517f2c4d84570a9df3773` — `docs(security): document batch 4 evidence and release readiness`
4. **Batch 5A:** `c6deb41bcacff1ece5af1a91bfec21b773aa3611` — `fix(deploy): harden production release and rollback safety`
5. **Batch 5B:** `113b8412d9bf1117322f43580f01d768b2d18aa5` — `ci: enforce production deployment governance`
6. **Batch 6A:** `692faf2b1a30b18d27b2775a0f936f39195a707b` — `fix(api): remediate booking concurrency and question bank authorization`
7. **Documentation:** `6e5772410d409c215682c4f63a550c6e099d0661` — `docs: finalize batch 1-6 remediation and release evidence`

---

## 3. GitHub Actions CI & Deployment Verification

### CI Workflow (`CI`)
- **CI Run ID:** `46365286808` (`.github/workflows/ci.yml`)
- **Trigger / Branch:** `push` / `develop`
- **CI Commit SHA:** `6e5772410d409c215682c4f63a550c6e099d0661`
- **Status / Conclusion:** `completed` / **`success`** (`2026-11-30T06:17:31Z` – `2026-11-30T06:19:12Z` UTC)
- **Required Jobs:**
  - `Frontend (Typecheck, Lint & Build)` (`141669457982`): `completed` / **`success`**
  - `Backend (PostgreSQL & Concurrency)` (`141669458525`): `completed` / **`success`** (wajib backend test, PostgreSQL concurrency tests, `test_deployment_safety.sh`, dan `test_workflow_governance.sh`)
- **Proteksi Push:** Tidak terjadi deployment prematur saat event `push`; `Deploy` baru terpicu setelah `CI` selesai dengan `success`.

### Deploy Workflow (`Deploy`)
- **Deploy Run ID:** `46365482268` (`.github/workflows/deploy.yml`)
- **Trigger:** `workflow_run` (terpicu pasca selesainya CI `46365286808`)
- **Deploy Commit SHA:** `6e5772410d409c215682c4f63a550c6e099d0661`
- **Status / Conclusion:** `completed` / **`success`** (`2026-11-30T06:19:15Z` – `2026-11-30T06:35:25Z` UTC)
- **Jobs:**
  - `Verify CI Gate (Exact SHA)` (`141670086183`): `completed` / **`success`**
  - `Test (Self-Hosted Parity & Debt Gate)` (`141670116541`): `completed` / **`success`** (governance scripts, parity PHPUnit + debt gate pada DB CI terisolasi, frontend install/typecheck/lint/build)
  - `Deploy` (`141675611138`): `completed` / **`success`** (`Pastikan commit SHA deploy identik dengan SHA teruji`, `Aktifkan release (dengan pre-migrate backup & queue restart)`, `Health check pasca-aktivasi` -> **success**; langkah `Rollback` berstatus `skipped` karena deployment sukses tanpa kegagalan)
- **Production Environment Deployment:**
  - **Environment:** `production`
  - **Deployment ID:** `8158805646` (status ID `23477428834`: `state: "success"`)
  - **Created At:** `2026-11-30T06:33:52Z` (`13:33:52` WIB) | **Succeeded At:** `2026-11-30T06:35:26Z` (`13:35:26` WIB)

---

## 4. Live Production Server & HTTP Verification

### Active Release (`/var/www/sistlabum/`)
- **`readlink -f /var/www/sistlabum/current`:** `/var/www/sistlabum/releases/20261130063404-6e57724`
- **Active Production Commit SHA:** `6e5772410d409c215682c4f63a550c6e099d0661` (suffix release `-6e57724`; bukan lagi release lama `20261129181206-f30b977` yang kini tercatat sebagai `previous_release`)
- **`/var/www/sistlabum/.previous`:** `/var/www/sistlabum/releases/20261129181206-f30b977`
- **`/var/www/sistlabum/.deploy_state`:**
  - `target_release=20261130063404-6e57724`
  - `previous_release=20261129181206-f30b977`
  - `activated=1`
  - `rolled_back=0`
  - `phase=completed`
  - `updated_at=2026-11-30T06:35:12Z`
- **Verifikasi Artefak Batch 4–6A pada `current`:**
  - `apps/api/tests/Feature/Security/Batch4SecurityHardeningTest.php`: ada
  - `deploy/bin/sistlabum-backup.sh` & `deploy/ci/validate-workflows.py`: ada
  - `apps/api/tests/Feature/Security/Batch6aP1RemediationTest.php` & `BookingService::parseAppTimestamp()`: ada

### HTTP & Health Endpoints (`https://smplab.fadrean.web.id`)
- `GET https://smplab.fadrean.web.id/`: **HTTP `200`**
- `GET https://smplab.fadrean.web.id/lapor`: **HTTP `200`**
- `GET https://smplab.fadrean.web.id/api/v1/health`: **HTTP `200`** — `{"status":"ok","timestamp":"2026-11-30T13:36:38+07:00","services":{"database":"ok","redis":"ok"},"version":"1.1.0"}`
- **Database Health:** `ok`
- **Redis Health:** `ok`

### Lima Service Produksi (`systemctl --user`) & Queue Worker
- `sistlabum-caddy.service`: `active`
- `sistlabum-fpm.service`: `active`
- `sistlabum-pg.service`: `active`
- `sistlabum-queue.service`: `active`
- `sistlabum-web.service`: `active` (`next-server v14.2.15`, PID `1436869` mulai `Sen Nov 30 13:35:10 2026`)
- **Queue Worker Verification:** PID `1436896` (`/usr/bin/php artisan queue:work --queue=default --tries=3 --timeout=90 --sleep=1 --max-time=3600 --no-interaction`, mulai `Sen Nov 30 13:35:11 2026` tepat pada fase `post-activate.sh`) memiliki `cwd = /var/www/sistlabum/releases/20261130063404-6e57724/apps/api`.

---

## 5. Temuan & Risiko Tersisa
1. **GitHub Server-Side Governance Settings (di luar repository):** `environment: production` di GitHub masih memerlukan konfigurasi **Required Reviewers** + **Deployment branch policy** (`can_admins_bypass: false`), serta pengaktifan **branch protection / rulesets** pada `develop` dan `main` di GitHub Settings UI.
2. **Transitional P2/P3 Test Debt (`27` item):** Masih aktif hingga `sunset_date: "2026-12-14"` di `deploy/ci/backend-test-debt-manifest.json` untuk diselesaikan pada Batch 6B/6C berikutnya.
3. **2 Catatan Low Pra-Ada Batch 2 (di luar Batch 6A):** Fallback `'00000000-0000-0000-0000-000000000001'` saat `school_id = null` pada `TeacherHomeroomController::storeStudentPoint`/`storeTicket` & `TeacherExamController`, serta missing `wherePivotNull('left_at')` pada `TeacherDashboardController::classStudents`.
4. **Working Tree Lokal:** Dokumen ini (`BATCH-4-6-PRODUCTION-DEPLOYMENT-REPORT.md`), [BATCH-5-6-LOCAL-COMMIT-REPORT.md](file:///home/j1nkisaragi/projects/SMPLABUMFIXREV/docs/security/BATCH-5-6-LOCAL-COMMIT-REPORT.md), dan artefak dokumentasi historis pra-ada tersisa di working tree lokal (tidak mengganggu release produksi `6e57724`).
