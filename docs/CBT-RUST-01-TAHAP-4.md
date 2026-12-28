# CBT-RUST-01 · BE-CBT-09 — Release hardening dan UAT

Status: artefak pengujian dan runbook siap; eksekusi staging menunggu environment, database restore disposable, dan 500 session cookie sintetis.

## Cakupan

BE-CBT-09 menutup persiapan rilis CBT Rust tanpa menyentuh data produksi:

1. load gate 500 peserta;
2. failure drill untuk dependency readiness dan shutdown;
3. verifikasi backup/restore PostgreSQL;
4. checklist accessibility dan UAT sekolah;
5. laporan keputusan kapasitas sebelum cutover.

## Load test 500 peserta

Script: `apps/cbt-api/tests/load/cbt-500-students.js`.

Script ini memakai session cookie siswa sintetis yang sudah dibuat di staging. Cookie tidak disimpan di repository. Contoh:

```bash
export CBT_API_BASE_URL=https://cbt-staging.example.invalid
export CBT_EXAM_ID=<uuid-ujian-staging>
export CBT_ROOM_TOKEN=<token-ruang-staging>
export CBT_SESSION_COOKIES_FILE=/secure/staging/cbt-session-cookies.txt
k6 run apps/cbt-api/tests/load/cbt-500-students.js
```

Gate:

- start-session p95 < 2 detik;
- autosave p95 < 300 ms;
- submit p95 < 500 ms;
- error HTTP dan error alur < 0,1%;
- checks > 99,5%;
- semua 500 sesi memiliki receipt dan tidak ada jawaban hilang.

Jalankan dari load generator terpisah. Hentikan uji bila error melewati gate selama dua interval pengamatan. Simpan ringkasan k6, metrik database, pool koneksi, CPU, memory, dan network untuk keputusan kapasitas.

## Failure drill

Jalankan pada binary lokal/staging tanpa credential production:

```bash
apps/cbt-api/scripts/failure-drill.sh
```

Drill memverifikasi health tetap hidup, readiness fail-closed ketika DB/OIDC tidak tersedia, dan proses berhenti bersih setelah SIGTERM. Drill ini tidak mematikan node production dan tidak menjalankan migrasi.

## Backup dan restore

Gunakan database sumber staging dan database restore disposable yang kosong:

```bash
CBT_DATABASE_URL='postgres://...' \
CBT_RESTORE_DATABASE_URL='postgres://...' \
apps/cbt-api/scripts/backup-restore-check.sh
```

Script menggunakan custom-format `pg_dump`, memvalidasi daftar archive, restore tanpa owner/privilege, lalu memeriksa tabel `cbt_*`. RPO/RTO tetap mengikuti kebijakan sekolah: RPO ≤ 24 jam dan RTO ≤ 4 jam. Hasil restore harus dilampirkan ke persetujuan rilis.

## Accessibility checklist

- [ ] seluruh kontrol ujian dapat dioperasikan keyboard;
- [ ] focus indicator terlihat pada navigasi soal, flag, submit, dan dialog;
- [ ] label dan error form dibaca screen reader;
- [ ] timer memiliki teks alternatif dan tidak hanya memakai warna;
- [ ] status koneksi/auto-save diumumkan melalui `aria-live`;
- [ ] kontras teks normal minimal WCAG AA;
- [ ] zoom 200% tidak memotong soal atau tombol submit;
- [ ] reduced-motion menghentikan animasi non-esensial;
- [ ] halaman monitor pengawas memiliki tabel/list alternatif selain indikator warna.

## UAT wajib

| ID | Peran | Skenario | Bukti lulus |
|---|---|---|---|
| UAT-CBT-01 | Siswa | login, mulai, refresh, autosave, submit | receipt tersimpan |
| UAT-CBT-02 | Siswa | jaringan terputus singkat lalu tersambung | jawaban tidak hilang, retry aman |
| UAT-CBT-03 | Pengawas | monitor, tambah waktu, reset, force finish | alasan dan audit tercatat |
| UAT-CBT-04 | Guru | koreksi uraian dan konflik versi | konflik ditolak tanpa overwrite |
| UAT-CBT-05 | Koordinator | approve dan antrikan grade sync | hanya hasil approved masuk outbox |
| UAT-CBT-06 | Admin | restore backup staging | data dan migration dapat dibaca |
| UAT-CBT-07 | Security reviewer | akses lintas sekolah dan role salah | 401/403/404 sesuai scope |

Setiap skenario dicatat dengan penguji, timestamp, environment, hasil aktual, dan bukti screenshot/log tanpa token atau data pribadi.

## Release decision

BE-CBT-09 belum boleh dinyatakan production-ready sebelum load test, restore, accessibility review, dan UAT di atas memiliki bukti lulus dan disetujui pemilik sekolah/infrastruktur.
