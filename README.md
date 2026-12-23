# SISTLABUM — Portal Sekolah Satu Pintu

Portal sekolah SMP Laboratorium UM: website publik + PPDB, portal admin/guru/siswa/orang tua,
API Laravel, dan aplikasi mobile. Repo ini adalah sumber kebenaran (source of truth) untuk
kode maupun dokumen PRD.

## Isi repo

```
apps/api/      Laravel 13 (PHP 8.4) — API, worker antrean, scheduler
apps/web/      Next.js 14 (App Router) — website publik, portal, dashboard admin
apps/mobile/   Aplikasi Android (native)
deploy/        Kit rilis atomik (release/rollback, vhost, systemd, CI)
docs/          Dokumen teknis, audit, dan rilis
scripts/       Skrip bantu pengembangan
*.md (root)    PRD & dokumen paket proyek — mulai dari 00_README.md
```

## Mulai dari clone bersih

Prasyarat: PHP 8.4+ + Composer, Node 22, PostgreSQL 17 (atau sesuaikan `DB_*`).

```bash
git clone git@github.com:faruqadrean7/SMPLABUMFIXREV.git
cd SMPLABUMFIXREV
make setup          # = scripts/bootstrap-dev.sh
```

`make setup` menyiapkan hal yang **tidak** ikut ter-commit (semuanya ada di `.gitignore`):

- `apps/api/.env` dari `apps/api/.env.example` + `APP_KEY` baru
- `apps/web/.env.local` dari `apps/web/.env.example` + `ADMIN_LOGIN_PATH` dan
  `ADMIN_GATEWAY_SECRET` untuk pengembangan lokal
- `composer install` (apps/api) dan `npm ci` (apps/web) bila belum ada

Lalu:

```bash
cd apps/api && php artisan migrate
cd apps/web && npm run dev
```

### Menjalankan test backend

Konfigurasi resmi test backend berada di `apps/api/phpunit.xml`: PostgreSQL
`127.0.0.1:5432`, database `sistlabum_testing`, user `postgres`. Buat database
tersebut terlebih dahulu jika belum ada, lalu jalankan:

```bash
make test
```

Target tersebut membersihkan konfigurasi Laravel dan menjalankan PHPUnit tanpa
override koneksi lain. Pastikan schema test dapat dimigrasikan sebelum suite
dijalankan; test yang memakai `RefreshDatabase` akan menyiapkan ulang schema
sesuai kebutuhan.

Skrip ini idempoten — file yang sudah ada tidak akan ditimpa, jadi aman dijalankan ulang.

## Gerbang tes yang dipakai CI

```bash
cd apps/api && php artisan test                     # backend
cd apps/web && npm run typecheck && npm run lint    # tipe & lint
cd apps/web && npx vitest run                       # unit test frontend
cd apps/web && npm run build                        # build produksi
```

Catatan: `next build` menolak berjalan bila `ADMIN_LOGIN_PATH` masih kosong atau masih bernilai
default — itu guard keamanan produksi, bukan bug. `make setup` sudah mengisinya untuk lokal.

## Deploy

Rilis atomik ke `/var/www/sistlabum/{releases,current}` lewat workflow GitHub Actions
(`CI` → `Deploy`). Panduan operasional ada di `deploy/README.md` dan `deploy/OPERATIONS.md`;
perintah harian tersedia lewat `make help`.
