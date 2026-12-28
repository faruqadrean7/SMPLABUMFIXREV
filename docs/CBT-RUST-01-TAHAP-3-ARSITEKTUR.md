# CBT-RUST-01 · Tahap 3 rancangan teknis

Status: rancangan untuk review sebelum implementasi.

## Keputusan arsitektur

CBT dibuat sebagai aplikasi Rust modular monolith dengan web client terpisah. Satu rilis berisi API HTTP, gateway WebSocket, dan worker. Worker dapat diskalakan terpisah ketika koreksi, ekspor atau sinkronisasi mulai berat.

```text
Portal SISTLABUM ── SSO OIDC ──┐
                               ▼
                         cbt-web
                               │ HTTPS / WebSocket
                               ▼
                         cbt-api Rust
                         ├── PostgreSQL CBT
                         ├── Object storage privat
                         ├── Worker / outbox
                         └── Audit stream
                               │ mTLS/service auth
                               ▼
                   SISTLABUM Laravel API
```

| Lapisan | Keputusan baseline |
|---|---|
| HTTP API | Rust, Axum, Tokio, SQLx, serde, uuid, tracing, tower middleware |
| Web client | React + TypeScript + Vite. Bundel siswa dipisah dari editor dan monitor |
| Database | PostgreSQL 16, transaksi eksplisit, row locking saat finalisasi |
| Real-time | WebSocket dengan cursor per ruang. HTTP snapshot menjadi jalur pemulihan |
| Worker | Finalisasi tenggat, koreksi otomatis, analisis, ekspor, sinkronisasi nilai |
| Media | Object storage privat, signed URL pendek, validasi signature dan MIME |
| Cache | Mulai tanpa Redis. Tambahkan Redis untuk fan-out WebSocket setelah benchmark |
| Deployment | Docker image immutable, reverse proxy HTTPS, satu instance API awal, worker terpisah |
| Observability | Structured logs, metrics latency, audit event dan health/readiness endpoint |

## Batas layanan

CBT memiliki database sendiri. Rust tidak mengakses database Laravel langsung. Semua referensi sekolah datang dari API sinkronisasi yang diautentikasi. Laravel tidak membaca tabel CBT. Nilai masuk melalui endpoint penerimaan khusus dan transaksi buku nilai yang sudah ada.

### Batas data

Data yang disinkronkan adalah school_id, stable IDs, username display yang diperlukan, student_id, class_id, subject_id, teacher assignment, semester, period, grade component dan status aktif. Jangan sinkronkan NIK, alamat, telepon wali, penghasilan, catatan BK, token portal, atau kata sandi.

### Modul Rust

| Modul | Tanggung jawab |
|---|---|
| identity | Callback OIDC, session cookie, role claims, device claim, logout |
| school_sync | Cursor, snapshot master, konflik, retry dan riwayat sinkronisasi |
| question_bank | Bank, versi butir, opsi, media, rubrik, import dan finalisasi |
| exam | Wizard, paket, aturan, jadwal, peserta, ruang, token dan publication state |
| session | Mulai, resume, urutan soal, autosave, submit, deadline dan bukti |
| proctor | Monitor, cursor WebSocket, insiden dan tindakan beralasan |
| grading | Koreksi objektif, antrean uraian, rubrik, revisi hasil dan analysis job |
| grade_sync | Approval, outbox, idempotency, penerimaan Laravel dan rekonsiliasi |
| audit | Event keamanan dan perubahan penting dengan redaksi payload |

## Alur autentikasi SSO

1. Siswa membuka `/` atau tautan `/portal/siswa/cbt`. Pengarah memvalidasi `return_to` terhadap daftar internal.
2. CBT membuat state dan nonce berumur lima menit, menyimpan verifier PKCE di session cookie sementara, lalu mengarahkan ke IdP sekolah.
3. Callback memeriksa state, nonce, issuer, audience, signature, expiry dan `sub`. Jangan menerima token dari query selain authorization code.
4. CBT menukar code di server. Klaim `sub` dipetakan ke stable user ID melalui API identity atau tabel mapping yang disinkronkan.
5. Server membuat session cookie CBT HttpOnly, Secure, SameSite dan mengisi role serta school scope. Browser tidak menerima access token Laravel.
6. Endpoint memeriksa role, school_id, assignment scope dan session state pada setiap request.
7. Logout mencabut session lokal, mematikan device writer jika tidak ada sesi aktif lain, dan membersihkan antrean lokal setelah sinkron.

Recovery login lokal hanya boleh diaktifkan sebagai prosedur darurat sekolah. Fitur ini memerlukan flag deployment, approval, audit dan expiry. Jangan mengaktifkan password lokal secara default.

## State machine

```text
exam: draft → validated → published → running → closed → archived
room: prepared → open → closed
session: pending → active ⇄ locked → submitted | auto_submitted | forced_submitted
result: pending_grading → ready_for_review → approved → queued → accepted | needs_action
```

Setiap perpindahan state memiliki actor, reason bila diperlukan, expected_version dan idempotency key. Request dengan versi lama mendapat 409. Operasi final memakai transaksi dan lock baris.

## Aturan worker dan outbox

- `deadline_finalizer` mencari sesi aktif yang deadline-nya lewat, mengunci, mengambil jawaban terakhir yang diterima, menghitung skor objektif dan menulis bukti.
- `grade_calculator` hanya memproses versi paket yang dibekukan.
- `grade_sync_dispatcher` mengirim hasil yang sudah disetujui melalui outbox. Payload yang sama dengan idempotency key yang sama boleh diulang.
- `analysis_worker` berjalan setelah ujian tertutup dan tidak memakai kapasitas autosave.
- `export_worker` membatasi concurrency, membuat signed download URL dan mencatat akses ekspor.

Backoff transient 1, 2, 5, 15 dan 60 menit dengan dead-letter setelah lima kegagalan. Kegagalan validasi tidak diulang otomatis.

## Keamanan implementasi

- Authorization server-side deny-by-default. UI hanya membantu navigasi.
- Query selalu memakai school scope dan assignment scope.
- Soal peserta memakai projection tanpa key, explanation, rubric secret atau correct option.
- Token ruang disimpan sebagai hash, ditampilkan sekali saat diterbitkan dan tidak masuk log.
- Jawaban uraian dienkripsi pada storage/database sesuai kebijakan deployment. Log hanya menyimpan ukuran dan hash operasi.
- HTML dibersihkan allowlist. Upload diperiksa MIME, magic bytes, ukuran dan object key acak.
- Rate limit login, token, start, autosave, violation dan export.
- CSP, HSTS, X-Content-Type-Options, Referrer-Policy dan frame-ancestors sekolah.

## SLO awal

| Sinyal | Target |
|---|---:|
| API health | 99,9% pada jendela ujian |
| p95 autosave saat 500 peserta | <300 ms |
| p95 baca soal | <500 ms |
| monitor event | <2 detik dari commit ke ruang pengawas |
| duplicate accepted answer | 0 |
| lost acknowledged answer | 0 |
| grade duplicate | 0 |

## Rollout

1. Local development dengan satu kelas dan data fiktif.
2. Staging dengan satu ruang, OIDC test client dan penerimaan nilai sandbox.
3. Gladi satu kelas dengan seluruh jenis soal yang dipakai sekolah.
4. Pilot satu mata pelajaran dan satu hari ujian.
5. Perluasan setelah UAT, load test, backup restore dan persetujuan sekolah.

Rollback hanya mengarahkan ujian yang belum dimulai ke sistem sebelumnya. Sesi aktif diselesaikan pada mesin yang memegang sesi dan direkonsiliasi sebelum data diarsipkan.
