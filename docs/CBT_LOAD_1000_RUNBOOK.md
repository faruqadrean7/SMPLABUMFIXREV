# CBT Load Gate 1.000 Siswa

Dokumen ini hanya untuk staging. Jangan menjalankan skenario dengan akun atau
URL produksi.

## Prasyarat

- Redis aktif dan endpoint `/api/v1/health/cbt` berstatus `ready`.
- PgBouncer aktif pada port 6432 dan PostgreSQL tetap memiliki
  `synchronous_commit=on`.
- Dataset staging memiliki minimal 1.000 akun siswa sintetis, satu ujian,
  token ruang, dan soal yang valid.
- Load generator terpisah dari server aplikasi.

## Menjalankan

```bash
export API_BASE_URL=https://cbt-staging.example.invalid/api/v1
export CBT_EXAM_ID=<staging-exam-uuid>
export CBT_ROOM_TOKEN=<staging-room-token>
export CBT_STUDENT_POOL_SIZE=1000
k6 run apps/api/tests/load/cbt-1000-students.js
```

Nilai contoh di atas harus diganti dengan data staging. Jangan menaruh password
atau token produksi di shell history, CI, atau repository.

## Gate kelulusan

- error HTTP dan error alur CBT di bawah 0,5%;
- autosave p95 di bawah 250 ms;
- submit p95 di bawah 500 ms;
- load soal p95 di bawah 150 ms setelah cache hangat;
- matikan satu node CBT selama steady state, dua node lain tetap melayani;
- tidak ada jawaban hilang atau pelanggaran ganda;
- semua sesi kedaluwarsa ditutup oleh satu scheduler saja.

Jika gate gagal, hentikan kenaikan beban dan simpan hasil k6 serta metrik
PostgreSQL, PgBouncer, Redis, PHP-FPM, dan load balancer sebelum melakukan
perubahan konfigurasi.
