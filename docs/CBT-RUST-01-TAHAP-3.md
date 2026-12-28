# CBT-RUST-01 · Tahap 3 — paket rancangan teknis

Status: siap untuk review arsitektur dan persetujuan kontrak; belum merupakan implementasi produksi.

## Tujuan tahap

Mengubah PRD dan desain layar menjadi keputusan teknis yang dapat dipecah menjadi migration, service Rust, API client, dan uji kontrak tanpa mengarang tabel atau endpoint saat coding.

## Dokumen keluaran

1. [Arsitektur dan deployment](CBT-RUST-01-TAHAP-3-ARSITEKTUR.md)
   - batas Rust CBT dan SISTLABUM
   - modul aplikasi, SSO OIDC, state machine, worker, keamanan, SLO, rollout
2. [Struktur database](CBT-RUST-01-SCHEMA.md)
   - kamus tabel CBT, constraint, indeks, audit, outbox, dan aturan migrasi
3. [Kontrak API](CBT-RUST-01-API.md)
   - endpoint identity, bank soal, ujian, sesi siswa, pengawas, koreksi, dan sinkronisasi nilai

## Keputusan baseline yang dipakai

- Rust modular monolith dengan Axum/Tokio/SQLx dan PostgreSQL khusus CBT.
- Web React/Vite terpisah; bundel siswa dipisahkan dari editor dan monitor.
- SSO OIDC Authorization Code + PKCE; access token tidak dikirim ke browser.
- Snapshot master dari SISTLABUM melalui API terautentikasi; Rust tidak membaca database Laravel langsung.
- Server menjadi sumber waktu, revisi jawaban, urutan soal, finalisasi, dan bukti submit.
- Token ruang berupa token sekali tampil yang disimpan sebagai hash.
- Semua mutasi penting memakai idempotency key; resource berversi memakai optimistic locking.
- Nilai hanya dikirim setelah koreksi dan approval, melalui outbox yang idempoten.

## Gate sebelum coding

- [ ] Pemilik sekolah menyetujui provider OIDC, issuer, audience, dan daftar redirect URI.
- [ ] Pemilik sekolah menyetujui mapping role dan stable external ID.
- [ ] Pemilik akademik menyetujui komponen nilai, periode, KKTP, dan aturan nilai kosong/absen.
- [x] Kontrak implementasi penerimaan nilai Laravel, receipt, retry, dan service token ditulis di endpoint private; tetap wajib divalidasi pemilik sekolah sebelum produksi.
- [ ] Tim infrastruktur menyetujui kapasitas awal, lokasi PostgreSQL, object storage, backup, dan retensi.
- [ ] Kontrak API diturunkan menjadi OpenAPI dan contract test sebelum client dibuat.
- [ ] Migration pertama dibuat dari database kosong dan diuji restore.

## Urutan implementasi setelah disetujui

1. `BE-CBT-01`: workspace Rust, konfigurasi, health/readiness, tracing, dan middleware keamanan. **Selesai di `apps/cbt-api`.**
2. `BE-CBT-02`: migration master snapshot, identity mapping, dan sync cursor. **Fondasi migration tersedia di `apps/cbt-api/migrations`.**
3. `BE-CBT-03`: OIDC callback, session cookie, role/school scope. **Selesai pada adapter OIDC di `apps/cbt-api/src/auth.rs`.**
4. `BE-CBT-04`: bank soal, versi butir, media privat, dan import validation. **Core CRUD, key isolation, finalize, dan validation sudah tersedia; signed upload/commit import menjadi gate storage berikutnya.**
5. `BE-CBT-05`: exam version, participant snapshot, room, token, dan publish validation. **Selesai pada `apps/cbt-api/src/exam.rs`.**
6. `BE-CBT-06`: start/resume, server timer, ordered question set, autosave, submit receipt. **Selesai pada `apps/cbt-api/src/session.rs`.**
7. `BE-CBT-07`: monitor WebSocket, heartbeat, insiden, dan aksi pengawas beralasan. **Core monitoring tersedia pada `apps/cbt-api/src/proctor.rs`.**
8. `BE-CBT-08`: scoring, grading task, approval, outbox, dan adaptor gradebook Laravel. **Core + worker delivery tersedia di `apps/cbt-api/src/grading.rs` dan `apps/cbt-api/src/integration.rs`; E2E staging tetap menjadi gate rilis.**
9. `BE-CBT-09`: load test 500 peserta, failure drill, accessibility, UAT, dan backup restore. **Artefak runbook tersedia di [CBT-RUST-01-TAHAP-4.md](CBT-RUST-01-TAHAP-4.md); eksekusi staging masih menunggu environment.**

Setiap item tetap satu ID fitur, mengikuti PRD dan AGENTS.md. Perubahan kontrak lintas klien atau aturan akademik harus berhenti di tahap review, bukan diputuskan di kode.

## Bukti BE-CBT-01

- `GET /health` mengembalikan liveness dan `X-Request-Id`.
- `GET /ready` mengembalikan `503` jika URL database atau issuer OIDC belum dikonfigurasi.
- Header `nosniff`, `no-referrer`, CSP dasar, dan `no-store` dipasang melalui middleware.
- `cargo test --offline`: 2 test lulus.
- `cargo clippy --offline -- -D warnings`: lulus.
- `cargo build --release --offline`: lulus.

Tahap `BE-CBT-02` menambahkan SQLx pool, ping database untuk readiness, migration `0001_cbt_master.sql`, dan test kontrak nama tabel master. Tahap `BE-CBT-03` menambahkan migration auth, OIDC discovery/token exchange, verifikasi ID token, identity mapping, session cookie, replay protection, dan role guard. Koneksi nyata ke PostgreSQL dan provider OIDC sekolah belum dijalankan di lingkungan ini karena belum ada kredensial/infrastruktur staging.

Tahap `BE-CBT-04` menambahkan migration `0003_cbt_question_bank.sql`, bank soal scoped sekolah, versi butir immutable setelah finalisasi, isolasi kunci jawaban, metadata media private, serta validasi import terstruktur.

Tahap `BE-CBT-05` menambahkan migration `0004_cbt_exam_delivery.sql`, draft/version ujian, paket butir final, snapshot peserta, ruang, token hash sekali tampil, readiness metrics, dan publish gate bobot/peserta/ruang.

Tahap `BE-CBT-06` menambahkan migration `0005_cbt_student_session.sql`, sesi siswa, urutan soal per sesi, autosave dengan revisi/idempotency event, heartbeat, submit manual/auto-deadline, dan receipt unik.

Tahap `BE-CBT-07` menambahkan migration `0006_cbt_proctor_monitoring.sql`, assignment pengawas, room presence, event cursor, violation table, endpoint laporan violation, audit aksi pengawas, snapshot monitor, dan WebSocket stream dengan fallback HTTP events.

Tahap `BE-CBT-08` menambahkan migration `0007_cbt_grading_sync.sql`, `0010_cbt_outbox_idempotency.sql`, penilaian objektif server-side, task koreksi uraian dengan optimistic locking, hasil ujian berversi, approval koordinator, job/item sinkronisasi nilai, dan outbox event idempoten. Worker `integration.rs` mengeksekusi HTTP call ke endpoint Laravel dengan service token, retry, dan receipt. Laravel menyimpan receipt di `cbt_grade_sync_receipts` dan menulis nilai hanya melalui `GradeRecorder`.

## Batas tahap

Tahap ini tidak membuat endpoint aktif, migration produksi, kredensial, data siswa nyata, atau integrasi langsung ke database sekolah. Semua nilai, nama, dan ID dalam contoh bersifat sintetis.

