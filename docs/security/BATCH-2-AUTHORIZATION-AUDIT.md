# SISTLABUM — Batch 2 Authorization, IDOR & Private Resource Security Audit

**Tanggal Audit:** 2026-11-29  
**Auditor:** Application Security Engineer & Laravel Security Auditor  
**Mode:** Read-Only Static & Targeted Test Verification  
**Commit Audited:** `c31a2d895767b48e31a5f3cb2aecd5282b645466` (`develop`)

---

## 1. Executive Summary

Audit read-only terhadap lapisan otorisasi, isolasi kepemilikan resource (*object-level authorization*), penyimpanan berkas privat, tanda tangan tamu publik, serta mekanisme kunci perangkat ujian CBT menemukan **5 celah keamanan utama terkonfirmasi** sesuai fokus Batch 2 ditambah **4 temuan otorisasi terkait yang berhubungan langsung**:

- **Terkonfirmasi Kritis:**
  1. `GET /api/v1/journals` dan `GET /api/v1/journals/{id}` membocorkan seluruh jurnal guru beserta data pribadi siswa (`full_name`, `nis`, `nisn`, `gender`, `birth_place`, `birth_date`, `religion`, `address`, `user.email`, `user.phone`, status presensi & catatan) kepada pengguna non-guru (termasuk siswa/wali murid/tamu) maupun guru lain karena ketiadaan pemeriksaan kepemilikan/peran di `AcademicJournalService::getJournal` dan celah logika scoping di `listJournals`.
  2. `FileStorageService::authorizeFileAccess` (Rule #8) mengizinkan setiap pengguna ber-role civitas (termasuk siswa kelas lain/program lain) untuk mengunduh berkas privat `LearningMaterial`, `TeachingMaterial`, `Assignment`, `ProgramMaterial`, dan `ProgramTask` melalui `GET /api/v1/files/{id}/url`, sementara `LmsService` tidak memverifikasi kepemilikan `file_id` pada materi, tugas, maupun pengumpulan tugas (*arbitrary private file IDOR*).
- **Terkonfirmasi Tinggi:**
  3. `GuestService::attachSignature` pada `POST /api/v1/public/guests/{id}/signature` mem-bypass validasi `signature_token` sepenuhnya ketika entri cache `guest_signature_token:{id}` kedaluwarsa (> 12 jam) atau hilang dan pemanggil tidak mengirim `signature_token`.
  4. `ExamSessionService::verifySessionDeviceLock` memungkinkan bypass kunci perangkat tunggal CBT apabila sesi dimulai dengan `device_fingerprint` kosong (`null`) atau ketika pemanggil mengirim `X-Device-Fingerprint` tanpa `X-Exam-Session-Token` (dan `GET /session-questions` mengembalikan `session_lock_token` dalam respons).
  5. `TeacherMaterialSecurityFeatureTest::test_private_material_file_signed_url_security` gagal (`200` alih-alih `403`) karena `FileStorageService::getFileUrl` menjepit `$ttlSeconds = -60` naik menjadi `+30` detik.
  6. **Temuan Terkait:** `QuestionBankService::listQuestionBanks`, `listQuestions`, dan `createQuestion` memungkinkan guru lintas kepemilikan membaca seluruh soal (beserta `is_correct`/`match_key` dan `explanation`) dan menyisipkan soal ke bank soal guru lain.

---

## 2. Git Baseline dan Working Tree

- **Branch aktif:** `develop` tracking `origin/develop`
- **Commit `HEAD`:** `c31a2d895767b48e31a5f3cb2aecd5282b645466` (`fix(security,timezone): selesaikan Batch 1 production critical fix`)
- **Commit `origin/develop`:** `c31a2d895767b48e31a5f3cb2aecd5282b645466` (`ahead 0, behind 0`)
- **Working tree sebelum pembuatan dokumen:** Bersih (`git status -s` kosong, tidak ada modifikasi kode Batch 1 maupun perubahan pengguna yang tertimpa).
- **Status Batch 1:** Tidak diubah dan tidak di-revert.

---

## 3. Temuan per Endpoint dan Resource

Klasifikasi status verifikasi:
- **[TERKONFIRMASI]:** Dibuktikan langsung dari pembacaan kode sumber dan/atau eksekusi test.
- **[INDIKASI]:** Celah teramati di kode pada modul terkait yang berhubungan dengan jalur otorisasi yang diaudit, tetapi belum diuji lewat skenario eksplisit terpisah.
- **[BELUM DAPAT DIVERIFIKASI]:** Memerlukan uji runtime terintegrasi di lingkungan produksi/staging (mis. perilaku browser lintas tab/cache Redis nyata saat eviksi).

### A. Jurnal Mengajar (`GET /api/v1/journals`, `GET /api/v1/journals/{id}`) — **[TERKONFIRMASI]**
1. **`GET /api/v1/journals/{id}` tanpa otorisasi & mengekspos PII siswa:**
   - Route hanya memakai `auth:sanctum` tanpa middleware permission.
   - `AcademicJournalService::getJournal` tidak memeriksa peran, kepemilikan `teacher_id`, maupun `school_id` (parameter `$request` tidak dipakai).
   - Relasi `attendances.student.user` ikut diserialisasi; `Student::$hidden` hanya menyembunyikan `nik_enc` dan `nik_hash`, sedangkan `User::$hidden` hanya menyembunyikan `password_hash`, `two_factor_secret`, `two_factor_recovery_codes`. Akibatnya alamat rumah, tempat/tanggal lahir, agama, NIS/NISN, email, nomor telepon, dan catatan presensi siswa terbuka untuk user terautentikasi mana pun.
   - `JournalController::show` tidak menangkap `HttpException`, sehingga `abort(403)` / `HttpException(403)` dari service akan jatuh ke blok `catch (Throwable)` dan mengembalikan HTTP `500`.
2. **`GET /api/v1/journals` lolos scoping untuk pengguna non-guru:**
   - Kondisi `if (! $isAdmin && $teacher)` terlewati apabila `$teacher === null` (mis. `student`, `guardian`, `guest`, `librarian`, `facility_staff`), sehingga seluruh daftar jurnal semua kelas dikembalikan tanpa filter.
   - Selain itu, `hasPermission('academic.journal.read')` dianggap `$isAdmin = true` — padahal peran guru biasa juga dapat memiliki `academic.journal.read` (terbukti di `JournalTest.php:61`), yang membuat guru bisa membaca jurnal guru lain.
3. **[INDIKASI]** `GET /api/v1/extracurricular-journals/{id}` (`routes/api/student_affairs.php:79-86`, `ExtracurricularService::getJournal:278-281`) memanggil `findOrFail($id)` tanpa cek keanggotaan pembina/siswa pada ekskul terkait.

### B. Materi Privat, Signed URL & LMS `file_id` — **[TERKONFIRMASI]**
1. **`TeacherMaterialSecurityFeatureTest` gagal di skenario expired signed URL (`line 198`):**
   - Test memanggil `$storageService->getFileUrl($fileId, $this->userMtk, -60)` lalu mengakses URL yang dihasilkan dan mengharapkan `403`, tetapi menerima `200`.
   - Penyebab: `FileStorageService::getFileUrl` (`L292`) selalu menjepit `$ttlSeconds = max(30, min($ttlSeconds, 300))`, sehingga `-60` berubah menjadi `+30` detik (URL belum kedaluwarsa).
   - Catatan kompatibilitas penting: `FileStorageIdorTest::test_p0_03_signed_url_ttl_is_strictly_clamped_between_30_and_300_seconds` (`L249-270`) secara eksplisit menguji bahwa `ttl=0` dijepit menjadi `30`. Jadi perilaku clamp pada `getFileUrl` sengaja dibuat untuk produksi; yang keliru adalah metode simulasi URL kedaluwarsa pada `TeacherMaterialSecurityFeatureTest`.
2. **Bypass kelas/program/sekolah di `FileStorageService::authorizeFileAccess` (Rule #8):**
   - `FileStorageService::authorizeFileAccess` (`L534-547`) mengizinkan siapa pun yang memiliki salah satu peran `['teacher', 'homeroom', 'counselor', 'student', 'guardian', 'admin_tu', 'student_affairs']` untuk mendapatkan signed URL (`GET /api/v1/files/{id}/url`) atas file milik `LearningMaterial`, `TeachingMaterial`, `Assignment`, `ProgramMaterial`, `ProgramTask`, `Announcement`, maupun `Trip` **tanpa memeriksa** kecocokan `class_id`, `assigned_student_id`, `program_type`, atau `school_id`.
   - Akibatnya, siswa kelas 7-B (yang sudah ditolak `403` pada `GET /api/v1/materials/{id}`) tetap bisa mengunduh file PDF privat materi kelas 7-A bila mengetahui `file_id`-nya.
   - Rule #8 juga dievaluasi sebelum Rule #9 (`Ticket`, `Partnership`, `LibraryBook`), sehingga penautan `file_id` secara tidak sah ke objek LMS akan membuka akses unduh berkas modul lain kepada seluruh civitas.
   - Berkas download via `GET /api/v1/files/{id}/download` (`downloadSigned`) bersifat *bearerless signed URL* (valid 30–300 detik untuk `<img>`/`<a>`); artinya selama TTL aktif, URL bertanda tangan yang sudah terbit masih bisa diakses oleh siapa pun yang memegang URL lengkap (risiko rendah–menengah selama TTL 5 menit dijaga dan `getFileUrl` hanya menerbitkan URL untuk pemilik yang sah).
3. **`LmsService` tidak memvalidasi kepemilikan `file_id` & penugasan kelas guru:**
   - `StoreMaterialRequest`, `UpdateMaterialRequest`, `StoreAssignmentRequest`, `UpdateAssignmentRequest`, dan `SubmitAssignmentRequest` hanya memvalidasi `exists:files,id`.
   - `LmsService::createMaterial`, `updateMaterial`, `createAssignment`, `updateAssignment`, dan `submitAssignment` menerima `$data['file_id']` mentah tanpa memeriksa `$file->owner_id` maupun `school_id`. Siswa yang terdaftar di satu kelas dapat melampirkan `file_id` milik guru/pengguna lain ke pengumpulan tugasnya (`AssignmentSubmission`), lalu `FileStorageService` Rule #7a mengizinkan siswa itu mengunduhnya.
   - `LmsService::createMaterial` & `createAssignment` tidak memverifikasi bahwa guru tersebut mengajar `class_id` / `subject_id` tujuan (berbeda dengan `TeacherLmsController` yang memanggil `verifyClassAccess`/`verifySubjectAccess`).
   - `LmsService::listMaterials`, `getMaterialDetail`, `listAssignments`, `getAssignmentDetail`, serta `AssignmentController::withoutGradeComponent` tidak memblokir pengguna tanpa profil siswa/wali/guru (mis. `guest` atau staf non-akademik), dan `getMaterialDetail`/`getAssignmentDetail` belum memeriksa ruang lingkup `guardian`.
4. **Perangkat Ajar (`TeachingMaterialService`):**
   - `listTeachingMaterials` dan `getTeachingMaterialDetail` (`routes/api/academic.php:92-101`) belum membatasi akses peran tamu/luar civitas maupun `school_id`.
   - `TeachingMaterialService::authorizeFileAttachmentOwnership` mengizinkan `isAcademicAdmin` melampirkan `file_id` tanpa memeriksa `school_id` atau kepemilikan file; `TeachingMaterialController` juga belum menangani `ModelNotFoundException` jika `file_id` tidak ditemukan di dalam service.
   - **[INDIKASI]** `ExtracurricularService::createDocument` (`L374`) dan `DownloadService::createDownload` (`L76`) juga menerima `file_id` tanpa verifikasi kepemilikan eksplisit.

### C. Guest Signature (`POST /api/v1/public/guests/{id}/signature`) — **[TERKONFIRMASI]**
1. **Authentication/Token Bypass saat cache `guest_signature_token:{id}` kedaluwarsa (> 12 jam) atau cache miss:**
   - `registerGuest` menyimpan hash SHA-256 `signature_token` hanya di `Cache::put(..., 12 jam)` (tidak disimpan di tabel `guests`).
   - Pada `GuestService::attachSignature` (`L240-250`), jika `Cache::get($tokenCacheKey)` bernilai `null` dan pemanggil tidak mengirim `signature_token` (`$providedToken === ''`), baik blok `if ($expectedTokenHash !== null)` maupun `elseif ($providedToken !== '')` terlewati seluruhnya. Akibatnya endpoint publik tanpa login langsung memproses dan menyimpan tanda tangan (`201 Created`).
   - Ironisnya, tamu sah yang membawa token kedaluwarsa setelah 12 jam justru ditolak `403`, sedangkan penyerang yang menghapus field `signature_token` berhasil menandatangani kunjungan.
2. **Kondisi Race TOCTOU & Pembersihan Cache Checkout:**
   - Pengecekan cache token dan `$guest->signature_file_id !== null` dilakukan di luar `DB::transaction`/`lockForUpdate()`, dan `Cache::forget` baru dipanggil di akhir transaksi setelah menulis file.
   - `checkoutGuest` tidak menghapus key cache token (namun terhalang oleh cek `$guest->check_out !== null` pada `L252`).
3. **[INDIKASI]** Pada `registerGuest` (`L39, L44-82`), tidak ada validasi konsistensi antara `target_user_id` dan `school_id` publik, sehingga input publik dapat memicu notifikasi ke `target_user_id` lintas sekolah.

### D. CBT Device Fingerprint & Session Lock (`ExamSessionService`) — **[TERKONFIRMASI]**
1. **Bypass kunci sesi ketika `device_fingerprint` awal kosong (`null`):**
   - Pada `startOrResumeSession`, jika klien memulai ujian tanpa mengirim `device_fingerprint` (`$incomingFingerprint === ''`), `$session->device_fingerprint` tersimpan `null`.
   - Pada `verifySessionDeviceLock` (`L1492-1521`), blok penolak permintaan tanpa token/fingerprint (`L1517`) mensyaratkan `! empty($session->device_fingerprint)`. Maka selama `device_fingerprint` bernilai `null`, perangkat kedua dapat mengakses `session-questions`, `save-answer`, `finish-session`, dan `heartbeat` tanpa `X-Exam-Session-Token` maupun `X-Device-Fingerprint`, bahkan mengambil `session_lock_token` baru dari respons `GET /session-questions` (`L413`).
2. **Bypass verifikasi `X-Exam-Session-Token` dengan mengirim `X-Device-Fingerprint` yang sama / dipalsukan:**
   - `verifySessionDeviceLock` (`L1502-1520`) hanya memverifikasi `session_lock_token` **jika** header `X-Exam-Session-Token` dikirim tidak kosong. Bila pemanggil mengosongkan `X-Exam-Session-Token` dan hanya mengirim `X-Device-Fingerprint` yang cocok (termasuk fallback `'web-ephemeral'` atau fingerprint yang disalin dari klien), seluruh pemeriksaan lolos dan `GET /session-questions` (`L413`) membocorkan `session_lock_token` asli sesi tersebut.
3. **Jendela tanpa proteksi pasca `unlock` / `reset` oleh pengawas:**
   - `unlockOrManageSession` (`L757-763`, `L784-796`) mengosongkan `session_lock_token`, `device_fingerprint`, dan `user_agent` menjadi `null`. Sebelum `start-session` dipanggil ulang, pemanggilan endpoint sesi berikutnya (termasuk bila penyerang mengirim token acak karena `L1503` memeriksa `! empty($session->session_lock_token)`) tidak ditolak oleh `verifySessionDeviceLock`.
4. **Inkonsistensi `recordHeartbeat` & pengecualian peran admin + `logViolation`:**
   - `recordHeartbeat` (`L1133`, `L1211-1214`) membaca `device_fingerprint` hanya dari body (bukan header `X-Device-Fingerprint`), dan menimpa `$session->user_agent` serta mengisi `$session->device_fingerprint` bila sebelumnya null.
   - `recordHeartbeat` (`L1117-1121`) dan `verifySessionDeviceLock` (`L1495-1497`) membebaskan role `admin`/`super_admin` dari cek kepemilikan/lock, dan `logViolation` (`L579-600`) belum memanggil `verifySessionDeviceLock`.
5. **[BELUM DAPAT DIVERIFIKASI SECARA LIVE BROWSER]** Perilaku pemulihan tab siswa (`ujian/[id]/page.tsx`) saat browser crash/tab tertutup di produksi bergantung pada `window.sessionStorage` (`cbt-api.ts:17-58`): saat ini klien langsung memanggil `GET /session-questions` sebelum `start-session` ketika tab baru dibuka (`ujian/[id]/page.tsx:367`), mengandalkan fallback pengembalian `session_lock_token` tanpa header.

### E. Risiko Authorization Bypass Terkait Lainnya — **[TERKONFIRMASI / INDIKASI]**
1. **`QuestionBankService` (`listQuestionBanks`, `listQuestions`, `createQuestion`) — [TERKONFIRMASI]:**
   - `GET /question-banks` dan `GET /questions` (`QuestionBankService.php:23-43, 151-200`) tidak menyaring `owner_id`, `school_id`, maupun `TeachingAssignment`, dan mengembalikan opsi jawaban (`is_correct`, `match_key`) kepada guru mana pun dengan izin `cbt.bank.write`.
   - `createQuestion` (`L205-245`) tidak memanggil `verifyBankAccess($bank, $user, true)`, sehingga guru A dapat memasukkan butir soal ke `QuestionBank` milik guru B.
2. **`ExamSessionService::getExamReview` (`L1341-1351`) — [INDIKASI]:**
   - Hanya memblokir/menunda review bila `show_result_mode` bernilai `'never'` atau `'after_release'`; nilai mode lain selain daftar whitelist tidak ditahan sebelum ujian dirilis.
3. **`ExamService::enrollParticipants` (`L278-296, 327-341`) — [INDIKASI]:**
   - Fallback `Room::first()` dan query siswa tidak memfilter `$exam->school_id`.

---

## 4. Bukti Kode: File, Class, Method, dan Baris Terkait

| Area | File | Class & Method | Baris | Bukti Ringkas |
|---|---|---|---|---|
| Jurnal Route | `apps/api/routes/api/academic.php` | Route `journals` | `49-50` | `GET /journals` & `GET /journals/{id}` tanpa `permission:` |
| Jurnal Controller | `apps/api/app/Http/Controllers/Api/V1/JournalController.php` | `JournalController::show` | `71-84` | Tidak ada `catch (HttpException)` |
| Jurnal Service | `apps/api/app/Services/AcademicJournalService.php` | `listJournals`, `getJournal` | `23-43, 81-91` | `! $isAdmin && $teacher` lolos bila `$teacher === null`; `getJournal` mengabaikan `$request` |
| File Signed URL | `apps/api/app/Services/Storage/FileStorageService.php` | `getFileUrl`, `downloadSigned`, `authorizeFileAccess` | `290-307, 337-348, 534-547` | Clamp `max(30, ...)` membuat test `-60` gagal; Rule #8 izinkan seluruh civitas tanpa cek kelas/program |
| Test Materi Privat | `apps/api/tests/Feature/Teacher/TeacherMaterialSecurityFeatureTest.php` | `test_private_material_file_signed_url_security` | `160-199` | Memanggil `getFileUrl($fileId, $userMtk, -60)` dan menguji HTTP `403` |
| LMS `file_id` & Scope | `apps/api/app/Services/LmsService.php` | `listMaterials`, `createMaterial`, `updateMaterial`, `listAssignments`, `createAssignment`, `updateAssignment`, `submitAssignment` | `45-56, 93-127, 155-202, 283-292, 343-380, 444-464, 598-636` | Tidak memvalidasi `$file->owner_id`; tidak cek `verifyClassAccess` saat `create*`; `list*` terbuka bagi user non-siswa/non-ortu |
| Perangkat Ajar | `apps/api/app/Services/TeachingMaterialService.php` | `listTeachingMaterials`, `getTeachingMaterialDetail`, `authorizeFileAttachmentOwnership` | `20-53, 124-135, 293-303` | Read tanpa filter `school_id`/role |
| Guest Signature | `apps/api/app/Services/GuestService.php` | `registerGuest`, `attachSignature` | `55-60, 239-250, 320-322` | Token hanya di `Cache` 12 jam; `if ($expectedTokenHash !== null) ... elseif ($providedToken !== '')` lolos bila keduanya kosong |
| CBT Lock | `apps/api/app/Services/Cbt/ExamSessionService.php` | `startOrResumeSession`, `getSessionQuestions`, `unlockOrManageSession`, `logViolation`, `recordHeartbeat`, `verifySessionDeviceLock` | `101-183, 413, 579-600, 757-796, 1116-1215, 1492-1521` | Null `device_fingerprint` / tokenless bypass; `GET /session-questions` bocorkan `session_lock_token`; window null pasca `unlock` |
| CBT Client Web | `apps/web/src/features/cbt/cbt-api.ts`, `apps/web/src/lib/api/api-client.ts`, `apps/web/src/app/(portal)/portal/siswa/ujian/[id]/page.tsx` | `cbtSessionLock`, interceptor, `ujian/[id]` | `cbt-api.ts:17-58`, `api-client.ts:76-95`, `ujian/[id]:367-382` | Lock & fingerprint disimpan di `sessionStorage`; load halaman memanggil `getStudentSessionQuestions` lebih dulu |
| Bank Soal CBT | `apps/api/app/Services/QuestionBankService.php` | `listQuestionBanks`, `listQuestions`, `createQuestion` | `23-43, 151-245` | Tanpa filter `owner_id`/`school_id`; `createQuestion` tidak memanggil `verifyBankAccess` |

---

## 5. Attack Scenario yang Realistis

1. **Pencurian PII Siswa & Rekap Kehadiran lewat Jurnal (`GET /journals` -> `GET /journals/{id}`):**
   Siswa/tamu terautentikasi memanggil `GET /api/v1/journals` untuk mengumpulkan daftar `id` jurnal semua rombel, lalu memanggil `GET /api/v1/journals/{id}` untuk mengekstrak `address`, `birth_place`, `birth_date`, `nisn`, `user.phone`, `user.email`, serta riwayat ketidakhadiran seluruh siswa di sekolah.
2. **Unduh Materi Kelas/Program Lain & Eksfiltrasi File Privat via LMS `file_id`:**
   - *Varian A:* Siswa kelas 7-B yang ditolak `GET /api/v1/materials/{id}` mengambil `file_id` lalu memanggil `GET /api/v1/files/{file_id}/url` (lolos Rule #8 `FileStorageService`) untuk mengunduh PDF modul 7-A atau materi individu program Inklusi/Tahfidz.
   - *Varian B:* Siswa mengunggah tugas via `POST /api/v1/me/tasks/{id}/submit` dengan menyisipkan UUID `file_id` privat milik guru/staf lain yang dibuat via presign. `LmsService::submitAssignment` mengaitkan `file_id` ke `AssignmentSubmission` siswa tersebut sehingga siswa berhak mengunduhnya via Rule #7a `FileStorageService`.
3. **Pemalsuan Tanda Tangan Kunjungan Tamu Setelah 12 Jam / Cache Reset:**
   Penyerang tanpa autentikasi mengirim `POST /api/v1/public/guests/{guest_id}/signature` hanya berisi `signature_data` (tanpa field/header `signature_token`) setelah cache 12 jam kedaluwarsa atau bila cache di-flush. Pemeriksaan token terlewati seluruhnya dan kunjungan tamu tercatat memiliki tanda tangan palsu.
4. **Pengambilalihan / Joki Sesi CBT (`ExamSessionService`):**
   - *Varian A:* Peserta memulai sesi ujian (`POST /start-session`) tanpa header `X-Device-Fingerprint` (`device_fingerprint` tersimpan `null`). Joki di perangkat lain memanggil `GET /session-questions` tanpa header lock maupun fingerprint → mendapat soal serta `session_lock_token`, lalu mengirim jawaban dan `finish-session`.
   - *Varian B:* Peserta mengirim `X-Device-Fingerprint` yang sama/tertebak (mis. `web-ephemeral`) tanpa `X-Exam-Session-Token` → lolos `verifySessionDeviceLock` dan membaca `session_lock_token` dari respons `GET /session-questions`.
5. **Membaca Kunci Jawaban & Menyisipkan Soal ke Bank Soal Guru Lain:**
   Guru dengan izin `cbt.bank.write` memanggil `GET /api/v1/questions?bank_id=<bank_guru_lain>` atau `POST /api/v1/questions` dengan `bank_id` milik guru lain.

---

## 6. Dampak dan Tingkat Risiko

| ID | Temuan | Dampak Operasional & Privasi | Tingkat Risiko |
|---|---|---|---|
| `B2-01` | IDOR `GET /journals` & `GET /journals/{id}` | Kebocoran masif PII anak (alamat, TTL, kontak, NISN) & catatan absensi | **Critical** |
| `B2-02` | `FileStorageService` Rule #8 + `LmsService` `file_id` IDOR | Akses file privat lintas kelas/program/pengguna & potensi eksfiltrasi lampiran sensitif | **Critical** |
| `B2-03` | `QuestionBankService` baca kunci & tulis soal lintas guru | Kebocoran kunci jawaban ujian CBT (`is_correct`/`match_key`) antar guru & manipulasi bank soal | **High** |
| `B2-04` | `GuestService` token bypass saat cache > 12 jam / miss | Pemalsuan tanda tangan digital buku tamu oleh pihak eksternal tanpa token | **High** |
| `B2-05` | `ExamSessionService` bypass lock saat fingerprint kosong / tokenless | Joki / pemakaian bersamaan akun CBT pada lebih dari satu perangkat | **High** |
| `B2-06` | `TeacherMaterialSecurityFeatureTest` gagal (`200` vs `403`) | Uji regresi keamanan materi privat merah di CI suite penuh | **Medium** |
| `B2-07` | `TeachingMaterialService` & `AssignmentController::withoutGradeComponent` read tanpa filter role/sekolah | Enumerasi perangkat ajar & daftar tugas oleh role non-terkait | **Medium** |
| `B2-08` | `ExamSessionService` jendela null pasca `unlock`/`reset` & `logViolation` tanpa lock | Stale tab/pihak luar bisa memicu pelanggaran atau mengakses sebelum `start-session` ulang | **Medium** |
| `B2-09` | `ExamSessionService::getExamReview` mode tak dikenal & `ExamService` cross-school room | Kebocoran review ujian / ketidakcocokan sekolah bila multi-tenant aktif | **Low–Medium** |

---

## 7. Kondisi yang Sudah Aman

- **Isolasi Kunci Jawaban Siswa saat Ujian (`getSessionQuestions` & `ExamSyncService`):** `is_correct`, `is_correct_hash`, dan `match_key` disaring ketat sebelum dikirim ke siswa atau node sinkronisasi offline.
- **Kerahasiaan Konseling BK & Pengaduan Anonim:** Pengaduan anonim menghapus `reporter_user_id`, tidak mencatat IP/user-agent di `AuditLog`, menghapus metadata EXIF/GPS gambar via GD re-encode, dan mengenkripsi kolom sensitif.
- **Operasi Tulis Jurnal (`POST`/`PUT`/`DELETE /journals`):** Sudah dilindungi `permission:academic.journal.write` dan validasi kepemilikan `teacher_id` + batas hari edit.
- **Portal Guru `TeacherAttendanceController`:** Endpoint `/me/teacher/journals` dan `/me/teacher/attendance-sessions` sudah memaksa profil `Teacher`, memfilter `teacher_id`, dan hanya mengembalikan ringkasan absensi siswa tanpa `user`/alamat/TTL.
- **Kontrol Pengawas CBT (`unlockOrManageSession`, `ExamTokenRoomService`, `GuardsExamOwnership`):** Sudah memeriksa kepemilikan exam/proctor ruangan (`proctor_id`) serta isolasi `school_id`.
- **Upload Materi & File Privat via Presign:** Pembatasan ukuran (50 MB), blokir `.php`/`.sh`/`.exe`, validasi magic bytes untuk image/PDF, penyimpanan di disk `local` (`visibility: privat`), serta `hash_equals` untuk token yang ada di cache pada `GuestService`.

---

## 8. Kesenjangan Test

1. **`TeacherMaterialSecurityFeatureTest.php`:** Gagal 1 test (`L198`) karena memanggil `getFileUrl(..., -60)` yang ter-clamp ke `+30`. Belum menguji: unduh `file_id` kelas 7-A oleh siswa 7-B lewat `GET /api/v1/files/{id}/url`, unggah materi oleh guru pada kelas yang tidak diajar, dan `file_id` IDOR saat `POST /materials` atau `POST /submissions`.
2. **`JournalTest.php`:** Menguji guru pemilik dan `403` saat tulis, tetapi **tidak** menguji `student`/`guardian`/`teacher2` mengakses `GET /api/v1/journals` dan `GET /api/v1/journals/{id}` (kini lolos `200`). Selain itu `JournalTest` memberi `academic.journal.read` ke role `teacher`.
3. **`GuestSignatureTest.php` & `Tier31SecurityHardeningTest.php`:** Belum menguji skenario `Cache::forget("guest_signature_token:{id}")` (simulasi > 12 jam) lalu `POST /public/guests/{id}/signature` **tanpa** `signature_token`. Sebaliknya, `GuestSignatureTest` (`L67-86`) membuat `Guest` langsung lewat `Guest::create()` dan menembak signature **tanpa** `signature_token`.
4. **`CbtAuditHardeningTest.php`:** Hanya menguji `start-session` dengan fingerprint berbeda dan `session-questions` dengan token palsu. Belum menguji: start tanpa `device_fingerprint`, bypass `session-questions`/`save-answer`/`finish-session` dengan mengirim `device_fingerprint` tanpa `X-Exam-Session-Token`, jendela pasca `unlock`/`reset`, serta `logViolation` tanpa token kunci.
5. **`QuestionBankTest.php` & `TeacherQuestionBankFeatureTest.php`:** Belum menguji isolasi lintas guru pada `GET /question-banks`, `GET /questions`, dan `POST /questions`.
6. **Ketiadaan Factory:** Hanya tersedia 6 factory di `apps/api/database/factories/`; seluruh model akademik/CBT/tamu dibuat manual di `setUp()`, yang menyulitkan pengujian isolasi lintas `school_id`.

---

## 9. Rencana Perbaikan Berdasarkan Prioritas

1. **Prioritas 1 (Critical — Data PII & Private Resource):**
   - Tutup IDOR `GET /journals` dan `GET /journals/{id}` (`AcademicJournalService`, `JournalController`, `routes/api/academic.php`), hilangkan akses `user.email`/`phone`/`address` dari payload jurnal yang tidak perlu atau batasi strictly ke pemilik/walas terkait/admin akademik.
   - Tutup `FileStorageService::authorizeFileAccess` Rule #8 agar mengecek keanggotaan kelas/siswa/program/guru/sekolah per jenis model (`LearningMaterial`, `Assignment`, `ProgramMaterial`, `ProgramTask`, `TeachingMaterial`), dan tambahkan validasi kepemilikan `file_id` + `verifyClassAccess`/`verifySubjectAccess` di `LmsService`.
   - Perbaiki test `TeacherMaterialSecurityFeatureTest` agar membangun URL kedaluwarsa dengan `URL::temporarySignedRoute(..., now()->subSeconds(60), ...)` tanpa merusak clamp produksi `[30, 300]` pada `FileStorageService::getFileUrl`.
2. **Prioritas 2 (High — Public Endpoint & CBT Security):**
   - Ganti penyimpanan token tanda tangan tamu agar persisten di tabel `guests` (`signature_token_hash`, berkolaborasi dengan kolom terindeks/nullable migrasi aman) atau mekanisme wajib token + `lockForUpdate()`, sehingga kedaluwarsa cache 12 jam tidak pernah mem-bypass otorisasi, sekaligus memvalidasi `target_user_id` vs `school_id`.
   - Perketat `ExamSessionService::verifySessionDeviceLock` agar mewajibkan `X-Exam-Session-Token` setiap kali `$session->session_lock_token` tidak kosong (tidak bisa dibypass hanya bermodal `X-Device-Fingerprint`), hilangkan kebocoran `session_lock_token` pada `GET /session-questions` untuk pemanggil tak terverifikasi, tangani kasus `device_fingerprint` null dengan aman (selalu ikat lewat `session_lock_token` server-generated saat `start-session`), dan perketat pasca `unlock`/`reset` + `logViolation`.
   - Batasi `QuestionBankService` (`listQuestionBanks`, `listQuestions`, `createQuestion`) berdasarkan kepemilikan/subject/admin akademik.
3. **Prioritas 3 (Medium — Hardening Pendukung):**
   - Perketat `TeachingMaterialService` (`listTeachingMaterials`, `getTeachingMaterialDetail`, `authorizeFileAttachmentOwnership`) untuk `school_id`/role civitas & admin, `AssignmentController::withoutGradeComponent`, `ExtracurricularService::getJournal`, `ExamSessionService::getExamReview`, dan `ExamService::enrollParticipants`.

---

## 10. Daftar File yang Diperkirakan Perlu Diubah

- **Backend Routes & Controllers:**
  - `apps/api/routes/api/academic.php`
  - `apps/api/app/Http/Controllers/Api/V1/JournalController.php`
  - `apps/api/app/Http/Controllers/Api/V1/TeachingMaterialController.php`
  - `apps/api/app/Http/Controllers/Api/V1/AssignmentController.php`
  - `apps/api/app/Http/Controllers/Api/V1/Teacher/TeacherLmsController.php`
- **Backend Services & Models / Migrations:**
  - `apps/api/app/Services/AcademicJournalService.php`
  - `apps/api/app/Services/Storage/FileStorageService.php`
  - `apps/api/app/Services/LmsService.php`
  - `apps/api/app/Services/TeachingMaterialService.php`
  - `apps/api/app/Services/GuestService.php`
  - `apps/api/app/Models/Guest.php` + 1 migrasi non-destruktif (`add_signature_token_hash_to_guests_table`)
  - `apps/api/app/Services/Cbt/ExamSessionService.php`
  - `apps/api/app/Services/QuestionBankService.php`
- **Frontend CBT (untuk kompatibilitas `session_lock_token` saat refresh/tab baru bila diperketat):**
  - `apps/web/src/features/cbt/cbt-api.ts` (opsi penyimpanan/re-entry token ujian bila tab baru dibuka)
  - `apps/web/src/app/(portal)/portal/siswa/ujian/[id]/page.tsx`
- **Tests:**
  - `apps/api/tests/Feature/Teacher/TeacherMaterialSecurityFeatureTest.php`
  - `apps/api/tests/Feature/Academic/JournalTest.php`
  - `apps/api/tests/Feature/Academic/LmsTest.php`
  - `apps/api/tests/Feature/Guest/GuestSignatureTest.php`
  - `apps/api/tests/Feature/Cbt/CbtAuditHardeningTest.php`
  - Test regresi baru lintas pengguna untuk Journal, LMS `file_id`, Guest expiry, CBT device lock, dan QuestionBank.

---

## 11. Test yang Wajib Ditambahkan

1. **Journal Security:** Siswa, wali murid, staf non-akademik, dan guru lain mendapat `403` pada `GET /api/v1/journals/{id}`, serta `GET /api/v1/journals` untuk non-guru/non-admin tidak mengembalikan jurnal milik guru.
2. **Material & LMS `file_id` Security:**
   - Perbaikan `test_private_material_file_signed_url_security` (expired signed URL -> `403`).
   - Siswa kelas 7-B mendapat `403` saat meminta `GET /api/v1/files/{id}/url` untuk `LearningMaterial` / `Assignment` kelas 7-A.
   - Siswa program reguler mendapat `403` untuk `ProgramMaterial` / `ProgramTask` milik siswa inklusi/tahfidz lain.
   - Siswa/guru gagal (`403`) melampirkan `file_id` milik user lain pada `createMaterial`, `createAssignment`, `submitAssignment`.
   - Guru gagal (`403`) mengunggah materi/tugas ke kelas yang bukan kelas ampuannya.
3. **Guest Signature Expiry & Replay:**
   - Simulasi `Cache::forget("guest_signature_token:{id}")` setelah `registerGuest()` -> `POST /public/guests/{id}/signature` tanpa token tetap ditolak `403`.
   - Konsumsi token bersifat atomik (permintaan kedua / replay -> `403`).
4. **CBT Session Lock & Device Fingerprint:**
   - Sesi dimulai tanpa `device_fingerprint` -> `session-questions`/`save-answer`/`finish-session`/`heartbeat` tanpa `X-Exam-Session-Token` ditolak `403`.
   - Sesi dimulai dengan `device_fingerprint` -> pemanggil mengirim `X-Device-Fingerprint` yang sama **tanpa** `X-Exam-Session-Token` tetap ditolak `403`.
   - Pasca `unlock` / `reset`, panggilan langsung ke `session-questions`/`save-answer` sebelum `start-session` ditolak `403` (tidak mengizinkan token kosong/palsu).
   - `logViolation` dengan `X-Exam-Session-Token` palsu ditolak `403`.
5. **Question Bank Isolation:**
   - Guru B tidak melihat bank soal/butir soal milik guru A dan ditolak `403` saat `POST /questions` ke `bank_id` milik guru A.

---

## 12. Risiko Kompatibilitas dan Dampak terhadap Pengguna

1. **`JournalTest.php` & Peran Guru dengan `academic.journal.read`:** Jika izin `academic.journal.read` tetap dianggap akses global di `listJournals`, guru yang punya izin tersebut masih melihat seluruh jurnal. Solusinya: bedakan izin membaca jurnal milik sendiri vs hak admin akademik (`super_admin`, `admin_tu`, `principal`, `curriculum`, `academic.schedule.manage`), dan pastikan guru pemilik tetap `200` pada `GET /journals/{id}`.
2. **`TeachingMaterialAuthorizationTest.php` & `TeacherLmsAndHomeroomTier2BTest.php`:** Test tersebut menuntut siswa aktif dapat mengakses `/teaching-materials` dan meminta signed URL `TeachingMaterial` milik gurunya. Karena `TeachingMaterial` terikat pada `subject_id`/`grade_level_id`/`school_id` (bukan `class_id`), aturan `FileStorageService` untuk `TeachingMaterial` harus mengizinkan siswa aktif di sekolah yang sama (bukan `guest`), berbeda dengan `LearningMaterial`/`Assignment` yang wajib mengikuti `class_id` siswa.
3. **`GuestSignatureTest.php`:** Test lama membuat `Guest::create(...)` langsung tanpa `registerGuest()` lalu memanggil `/public/guests/{id}/signature` tanpa token. Jika token diwajibkan untuk seluruh kunjungan publik, `GuestSignatureTest` wajib diperbarui untuk menerbitkan/menyertakan `signature_token` (atau menandakan kunjungan lama secara eksplisit di skema), sambil memastikan di production tidak ada bypass tanpa token.
4. **Klien CBT Web (`ujian/[id]/page.tsx`) & Test CBT Lama:**
   - Pada web siswa (`ujian/[id]/page.tsx`), jika siswa menutup tab lalu membuka ulang URL `/portal/siswa/ujian/[id]` di tab baru, `sessionStorage` kosong sehingga tidak membawa `X-Exam-Session-Token`. Bila backend langsung mewajibkan `X-Exam-Session-Token` pada `GET /session-questions`, siswa tersebut perlu diarahkan memasukkan ulang token ruang via modal `start-session` (atau token disimpan aman di tab/browser yang sama + mekanisme re-bind lewat `start-session` dengan room token resmi yang sudah mendukung resume perangkat sama atau setelah reset pengawas).
   - Sekitar 8+ suite test CBT lama (`ExamExecutionTest`, `ExamConcurrencyIntegrityTest`, `ExamTimingTest`, `ExamAutosaveValidationTest`, `CbtStudentE2EFlowTest`, dll.) mengirim request tanpa `X-Exam-Session-Token` setelah `start-session`. Implementasi harus diuji menyeluruh dan test CBT yang memang menguji alur sah diperbarui untuk meneruskan `session_lock_token` dari respons `start-session`.

---

## 13. Strategi Rollback

- Pecah Batch 2 menjadi beberapa PR/commit logis per domain (Jurnal -> File & LMS -> Guest Signature -> CBT & QuestionBank).
- Setiap perubahan service PHP bersifat stateless dan backward-compatible bila diikuti header `X-Exam-Session-Token` yang sudah dikirim klien web (`api-client.ts`).
- Untuk migrasi `guests.signature_token_hash` (nullable column), migrasi bersifat aditif/non-destruktif sehingga rollback kode ke rilis sebelumnya via `~/deploy/bin/rollback.sh sistlabum` tetap aman tanpa kehilangan data maupun kegagalan query lama.

---

## 14. Rekomendasi Urutan Eksekusi

1. **Sub-batch 2A — Journal IDOR & TeachingMaterial Role/School Guard:** Risiko kompatibilitas klien terendah, dampak privasi PII paling besar (**Critical**).
2. **Sub-batch 2B — Perbaikan `TeacherMaterialSecurityFeatureTest`, `FileStorageService` Rule #8 Class/Program Isolation & `LmsService` `file_id` Ownership:** Tutup celah akses materi & lampiran lintas kelas/user (**Critical**).
3. **Sub-batch 2C — `QuestionBankService` Ownership & Class/Subject Guard pada LMS Teacher:** Tutup kebocoran kunci soal antar guru (**High**).
4. **Sub-batch 2D — Guest Signature Persisted Token Hash + TTL Expiry & Atomic Lock:** Tambah kolom non-destruktif `signature_token_hash` + batas kedaluwarsa persisten + `lockForUpdate` (**High**).
5. **Sub-batch 2E — CBT `verifySessionDeviceLock` Strict Token Enforcement & Frontend Resume Flow:** Sinkronkan pembaruan backend `ExamSessionService` dengan alur tab-recovery `ujian/[id]/page.tsx` dan update test suite CBT sah (**High**).
