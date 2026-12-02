# SISTLABUM BATCH 5 — PRODUCTION DEPLOYMENT GOVERNANCE AUDIT

**Tanggal Audit:** 2026-11-30 (10:56–11:15 WIB / 03:56–04:15 UTC)  
**Repository:** `faruqadrean7/SMPLABUMFIXREV`  
**Branch Aktif:** `develop`  
**Local HEAD (Batch 4):** `8c835fc2375f1bfa218517f2c4d84570a9df3773` *(belum di-push)*  
**Remote `origin/develop` (Batch 3 Baseline):** `f30b9773850c317f440bd120a4e0599da51fd5e8`  
**Mode Audit:** Strictly Read-Only (tanpa mutasi kode, konfigurasi GitHub, workflow, deployment, maupun database produksi)

---

## 1. Executive Summary & Final Verdict

### Final Verdict: **`NOT READY — DEPLOYMENT GOVERNANCE RISK`**

Audit terhadap GitHub Environment `production`, workflow CI/CD (`.github/workflows/ci.yml`, `.github/workflows/deploy.yml`), serta skrip dan layanan deployment produksi di host membuktikan adanya **risiko tata kelola dan keselamatan rilis tingkat tinggi (Critical/High)**:

1. **Tidak Ada Gerbang Persetujuan & Isolasi Cabang untuk Produksi:** Environment `production` di GitHub memiliki `protection_rules: []` (0 *required reviewers*), `deployment_branch_policy: null` (cabang/tag mana pun boleh men-deploy), `can_admins_bypass: true`, serta **0 branch protection / ruleset** pada `develop` maupun `main`. Setiap push langsung ke `develop` (termasuk oleh kolaborator non-owner) otomatis memicu deployment produksi tanpa PR review maupun persetujuan manual.
2. **Deployment Berjalan Terpisah dari Workflow `CI` dan Melemahkan Gerbang Uji:** `deploy.yml` berjalan paralel dengan `ci.yml` tanpa ketergantungan pada kelulusan `CI`, menjalankan subset uji wajib yang lebih sempit daripada `ci.yml`, dan membungkus full backend suite (`php artisan test`) dengan `continue-on-error: true`.
3. **Risiko Concurrency Lintas Ref pada Runner & DB Bersama:** `deploy.yml` menggunakan `concurrency.group: deploy-${{ github.ref }}`. Push bersamaan ke `develop` dan `main` berjalan paralel pada `self-hosted` runner yang sama dan berebut database uji `sistlabum_testing` pada instance PostgreSQL produksi (`127.0.0.1:5433`).
4. **Bug Keselamatan Rollback & Stale Queue Worker saat Aktivasi:**
   - Jika `pre-activate.sh` gagal (sebelum symlink `current` berpindah), step `Rollback bila gagal` (`if: failure()`) pada `deploy.yml` tetap memanggil `rollback.sh`, yang membaca `.previous` (`N-2`) dan **menurunkan paksa rilis sehat `N-1` menjadi `N-2`**.
   - `php artisan migrate --force` dijalankan pada `pre-activate.sh` tanpa backup DB pra-migrasi dan tanpa mekanisme rollback skema bila aktivasi atau health check gagal.
   - `post-activate.sh` me-reload `sistlabum-fpm.service` dan me-restart `sistlabum-web.service`, tetapi **tidak me-restart `sistlabum-queue.service`**, sehingga worker antrean tetap mengeksekusi bytecode rilis lama hingga 1 jam (`--max-time=3600`).
   - Skrip backup harian (`sistlabum-backup.sh`) masih menunjuk working copy lama `/home/j1nkisaragi/projects/SMPLABUMFIXREV/apps/api` untuk `storage` dan `.env`, bukan `/var/www/sistlabum/shared`.

---

## 2. Scope & Metode Audit

### Ruang Lingkup
- **A1 — GitHub Environment & Branch Protection:** Repository `faruqadrean7/SMPLABUMFIXREV`, environment `production`, branch `develop` dan `main`, rulesets, serta riwayat deployment/workflow runs.
- **A2 — GitHub Actions Workflows:** `.github/workflows/ci.yml` dan `.github/workflows/deploy.yml`.
- **A3 — Production Deployment Safety:** `deploy/kit/bin/{release,rollback}.sh`, `deploy/kit/lib/common.sh`, `deploy/hooks/{pre,post}-activate.sh`, `deploy/{OPERATIONS,README}.md`, salinan host `/home/j1nkisaragi/deploy/*`, struktur `/var/www/sistlabum`, systemd user units `sistlabum-*.service`, `/home/j1nkisaragi/.local/bin/sistlabum-{backup,watchdog}.sh`, serta konfigurasi path Caddy & PHP-FPM.
- **A4 — Governance Proposal:** Rekomendasi konfigurasi 8 area tata kelola tanpa menerapkan perubahan.

### Metode Audit
1. Inspeksi langsung berkas workflow, skrip deploy, hook, unit systemd, skrip operasional, serta verifikasi hash SHA-256 antara `deploy/kit/*` di repo dan `/home/j1nkisaragi/deploy/*` di host.
2. Kueri read-only ke GitHub REST API (`https://api.github.com/repos/faruqadrean7/SMPLABUMFIXREV/...`) pada `2026-11-30T03:59:27Z` (`10:59:27+07:00`) karena `gh` CLI tidak terpasang di host.
3. Pencatatan eksplisit seluruh endpoint GitHub yang mengembalikan `HTTP 401 Requires authentication` sebagai keterbatasan tanpa asumsi/tebakan.

---

## 3. Bukti Empiris

### 3.1 Bukti A1 — GitHub REST API (`2026-11-30T03:59:27Z`)

| Endpoint | HTTP | Hasil Teramati |
|---|---:|---|
| `/repos/faruqadrean7/SMPLABUMFIXREV` | `200` | `private: false`, `visibility: "public"`, `default_branch: "develop"` |
| `/repos/.../branches/develop` | `200` | `protected: false`, `protection.enabled: false`, `required_status_checks.enforcement_level: "off"`, `sha: f30b9773850c317f440bd120a4e0599da51fd5e8` |
| `/repos/.../branches/main` | `200` | `protected: false`, `protection.enabled: false`, `required_status_checks.enforcement_level: "off"`, `sha: 7c2fd1bf77e9ec0425f2f7ea93e13f15e8758979` |
| `/repos/.../rulesets` | `200` | `[]` (0 rulesets) |
| `/repos/.../environments/production` | `200` | `id: 27884126712`, `can_admins_bypass: true`, `protection_rules: []`, `deployment_branch_policy: null` |
| `/repos/.../deployments?environment=production&per_page=5` | `200` | Deployments ke `production` pada `ref: develop` dipicu oleh `faruqadrean7` (`f30b977`, `c31a2d8`, `f00cec0`, `e83ac3b`) dan `rikk-se` (`78249ac`) |
| `/repos/.../actions/runs?per_page=8` | `200` | `CI` dan `Deploy` dipicu paralel pada event `push` ke `develop` (contoh `2026-11-29T17:57:48Z` run `46292497306` & `46292497325` untuk `f30b977`) |
| `/branches/{develop,main}/protection`, `/actions/{secrets,variables}`, `/environments/production/{secrets,variables}`, `/collaborators` | `401` | `Requires authentication` — tidak dapat diverifikasi tanpa token terautentikasi |

### 3.2 Bukti A2 & A3 — Keselarasan Host & Runtime

- **Integritas Deploy Kit Host vs Repo (`sha256sum` identik):**
  - `release.sh`: `43ebbf6557a937d268012f38f386601b1f61fb62e94fd99687207b0d32dab28b`
  - `rollback.sh`: `6270777ec63b7d8d62efc4f962ed7fa890bbd11bb007fb98e9a9b50766b7b0b1`
  - `common.sh`: `6cab390416268a0f637afd8ad8f6709fbc80015f871e5e880214faed8a00a083`
- **Layout Release Aktif (`/var/www/sistlabum`):**
  - `current` → `/var/www/sistlabum/releases/20261129181206-f30b977`
  - `.previous` → `/var/www/sistlabum/releases/20261129130908-78249ac`
  - `current/apps/api/.env` → `/var/www/sistlabum/shared/api.env`
  - `current/apps/api/storage` → `/var/www/sistlabum/shared/api-storage`
- **Service Runtime (`systemctl --user`):**
  - `sistlabum-caddy.service`, `sistlabum-fpm.service`, `sistlabum-pg.service`, `sistlabum-queue.service`, `sistlabum-web.service` berstatus `loaded / active (running)`.
  - `sistlabum-backup.timer`, `sistlabum-scheduler.timer`, `sistlabum-watchdog.timer` berstatus `loaded / active (waiting)`.
  - Caddy `root` dan unit `sistlabum-web`, `sistlabum-queue`, `sistlabum-scheduler` sudah menunjuk `/var/www/sistlabum/current` (meskipun `deploy/OPERATIONS.md:101` masih tertulis memakai working copy).
  - `/home/j1nkisaragi/.local/bin/sistlabum-backup.sh:8` masih menetapkan `APP=/home/j1nkisaragi/projects/SMPLABUMFIXREV/apps/api`.

### 3.3 Bukti Bagian C — Git Integrity Saat Audit

| Item | Nilai Teramati |
|---|---|
| `git branch --show-current` | `develop` |
| `git rev-parse HEAD` | `8c835fc2375f1bfa218517f2c4d84570a9df3773` |
| `git rev-parse origin/develop` | `f30b9773850c317f440bd120a4e0599da51fd5e8` |
| `git log -5 --oneline` | `8c835fc` (Batch 4 C), `3c6f0c6` (Batch 4 B), `144c3e2` (Batch 4 A), `f30b977` (`origin/develop`), `289da4f` (Batch 2) |
| `git diff --cached --stat` | *(kosong)* |
| `git diff --stat` | `docs/security/BATCH-2-FINAL-RELEASE-GATE.md` *(1 file pre-existing Batch 2/3, tidak diubah)* |
| Untracked Batch 1–4 docs | Seluruh 7 dokumen laporan untracked Batch 2–4 tetap utuh |

---

## 4. Findings, Severity, Root Cause & Risiko

| ID | Severity | Area | Temuan & Bukti | Root Cause | Risiko |
|---|---|---|---|---|---|
| **GOV-01** | **CRITICAL** | A1 Environment & Branch | `production` memiliki `protection_rules: []`, `deployment_branch_policy: null`, `can_admins_bypass: true`; `develop` dan `main` `protected: false`, `rulesets: []`. | Environment dan proteksi branch belum dikonfigurasi pasca bootstrap; `AGENTS.md §7` & `docs/ALUR_GIT_KOLABORATOR.md` masih mengizinkan push langsung ke `develop`. | Siapa pun dengan akses tulis ke repo (termasuk akun kolaborator atau kompromi 1 kredensial dev) dapat mem-push kode atau memodifikasi `deploy.yml` langsung ke `develop`/`main` dan mengeksekusi kode di `self-hosted` runner VPS produksi tanpa review atau approval. |
| **GOV-02** | **HIGH** | A2 Workflow Dependency | `deploy.yml` langsung men-deploy di `push: [develop, main]` tanpa menunggu `ci.yml` (`CI`). Gerbang `deploy.yml:53-56` tidak menjalankan `RoleEnsureSystemRoleTest`, `GradeRecorderTransactionTest`, dan `QueueAfterCommitTest` yang ada di `ci.yml:96-102`. | Pemisahan `ci.yml` (hosted) dan `deploy.yml` (self-hosted) tanpa gate `workflow_run`/status check PR dan ketidakseragaman daftar test wajib. | Perubahan bisa lolos ke produksi meski job `CI` merah pada uji transaksi/queue/role. |
| **GOV-03** | **HIGH** | A3 Rollback Bug | Pada `release.sh:46-52`, `pre-activate` dijalankan sebelum `.previous` diperbarui dan `current` ditukar. Namun `deploy.yml:189-192` memanggil `rollback.sh` pada `if: failure()` apapun, sehingga kegagalan `pre-activate` membuat `rollback.sh` menukar `current` (`N-1`) mundur ke `.previous` (`N-2`). | `deploy.yml` tidak membedakan kegagalan pra-aktivasi (sebelum symlink swap) vs pasca-aktivasi, dan `rollback.sh` memakai `|| true` yang menelan error rollback. | Kegagalan build/migrasi pada rilis baru (`N`) justru men-downgrade aplikasi produksi yang sehat (`N-1`) ke versi lebih tua (`N-2`) dan berpotensi memicu ketidaksesuaian skema DB. |
| **GOV-04** | **HIGH** | A3 Queue Worker Stale | `sistlabum-queue.service` berjalan terus dengan `--max-time=3600` pada `WorkingDirectory=/var/www/sistlabum/current/apps/api`. `post-activate.sh` me-restart `sistlabum-web` dan me-reload `sistlabum-fpm`, tetapi tidak pernah memanggil `sistlabum-queue` restart atau `php artisan queue:restart`. | `post-activate.sh` belum menyertakan manajemen siklus hidup worker queue (`sistlabum-queue.service`). | Worker antrean tetap memakai kode rilis lama di memori hingga 60 menit pasca-deploy saat membaca/menulis DB yang sudah dimigrasi, berisiko korupsi payload job atau error serialisasi model. |
| **GOV-05** | **HIGH** | A3 Migrasi & Backup | `pre-activate.sh:35` menjalankan `php artisan migrate --force` tanpa backup DB pra-migrasi, sementara `rollback.sh` tidak me-rollback migrasi DB. Selain itu, `sistlabum-backup.sh:8` masih mem-backup `storage` dan `.env` dari working copy repo lama, bukan `/var/www/sistlabum/shared`. | Script backup harian belum diperbarui setelah migrasi runtime ke `/var/www/sistlabum/current` (`switch-runtime.sh`), dan belum ada snapshot DB pre-migrate hook. | Jika migrasi merusak atau tidak backward-compatible lalu terjadi rollback kode, produksi berada dalam kondisi setengah aktif/inkonsisten antara kode `N-1` dan skema `N`. |
| **GOV-06** | **MEDIUM** | A2 Concurrency | `deploy.yml:8-10` memakai `group: deploy-${{ github.ref }}`. Push ke `develop` dan `main` (atau `workflow_dispatch` antar ref) tidak saling memblokir. | Key concurrency mengikutkan `github.ref` alih-alih mengunci global `deploy-production` pada target runner/environment tunggal. | Dua job `test` berjalan paralel di `self-hosted` runner dan merusak state DB uji `sistlabum_testing` satu sama lain (karena keduanya memakai `sistlabum_testing` tetap, berbeda dengan DB concurrency yang dinamis). |
| **GOV-07** | **MEDIUM** | A2 Supply Chain & Token | Seluruh workflow menggunakan floating major tag (`actions/checkout@v4`, `@v7`, `actions/cache@v6`, `actions/setup-node@v7`, `shivammathur/setup-php@v2`), dan `deploy.yml` tidak mendeklarasikan blok `permissions:` (mewarisi izin default repo). | Kebiasaan penulisan workflow standar tanpa SHA pinning dan explicit least-privilege `GITHUB_TOKEN`. | Risiko supply-chain compromise jika tag versi pihak ketiga dibajak, serta token `GITHUB_TOKEN` berpotensi memiliki izin tulis berlebih selama run di `self-hosted` runner. |
| **GOV-08** | **MEDIUM** | A2 Test Gate Debt | `deploy.yml:115-125` menjalankan `php artisan test` penuh dengan `continue-on-error: true` (komentar menyebut "26 test merah", aktual saat ini 30 item non-passing). | Utang test pra-existing belum dibersihkan sehingga full suite diturunkan statusnya menjadi informasional. | Regresi nyata di luar daftar uji wajib di baris 53–56 tidak memblokir deployment ke produksi. |
| **GOV-09** | **LOW** | A3 Health Check & Doc Drift | `post-activate.sh:42` hanya mengecek HTTP 200 (tidak mengecek `"database":"ok"`/`"redis":"ok"` seperti `deploy.yml:186` atau status Redis); `sistlabum-web` restart memicu jeda singkat; `deploy/OPERATIONS.md:101` dan `deploy/README.md:64-68` belum sinkron dengan kondisi aktual self-hosted runner. | Dokumentasi dan script health check belum diselaraskan pasca transisi dari SSH deploy ke self-hosted runner. | Visibilitas kegagalan Redis saat aktivasi kurang tegas, dan operator baru dapat salah memahami alur runtime aktual. |

---

## 5. Governance Proposal (A4 — Tanpa Eksekusi)

### Ringkasan 8 Area Konfigurasi

| # | Area | Konfigurasi yang Diperlukan | Tempat Konfigurasi | Risiko yang Dikurangi | Dampak Workflow Developer | Lockout & Recovery Plan |
|---|---|---|---|---|---|---|
| **1** | **Required Reviewers** | Aktifkan *Required reviewers* minimal 1–2 maintainer/owner pada GitHub Environment `production`; matikan *Allow administrators to bypass configured protection rules* (`can_admins_bypass: false`) dan nonaktifkan *Prevent self-review*. | GitHub UI / REST API (`PUT /repos/{owner}/{repo}/environments/production`) | Menghilangkan auto-deploy tanpa persetujuan manusia; mencegah push tunggal langsung mengeksekusi deploy produksi (`GOV-01`). | Setelah push/merge ke `main`/`develop`, deploy berhenti di status *Waiting for approval* hingga reviewer menekan *Approve and deploy* di tab Actions. | **Lockout:** Bila reviewer tunggal tidak tersedia. **Recovery:** Tetapkan minimal 2 reviewer (mis. owner + lead engineer cadangan) atau tim beranggotakan >=2 orang; dalam keadaan darurat, admin repo dapat mengaktifkan sementara reviewer cadangan via GitHub UI dengan audit log organisasi/akun. |
| **2** | **Deployment Branch Policy** | Ubah `deployment_branch_policy` dari *All branches* menjadi *Selected branches and tags*: izinkan hanya `main` (atau `main` + tag `v*.*.*`), cabut hak deploy dari `develop` setelah branch `main` menjadi jalur rilis produksi (atau batasi sementara hanya `main` dan hapus `develop` dari trigger produksi). | GitHub UI (`Settings → Environments → production → Deployment branches and tags`) / REST API + `.github/workflows/deploy.yml` | Mencegah branch fitur (`feat/*`), eksperimen, atau integrasi harian (`develop`) langsung men-deploy ke `production` (`GOV-01`). | Developer bebas iterasi di `develop` (mendapat feedback `CI` penuh); rilis produksi dipromosikan via PR `develop -> main`. | **Lockout:** Jika tag/branch rilis baru tidak cocok pola. **Recovery:** Gunakan pola branch stabil `main` dan pola tag semver `v*`; admin repo dapat memperbarui policy via UI/API. |
| **3** | **Branch Protection / Ruleset** | Terapkan GitHub Repository Ruleset pada `develop` dan `main`: *Restrict deletions*, *Block force pushes*, *Require a pull request before merging*, *Require status checks to pass*, dan *Require linear history* (opsional). Pastikan *Do not allow bypassing* aktif (atau dibatasi ketat untuk emergency role). | GitHub UI (`Settings → Rules → Rulesets`) / REST API (`POST /repos/{owner}/{repo}/rulesets`) | Mencegah force-push, penghapusan branch, dan bypass review/CI pada `develop` & `main`, khususnya modifikasi diam-diam atas `.github/workflows/deploy.yml` (`GOV-01`). | Tidak boleh `git push origin develop` langsung; semua perubahan wajib lewat branch fitur (`feat/*`, `fix/*`) dan PR. Perlu pembaruan `AGENTS.md §7` dan `docs/ALUR_GIT_KOLABORATOR.md`. | **Lockout:** Jika PR tidak bisa merge karena status check terblokir atau reviewer tidak ada. **Recovery:** Tetapkan minimal 2 reviewer berkemampuan approve; gunakan *Bypass list* khusus akun owner yang diaudit hanya untuk insiden P0, disertai mekanisme post-incident PR. |
| **4** | **PR Approval Requirements** | Pada PR menuju `develop`: minimal **1** approval (*Dismiss stale pull request approvals when new commits are pushed*, *Require conversation resolution*). Pada PR menuju `main`: minimal **1–2** approval + wajib *CODEOWNERS* review untuk perubahan di `.github/workflows/**`, `deploy/**`, dan `apps/api/database/migrations/**`. | GitHub Ruleset UI/API + berkas `.github/CODEOWNERS` di repo | Memastikan perubahan workflow CI/CD, skrip deploy, dan migrasi DB tidak pernah lolos oleh satu orang saja. | Menambah siklus review singkat sebelum merge; commit baru pasca-review memerlukan re-approval. | **Lockout:** Jika satu-satunya CODEOWNER berhalangan. **Recovery:** Masukkan >=2 owner/maintainer di baris `.github/CODEOWNERS` (mis. `@faruqadrean7 @lead-backup`), dan hindari menyandarkan approval pada akun tunggal. |
| **5** | **Required CI Checks** | Wajibkan status check `Backend (PostgreSQL & Concurrency)` dan `Frontend (Typecheck, Lint & Build)` dari `ci.yml` pada Ruleset `develop` dan `main`. Setelah utang Batch 6 selesai, tambahkan full backend suite (`--testsuite=Unit,Feature`) dan Vitest (`npm test -- --run`) ke `ci.yml` serta hilangkan `continue-on-error: true` di `deploy.yml`. | GitHub Ruleset UI/API (`required_status_checks`) + `.github/workflows/{ci,deploy}.yml` | Menjamin kode yang tidak lolos uji transaksi, concurrency PostgreSQL, keamanan Batch 1–4, atau build Next.js tidak bisa di-merge maupun di-deploy (`GOV-02`, `GOV-08`). | PR harus menunggu job `CI` (~1–2 menit di `ubuntu-latest`) hijau sebelum tombol *Merge* aktif. | **Lockout:** Jika GitHub-hosted runner mengalami gangguan atau check menggantung/gagal false-positive. **Recovery:** Re-run failed jobs; untuk insiden produksi kritis, gunakan prosedur emergency rollback (lihat poin 7) atau bypass ruleset oleh owner yang tercatat. |
| **6** | **Deployment Concurrency** | Ubah `deploy.yml` menjadi `concurrency: { group: deploy-production, cancel-in-progress: false }` (global per environment, bukan per `github.ref`). Pada job `test` di `self-hosted`, isolasi DB uji per `GITHUB_RUN_ID` seperti DB concurrency (`sistlabum_test_${RUN_ID}_${ATTEMPT}`), dan pin seluruh Actions ke SHA commit penuh 40-hex serta deklarasikan `permissions: contents: read` (atau minimal yang dibutuhkan). | `.github/workflows/deploy.yml` & `.github/workflows/ci.yml` | Menghilangkan balapan deployment dan tabrakan `sistlabum_testing` DB antar push `develop` dan `main`; menutup risiko supply-chain tag mutable (`GOV-06`, `GOV-07`). | Push beruntun akan antre rapi (*pending* -> *queued*) hingga deploy aktif selesai tanpa dibatalkan di tengah jalan. | **Lockout:** Job deploy menggantung lebih lama dari timeout. **Recovery:** Tetapkan `timeout-minutes: 20` pada job `test` dan `10` pada job `deploy` agar antrean tidak macet permanen; cancel manual run yang stuck dari GitHub UI. |
| **7** | **Emergency Rollback Authorization** | Buat jalur rollback darurat terpisah (mis. workflow `rollback.yml` via `workflow_dispatch` berinput `target_release` dengan `environment: production` dan pengecekan `rollback.sh --list` atau akses SSH langsung operator terotorisasi), serta perbaiki `deploy.yml` agar rollback otomatis hanya dijalankan jika `swap_current` sudah benar-benar terjadi. Pertahankan backup pre-migrate `pg_dump` otomatis di `pre-activate.sh` sebelum `migrate --force`. | `.github/workflows/deploy.yml`, workflow baru `.github/workflows/rollback.yml`, `deploy/kit/bin/release.sh`, `deploy/hooks/pre-activate.sh`, GitHub Environment `production` | Memungkinkan pemulihan cepat (<2 menit) saat insiden produksi tanpa menimpa rilis sehat `N-1` ke `N-2` (`GOV-03`, `GOV-05`). | Operator/admin dapat mengeksekusi rollback terkendali secara lokal di VPS (`~/deploy/bin/rollback.sh sistlabum`) atau lewat workflow ber-audit. | **Lockout:** Jika GitHub Actions atau runner self-hosted tidak responsif saat insiden. **Recovery:** Akses SSH/console langsung oleh user `j1nkisaragi` di VPS menggunakan `~/deploy/bin/rollback.sh sistlabum` dan `pg_restore` dari snapshot pra-migrasi; jalankan `sistlabum-queue` restart manual setelah rollback. |
| **8** | **Pemisahan Hak (Developer / Reviewer / Admin)** | Terapkan pemisahan peran tegas: **Developer** (`Write` pada repo — hanya buat branch & PR, tidak push ke `develop`/`main`, tidak punya akses SSH/shell ke VPS runner produksi); **Reviewer / Release Approver** (tim reviewer pada Environment `production` & PR reviewer); **Administrator / Infra** (`Admin` repo + operator VPS, dipisah dari aktivitas coding harian bila memungkinkan). | GitHub Repository Access (`Settings → Collaborators and teams`) + Environment `production` reviewers + SSH/VPS user policy | Mencegah satu akun developer sekaligus menulis kode, menyetujui PR, menyetujui deploy produksi, dan mengendalikan runner produksi (`GOV-01`). | Kolaborator (mis. `rikk-se` / `faruqadrean7`) bekerja melalui PR; tidak ada lagi akses langsung ke `develop`/`main` maupun `self-hosted` deploy tanpa gate kedua. | **Lockout:** Repo personal saat ini hanya memiliki 1 owner (`faruqadrean7`). **Recovery:** Bila hanya ada 1 akun owner dan 1 kolaborator, berikan kolaborator hak `Write` + reviewer PR non-admin, dan gunakan akun owner + 1 reviewer cadangan tepercaya pada Environment `production`; dokumentasikan prosedur *break-glass* akun owner di brankas kredensial tim. |

---

## 6. Remediation Plan Bertahap (Safety & Governance)

Tahap implementasi (menunggu persetujuan operator) disarankan dalam urutan berikut agar tidak memicu lockout:

1. **Fase 1 — Safety Fix Skrip & Layanan VPS (Zero Lockout Risk):**
   - Perbaiki bug rollback pra-aktivasi di `release.sh` / `deploy.yml` (jalankan rollback hanya bila flag penanda bahwa `swap_current` telah dieksekusi bernilai true; hapus `|| true` atau tangani eksplisit).
   - Tambahkan restart `sistlabum-queue.service` (atau `php artisan queue:restart` + `systemctl --user restart sistlabum-queue.service`) di `deploy/hooks/post-activate.sh`.
   - Perbaiki `APP=/var/www/sistlabum/current/apps/api` (dan `shared/api.env`, `shared/api-storage`) di `/home/j1nkisaragi/.local/bin/sistlabum-backup.sh` serta tambahkan pre-migration `pg_dump` otomatis sebelum `php artisan migrate --force` di `pre-activate.sh`.
   - Perkuat health check di `post-activate.sh` untuk memverifikasi JSON `"database":"ok"` dan `"redis":"ok"`.
2. **Fase 2 — Hardening Workflow CI/CD (`.github/workflows/`):**
   - Ubah `deploy.yml` concurrency menjadi `deploy-production` + `timeout-minutes` + `permissions: contents: read`.
   - Pin seluruh GitHub Actions (`actions/checkout`, `actions/cache`, `actions/setup-node`, `shivammathur/setup-php`) ke commit SHA 40-karakter penuh.
   - Samakan seluruh test wajib `ci.yml` ke dalam `deploy.yml` (atau konsolidasikan pemicu agar deploy hanya berjalan jika seluruh check wajib lulus) dan isolasi DB test per `GITHUB_RUN_ID`.
   - Setelah Batch 6 selesai, hapus `continue-on-error: true` pada `Backend — full suite`.
3. **Fase 3 — Aktivasi Tata Kelola GitHub & Dokumentasi:**
   - Tambahkan `.github/CODEOWNERS`.
   - Konfigurasikan Environment `production` (`Required reviewers`, `deployment_branch_policy`, `can_admins_bypass: false`).
   - Aktifkan Ruleset untuk `develop` dan `main` (PR, status checks wajib, blokir direct push & force push).
   - Perbarui `AGENTS.md §7`, `docs/ALUR_GIT_KOLABORATOR.md`, `deploy/OPERATIONS.md`, dan `deploy/README.md` agar konsisten dengan alur PR.

---

## 7. Hal yang Belum Dapat Diverifikasi

1. **Daftar Secrets & Variables Repository/Environment (`HTTP 401 Requires authentication`):** Nama dan cakupan `secrets` dan `variables` di level repository maupun environment `production` (termasuk apakah `DEPLOY_HOST`/`DEPLOY_USER`/`DEPLOY_SSH_KEY` masih tersimpan atau hanya `PG_CONCURRENCY_*` yang aktif).
2. **Daftar Collaborator & Peran Aktual (`HTTP 401 Requires authentication`):** Daftar lengkap akun dengan izin `Admin`, `Maintain`, `Write` di GitHub (dari riwayat deploy publik hanya terkonfirmasi 2 aktor: `faruqadrean7` dan `rikk-se`).
3. **Branch Protection Legacy Detail (`HTTP 401`):** Meski `/branches/{develop,main}` memastikan `protected: false` dan `protection.enabled: false`, rincian konfigurasi admin internal tidak dapat dibaca tanpa token autentikasi.
4. **Konfigurasi Runner Self-Hosted & Cloudflare Zero Trust Dashboard:** Jumlah runner self-hosted terdaftar, label runner, serta kebijakan Cloudflare Access pada `smplab.fadrean.web.id` (catatan di `deploy/OPERATIONS.md:109` menyebut Cloudflare Access belum aktif).

---

## 8. Acceptance Criteria Tahap Implementasi (Batch 5)

Implementasi tata kelola Batch 5 dinyatakan **SELESAI** apabila seluruh kriteria berikut terverifikasi:
1. `GET /repos/faruqadrean7/SMPLABUMFIXREV/environments/production` menunjukkan `protection_rules` memuat minimal 1 reviewer/rule, `deployment_branch_policy` membatasi cabang/tag rilis resmi, dan `can_admins_bypass: false`.
2. `develop` dan `main` dilindungi Ruleset aktif yang memblokir push langsung dan force-push serta mewajibkan PR + status check `CI` hijau sebelum merge.
3. Simulasi kegagalan `pre-activate.sh` (uji non-produksi) tidak men-downgrade rilis `N-1` ke `N-2`.
4. `post-activate.sh` me-restart `sistlabum-queue.service` setelah swap symlink dan memverifikasi `"database":"ok"` serta `"redis":"ok"`.
5. Backup harian & snapshot pra-migrasi terbukti mem-backup `/var/www/sistlabum/shared/api-storage`, `shared/api.env`, dan database `sistlabum_db`.
6. Seluruh GitHub Actions pada `.github/workflows/*.yml` ter-pin ke commit SHA 40-hex dan `deploy.yml` memiliki concurrency tunggal `deploy-production` serta `permissions` minimal.
