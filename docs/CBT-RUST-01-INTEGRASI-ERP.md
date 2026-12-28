# Integrasi ERP CBT Rust ↔ Laravel

Dokumen ini menjadi acuan operasional untuk sinkronisasi nilai dan penguncian akses CBT. Integrasi tidak menulis langsung database lawan layanan.

## Jalur nilai

1. Koordinator memanggil `POST /api/v1/exams/{exam_id}/grade-sync` di Rust setelah hasil disetujui.
2. Rust membuat `cbt_grade_sync_jobs`, item per siswa, dan satu `cbt_outbox_events` unik untuk job tersebut.
3. Worker Rust mengklaim outbox secara `FOR UPDATE SKIP LOCKED`, membangun payload item, dan mengirim `POST /api/v1/internal/cbt/grade-sync`.
4. Laravel mengautentikasi bearer `CBT_RUST_SERVICE_TOKEN`, memeriksa `school_id`, pemetaan `Exam.gradebook_component_id`/`gradebook_period_id`, peserta aktif, periode terbuka, dan rentang nilai.
5. Laravel menulis melalui `GradeRecorder::recordAuto`, sehingga histori, aturan nilai tertinggi, dan audit buku nilai tetap konsisten. Receipt disimpan di `cbt_grade_sync_receipts` dengan hash payload.
6. Kiriman ulang dengan `Idempotency-Key` dan payload sama mengembalikan receipt lama. Key dengan payload berbeda ditolak `409`. Kegagalan sementara diulang maksimal 10 kali dengan backoff.

## Jalur penguncian

1. Admin mengunci/membuka `PATCH /api/v1/cbt/access` di Laravel; perubahan diaudit di Laravel.
2. Worker Rust menarik `GET /api/v1/internal/cbt/access-locks?updated_after=<cursor>` secara periodik.
3. Rust menyimpan cursor pada `cbt_integration_cursors` dan upsert `cbt_school_access_locks` hanya bila `updated_at` lebih baru.
4. Guard `session::start` menolak sesi baru saat terkunci, tetapi membiarkan sesi `active`/`locked` yang sudah berjalan selesai.

## Konfigurasi

Isi secret yang sama (jangan commit) pada kedua layanan:

- Laravel: `CBT_RUST_SERVICE_TOKEN`
- Rust: `CBT_LARAVEL_BASE_URL`, `CBT_LARAVEL_SERVICE_TOKEN`, `CBT_INTEGRATION_POLL_SECONDS`

Worker nonaktif bila URL/token Rust tidak lengkap; fitur inti Rust tetap dapat dijalankan tanpa worker. Sebelum produksi, jalankan migrasi Rust `0009` dan `0010`, migrasi Laravel `2026_12_27_000009`, lalu lakukan uji E2E dengan satu ujian, satu periode terbuka, satu periode terkunci, kiriman ulang, restart worker, dan perubahan lock.
