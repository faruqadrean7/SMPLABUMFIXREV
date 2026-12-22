# Deploy SISTLABUM

Deploy atomik ke VPS: kode baru masuk ke folder `releases/<id>`, diuji, baru dipindah lewat
symlink `current`. Tidak ada downtime, dan rollback cuma satu perintah.

```
/var/www/sistlabum/
├── releases/20261118-134122-e7832b1/     # tiap deploy = folder baru
│   ├── apps/api/                          # Laravel
│   ├── apps/web/                          # Next.js
│   └── deploy/hooks/                      # hook yang ikut versi kode
├── current -> releases/...                # symlink, ditukar atomik
├── shared/
│   ├── api.env                            # .env Laravel, tidak pernah ditimpa
│   ├── web.env                            # env Next.js
│   └── api-storage/                       # storage Laravel (upload, log, cache)
└── logs/                                  # log Apache
```

## Alur satu deploy (Batch 5A + 5B)

1. Push/PR ke `develop` memicu workflow **CI** (`.github/workflows/ci.yml`):
   backend required tests, PostgreSQL concurrency tests, `deploy/tests/test_deployment_safety.sh`,
   serta frontend `typecheck`, `lint`, dan `build`. PR ke `develop`/`main` juga menjalankan suite backend penuh.
2. Workflow **Deploy** (`.github/workflows/deploy.yml`) hanya berjalan setelah **CI** lulus pada
   commit SHA yang **identik** (`workflow_run` + job `ci_gate`, serta `concurrency.group: deploy-production`
   global agar dua run deploy tidak pernah paralel). Satu-satunya branch sumber deploy produksi adalah `develop`;
   `main` tidak pernah men-deploy.
3. Job **Test (Self-Hosted Parity & Debt Gate)** berjalan di `self-hosted` runner memakai DB
   terisolasi per `GITHUB_RUN_ID`, memeriksa gerbang wajib + transisi No-New-Failure Gate
   (`deploy/ci/check-test-debt.php` + `deploy/ci/backend-test-debt-manifest.json`), dan build frontend.
4. Job **Deploy**:
   - buat `releases/<UTC>-<sha7>`
   - `rsync` source ke folder itu (tanpa `node_modules`, `vendor`, `.env`, `storage`)
   - panggil `./deploy/kit/bin/release.sh sistlabum <id> --skip-build`
5. `release.sh` mencatat status aktivasi (`.deploy_state`) dengan `flock` (`.deploy.lock`), lalu
   menjalankan `deploy/hooks/pre-activate.sh` **di dalam release baru**:
   validasi & symlink `shared/{api.env,web.env,api-storage}`, `composer install`,
   **backup DB & shared state pra-migrasi** via `deploy/bin/sistlabum-backup.sh --pre-migrate`
   (wajib lolos validasi `pg_restore --list` sebelum migrasi), `migrate --force`, warm cache,
   `npm ci`, `next build`.
6. Kalau semua pra-aktivasi sukses → symlink `current` ditukar atomik (`mv -Tf`) dan `.deploy_state`
   menandai `activated=1`.
7. Hook `post-activate.sh`: restart `sistlabum-web.service`, reload `sistlabum-fpm.service`,
   **restart & verifikasi `sistlabum-queue.service`**, lalu health check web + API (`database=ok` & `redis=ok`).
8. Release lama dipangkas (simpan 5 terbaru + current + previous).
9. Kalau gagal **sebelum** aktivasi → `current` tidak disentuh dan `rollback.sh --if-activated`
   otomatis **skip** (tidak menurunkan rilis sehat `N-1` ke `N-2`). Kalau gagal **setelah**
   aktivasi → `rollback.sh --if-activated` mengembalikan `current` ke rilis sebelumnya yang tercatat
   di `.deploy_state`, me-restart stack termasuk `sistlabum-queue.service`, tanpa auto-restore DB.

## Setup pertama (sekali, butuh sudo)

```bash
sudo ./deploy/setup-vps.sh sistlabum.local api.sistlabum.local
```

Yang dilakukan:
- user `deploy` (grup `www-data`), skeleton `/var/www/sistlabum`
- `shared/api.env` & `shared/web.env` dari `.env.example` → **wajib diedit**
- kit deploy ke `/home/deploy/deploy`
- systemd *user unit* `sistlabum-web` + `loginctl enable-linger` (restart tanpa sudo)
- vhost Apache `sistlabum-web` (proxy ke :3101) dan `sistlabum-api` (PHP-FPM)

Setelah itu:

```bash
sudo -u deploy nano /var/www/sistlabum/shared/api.env
sudo -u deploy nano /var/www/sistlabum/shared/web.env
sudo install -d -o deploy -g deploy -m 700 /home/deploy/.ssh
sudo install -o deploy -g deploy -m 600 deploy_key.pub /home/deploy/.ssh/authorized_keys
```

## Secrets GitHub

Settings → Secrets and variables → Actions:

- `DEPLOY_HOST` — IP atau domain VPS
- `DEPLOY_USER` — `deploy`
- `DEPLOY_SSH_KEY` — private key ed25519 khusus deploy

Variables (opsional): `NEXT_PUBLIC_API_BASE_URL`, `ADMIN_LOGIN_PATH`.

## Operasional

```bash
~/deploy/bin/rollback.sh sistlabum --list   # daftar release, tanda * = aktif
~/deploy/bin/rollback.sh sistlabum          # balik ke release sebelumnya
systemctl --user status sistlabum-web       # status web
journalctl --user -u sistlabum-web -n 50    # log web
tail -50 /var/www/sistlabum/logs/api-error.log
```

## Menyesuaikan

Semua langkah build ada di hook, bukan di workflow — jadi bisa kamu ubah tanpa menyentuh CI:

- `deploy/hooks/pre-activate.sh` — composer, migrate, cache, npm, next build
- `deploy/hooks/post-activate.sh` — restart service, health check

Hook apa pun yang `exit 1` akan membatalkan swap. Jadi kalau butuh langkah tambahan
(misal `php artisan queue:restart`, atau seeding), taruh di situ.

Menambah app lain: salin `deploy/apache/*.conf`, tambah unit systemd, lalu panggil
`release.sh <app> <id>` dengan `DEPLOY_ROOT` berbeda.

## Seeding paket CBT (manual, bukan bagian deploy)

Paket soal tidak lagi didekripsi di CI — passphrase-nya tidak boleh ada di repo.
Jalankan sekali di server, ketik passphrase secara interaktif:

```bash
cd /var/www/sistlabum/current/apps/api
openssl enc -d -aes-256-cbc -pbkdf2 -md sha256 -iter 100000 \
  -in deploy/cbt/mtk-pas-9-genap-2526.json.enc \
  -out storage/app/import/mtk-pas-9-genap-2526.json
php artisan cbt:import-package storage/app/import/mtk-pas-9-genap-2526.json
php artisan cbt:attach-mtk-figures
rm -f storage/app/import/mtk-pas-9-genap-2526.json
```

## Yang sudah ditingkatkan (Batch 5A/5B) & pekerjaan lanjutan

- [x] Pre-migrate DB + shared storage backup (`sistlabum-backup.sh --pre-migrate` via `pre-activate.sh`)
- [x] Queue worker lifecycle (`sistlabum-queue.service` + `artisan queue:restart` + verifikasi `is-active` di `post-activate.sh`)
- [x] Health check API & web (`/api/v1/health` memeriksa `"database":"ok"` dan `"redis":"ok"`)
- [x] Activation-aware rollback (`rollback.sh --if-activated --target <rel>`) & CI test-debt gate
- [ ] Passphrase CBT masih ada di git history — perlu rotasi + `git filter-repo`
- [ ] `19_KREDENSIAL_AKUN_TESTING.md` masih publik — pindahkan atau hapus
