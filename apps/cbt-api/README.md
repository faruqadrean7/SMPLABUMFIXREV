# SISTLABUM CBT API

Service Rust standalone untuk CBT. Tahap `BE-CBT-01` hanya menyediakan fondasi runtime:

- konfigurasi environment tanpa secret di repository;
- endpoint liveness `GET /health`;
- endpoint readiness `GET /ready`;
- PostgreSQL pool SQLx dan migration `migrations/0001_cbt_master.sql`;
- `X-Request-Id` yang dibuat atau diteruskan;
- structured tracing dan header keamanan minimum;
- test unit untuk health dan readiness.
- fondasi login OIDC authorization URL + PKCE dan session lookup berbasis cookie.

Jalankan dari direktori ini:

```bash
cargo test
cargo run
```

`/health` tidak bergantung pada konfigurasi layanan. `/ready` mengembalikan `503` sampai `CBT_DATABASE_URL`, koneksi database, dan `CBT_OIDC_ISSUER` tersedia. Migration hanya berjalan saat `CBT_RUN_MIGRATIONS=true`; default-nya `false` agar deployment production memakai langkah migration terkontrol.

Migration tahap ini membuat master snapshot yang dibutuhkan CBT: sync run/cursor, mapping identitas OIDC, pengguna minimal, kelas, mata pelajaran, penugasan guru, periode nilai, dan komponen nilai.

Bank soal menyediakan `GET/POST /question-banks`, `POST /questions`, `GET /questions/{id}`, `PUT /questions/{id}/key`, `POST /questions/{id}/finalize`, dan `POST /imports/questions`. Response butir tidak pernah menyertakan kunci jawaban. `POST /media/prepare` hanya menyimpan metadata private dan object key acak; adapter signed-upload object storage masih perlu dihubungkan sebelum produksi.

Delivery ujian menyediakan `GET/POST /exams`, tambah butir, peserta, ruang, readiness, publish, dan token ruang sekali tampil. Publish ditolak jika bobot paket bukan 100, belum ada peserta, atau belum ada ruang. Token ruang disimpan sebagai hash dan masa berlaku maksimal 15 menit atau sampai akhir ujian.

Flow siswa menyediakan `GET /student/exams/eligible`, `POST /student/exams/{id}/start`, baca sesi/soal, autosave jawaban, heartbeat, submit prepare, submit, dan receipt. Timer dihitung server, jawaban memakai `base_revision` + `operation_id`, dan projection soal tidak memuat kunci jawaban.

Monitoring pengawas menyediakan daftar ruang, snapshot monitor, event cursor, WebSocket stream, aksi `unlock/add_time/reset/force_finish`, dan penutupan ruang. Akses proctor dibatasi assignment aktif; coordinator/committee/admin memiliki scope sekolah. Event publik hanya memuat status, progress, heartbeat, dan violation count—bukan jawaban.

Grading menyediakan kalkulasi skor objektif server-side, task koreksi manual untuk uraian, hasil ujian berversi, approval koordinator, dan pembuatan job sinkronisasi nilai. `POST /exams/{id}/grade-sync` hanya mengantrikan item approved ke outbox `laravel_gradebook`; worker HTTP, autentikasi service-to-service, retry transient, dan receipt Laravel harus diselesaikan sebelum produksi.

Hardening BE-CBT-09 tersedia sebagai artefak operasional: load gate k6 500 peserta di `tests/load/cbt-500-students.js`, failure drill di `scripts/failure-drill.sh`, dan verifikasi backup/restore di `scripts/backup-restore-check.sh`. Semua script staging-only dan tidak memuat credential.

Portal sekolah memiliki BE-CBT-10 access gate per sekolah melalui `GET/PATCH /cbt/access`. Admin dengan permission `cbt.exam.manage` dapat mengunci menu CBT di luar jadwal; API siswa mengembalikan `CBT_ACCESS_LOCKED` sampai akses dibuka kembali. Enforcement utama berada di API portal Laravel karena portal siswa dan pengaturan admin saat ini menggunakan API tersebut.

Sinkronisasi ERP dijalankan oleh worker bawaan proses Rust jika `CBT_LARAVEL_BASE_URL` dan `CBT_LARAVEL_SERVICE_TOKEN` diisi. Worker menarik perubahan kunci dari `GET /api/v1/internal/cbt/access-locks`, lalu mengirim outbox `grade.sync.requested` ke `POST /api/v1/internal/cbt/grade-sync`. Laravel memvalidasi sekolah/ujian/peserta, memanggil `GradeRecorder`, menyimpan receipt idempoten, dan menolak periode buku nilai yang terkunci. Token layanan harus sama dengan `CBT_RUST_SERVICE_TOKEN` di Laravel dan tidak boleh ditulis ke repository.

`GET /auth/login` menolak `return_to` eksternal dan hanya membuat redirect jika provider, database, dan secret session tersedia. Callback melakukan discovery provider, token exchange dengan PKCE, verifikasi signature/issuer/audience/nonce ID token, pengecekan access-token hash bila tersedia, mapping `sub` ke identitas sekolah, lalu membuat session cookie. Callback menolak replay state dan akun yang belum dipetakan.
