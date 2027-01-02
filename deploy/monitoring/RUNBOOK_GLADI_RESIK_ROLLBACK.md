# Checklist Gladi Resik Rollback Zero-Downtime (Tahap D)

Jalankan seluruh langkah ini **hanya di environment staging** sebelum rilis produksi besar atau setelah perubahan skema/layanan inti.

---

## 1. Pra-Syarat
- [ ] Database staging terisolasi dari produksi (`APP_ENV=staging`).
- [ ] Minimal **2 folder rilis** tersedia di `/var/www/sistlabum/releases/` (`REL_STABIL` dan `REL_BARU`).
- [ ] Backup PostgreSQL staging terbaru ada dan checksum `.sha256` valid ([backup-postgres-offsite.sh](./backup-postgres-offsite.sh)).
- [ ] Uptime Kuma / terminal monitor aktif mengamati `/`, `/api/v1/health`, dan CBT `/health` + `/ready`.

## 2. Skenario Uji A · Aktivasi Rilis Normal
1. Catat rilis aktif awal:
   ```bash
   readlink -f /var/www/sistlabum/current
   ```
2. Aktifkan rilis baru (`REL_BARU`):
   ```bash
   ./deploy/kit/bin/release.sh sistlabum "$REL_BARU" --skip-build
   ```
3. Verifikasi kesehatan layanan:
   ```bash
   curl -fsS -m 10 http://127.0.0.1:3100/ > /dev/null
   curl -fsS -m 10 http://127.0.0.1:8000/api/v1/health
   # Pastikan JSON memuat "database":"ok" dan "redis":"ok"
   ```
4. Verifikasi queue worker berjalan dan tidak ada lonjakan `failed_jobs`:
   ```bash
   cd /var/www/sistlabum/current/apps/api && php artisan queue:failed
   ```

## 3. Skenario Uji B · Rollback Cepat ke Rilis Sebelumnya
1. Jalankan rollback:
   ```bash
   ./deploy/kit/bin/rollback.sh sistlabum --if-activated --target "$REL_BARU"
   ```
2. Pastikan symlink `current` kembali menunjuk ke `REL_STABIL`:
   ```bash
   readlink -f /var/www/sistlabum/current
   ```
3. Ulangi pengecekan health check web, API (`database=ok`, `redis=ok`), dan pastikan request HTTP terus dilayani tanpa error 502/503 berkepanjangan.
4. Uji login & 1 alur baca penting (mis. daftar siswa/kelas atau rapor) untuk memastikan rilis lama **tetap kompatibel dengan migrasi DB aditif** (pola *Expand–Contract*).

## 4. Skenario Uji C · Uji Restore Backup Terisolasi
```bash
set -a && . /etc/sistlabum/backup.env && set +a
./deploy/monitoring/test-restore-postgres.sh /var/backups/sistlabum/postgres/<file>.dump
```
- [ ] Checksum lulus.
- [ ] `pg_restore` sukses ke DB sementara.
- [ ] Jumlah tabel publik cocok dengan ekspektasi.
- [ ] DB sementara otomatis terhapus.

## 5. Kriteria Lulus Gladi Resik
- [ ] Waktu rollback dari perintah hingga health check hijau **< 60 detik**.
- [ ] Tidak ada data hilang / transaksi korup.
- [ ] `robots.txt` di staging mengembalikan `Disallow: /` (`NEXT_PUBLIC_ALLOW_INDEXING=false`).
- [ ] Alert Uptime Kuma terkirim ke kanal tim IT saat simulasi endpoint dihentikan sebentar.
- [ ] Hasil dicatat: tanggal, operator, `REL_STABIL`, `REL_BARU`, durasi rollback, dan kendala (bila ada).
