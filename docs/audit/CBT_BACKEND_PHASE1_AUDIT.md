# Audit Backend CBT - Tahap 1

Status: READY untuk Tahap 2

Tanggal audit: 2026-12-22

## Tujuan

Memastikan backend CBT tetap aman dan siap menerima Web CBT mandiri tanpa
mengubah kontrak sesi siswa, data ujian, atau perilaku produksi yang sudah ada.

## Cakupan yang diperiksa

- route dan middleware API CBT;
- otorisasi kepemilikan ujian, sekolah, dan ruang pengawas;
- respons soal siswa agar tidak membawa kunci jawaban;
- aturan tampil nilai pada `GET /api/v1/me/exams`;
- konfigurasi CORS dan Sanctum untuk origin Web CBT mandiri;
- konfigurasi cache aplikasi setelah perubahan.

## Hasil

1. Otorisasi ruang pengawas sudah dibatasi di service layer. Pengawas hanya
   melihat ruang yang ditugaskan, sedangkan admin CBT/pembuat ujian dapat
   mengelola seluruh ruang sesuai batas sekolah.
2. Endpoint penilaian dan rekap guru/admin memakai pemeriksaan kepemilikan
   ujian, bukan hanya nama permission.
3. Data siswa tidak mendapat nilai sebelum `show_result_mode` mengizinkan dan
   status ujian memenuhi aturan rilis.
4. Model sesi/soal siswa memakai DTO/transformasi tanpa `is_correct` atau
   kunci jawaban.
5. CORS sekarang memiliki konfigurasi opsional `CBT_FRONTEND_URL`. Nilainya
   kosong secara default, jadi origin baru tidak dipercaya secara tidak sengaja.
6. Sanctum sekarang memiliki konfigurasi opsional `CBT_STATEFUL_DOMAINS`,
   dinormalisasi dan digabung tanpa duplikasi. Domain produksi belum diisi
   sebelum keputusan domain final.

## Perubahan Tahap 1

- `apps/api/config/cbt.php`
- `apps/api/config/cors.php`
- `apps/api/config/sanctum.php`
- `apps/api/.env.example`

## Verifikasi

- `php -l` untuk tiga file konfigurasi: lulus.
- `php artisan config:cache` lalu `config:clear`: lulus.
- `php artisan test tests/Feature/Cbt/CbtHardeningAndAnswerLeakTest.php tests/Feature/Cbt/CbtAuditHardeningTest.php tests/Feature/Cbt/CbtOperationalAndSecurityAuditTest.php --compact`: **28 tes, 1.121 assertion, lulus**.
- `git diff --check`: lulus.

## Ditunda dengan sengaja

- Domain resmi Web CBT belum dipasang karena belum diputuskan.
- SSO tiket sekali pakai belum diaktifkan; memerlukan kontrak API, TTL Redis,
  binding peran, dan test lintas origin.
- Optimasi beban, indeks baru, dan perubahan rate limit ditunda ke tahap
  berikutnya agar tidak mengubah perilaku ujian saat ini.

## Tahap 2 - Sinkronisasi Node Lokal

Audit tambahan pada `POST /api/v1/cbt/sync/pull` dan `POST /api/v1/cbt/sync/push`
menemukan dua hal yang aman untuk diperbaiki sekarang:

1. Payload push belum memiliki batas jumlah sesi, jawaban, dan pelanggaran.
   Sekarang dibatasi masing-masing 500 sesi, 500 jawaban per sesi, dan 200
   pelanggaran per sesi untuk mencegah payload tidak wajar.
2. Retry push dapat menggandakan catatan pelanggaran. Sekarang fingerprint
   deterministik dipakai per sesi, tipe, metadata, dan waktu kejadian; retry
   yang sama dilewati tanpa menghapus atau menimpa catatan resmi.
3. Sesi offline yang diterima sekarang langsung menjalani koreksi otomatis
   objektif yang sama dengan alur online. Nilai tetap dihitung di server pusat.

Verifikasi Tahap 2:

- `ExamSyncSecurityTest` + `ExamLocalSyncTest`: **10 tes, 51 assertion, lulus**.
- Gabungan test hardening, audit operasional, dan sinkronisasi: **38 tes,
  1.172 assertion, lulus**.
- Syntax PHP dan `git diff --check`: lulus.

## Tahap 3 - Ringkasan Hasil Baca-Saja

Endpoint baru `GET /api/v1/cbt/results-summary` disiapkan untuk Web Utama.

- Siswa hanya menerima hasil miliknya sendiri.
- Guru hanya menerima hasil dari ujian yang dibuatnya.
- Admin CBT menerima hasil dalam cakupan sekolahnya; super admin dapat melihat
  seluruh cakupan yang memang tersedia.
- Nilai siswa tetap mengikuti `show_result_mode` dan status rilis.
- Respons hanya berisi ringkasan ujian, status penilaian, waktu pengumpulan,
  dan nilai yang diizinkan. Jawaban, isi soal, opsi, dan kunci jawaban tidak
  pernah disertakan.

Verifikasi Tahap 3:

- Test endpoint baru: **2 tes, 9 assertion, lulus**.
- Gabungan test ringkasan, hardening, dan sinkronisasi: **15 tes, 1.058
  assertion, lulus**.
- Tidak ada migrasi database.

# Gelombang 0: Integritas Data (2026-12-22)

Gelombang 0 menambahkan migrasi aman `2026_12_22_000001_harden_cbt_integrity_constraints.php`.
Migrasi berhenti dengan pesan jelas bila menemukan data duplikat, sehingga tidak menghapus data lama secara otomatis.

Perlindungan yang ditambahkan:

- Paket soal unik walaupun `package_code` bernilai `NULL`.
- Label opsi unik per soal.
- Kombinasi ruang ujian unik per ujian dan sesi.
- `client_event_id` untuk deduplikasi pelanggaran per sesi.
- `sync_batch_id` unik untuk retry sinkronisasi node.
- Kolom pelacakan pengiriman nilai ke buku nilai pada tabel ujian.
- `results-summary` mendukung pagination, filter ujian/mapel, role `digital_learning_staff`, fail-closed saat admin tidak punya sekolah, dan status `partial_grading` untuk esai yang belum selesai dinilai.

Verifikasi lokal:

- Migrasi berhasil diterapkan pada database pengembangan.
- Suite CBT target: 15 test, 1.064 assertion, semuanya lulus.
- `git diff --check` lulus.

Yang sengaja ditunda: perubahan kebijakan retake pada `exam_sessions`, unique grade per siswa/ujian, penyatuan alias route, dan optimasi Redis/PgBouncer. Semuanya membutuhkan keputusan kebijakan atau staging load test agar tidak mengubah perilaku ujian secara diam-diam.

## Gelombang 1 - Cache Jalur Panas

Daftar soal sesi CBT sekarang memakai cache aplikasi dengan kunci terpisah per
ujian dan paket peserta, TTL default 10 menit melalui `CBT_QUESTION_CACHE_TTL`.
Cache hanya menyimpan model soal internal; respons siswa tetap dibentuk ulang
dengan whitelist sehingga kunci jawaban tidak ikut keluar. Nilai environment
untuk Argon2 dibuat eksplisit di `.env.example` agar staging dapat menyesuaikan
biaya login setelah benchmark, tanpa mengubah `.env` produksi secara otomatis.

## Gelombang 2 - Throttle Ramah NAT Laboratorium

Endpoint autosave, pelanggaran, dan heartbeat sekarang memakai middleware
`cbt.throttle`. Kunci batas permintaan menggunakan ID pengguna atau ID sesi,
bukan satu IP bersama. Dengan demikian satu laboratorium di balik NAT tidak
saling menghabiskan kuota throttle. Login portal umum sengaja tidak diubah.

Verifikasi Gelombang 2:

- Syntax middleware dan bootstrap: lulus.
- Route CBT berhasil dimuat.
- Test eksekusi sesi, heartbeat, dan anti-kebocoran: **21 test, 1.102 assertion, lulus**.

## Gelombang 3 - Runtime Readiness

Endpoint publik `GET /api/v1/health/cbt` sekarang membedakan status `ready` dan
`not_ready`. Status siap hanya diberikan jika database dan Redis dapat diakses
serta cache, session, dan queue memang memakai Redis. Ini mencegah load balancer
mengirim trafik ujian ke node yang masih memakai database queue/session.

Konfigurasi lokal tetap menggunakan database sampai Redis tersedia; contoh
staging/production disediakan di `.env.example` tanpa mengubah environment aktif.

