# CBT-RUST-01 · Kontrak API Rust v0.1

Kontrak ini adalah rancangan awal. Prefix yang diusulkan `/api/v1`. Semua response membawa `request_id`. Mutasi membawa `Idempotency-Key` dan `If-Match` bila resource memiliki version.

## Response standar

```json
{
  "data": {},
  "meta": {"request_id":"req_01", "next_cursor":null}
}
```

Error:

```json
{
  "error": {
    "code": "SESSION_REVISION_CONFLICT",
    "message": "Jawaban sudah berubah di perangkat lain.",
    "request_id": "req_01",
    "details": {"server_revision": 4}
  }
}
```

Status yang dipakai adalah 400 untuk format, 401 untuk session, 403 untuk scope, 404 untuk objek yang boleh diungkap, 409 untuk state/version/idempotency, 422 untuk validasi dan 429 untuk rate limit.

## Identity dan sinkronisasi

| Method | Endpoint | Scope | Catatan |
|---|---|---|---|
| GET | `/auth/login?return_to=` | publik | mulai OIDC state + PKCE |
| GET | `/auth/callback` | callback | tukar code, buat session cookie |
| POST | `/auth/logout` | session | cabut session dan device claim |
| GET | `/me` | session | role, school scope dan tugas |
| POST | `/sync/runs` | admin CBT | mulai cursor sinkronisasi |
| GET | `/sync/runs/{id}` | admin CBT | status per entitas dan konflik |
| POST | `/sync/runs/{id}/retry` | admin CBT | ulang error transient |

Sync payload hanya membawa data master minimum. Setiap external ID disertai school scope. Jika data menjadi tidak aktif, sesi ujian yang sudah diterbitkan tetap memakai snapshot.

## Bank soal dan import

| Method | Endpoint | Scope | Catatan |
|---|---|---|---|
| GET | `/question-banks` | guru scope | cursor, subject, grade, status |
| POST | `/question-banks` | guru scope | draft bank |
| GET | `/question-banks/{id}` | guru scope | metadata dan ringkasan |
| POST | `/questions` | guru scope | buat draft version 1 |
| GET | `/questions/{id}` | guru scope | metadata, tanpa key untuk preview umum |
| PUT | `/questions/{id}` | guru scope | hanya draft atau buat version baru |
| POST | `/questions/{id}/finalize` | guru scope | freeze versi |
| GET | `/questions/{id}/preview` | guru scope | proyeksi siswa tanpa key |
| POST | `/imports/questions` | guru scope | upload reference, validasi async |
| GET | `/imports/questions/{id}` | guru scope | progress dan summary |
| GET | `/imports/questions/{id}/errors` | guru scope | error per baris |

`POST /questions` menerima `question_type`, `body`, `options`, `media_ids`, `cp_code`, `cognitive_level`, `difficulty`, `weight`, `explanation`, dan `rubric` sesuai tipe. Kunci disimpan melalui service terpisah dan tidak disertakan dalam DTO siswa.

Implementasi `BE-CBT-04` saat ini menyediakan `GET/POST /question-banks`, `POST /questions`, `GET /questions/{id}`, `PUT /questions/{id}/key`, `POST /questions/{id}/finalize`, `POST /imports/questions`, dan `POST /media/prepare`. Endpoint media baru membuat metadata private dan object key acak; signed upload, magic-byte inspection, dan commit import ke bank soal tetap menjadi gate storage/import berikutnya.

Implementasi `BE-CBT-05` menyediakan `GET/POST /exams`, `POST /exams/{id}/questions`, `POST /exams/{id}/participants`, `POST /exams/{id}/rooms`, `POST /exams/{id}/rooms/{room_id}/token`, `GET /exams/{id}/readiness`, dan `POST /exams/{id}/publish`. Publish memerlukan butir final, total bobot 100, peserta, dan ruang. Token mentah hanya dikembalikan pada response penerbitan dan database hanya menyimpan hash.

Implementasi `BE-CBT-06` menyediakan `GET /student/exams/eligible`, `POST /student/exams/{id}/start`, `GET /student/sessions/{id}`, `GET /student/sessions/{id}/questions`, `PUT /student/sessions/{id}/answers/{question_id}`, `POST /student/sessions/{id}/heartbeat`, `POST /student/sessions/{id}/submit/prepare`, `POST /student/sessions/{id}/submit`, dan `GET /student/sessions/{id}/receipt`. Autosave menolak revisi lama dengan 409 dan submit mengembalikan receipt yang sama saat dipanggil ulang.

Implementasi `BE-CBT-07` menyediakan `GET /proctor/rooms`, `GET /proctor/rooms/{id}/monitor`, `GET /proctor/rooms/{id}/events?after=`, `WS /proctor/rooms/{id}/stream`, `POST /proctor/rooms/{id}/actions`, `POST /proctor/rooms/{id}/close`, dan `POST /student/sessions/{id}/violations`. Semua aksi membutuhkan alasan, expected version, operation ID, serta room scope; violation siswa hanya dapat dicatat untuk sesi miliknya.

## Pembuatan ujian

| Method | Endpoint | Scope | Catatan |
|---|---|---|---|
| GET | `/exams` | panitia/guru sesuai scope | status, period, subject, cursor |
| POST | `/exams` | panitia | buat draft |
| PATCH | `/exams/{id}` | panitia | edit draft dengan version |
| POST | `/exams/{id}/validate` | panitia | hasil semua pemeriksaan |
| POST | `/exams/{id}/publish` | panitia/coordinator | freeze exam version |
| POST | `/exams/{id}/cancel` | panitia/coordinator | hanya sebelum sesi aktif |
| POST | `/exams/{id}/participants` | panitia | snapshot siswa dan kelas |
| POST | `/exams/{id}/rooms` | panitia | kapasitas dan pengawas |
| PATCH | `/exams/{id}/schedule` | panitia | konflik jadwal wajib dikembalikan |
| GET | `/exams/{id}/readiness` | panitia | checklist sebelum publish |

Validation meliputi paket final, bobot 100, key lengkap, media, peserta aktif, room capacity, proctor assignment, schedule conflict, KKTP, result mode dan grade mapping. Publish gagal jika ada error blocking.

## Siswa dan sesi

| Method | Endpoint | Scope | Catatan |
|---|---|---|---|
| GET | `/student/exams/eligible` | siswa | hanya ujian peserta sendiri |
| POST | `/student/exams/{exam_id}/start` | siswa | token, jendela, device writer dan session |
| GET | `/student/sessions/{id}` | pemilik session | state, deadline, progress, last accepted revision |
| GET | `/student/sessions/{id}/questions?cursor=` | pemilik session | projection tanpa key |
| PUT | `/student/sessions/{id}/answers/{question_id}` | pemilik session | answer, base_revision, flagged |
| POST | `/student/sessions/{id}/heartbeat` | pemilik session | koneksi dan device state |
| POST | `/student/sessions/{id}/submit/prepare` | pemilik session | ringkasan kosong, partial, pending |
| POST | `/student/sessions/{id}/submit` | pemilik session | finalisasi atomik |
| GET | `/student/sessions/{id}/receipt` | pemilik session | bukti server |
| GET | `/student/sessions/{id}/result` | pemilik session | hanya setelah release_at |

Autosave response:

```json
{
  "data": {
    "question_id":"q_01",
    "accepted":true,
    "server_revision":4,
    "accepted_at":"2026-10-14T02:14:32Z"
  }
}
```

Jika `base_revision` lama, kembalikan 409 dan jangan menimpa jawaban. Submit memakai operation ID sehingga retry menerima receipt yang sama.

## Pengawas

| Method | Endpoint | Scope | Catatan |
|---|---|---|---|
| GET | `/proctor/rooms` | ruang tugas | daftar hari ini |
| GET | `/proctor/rooms/{id}/readiness` | ruang tugas | peserta, perangkat, token |
| POST | `/proctor/rooms/{id}/open` | ruang tugas | state prepared → open |
| POST | `/proctor/rooms/{id}/tokens` | ruang tugas | terbitkan/rotasi token |
| GET | `/proctor/rooms/{id}/monitor` | ruang tugas | snapshot tanpa jawaban |
| GET | `/proctor/rooms/{id}/events?after=` | ruang tugas | fallback cursor |
| WS | `/proctor/rooms/{id}/stream` | ruang tugas | event ordered per room |
| GET | `/proctor/sessions/{id}` | scope sesi | timeline minimal |
| POST | `/proctor/sessions/{id}/actions` | scope sesi | unlock, add_time, reset, force_finish |
| POST | `/proctor/rooms/{id}/close` | ruang tugas | rekonsiliasi dan close |
| POST | `/proctor/rooms/{id}/minutes` | ruang tugas | draft berita acara |

Action DTO wajib berisi `action_type`, `reason`, `expected_version`, `operation_id` dan parameter yang relevan. Server menolak aksi jika actor tidak memiliki room scope atau state tidak cocok.

## Koreksi, hasil dan integrasi nilai

| Method | Endpoint | Scope | Catatan |
|---|---|---|---|
| GET | `/grading/tasks` | guru pemeriksa | filter mapel, kelas, progress |
| GET | `/grading/tasks/{id}` | assignee scope | jawaban, rubrik dan riwayat |
| PUT | `/grading/tasks/{id}` | assignee scope | score dan comment |
| POST | `/exams/{id}/calculate` | teacher/coordinator | hitung ulang versi hasil |
| GET | `/exams/{id}/results` | grade scope | bedakan absent, pending, zero, final |
| POST | `/exams/{id}/approvals` | coordinator | approve atau reject dengan alasan |
| POST | `/exams/{id}/grade-sync` | coordinator | buat outbox job |
| GET | `/grade-sync/jobs/{id}` | grade scope | receipt per siswa |
| POST | `/grade-sync/jobs/{id}/retry` | grade scope | hanya item transient |

Payload internal yang dikirim worker membawa `job_id`, `exam_id`, `school_id`, `result_version`, dan daftar `items` (`result_id`, `student_external_id`, `value`, `max_value`). Pemetaan komponen/periode diambil dari konfigurasi ujian Laravel agar worker tidak dapat memilih buku nilai lain. Jawaban mentah, key, dan isi konseling tidak pernah dikirim.

## WebSocket event

Event publik ruang hanya memuat ID internal terbatas, status, progress, last_saved_at, violation_count dan connection_state.

```json
{"sequence":182,"type":"session.updated","room_id":"room_1","session_id":"sess_4","status":"locked","progress":62,"at":"2026-10-14T02:13:40Z"}
```

Client menyimpan `last_sequence`. Jika gap terdeteksi, ambil `/events?after=last_sequence`. Jika cursor sudah kedaluwarsa, ambil snapshot lalu berlangganan ulang.

## OpenAPI dan versioning

Implementasi BE-CBT-08 menyediakan `GET /grading/tasks`, `PUT /grading/tasks/{id}`, `POST /exams/{id}/calculate`, `GET /exams/{id}/results`, `POST /exams/{id}/approvals`, `POST /exams/{id}/grade-sync`, dan `GET /grade-sync/jobs/{id}`. Worker outbox Rust mengirim ke endpoint private Laravel `POST /api/v1/internal/cbt/grade-sync` dengan bearer service token dan `Idempotency-Key`. Laravel menyimpan receipt hash, memeriksa scope sekolah, memanggil `GradeRecorder`, dan mengembalikan receipt yang sama untuk kiriman ulang identik.

BE-CBT-10 menambahkan gate akses portal sekolah: `GET /cbt/access` mengembalikan status kunci per sekolah, sedangkan `PATCH /cbt/access` (permission `cbt.exam.manage`) mengunci atau membuka menu CBT siswa dengan alasan. Saat terkunci, endpoint daftar ujian siswa dan start-session menolak akses dengan kode `CBT_ACCESS_LOCKED` (HTTP 423); sesi yang sudah berjalan tidak dihapus atau diubah statusnya. Worker Rust menarik perubahan melalui endpoint private `GET /api/v1/internal/cbt/access-locks?updated_after=...`, menyimpan cursor, dan melakukan upsert `cbt_school_access_locks` secara monoton berbasis `updated_at`.

Kontrak v0.1 menjadi sumber generator client setelah disetujui. Breaking change memakai `/api/v2` atau header versi sesuai ADR. Tambah field nullable secara kompatibel. Jangan mengubah arti status, score atau receipt tanpa migration note, test contract dan pembaruan semua client.
