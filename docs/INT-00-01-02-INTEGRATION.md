# INT-00 / INT-01 / INT-02 — Integrasi Eksternal dan Rekonsiliasi

Dokumen ini menjadi acuan implementasi awal integrasi tanpa mengubah modul bisnis yang sudah ada.

## INT-00 — Kontrak integrasi yang aman

- WhatsApp memakai `WHATSAPP_GATEWAY_URL`, `WHATSAPP_GATEWAY_TOKEN`, dan timeout. Alias `WA_GATEWAY_URL`/`WA_API_KEY` tetap dibaca untuk kompatibilitas deployment lama.
- Jika gateway tidak tersedia, status notifikasi adalah `failed` atau `manual_link_only`; sistem tidak membuat status `sent` palsu.
- Pesan akun SPMB tidak lagi mengirim kata sandi melalui WhatsApp.
- Provider pembayaran pada portal dan admin dibatasi ke `school_id` pengguna (ditambah konfigurasi global `school_id = null`).
- Sinkronisasi nilai CBT tetap idempoten melalui receipt dan outbox Rust; tabel lock/receipt harus diterapkan di deployment sebelum status CBT dianggap siap.

## INT-01 — Pusat status integrasi

Endpoint read-only:

`GET /api/v1/integrations/status`

Endpoint memerlukan autentikasi dan `master.student.read`. Data yang dikembalikan hanya status operasional, mode, waktu aktivitas terakhir, dan instruksi perbaikan—tanpa token, secret, payload WhatsApp, atau data pribadi.

UI admin tersedia di `/admin/integrations`.

Status yang dipantau:

- Dapodik (rekonsiliasi berkas)
- Pembayaran
- WhatsApp
- Perangkat absensi
- Storage dokumen
- CBT Rust ↔ ERP
- Queue/worker

Webhook pembayaran generic tersedia di `POST /api/v1/webhooks/payments/{provider}`.
Payload wajib dinormalisasi menjadi `event_id`, `status`, `invoice_number` atau `external_reference`, dan `amount`; request diverifikasi dengan HMAC SHA-256 `X-Payment-Signature` dan idempoten berdasarkan provider/event.

## INT-02 — Rekonsiliasi Dapodik

- Impor dibatasi ke sekolah operator; `super_admin` dapat bekerja lintas sekolah.
- Pencocokan dilakukan dalam ruang lingkup sekolah.
- Jika NIPD dan NISN menunjuk dua siswa berbeda, baris ditandai `identity_conflict`, tidak dipasangkan, dan tidak dapat tersinkron otomatis.
- Sinkronisasi individual/massal tetap menolak rekaman lintas sekolah.
- Ringkasan impor menyertakan `identity_conflict_rows`.

Format yang dipakai adalah ekspor resmi Dapodik dan rekonsiliasi lokal. Sinkronisasi langsung ke Dapodik belum diaktifkan; koneksi resmi hanya boleh ditambahkan setelah kredensial sekolah, jadwal, dan prosedur verifikasi ditetapkan.

## Verifikasi

- Rust: `cargo fmt --all -- --check`, `cargo clippy --all-targets -- -D warnings`, `cargo test` — 27 lulus.
- Laravel: suite integrasi terpilih — 15 test, 121 assertion lulus.
- Web: `npm run typecheck` lulus; `npm run lint -- --no-cache` lulus dengan warning lama yang tidak berasal dari halaman integrasi.

## Yang masih harus dikonfigurasi saat deployment

1. Isi endpoint/token WhatsApp nyata pada secret manager.
2. Pilih provider pembayaran dan prosedur verifikasi/webhook yang disetujui sekolah.
3. Terapkan migrasi CBT terbaru di database deployment, lalu lakukan smoke test lock dan grade-sync.
4. Gunakan S3/MinIO untuk storage multi-server dan jalankan worker queue terpisah.
5. Jadwalkan impor Dapodik, review konflik identitas, dan approval sinkronisasi oleh operator.
