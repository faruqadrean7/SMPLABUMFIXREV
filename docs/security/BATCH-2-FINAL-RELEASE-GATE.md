# SISTLABUM Batch 2 — Final Release Gate (Read-Only)

**Tanggal Gate:** 2026-11-29  
**Repository:** `faruqadrean7/SMPLABUMFIXREV`  
**Branch:** `develop`  
**Commit Batch 2 (`HEAD`):** `289da4f324f4f1373bd9ede2584a0bf17d166fdb` (`289da4f`)  
**Parent & Remote (`origin/develop`):** `78249acbeeaa0ca9e7188f9336d8a6562e19e804` (`78249ac`)  
**Mode Pemeriksaan:** Strictly Read-Only (tidak ada perubahan kode aplikasi, test, migration, konfigurasi, staging, commit, push, pull, merge, rebase, deployment, restart service, atau modifikasi GitHub Environment).

---

## Ringkasan Keputusan & Rekomendasi

### Rekomendasi Gate
**`Perlu persetujuan deployment manual`** *(persetujuan eksplisit push sekaligus auto-deploy Batch 2 ke production, atau aktifkan Required Reviewers di GitHub Environment `production` terlebih dahulu).*

> **Alasan Utama:**  
> Secara kode, otorisasi, isolasi tenant, migrasi aditif `000058`, serta kesiapan host/layanan production, **Batch 2 (`289da4f`) siap dirilis**. Namun hasil kueri langsung GitHub API terhadap environment `production` membuktikan **`protection_rules: []` (TIDAK ADA Required Reviewers)**. Karena [deploy.yml](file:///home/j1nkisaragi/projects/SMPLABUMFIXREV/.github/workflows/deploy.yml) terpicu langsung pada `push` ke `develop`, menjalankan `git push origin develop` akan **secara otomatis menjalankan deployment production + migrasi `000058` tanpa gerbang approval manual di GitHub**.

---

## 1. GitHub Environment `production` & Required Reviewers

- **Perintah / Endpoint:** `GET https://api.github.com/repos/faruqadrean7/SMPLABUMFIXREV/environments/production` (`HTTP 200`)
- **Temuan Terverifikasi:**
  - `id`: `27884126712` (`name: "production"`)
  - `protection_rules`: `[]` (**kosong — tidak ada Required Reviewers, wait timer, maupun custom protection rules**)
  - `deployment_branch_policy`: `null`
  - `can_admins_bypass`: `true`
- **Status:** **FAIL (sebagai kontrol persetujuan manual)** — tidak ada rem manual pada GitHub Environment `production`. `gh` CLI tidak tersedia (`gh: perintah tidak ditemukan`), namun metadata environment terbaca penuh via API GitHub publik (`HTTP 200`).

---

## 2. Workflow CI dan Deploy pada Push `develop`

- **Audit Konfigurasi:**
  - [ci.yml](file:///home/j1nkisaragi/projects/SMPLABUMFIXREV/.github/workflows/ci.yml): `on.push` mencakup `develop`, runner `ubuntu-latest`, PostgreSQL ephemeral `postgres:17`, menjalankan test backend & build frontend (`permissions: contents: read`), tanpa langkah deploy.
  - [deploy.yml](file:///home/j1nkisaragi/projects/SMPLABUMFIXREV/.github/workflows/deploy.yml): `on.push.branches: [develop, main]`, `concurrency: group: deploy-${{ github.ref }}, cancel-in-progress: false`.
    - `jobs.test` (`runs-on: self-hosted`): backend install, gate blocking (`DB_PORT=5433`, `DB_DATABASE=sistlabum_testing`) meliputi `HealthCheckTest`, `LoginTest`, `Integration`, `PostgreSqlConcurrencyTest` + `--testsuite=Concurrency` (`secrets.PG_CONCURRENCY_PASSWORD`), plus frontend `npm ci`, `typecheck`, `lint`, `build`. Full `php artisan test` bersifat informasional (`continue-on-error: true`).
    - `jobs.deploy` (`needs: test`, `if: github.ref == 'refs/heads/develop' || github.ref == 'refs/heads/main'`, `runs-on: self-hosted`, `environment: production`): rsync ke `$APP_ROOT/releases/$REL/`, eksekusi `"$DEPLOY_KIT/release.sh" "$APP_NAME" "$REL" --skip-build`, health check `:3100/` dan `:8000/api/v1/health`, serta `Rollback on failure` (`if: failure()`).
- **Verifikasi Run Terakhir (`GET .../actions/runs?branch=develop&per_page=3`, `HTTP 200`):**
  - Run `46264652748` (`CI` / `.github/workflows/ci.yml`, SHA `78249ac`, `2026-11-29T12:54:06Z`): `completed` / **`success`**.
  - Run `46264652630` (`Deploy` / `.github/workflows/deploy.yml`, SHA `78249ac`, `2026-11-29T12:54:06Z`): `completed` / **`success`**.
  - Run `46237032118` (`CI` / `.github/workflows/ci.yml`, SHA `c31a2d8`, `2026-11-29T07:13:55Z`): `completed` / **`success`**.
- **Status:** **PASS** (pipeline CI & Deploy pada `develop` terbukti berjalan otomatis dan sukses pada baseline `78249ac`).

---

## 3. Production Current Release & Health Status

- **Current release symlink:** `/var/www/sistlabum/current` -> `/var/www/sistlabum/releases/20261129130908-78249ac` (`Nov 29 20:10 +0700`)
- **Previous release marker:** `/var/www/sistlabum/.previous` -> `/var/www/sistlabum/releases/20261129072802-c31a2d8`
- **Local origin health probes:**
  - `http://127.0.0.1:3100/` -> **HTTP `200`** (**PASS**)
  - `http://127.0.0.1:8000/api/v1/health` -> **HTTP `200`**, JSON:
    `{"status":"ok","timestamp":"2026-11-29T23:55:31+07:00","services":{"database":"ok","redis":"ok"},"version":"1.1.0"}` (**PASS**)
- **Public domain probe (`https://smplab.fadrean.web.id`):** **UNVERIFIED** (belum di-probe langsung di luar loopback origin `:3100`/`:8000`).

---

## 4. Status Lima Layanan Production (`systemctl --user`)

Berdasarkan arsitektur operasional ([deploy/OPERATIONS.md](file:///home/j1nkisaragi/projects/SMPLABUMFIXREV/deploy/OPERATIONS.md)), seluruh layanan production berjalan sebagai systemd user units:

| Unit Layanan | Peran | Status Terverifikasi | Kategori |
|---|---|---|---|
| `sistlabum-caddy` | Reverse proxy port `3100` & `8000` | `active` | **PASS** |
| `sistlabum-fpm` | PHP-FPM pool (Laravel API) | `active` | **PASS** |
| `sistlabum-web` | Next.js `next start` (`127.0.0.1:3101`) | `active` | **PASS** |
| `sistlabum-pg` | PostgreSQL user-space port `5433` | `active` | **PASS** |
| `sistlabum-queue` | Laravel `queue:work` daemon | `active` | **PASS** |

*Unit pendukung tambahan:* `sistlabum-scheduler.timer`, `sistlabum-backup.timer`, dan `sistlabum-watchdog.timer` seluruhnya berstatus **`active`**. *(System unit `apache2` & `php8.4-fpm` nonaktif karena stack production memakai user-space units di atas.)*

---

## 5. Migration `000058` & Urutan Aktivasi / Rollback

- **Status migrasi di release aktif sekarang:** Berkas migrasi terakhir di `/var/www/sistlabum/current/apps/api/database/migrations/` adalah `2026_11_29_000057_create_tahfidz_records_table.php`; migrasi Batch 2 (`2026_11_29_000058_add_signature_token_to_guests_table.php`) belum ada di production dan siap dijalankan saat deploy Batch 2 (**PASS**).
- **Keamanan skema `000058`:** Menambah kolom **nullable** `signature_token_hash` (`string(64)->nullable()`) dan `signature_token_expires_at` (`timestamp->nullable()`) dengan guard idempoten `Schema::hasColumn()` serta method `down()`. Aman dijalankan sebelum symlink swap (`expand-first`) dan kompatibel mundur bila kode rollback ke `78249ac` (**PASS**).
- **Kesiapan Deploy Kit & Urutan Aktivasi:**
  1. Host binary `/home/j1nkisaragi/deploy/bin/release.sh` dan `rollback.sh` terverifikasi ada (`775 j1nkisaragi:j1nkisaragi`) (**PASS**).
  2. File shared environment `/var/www/sistlabum/shared/api.env` (`640`), `web.env` (`640`), `api-storage`, dan `/var/www/sistlabum/.deploy.lock` terverifikasi ada tanpa membaca isi rahasia (**PASS**).
  3. Urutan [release.sh](file:///home/j1nkisaragi/projects/SMPLABUMFIXREV/deploy/kit/bin/release.sh) terverifikasi: `lock_app` (`flock -w 300 9`) -> [pre-activate.sh](file:///home/j1nkisaragi/projects/SMPLABUMFIXREV/deploy/hooks/pre-activate.sh#L35) (`composer install --no-dev`, `php artisan migrate --force`, cache config/route/view, `npm ci`, `npm run build`) -> simpan `.previous` -> `swap_current` atomik (`ln -sfn` + `mv -Tf`) -> [post-activate.sh](file:///home/j1nkisaragi/projects/SMPLABUMFIXREV/deploy/hooks/post-activate.sh) (restart `sistlabum-web`, reload `sistlabum-fpm`, health polling 30x `:3100/` & `:8000/api/v1/health`) -> pada kegagalan job deploy, `deploy.yml` memanggil `rollback.sh` (**PASS**).
- **Hal belum diverifikasi (`UNVERIFIED`):** Kesamaan byte-per-byte isi skrip di `/home/j1nkisaragi/deploy/bin/` terhadap `deploy/kit/bin/` di repo serta kesiapan seluruh akun non-`super_admin` di database production agar tidak memiliki `school_id = null` (aturan M2 menolak pengguna non-`super_admin` tanpa `school_id`).

---

## 6. Git State (`HEAD` `289da4f` vs `origin/develop` `78249ac`)

- Branch aktif: `develop` (`[origin/develop: di depan 1]`) — **PASS**
- `HEAD`: `289da4f324f4f1373bd9ede2584a0bf17d166fdb` — **PASS**
- `HEAD^` (parent): `78249acbeeaa0ca9e7188f9336d8a6562e19e804` — **PASS**
- `origin/develop`: `78249acbeeaa0ca9e7188f9336d8a6562e19e804` (`0` behind, `1` ahead — hanya commit Batch 2 `289da4f`) — **PASS**
- Integritas patch pasca-rebase: `git range-diff c31a2d8..dd7fbe4 78249ac..HEAD` mengonfirmasi `1: dd7fbe4 = 1: 289da4f` (`51 files changed, 5236 insertions(+), 415 deletions(-)`) — **PASS**

---

## 7. Working Tree, Staged Files, & Untracked Files

- **Sebelum penulisan laporan gate ini:**
  - `git diff --cached --name-only`: kosong (`0` staged files) — **PASS**
  - `git diff --name-only`: kosong (`0` modified tracked files) — **PASS**
  - `git status --porcelain`: hanya 3 dokumen laporan audit untracked (`BATCH-2-PUSH-IMPACT-ASSESSMENT.md`, `BATCH-2-POST-REBASE-VALIDATION.md`, `BATCH-2-UPSTREAM-VITEST-BASELINE-VERIFICATION.md`).
- **Sesudah penulisan laporan gate ini:**
  - File tracked `docs/security/BATCH-2-FINAL-RELEASE-GATE.md` berubah (`M`) karena diperbarui dengan hasil gate final pasca-rebase ini (bukan perubahan kode aplikasi/test), dan ketiga dokumen laporan di atas tetap berstatus untracked (`??`).

---

## 8. Matriks Bukti Uji & Pemeriksaan (`PASS`, `FAIL`, `UNVERIFIED`, `NOT RUN`)

| Kategori | Item & Bukti Terukur |
|---|---|
| **PASS** | - Git state `289da4f` di atas `origin/develop` `78249ac` (`0` conflict, `range-diff` identik `=`, `0` staged).<br>- Targeted Batch 2 Auth & Portal PHPUnit (15 file, PG `5433`): **`150/150` passed** (`777` assertions).<br>- PostgreSQL multi-process concurrency (`--testsuite=Concurrency`, PG `5433`): **`11/11` passed** (`136` assertions).<br>- CBT execution, security & `CbtImportMtk01ExamFlowTest` (11 file, PG `5433`): **`86/86` passed** (`1,675` assertions).<br>- Integration, simulation & security sweep (6 file, PG `5433`): **`28/28` passed** (`595` assertions).<br>- Laravel Pint (44 file PHP Batch 2): **PASS** (`0` issues).<br>- Frontend TypeScript (`tsc --noEmit`): **PASS** (`0` errors).<br>- Frontend ESLint (`next lint`): **PASS** (`0` errors, warning pra-ada saja).<br>- Frontend Next.js build (`next build`): **PASS** (`129/129` rute).<br>- Verifikasi 5 layanan production + 3 timer (`systemctl --user`): semua **`active`**; origin health `:3100/` (`200`) & `:8000/api/v1/health` (`200`, `database: ok`, `redis: ok`).<br>- Deploy kit `/home/j1nkisaragi/deploy/bin/`, `/var/www/sistlabum/shared/*`, `.deploy.lock`, dan migrasi aditif `000058` siap. |
| **FAIL** | - **GitHub Environment `production` protection rules:** `protection_rules: []` (tanpa Required Reviewers -> push ke `develop` langsung memicu auto-deploy ke production tanpa approval gate).<br>- **Vitest full suite (`apps/web`):** `118/122` files (`1,055/1,060` passed), **4 file / 5 test gagal** — **100% terbukti `PRE-EXISTING`** pada upstream `78249ac` di worktree terisolasi (`BATCH-2-UPSTREAM-VITEST-BASELINE-VERIFICATION.md`).<br>- **Laravel Pint (full repo `app/`, `tests/`, `database/`):** `26` file pra-ada di luar Batch 2 gagal style check. |
| **UNVERIFIED** | - Kesamaan isi baris per baris `/home/j1nkisaragi/deploy/bin/{release,rollback}.sh` terhadap `deploy/kit/bin/` (keberadaan file `775` & suksesnya run `46264652630` terverifikasi).<br>- Health endpoint publik eksternal `https://smplab.fadrean.web.id/api/v1/health` (probe hanya dilakukan langsung ke origin `:3100`/`:8000`).<br>- Ketiadaan akun aktif non-`super_admin` dengan `school_id = null` pada database production (dilarang kueri DB production).<br>- Nilai internal `secrets.PG_CONCURRENCY_PASSWORD` & isi `/var/www/sistlabum/shared/*.env` (tidak dibaca; fungsionalitas tersirat dari run `46264652630`). |
| **NOT RUN** | - Sapuan penuh seluruh direktori `tests/Feature/` di luar 4 suite fokus Batch 2 (`275` tests) pada commit `289da4f`.<br>- `git push`, deployment, migrasi `000058` di production, dan restart service. |

---

## Langkah Persetujuan untuk Operator

Sebelum `git push origin develop`, operator perlu memutuskan secara eksplisit:
1. **Keputusan Gate Deployment:** Mengingat `environment: production` tidak memiliki Required Reviewers (`protection_rules: []`), tentukan apakah operator menyetujui **push sekaligus auto-deploy Batch 2 ke production**, atau ingin mengaktifkan Required Reviewers di GitHub UI terlebih dahulu sebelum push.
2. **Kebersihan Dokumen Gate:** Tentukan apakah pembaruan [BATCH-2-FINAL-RELEASE-GATE.md](file:///home/j1nkisaragi/projects/SMPLABUMFIXREV/docs/security/BATCH-2-FINAL-RELEASE-GATE.md) serta 3 dokumen laporan untracked di `docs/security/` akan di-commit terpisah atau dikeluarkan sebelum push.

Proses dihentikan sesuai batasan read-only dan menunggu persetujuan operator.
