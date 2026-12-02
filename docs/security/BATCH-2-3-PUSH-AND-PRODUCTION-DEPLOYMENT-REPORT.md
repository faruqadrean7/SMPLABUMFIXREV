# SISTLABUM BATCH 2 + BATCH 3 — PUSH & PRODUCTION DEPLOYMENT REPORT

**Tanggal Eksekusi:** 2026-11-30  
**Repository:** `faruqadrean7/SMPLABUMFIXREV`  
**Branch:** `develop`  

---

## Final Verdict

**`PUSH AND DEPLOY SUCCESSFUL`**

Kedua commit keamanan (**Batch 2 `289da4f`** + **Batch 3 `f30b977`**) berhasil di-push secara normal ke `origin/develop`, memicu dan meluluskan workflow **CI** maupun **Deploy** hingga aktivasi release baru `/var/www/sistlabum/releases/20261129181206-f30b977`, menjalankan migrasi `000058`, dan seluruh layanan serta endpoint production eksternal terverifikasi sehat (`HTTP 200`, `database: ok`, `redis: ok`) tanpa rollback.

---

## 1. Git Pre-Push Verification (`PASS`)

| Pemeriksaan | Nilai Terverifikasi | Status |
|---|---|---|
| Branch aktif (`git branch --show-current`) | `develop` | **PASS** |
| `HEAD` pra-push | `f30b9773850c317f440bd120a4e0599da51fd5e8` (`f30b977`) | **PASS** |
| Parent `HEAD^` | `289da4f324f4f1373bd9ede2584a0bf17d166fdb` (`289da4f`) | **PASS** |
| `origin/develop` pra-push | `78249acbeeaa0ca9e7188f9336d8a6562e19e804` (`78249ac`) | **PASS** |
| Jarak pra-push (`origin/develop...develop`) | `0` behind, `2` ahead | **PASS** |
| Staged / Source Code Changes | `0` staged, `0` modifikasi kode aplikasi/test | **PASS** |
| Dokumen laporan pra-ada tetap utuh | `M docs/security/BATCH-2-FINAL-RELEASE-GATE.md`, `?? docs/security/BATCH-2-{POST-REBASE-VALIDATION,PUSH-IMPACT-ASSESSMENT,UPSTREAM-VITEST-BASELINE-VERIFICATION}.md`, `?? docs/security/COMBINED-BATCH-2-3-PRE-PUSH-RELEASE-GATE.md` | **PASS** |

---

## 2. Push Result & Remote SHA (`PASS`)

- **Perintah:** `git push origin develop` (push normal tanpa `--force` / `--force-with-lease`).
- **Output Push:** `To github.com:faruqadrean7/SMPLABUMFIXREV.git   78249ac..f30b977  develop -> develop` (`Total 124 (delta 83)`, `175.06 KiB`).
- **Verifikasi Remote (`git ls-remote origin refs/heads/develop`):** `f30b9773850c317f440bd120a4e0599da51fd5e8` — **PASS**.

---

## 3. Commit yang Ter-Publish (`2` Commit)

1. **`289da4f324f4f1373bd9ede2584a0bf17d166fdb`** — `security(api): harden batch 2 authorization and tenant isolation` *(Batch 2: Journal, FileStorageService, LMS, TeachingMaterial, QuestionBank, CBT hardening, Guest signature token + migrasi `000058`)*
2. **`f30b9773850c317f440bd120a4e0599da51fd5e8`** — `security(api): harden extracurricular and student program access` *(Batch 3: Ekstrakurikuler IDOR/F-01/F-02, DownloadService & `authorizeFileAttachment`, ProgramKhusus F-03 row locking + PostgreSQL concurrency test)*

---

## 4. GitHub Actions CI (`PASS`)

- **Workflow:** `CI` (`.github/workflows/ci.yml`)
- **Run ID:** `46292497306`
- **Commit SHA:** `f30b9773850c317f440bd120a4e0599da51fd5e8` (`f30b977`)
- **Status / Conclusion:** `completed` / **`success`**
- **Durasi Total:** `2026-11-29T17:57:48Z` – `2026-11-29T17:59:07Z` (**`1m 19s`**)
- **Jobs:**
  - `Backend (PostgreSQL & Concurrency)`: `completed` / **`success`** (`17:57:51Z` – `17:58:52Z`, `1m 1s`)
  - `Frontend (Typecheck, Lint & Build)`: `completed` / **`success`** (`17:57:51Z` – `17:59:06Z`, `1m 15s`)

---

## 5. GitHub Actions Deploy (`PASS`)

- **Workflow:** `Deploy` (`.github/workflows/deploy.yml`)
- **Run ID:** `46292497325`
- **Commit SHA:** `f30b9773850c317f440bd120a4e0599da51fd5e8` (`f30b977`)
- **Status / Conclusion:** `completed` / **`success`**
- **Durasi Total:** `2026-11-29T17:57:48Z` – `2026-11-29T18:13:29Z` (**`15m 41s`**)
- **Jobs & Steps:**
  - **`Test`** (`17:57:52Z` – `18:11:53Z`, `14m 1s`): `completed` / **`success`** (seluruh 11 langkah termasuk gerbang wajib Backend, PostgreSQL Concurrency, full suite informasional, Frontend install, Typecheck & Lint, dan Next.js Build lulus).
  - **`Deploy`** (`18:11:57Z` – `18:13:29Z`, `1m 32s`): `completed` / **`success`**:
    - Step 3 `Tentukan release`: `success`
    - Step 4 `Upload ke release baru`: `success`
    - Step 5 `Aktifkan release` (`release.sh` -> `pre-activate.sh` + migrasi + swap + `post-activate.sh`): `success`
    - Step 6 `Health check`: `success`
    - Step 7 `Rollback bila gagal`: `skipped`

---

## 6. Status Migration `000058` (`PASS`)

Pemeriksaan read-only (`SET TRANSACTION READ ONLY`) pada tabel `migrations` di database production `sistlabum_db`:
- `has_000058`: **`true`**
- Entri tercatat: `id: 74`, `migration: 2026_11_29_000058_add_signature_token_to_guests_table`, **`batch: 8`** (mengikuti `id: 73`, `2026_11_29_000057_create_tahfidz_records_table`, `batch: 7`).
- Tidak ada kegagalan migrasi dan tidak ada eksekusi migrasi manual.

---

## 7. Current Production Release Path (`PASS`)

- **Current (`readlink -f /var/www/sistlabum/current`):** `/var/www/sistlabum/releases/20261129181206-f30b977`
- **Previous (`/var/www/sistlabum/.previous`):** `/var/www/sistlabum/releases/20261129130908-78249ac`

---

## 8 & 9. HTTP Homepage, API Health, Database, & Redis Health (`PASS`)

- **Homepage (`GET https://smplab.fadrean.web.id/`):** `HTTP 200` (**PASS**)
- **API Health (`GET https://smplab.fadrean.web.id/api/v1/health`):** `HTTP 200` (**PASS**)
- **Payload JSON Teramati:**
  `{"status":"ok","timestamp":"2026-11-30T01:15:08+07:00","services":{"database":"ok","redis":"ok"},"version":"1.1.0"}`
  - **Database:** `ok` (**PASS**)
  - **Redis:** `ok` (**PASS**)

---

## 10 & 11. Status Lima Layanan Utama & Timers (`systemctl --user`)

Arsitektur production host berjalan menggunakan `systemd --user` units (lihat [`deploy/OPERATIONS.md`](file:///home/j1nkisaragi/projects/SMPLABUMFIXREV/deploy/OPERATIONS.md)):

| Unit / Layanan | Jenis | Status (`LOAD / ACTIVE / SUB`) | Klasifikasi |
|---|---|---|---|
| `sistlabum-caddy.service` | Reverse proxy Web & API | `loaded / active (running)` | **PASS** |
| `sistlabum-fpm.service` | PHP-FPM Laravel API | `loaded / active (running)` | **PASS** |
| `sistlabum-web.service` | Next.js production server | `loaded / active (running)` | **PASS** |
| `sistlabum-pg.service` | PostgreSQL user-space port `5433` | `loaded / active (running)` | **PASS** |
| `sistlabum-queue.service` | Laravel queue worker daemon | `loaded / active (running)` | **PASS** |
| `sistlabum-scheduler.timer` | Scheduler timer | `loaded / active (waiting)` | **PASS** |
| `sistlabum-backup.timer` | Backup harian timer | `loaded / active (waiting)` | **PASS** |
| `sistlabum-watchdog.timer` | Watchdog timer | `loaded / active (waiting)` | **PASS** |

*Catatan perintah `docker compose ps`:* Mengembalikan `permission denied while trying to connect to the docker API at unix:///var/run/docker.sock`. Layanan production host berjalan sebagai user-space systemd units di atas (bukan stack Docker Compose), dan kelima layanan utama + ketiga timer terverifikasi penuh dalam keadaan aktif (`PASS`).

---

## 12. Status Rollback (`PASS`)

- **Apakah rollback terjadi?** **Tidak.** Step `Rollback bila gagal` (`if: failure()`) pada Deploy run `46292497325` berstatus `skipped`, dan symlink `/var/www/sistlabum/current` menunjuk ke release baru `20261129181206-f30b977`.

---

## 13. Kondisi Git Setelah Push (`PASS`)

- **Branch & Tracking (`git status --short --branch`):** `## develop...origin/develop` (`0` ahead, `0` behind)
- **`HEAD`:** `f30b9773850c317f440bd120a4e0599da51fd5e8`
- **`origin/develop`:** `f30b9773850c317f440bd120a4e0599da51fd5e8`
- **File working tree yang belum di-commit (tetap dipertahankan sesuai instruksi):**
  - `M docs/security/BATCH-2-FINAL-RELEASE-GATE.md`
  - `?? docs/security/BATCH-2-POST-REBASE-VALIDATION.md`
  - `?? docs/security/BATCH-2-PUSH-IMPACT-ASSESSMENT.md`
  - `?? docs/security/BATCH-2-UPSTREAM-VITEST-BASELINE-VERIFICATION.md`
  - `?? docs/security/COMBINED-BATCH-2-3-PRE-PUSH-RELEASE-GATE.md`
  - `?? docs/security/BATCH-2-3-PUSH-AND-PRODUCTION-DEPLOYMENT-REPORT.md` *(laporan ini)*

---

## 14. Catatan / Pemeriksaan yang Tidak Dapat Dilakukan

- `gh` CLI tidak terpasang di host (`NO_GH`), sehingga pemantauan GitHub Actions menggunakan GitHub REST API (`https://api.github.com/repos/faruqadrean7/SMPLABUMFIXREV/actions/runs/...`) dengan output lengkap `run_id`, `status`, `conclusion`, `jobs`, dan `steps`.
- `docker compose ps` mendapat `permission denied` pada `/var/run/docker.sock`, namun verifikasi langsung kelima layanan utama (`sistlabum-caddy`, `sistlabum-fpm`, `sistlabum-web`, `sistlabum-pg`, `sistlabum-queue`) serta ketiga timer berjalan penuh melalui `systemctl --user list-units`.
- Tidak ada kegagalan workflow, migrasi, health check, maupun layanan yang ditemukan selama push dan deployment.
