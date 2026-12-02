# BATCH 2 — PUSH IMPACT ASSESSMENT (READ-ONLY)

**Tanggal Audit:** 2026-11-29  
**Repository:** `faruqadrean7/SMPLABUMFIXREV`  
**Target Branch:** `develop`  
**Commit Lokal Batch 2:** `dd7fbe41aba9325e5a0c21248b6584e45ca8b23b` (`dd7fbe4`)  
**Baseline Produksi Sebelum Batch 2:** `c31a2d895767b48e31a5f3cb2aecd5282b645466` (`c31a2d8`)  
**Mode Audit:** Read-Only (tanpa stage, commit, push, deploy, migrasi, restart service, atau perubahan file/database).

---

## Ringkasan Eksekutif & Verdict

### Verdict

**`PUSH WILL TRIGGER AUTOMATIC PRODUCTION DEPLOYMENT`**

> **Catatan Penting:** Workflow `.github/workflows/deploy.yml` langsung terpicu pada event `push` ke branch `develop`, menjalankan job `test` pada runner `self-hosted`, lalu secara langsung mendefinisikan job `deploy` dengan kondisi `if: github.ref == 'refs/heads/develop' || github.ref == 'refs/heads/main'` dan `environment: production`.  
> Apakah GitHub Environment `production` pada pengaturan web GitHub memiliki aturan **Required Reviewers** (manual approval) **tidak dapat diverifikasi secara lokal** karena binary `gh` CLI tidak terpasang (`gh: perintah tidak ditemukan`) dan sandbox tidak memiliki akses jaringan ke API GitHub. Oleh karena itu, secara definisi workflow di repository, push ke `origin/develop` **mengaktifkan jalur deployment otomatis ke production** begitu job `test` lulus, kecuali operator memastikan Required Reviewers aktif di GitHub Repository Settings -> Environments -> `production`.

---

## 1. Verifikasi Git State Lokal

Hasil pemeriksaan Git read-only di workspace `/home/j1nkisaragi/projects/SMPLABUMFIXREV`:

| Item | Nilai Terverifikasi | Status |
|---|---|---|
| Branch aktif | `develop` (`[origin/develop: di depan 1]`) | Sesuai |
| `HEAD` | `dd7fbe41aba9325e5a0c21248b6584e45ca8b23b` | Sesuai |
| `HEAD^` (parent commit) | `c31a2d895767b48e31a5f3cb2aecd5282b645466` | Sesuai |
| `origin/develop` (ref lokal) | `c31a2d895767b48e31a5f3cb2aecd5282b645466` | Sesuai |
| `main` / `origin/main` (ref lokal) | `7c2fd1bf77e9ec0425f2f7ea93e13f15e8758979` | Info |
| `origin/develop...HEAD` | `0` behind, `1` ahead (`dd7fbe4`) | Sesuai |
| Commit yang akan di-push | `dd7fbe4 security(api): harden batch 2 authorization and tenant isolation` | Hanya 1 commit Batch 2 |
| Working tree (`git status --porcelain=v1 -uall`) | Kosong (bersih) | Bersih |

### Temuan Tambahan Sinkronisasi Release vs Ref Lokal
Pemeriksaan direktori produksi lokal `/var/www/sistlabum` menunjukkan:
- `/var/www/sistlabum/current` saat ini menunjuk ke `/var/www/sistlabum/releases/20261129130908-78249ac` (timestamp `Nov 29 20:10`), bukan ke `20261129072802-c31a2d8` (`Nov 29 14:28`) yang kini tercatat di `/var/www/sistlabum/.previous`.
- Hash `78249ac` tidak ada di object database Git lokal (`git log --all` tidak memuat `78249ac`), dan karena audit ini bersifat read-only/offline tanpa `git fetch`, ref lokal `origin/develop` masih berada di `c31a2d8`.
- **Implikasi:** Sebelum operator menjalankan `git push origin develop`, wajib menjalankan `git fetch origin` terlebih dahulu untuk memastikan `origin/develop` di remote belum bergerak ke `78249ac` (yang akan menyebabkan push non-fast-forward ditolak atau menandakan ada commit/hotfix di remote yang belum masuk ke `HEAD` lokal).

---

## 2. Workflow Trigger Audit

Isi direktori `.github/workflows/` hanya terdiri dari dua berkas:
1. `.github/workflows/ci.yml`
2. `.github/workflows/deploy.yml`

### Matriks Trigger & Eksekusi

| Workflow | Event Trigger | Branch `develop` | Jenis Trigger Lain (`workflow_run`, `workflow_call`, `repository_dispatch`) | Runner | Efek ke Production |
|---|---|---|---|---|---|
| `CI` (`ci.yml`) | `push`, `pull_request`, `workflow_dispatch` | Terpicu oleh `push` (`feat/**`, `fix/**`, `chore/**`, `develop`, `main`) | Tidak ada | `ubuntu-latest` | **Tidak ada** (`permissions: contents: read`; hanya test backend + build frontend) |
| `Deploy` (`deploy.yml`) | `push`, `workflow_dispatch` | Terpicu oleh `push` (`[develop, main]`) | Tidak ada | `self-hosted` | **YA — menjalankan job `deploy` ke `/var/www/sistlabum` (`environment: production`)** |

### Rincian Jawaban 4 Pertanyaan Audit Workflow

1. **Apakah push hanya menjalankan CI?**  
   **Tidak.** Push ke `origin/develop` memicu **dua workflow sekaligus**: `CI` (`ci.yml`) di GitHub-hosted runner `ubuntu-latest` dan `Deploy` (`deploy.yml`) di runner `self-hosted`.
2. **Apakah push juga menjalankan deployment production secara otomatis?**  
   **Ya, secara definisi workflow.** Di `deploy.yml`:
   - `on.push.branches` mencakup `develop` dan `main` (`concurrency: group: deploy-${{ github.ref }}, cancel-in-progress: false`).
   - Job `test` harus lulus lebih dulu.
   - Job `deploy` memiliki `needs: test` dan `if: github.ref == 'refs/heads/develop' || github.ref == 'refs/heads/main'` pada `runs-on: self-hosted` dengan `environment: production`.
3. **Apakah deployment membutuhkan approval GitHub Environment?**  
   **Belum dapat dikonfirmasi secara lokal.** Job `deploy` memang menggunakan `environment: production`, sehingga GitHub akan menjeda eksekusi **hanya jika** aturan **Required Reviewers** dikonfigurasi pada GitHub Repository Settings -> Environments -> `production`. Karena `gh` CLI tidak tersedia di host (`gh: perintah tidak ditemukan`) dan mode read-only tidak mengakses GitHub API, status protection rule di GitHub UI tidak dapat diverifikasi di sesi ini. Selain itu, riwayat `/var/www/sistlabum/releases/` memperlihatkan 6 release sepanjang tanggal `2026-11-29` (`09:50`, `10:29`, `10:59`, `11:52`, `14:28`, `20:09`).
4. **Apakah ada job lain yang menjalankan operasi production?**  
   **Tidak ada** di luar `jobs.deploy` pada `deploy.yml`. Job `backend` dan `frontend` di `ci.yml` memakai PostgreSQL ephemeral container (`postgres:17`), sedangkan `jobs.test` di `deploy.yml` memakai database testing runner (`DB_PORT=5433`, `DB_DATABASE=sistlabum_testing`) dengan file `.env` lokal dari `.env.example` — bukan shared `/var/www/sistlabum/shared/api.env`.

---

## 3. Audit Keselamatan Deployment (`deploy.yml` + Deploy Kit)

### A. Migrasi `2026_11_29_000058_add_signature_token_to_guests_table.php`
- **Otomatis dijalankan:** **Ya.** Pada `deploy.yml`, job `deploy` menyinkronkan repo ke `$APP_ROOT/releases/$REL/` lalu memanggil `"$DEPLOY_KIT/release.sh" "$APP_NAME" "$REL" --skip-build`. Di dalam `deploy/kit/bin/release.sh`, hook `deploy/hooks/pre-activate.sh` dijalankan **sebelum** `swap_current`, dan baris 35 menjalankan:
  `php artisan migrate --force`
- **Keamanan migrasi `000058`:**
  - Berkas `apps/api/database/migrations/2026_11_29_000058_add_signature_token_to_guests_table.php` menambah dua kolom **nullable**: `signature_token_hash` (`string(64)->nullable()`) dan `signature_token_expires_at` (`timestamp->nullable()`).
  - Keduanya dilindungi guard idempoten `Schema::hasColumn('guests', ...)`, serta memiliki `down()` untuk drop column jika perlu rollback skema manual.
  - Tidak ada perubahan destruktif, tidak ada rewrite data massal, dan aman dijalankan saat release sebelumnya masih aktif melayani trafik sebelum symlink swap (`expand-first` / additive-nullable).
- **Catatan status live saat ini:** Di `/var/www/sistlabum/current/apps/api/database/migrations/`, migrasi terakhir yang terpasang baru sampai `2026_11_29_000057_create_tahfidz_records_table.php`; jadi `000058` memang belum pernah dijalankan di production dan akan dieksekusi pertama kali saat deploy Batch 2.

### B. Release Directory, Concurrency Lock & Atomic Symlink Swap
- **Release directory:** `deploy.yml` membuat `$APP_ROOT/releases/$REL/` dengan format `$(date -u +%Y%m%d%H%M%S)-${GITHUB_SHA::7}`.
- **Concurrency & Locking:**
  - `deploy.yml` menetapkan `concurrency: group: deploy-${{ github.ref }}, cancel-in-progress: false`.
  - `deploy/kit/lib/common.sh` menerapkan `lock_app` via `flock -w 300 9` pada `/var/www/sistlabum/.deploy.lock` (file terverifikasi ada).
- **Atomic Symlink Swap:**
  - `release.sh` memanggil `pre-activate.sh` (install composer `--no-dev`, migrasi DB, cache config/route/view, `npm ci`, `NODE_ENV=production npm run build`), menyimpan target `current` lama ke `/var/www/sistlabum/.previous`, melakukan atomic swap melalui `swap_current` (`ln -sfn` + `mv -Tf`), lalu menjalankan `post-activate.sh` (restart `sistlabum-web.service`, reload `sistlabum-fpm.service` untuk clear OPcache), dan menjaga maksimal 5 release (`KEEP_RELEASES=5`).
- **Catatan path runner (`DEPLOY_KIT`):** Di `deploy.yml`, `DEPLOY_KIT` diarahkan ke `/home/j1nkisaragi/deploy/bin`. Dari dalam sandbox workspace saat ini, path `/home/j1nkisaragi/deploy/bin` tidak dapat di-stat karena berada di luar cakupan direktori sandbox; hal ini tidak memblokir asesmen arsitektur berdasarkan `deploy/kit/` di repository, namun keberadaan skrip `/home/j1nkisaragi/deploy/bin/release.sh` dan `rollback.sh` pada host diasumsikan identik dengan `deploy/kit/bin/` di repo (mengacu pada keberhasilan deploy sebelumnya tanggal `2026-11-29 20:10`).

### C. Health Check & Mekanisme Rollback
- **Health Check dalam hook (`post-activate.sh`):** Setelah service di-restart/reload, hook melakukan polling hingga 30 percobaan (`sleep 2`) pada `127.0.0.1:3100/` dan `127.0.0.1:8000/api/v1/health`.
- **Health Check dalam workflow (`deploy.yml`):** Job `deploy` memverifikasi respons HTTP dari `127.0.0.1:3100/` dan mengecek JSON `"database":"ok"` dari `127.0.0.1:8000/api/v1/health`.
- **Rollback:**
  - `deploy.yml` memiliki step `Rollback on failure` dengan kondisi `if: failure()`, yang memanggil `"$DEPLOY_KIT/rollback.sh" "$APP_NAME" || true`.
  - `deploy/kit/bin/rollback.sh` mengembalikan symlink `current` ke path yang tercatat di `/var/www/sistlabum/.previous`.
  - **Batasan rollback:** Rollback mengembalikan symlink kode + reload service, **tidak** otomatis menjalankan `php artisan migrate:rollback`. Karena migrasi `000058` hanya menambah kolom nullable, release sebelumnya tetap kompatibel secara skema apabila terjadi rollback kode.

### D. Kesiapan Environment & Secrets
- **Shared production environment files (terverifikasi ada tanpa membaca isi rahasia):**
  - `/var/www/sistlabum/shared/api.env` (`640`, `j1nkisaragi:nogroup`, size `1728`)
  - `/var/www/sistlabum/shared/web.env` (`640`, `j1nkisaragi:nogroup`, size `235`)
  - `/var/www/sistlabum/shared/api-storage` (direktori terverifikasi ada)
- **GitHub Secrets & Runner Env yang dibutuhkan `deploy.yml`:**
  - `secrets.PG_CONCURRENCY_PASSWORD` (wajib agar gate concurrency PostgreSQL pada `jobs.test` di `deploy.yml` tidak gagal saat push).
  - Opsional dengan fallback default di workflow: `vars.PG_CONCURRENCY_HOST` (`127.0.0.1`), `vars.PG_CONCURRENCY_PORT` (`5433`), `vars.PG_CONCURRENCY_USERNAME` (`postgres`), serta database `sistlabum_testing` pada PostgreSQL port `5433` di runner `self-hosted`.
  - Catatan penting: pada `jobs.test`, jika `Integration`, `PostgreSqlConcurrencyTest`, atau `--testsuite=Concurrency` gagal (termasuk bila `PG_CONCURRENCY_PASSWORD` atau PostgreSQL `5433` bermasalah), job `deploy` otomatis **tidak berjalan**.

---

## 4. Rekomendasi Sebelum Eksekusi `git push origin develop`

1. **Verifikasi sinkronisasi remote terlebih dahulu:** Jalankan `git fetch origin` dan periksa mengapa `/var/www/sistlabum/current` saat ini menunjuk ke release `20261129130908-78249ac` sebelum mendorong `dd7fbe4` ke `origin/develop`.
2. **Periksa GitHub Environment `production` di UI GitHub:** Pastikan apakah Required Reviewers aktif. Jika belum aktif, pahami bahwa begitu `git push origin develop` dijalankan dan `jobs.test` lulus di runner `self-hosted`, `dd7fbe4` (termasuk migrasi `000058` dan seluruh hardening Batch 2) akan **langsung dideploy ke production**.
3. **Pastikan `secrets.PG_CONCURRENCY_PASSWORD` dan PostgreSQL testing (`127.0.0.1:5433` / `sistlabum_testing`) aktif** di runner `self-hosted` karena itu merupakan blocking gate pada `deploy.yml`.
