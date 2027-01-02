# Sentry / GlitchTip & Backup Off-site (Tahap C)

## 1. Error Tracking (Sentry atau GlitchTip Self-Hosted)

Gunakan satu project terpisah per layanan agar alert dan rilis rapi:
- `sistlabum-api` (Laravel)
- `sistlabum-web` (Next.js)
- `sistlabum-cbt-api` (Rust)

### Variabel Environment (tanpa nilai asli di repo)
```env
# Laravel (apps/api/.env)
SENTRY_LARAVEL_DSN=
SENTRY_TRACES_SAMPLE_RATE=0.1
SENTRY_SEND_DEFAULT_PII=false

# Next.js (apps/web/.env.production)
NEXT_PUBLIC_SENTRY_DSN=
SENTRY_RELEASE=

# Rust CBT (apps/cbt-api/.env)
SENTRY_DSN=
```

### Aturan Redaksi Wajib (Keamanan & Privasi Data Anak)
Jangan pernah mengirim data berikut ke Sentry/GlitchTip:
- NIK, NISN, nomor HP, alamat, nama siswa dari data BK/UKS.
- Isi catatan konseling BK atau pengaduan anonim.
- Kata sandi, cookie sesi, Bearer token, API key.
- Kunci jawaban CBT.

Pastikan `SENTRY_SEND_DEFAULT_PII=false`, aktifkan *data scrubbing* di pengaturan project Sentry/GlitchTip, dan selalu lampirkan tag `release` (SHA commit) + `request_id` (`X-Request-Id`).

---

## 2. Backup PostgreSQL Off-site & Uji Restore Bulanan

1. Simpan env kredensial backup di `/etc/sistlabum/backup.env` dengan izin `chmod 600`:
   ```env
   PGHOST=127.0.0.1
   PGPORT=5432
   PGUSER=sistlabum_backup
   PGDATABASE=sistlabum
   PGPASSWORD=...
   OFFSITE_REMOTE=r2:sistlabum-backups/postgres
   RETENTION_DAYS=14
   ```
2. Jadwalkan cron harian (02:15 WIB):
   ```cron
   15 2 * * * set -a && . /etc/sistlabum/backup.env && set +a && /var/www/sistlabum/current/deploy/monitoring/backup-postgres-offsite.sh >> /var/log/sistlabum-backup.log 2>&1
   ```
3. **Uji restore minimal 1×/bulan** ke database sementara (otomatis terhapus setelah selesai):
   ```bash
   set -a && . /etc/sistlabum/backup.env && set +a
   ./deploy/monitoring/test-restore-postgres.sh /var/backups/sistlabum/postgres/<file>.dump
   ```
