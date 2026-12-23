# Blueprint Web CBT Mandiri

Status: **Rancangan siap dipecah menjadi PR**  
ID utama: **ARCH-CBT-MANDIRI-01**  
Tanggal: 2026-12-22

Dokumen ini mematangkan pemisahan portal ujian berbasis komputer (CBT) dari Web Utama. Dokumen ini adalah rancangan implementasi, bukan klaim bahwa `apps/cbt`, SSO, atau deployment multi-server sudah tersedia.

## 1. Keputusan inti

CBT akan menjadi Web CBT Mandiri di `apps/cbt`, dengan domain operasional terpisah, misalnya `cbt.smplab.fadrean.web.id`. Web Utama tetap menjadi portal sekolah untuk administrasi umum, guru, dan siswa.

| Area | Web Utama (`apps/web`) | Web CBT Mandiri (`apps/cbt`) |
|---|---|---|
| Admin | Tombol **Buka Portal CBT** dan **Hasil Ujian** baca-saja | Bank soal, jadwal, ruang, kartu, token, monitor, berita acara |
| Guru | Tombol **Buka Portal CBT** dan **Hasil Ujian** baca-saja | Bank soal mapel, impor DOCX, koreksi esai, analisis, remedial, kirim nilai |
| Siswa | Tombol **Masuk Ujian CBT** dan **Hasil Ujian Saya** | Nomor Peserta + Token, dashboard ujian, pengerjaan, selesai |
| Pengawas | Tidak ada menu operasional | `/pengawas`, token ruang, status siswa, pelanggaran, aksi sesuai izin |
| Database | Tidak memiliki data CBT duplikat | Tidak memiliki database soal/nilai sendiri pada fase pertama |

Prinsipnya: satu sumber data, satu API inti, satu tempat kunci jawaban, dan satu alur nilai menuju Buku Nilai/Rapor.

## 2. Target arsitektur

```mermaid
flowchart LR
  U[Browser Admin/Guru/Siswa] --> M[Web Utama<br/>apps/web]
  U --> C[Web CBT Mandiri<br/>apps/cbt]
  M --> A[Laravel API Inti<br/>apps/api]
  C --> A
  A --> D[(PostgreSQL utama)]
  A --> R[(Redis + Queue)]
  A --> S[(S3/MinIO media)]
  C --> O[Observability]
  A --> O
```

### Deployment awal yang direkomendasikan

- **Server 1:** API Laravel, PostgreSQL, Redis, queue worker, Web Utama.
- **Server 2:** Web CBT stateless instance 1.
- **Server 3:** Web CBT stateless instance 2.
- **Server 4:** Web CBT stateless instance 3 atau standby/runner saat ujian.
- **Load balancer:** membagi trafik ke Server 2–4; tidak menyimpan sesi lokal.
- **HTTPS:** wajib untuk semua domain. Domain CBT harus masuk allowlist CORS dan Sanctum.

Pemisahan Web CBT mengurangi beban rendering dan navigasi Web Utama, tetapi **belum** membuat ujian tetap berjalan jika API/Database Server 1 mati. Mode offline lokal tetap menjadi fase terpisah setelah kebutuhan LAN dan sinkronisasi disepakati.

## 3. Alur peran

### 3.1 Admin/Operator CBT

1. Masuk Web Utama.
2. Klik **Buka Portal CBT**.
3. Web CBT menerima sesi melalui SSO tiket sekali pakai atau meminta login ulang bila SSO belum diaktifkan.
4. Admin membuat bank soal, ujian, paket, jadwal, ruang, pengawas, dan peserta.
5. Admin mencetak Kartu Peserta dan daftar Token Ruang.
6. Admin memantau semua ruang dan menerbitkan Berita Acara.

### 3.2 Guru

1. Membuka Portal CBT.
2. Melihat bank soal sesuai cakupan mapel/teaching assignment.
3. Membuat atau mengimpor soal, lalu memeriksa pratinjau.
4. Melihat jawaban uraian yang sudah masuk.
5. Mengoreksi, meninjau analisis butir, membuat remedial jika disetujui, lalu mengirim nilai ke Buku Nilai.

### 3.3 Siswa

1. Klik **Masuk Ujian CBT** dari Web Utama.
2. Masuk ke gerbang CBT.
3. Memasukkan **Nomor Peserta** dan **Token Pengawas**.
4. Server mencocokkan nomor peserta dengan akun siswa dan memverifikasi token ruang.
5. Siswa masuk Dashboard CBT, kemudian memilih ujian yang diizinkan.
6. Siswa mengerjakan pada layar fokus, autosave, heartbeat, dan deteksi anomali.
7. Siswa mengonfirmasi selesai; status dan nilai mengikuti kebijakan rilis sekolah.

Nomor Peserta tidak boleh menjadi satu-satunya autentikasi. Ia adalah verifikasi peserta tambahan setelah sesi akun/gerbang CBT, sedangkan token adalah otorisasi ruang yang diberikan pengawas.

### 3.4 Pengawas

1. Masuk ke `/pengawas` di Web CBT.
2. Memilih ruang yang ditugaskan.
3. Melihat token ruang, siswa hadir, progres, koneksi, waktu, pelanggaran, dan laporan soal.
4. Aksi buka kunci, tambah waktu, paksa kumpulkan, atau reset hanya muncul bila permission tersedia.
5. Semua aksi sensitif dicatat ke audit log.

## 4. Kontrak lintas aplikasi

### 4.1 Kontrak yang sudah ada dan dipertahankan

- API tetap di `/api/v1` Laravel.
- Data soal, ujian, peserta, sesi, jawaban, pelanggaran, dan nilai tetap memakai tabel/migrasi CBT yang ada.
- Kunci jawaban tidak pernah dikirim pada endpoint siswa.
- `ExamGradingService::publishToGradebook()` tetap menjadi jalur resmi pengiriman nilai.
- Endpoint sesi siswa tetap memverifikasi token di server.

### 4.2 Endpoint baru yang diusulkan

Endpoint berikut **belum diimplementasikan** dan harus dibuat melalui PR terpisah serta diperbarui di OpenAPI:

| Endpoint | Tujuan | Pengamanan |
|---|---|---|
| `POST /api/v1/cbt/sso/tickets` | Membuat tiket perpindahan Web Utama → Web CBT | Auth, permission, TTL 60 detik |
| `POST /api/v1/cbt/sso/exchange` | Menukar tiket menjadi sesi CBT | Publik terbatas, throttle, sekali pakai |
| `GET /api/v1/cbt/results-summary` | Hasil ujian baca-saja untuk Web Utama | Scope per role/user, tanpa kunci jawaban |
| `GET /api/v1/cbt/portal-config` | Konfigurasi tampilan non-rahasia | Auth, cache pendek |

Format tiket minimal:

```json
{
  "ticket": "opaque-random-value",
  "expires_in": 60,
  "target": "cbt",
  "role_context": "teacher"
}
```

Aturan tiket:

- Random minimal 32 byte dari CSPRNG.
- Disimpan dalam Redis sebagai hash, TTL maksimal 60 detik.
- Sekali pakai dengan operasi delete atomik.
- Terikat pada `user_id`, role context, audience `cbt`, dan nonce.
- Tidak berisi Bearer token dan tidak memakai token akses sebagai query parameter.
- Jika exchange gagal, tiket tidak boleh dicoba tanpa batas.

### 4.3 Hasil Ujian Web Utama

Halaman hasil hanya mengirim:

- judul ujian, mapel, tanggal, status selesai;
- nilai akhir bila kebijakan rilis mengizinkan;
- status `menunggu_koreksi`, `selesai`, atau `sudah_masuk_rapor`;
- tautan kembali ke Web CBT bila pengguna memiliki izin tindak lanjut.

Halaman ini tidak mengirim stem soal, pilihan benar, kunci jawaban, jawaban mentah, atau catatan pelanggaran detail kepada siswa.

## 5. Model sesi dan keamanan

### Login dan cookie

- SSO menggunakan tiket sekali pakai, bukan Bearer token di URL.
- Token akses disimpan sesuai mekanisme klien yang sudah disetujui; jangan menambah penyimpanan token di `localStorage`.
- Refresh cookie harus `HttpOnly`, `Secure`, `SameSite=Lax` atau kebijakan yang disetujui setelah uji lintas subdomain.
- `SANCTUM_STATEFUL_DOMAINS` dan CORS hanya memuat origin yang benar-benar dipakai.
- Logout dari Web CBT mencabut sesi CBT, tanpa otomatis menghapus seluruh sesi Web Utama kecuali kebijakan SSO menetapkannya.

### Siswa dan ujian

- Cakupan siswa selalu berasal dari user terautentikasi dan `student_id` di server.
- `student_number` hanya dicocokkan terhadap siswa yang sedang login.
- Token ruang memiliki batas percobaan dan tidak dikembalikan ulang kepada siswa.
- Start session idempoten untuk perangkat/sesi yang sah; resume memerlukan lock token.
- Jawaban autosave menggunakan idempotency/session lock agar retry jaringan tidak menggandakan data.
- Heartbeat dan timer memakai waktu server, bukan jam browser.

### Pengawas dan admin

- Permission tetap deny-by-default.
- Guru hanya melihat bank soal dan peserta dalam cakupan assignment-nya.
- Pengawas hanya melihat ruang yang ditugaskan.
- Admin CBT melihat lintas ruang sesuai permission `cbt.exam.read/manage`.
- Aksi sensitif menulis actor, target, ruang, alasan, timestamp UTC, request ID, dan hasil aksi ke audit log.

## 6. Struktur `apps/cbt` yang ditargetkan

```text
apps/cbt/
├─ src/app/
│  ├─ (auth)/masuk/page.tsx
│  ├─ (admin)/admin/page.tsx
│  ├─ (admin)/admin/bank-soal/page.tsx
│  ├─ (admin)/admin/ujian/page.tsx
│  ├─ (admin)/admin/ujian/[id]/kartu/page.tsx
│  ├─ (admin)/admin/monitor/page.tsx
│  ├─ (admin)/admin/berita-acara/[id]/page.tsx
│  ├─ (guru)/guru/page.tsx
│  ├─ (guru)/guru/soal/page.tsx
│  ├─ (guru)/guru/penilaian/[id]/page.tsx
│  ├─ (proctor)/pengawas/page.tsx
│  └─ (student)/siswa/
│     ├─ masuk/page.tsx
│     ├─ dashboard/page.tsx
│     ├─ ujian/[id]/page.tsx
│     └─ selesai/[id]/page.tsx
├─ src/features/cbt/
├─ src/lib/auth/
├─ src/lib/api/
├─ src/components/cbt/
├─ src/types/
├─ e2e/
├─ .env.example
└─ package.json
```

Pada fase migrasi, komponen CBT yang sudah lolos uji boleh dipindahkan melalui package bersama atau dipindahkan bertahap. Jangan melakukan copy besar tanpa menetapkan pemilik sumber; risiko dua versi halaman CBT harus dihindari.

## 7. Strategi migrasi tanpa memutus layanan

### Fase 0 — Kontrak dan keputusan

- Tetapkan domain CBT dan apakah SSO wajib untuk MVP.
- Tambahkan ADR ini ke review teknis.
- Bekukan kontrak API hasil ujian dan SSO.
- Tambahkan feature flag `CBT_STANDALONE_ENABLED=false` di Web Utama.

### Fase 1 — Shell mandiri

- Buat workspace `apps/cbt` dengan build, lint, typecheck, dan env terpisah.
- Buat `/healthz` dan `/readyz`; belum menerima trafik siswa.
- Buat login CBT dan guard role dasar.
- CI membangun Web Utama dan Web CBT secara terpisah.

### Fase 2 — Siswa dan Pengawas

- Pindahkan gerbang Nomor Peserta + Token, dashboard, layar soal, selesai, dan `/pengawas`.
- Tambahkan smoke test lintas origin.
- Jalankan pilot satu ruang menggunakan feature flag.

### Fase 3 — Admin dan Guru

- Pindahkan persiapan ujian, bank soal, kartu/token, koreksi, analisis, dan berita acara.
- Pastikan semua operasi tetap memakai API inti dan permission lama.
- Web Utama hanya menyisakan tombol dan Hasil Ujian.

### Fase 4 — Cutover bertahap

- Aktifkan per role, bukan sekaligus.
- Pertahankan redirect rute lama selama minimal satu siklus ujian.
- Pantau error rate, login, start-session, autosave, heartbeat, dan submit.
- Rollback cukup dengan mematikan feature flag/routing tanpa migrasi destruktif.

### Fase 5 — Optimasi kapasitas

- Jalankan load drill 500 siswa pada environment staging.
- Uji tiga instance Web CBT dan satu API inti.
- Baru setelah hasil stabil, tetapkan kapasitas resmi per ruang dan jumlah ruang serentak.

## 8. Non-functional requirements dan guardrail rilis

Target awal yang harus dikonfirmasi lewat load test, bukan diasumsikan:

- `healthz` Web CBT: 99% respons < 300 ms di jaringan internal.
- Halaman gerbang CBT: 95% first response < 1 detik di jaringan internal.
- `start-session`: p95 < 1,5 detik pada beban pilot.
- Autosave: p95 < 500 ms dan retry aman/idempoten.
- Tidak ada jawaban yang hilang setelah refresh atau putus jaringan singkat.
- Error rate submit < 0,5% pada load drill.
- Semua service memiliki correlation/request ID dan metrik status.

Gate rilis:

1. CI Web Utama dan Web CBT hijau.
2. PHPUnit security/ownership CBT hijau.
3. Vitest dan Playwright flow 4 role hijau.
4. Uji tiket SSO kadaluarsa dan replay ditolak.
5. Uji kunci jawaban tidak muncul pada response siswa.
6. Load drill memiliki laporan dan keputusan kapasitas.
7. Runbook rollback diuji sebelum hari ujian.

## 9. Rencana PR yang aman

| PR | Scope | Dampak produksi |
|---|---|---|
| PR-1 | ADR, blueprint, env contract, workspace shell | Tidak mengubah rute aktif |
| PR-2 | SSO ticket + results-summary API + tests | Endpoint baru, feature flag mati |
| PR-3 | Web CBT login, siswa, pengawas | Trafik pilot melalui flag |
| PR-4 | Admin/Guru CBT mandiri | Role rollout bertahap |
| PR-5 | Web Utama: tombol CBT + hasil baca-saja + redirect | Cutover terkontrol |
| PR-6 | Load test, observability, runbook, deployment | Persiapan rilis ujian |

Setiap PR harus di bawah satu tujuan jelas, tidak mengubah database secara duplikatif, dan tidak langsung mengaktifkan deploy produksi.

## 10. Keputusan yang wajib diberikan pemilik proyek

1. Domain final: `cbt.smplab.fadrean.web.id`, subdomain lain, atau domain LAN.
2. SSO wajib pada MVP atau login ulang boleh sebagai fallback.
3. Apakah nilai siswa langsung terlihat setelah submit atau menunggu rilis guru/admin.
4. Maksimum siswa per ruang dan maksimum ruang serentak untuk load test.
5. Apakah Web CBT Server 2–4 berada di LAN sekolah, VPS, atau kombinasi.
6. Retensi data pelanggaran, jawaban mentah, dan audit log.
7. Jadwal pilot serta siapa yang menyetujui cutover.

Tanpa tujuh keputusan ini, pekerjaan aman yang dapat dimulai hanya Fase 0 dan Fase 1 shell; jangan memindahkan seluruh modul atau mengaktifkan SSO produksi berdasarkan asumsi.

