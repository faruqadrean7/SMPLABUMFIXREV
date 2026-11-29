# SISTLABUM Batch 2 — Final Code Review & Pre-Commit Gate

Tanggal review: `2026-11-29`  
Mode review: **READ-ONLY** (tanpa mengubah kode aplikasi, tanpa mengubah test, tanpa menjalankan migration, tanpa commit/push/deploy).

---

## 1. Git Baseline

| Parameter | Nilai Teramati |
|---|---|
| Repository | `faruqadrean7/SMPLABUMFIXREV` |
| Branch aktif | `develop` (tracking `origin/develop`) |
| `HEAD` | `c31a2d8` (`fix(security,timezone): selesaikan Batch 1 production critical fix`) |
| Parent commit (`HEAD~1`) | `f00cec0` (`fix(test): perbaiki FE-ANTIFAKE-02 agar lulus penuh (1051/1051)`) |
| `origin/develop` & `origin/HEAD` | `c31a2d8` (`ahead 0, behind 0` terhadap remote) |
| Batch 1 sebagai ancestor | Terverifikasi via `git merge-base --is-ancestor c31a2d895767b48e31a5f3cb2aecd5282b645466 HEAD` (`exit code 0`) |
| Staged changes | Kosong (`git diff --cached --stat` kosong) |
| Working tree (unstaged) | **36 file modified**, **1 migration baru untracked**, **folder dokumentasi `docs/security/` untracked** |
| Diff stat keseluruhan | `36 files changed, 1580 insertions(+), 300 deletions(-)` |
| Perubahan non-Batch 2 / secret / PII | Tidak ditemukan secret, kredensial, maupun PII produksi nyata dalam diff (`git diff`) |

---

## 2. File Change Inventory

### A. Backend Application & Migration (`apps/api`)
1. `apps/api/app/Services/AcademicJournalService.php` (+50/-17) — *Fase 2A*
2. `apps/api/app/Http/Controllers/Api/V1/JournalController.php` (+16/-0) — *Fase 2A*
3. `apps/api/app/Services/TeachingMaterialService.php` (+58/-13) — *Fase 2A*
4. `apps/api/app/Http/Controllers/Api/V1/TeachingMaterialController.php` (+12/-2) — *Fase 2A*
5. `apps/api/app/Services/Storage/FileStorageService.php` (+307/-14) — *Fase 2B*
6. `apps/api/app/Services/LmsService.php` (+184/-46) — *Fase 2B*
7. `apps/api/app/Http/Controllers/Api/V1/MaterialController.php` (+4/-0) — *Fase 2B*
8. `apps/api/app/Http/Controllers/Api/V1/AssignmentController.php` (+22/-11) — *Fase 2B & 2C*
9. `apps/api/app/Services/QuestionBankService.php` (+60/-4) — *Fase 2C*
10. `apps/api/app/Http/Controllers/Api/V1/QuestionBankController.php` (+8/-0) — *Fase 2C*
11. `apps/api/app/Http/Controllers/Api/V1/QuestionController.php` (+11/-1) — *Fase 2C*
12. `apps/api/app/Models/Guest.php` (+7/-0) — *Fase 2D*
13. `apps/api/app/Services/GuestService.php` (+82/-83) — *Fase 2D*
14. `apps/api/database/migrations/2026_11_29_000058_add_signature_token_to_guests_table.php` (untracked / baru) — *Fase 2D*
15. `apps/api/app/Services/Cbt/ExamSessionService.php` (+26/-29) — *Fase 2E*

### B. Frontend Web (`apps/web`)
16. `apps/web/src/app/(portal)/portal/siswa/ujian/[id]/page.tsx` (+14/-0) — *Fase 2E*

### C. Tests & Dokumentasi
- **Tests (21 file modified)**:
  - Fase 2A: `Academic/JournalTest.php`, `Academic/TeachingMaterialAuthorizationTest.php`.
  - Fase 2B: `Teacher/TeacherMaterialSecurityFeatureTest.php`, `Academic/LmsTest.php`.
  - Fase 2C: `Cbt/QuestionBankTest.php`, `Academic/LmsTest.php`.
  - Fase 2D: `Guest/GuestSignatureTest.php`.
  - Fase 2E (regresi + kompatibilitas `X-Exam-Session-Token`): `Cbt/CbtAuditHardeningTest.php`, `Cbt/CbtHardeningAndAnswerLeakTest.php`, `Cbt/CbtLoadSimulationTest.php`, `Cbt/CbtOperationalAndSecurityAuditTest.php`, `Cbt/CbtStudentE2EFlowTest.php`, `Cbt/ExamAnomalyHeartbeatTest.php`, `Cbt/ExamAutosaveValidationTest.php`, `Cbt/ExamConcurrencyIntegrityTest.php`, `Cbt/ExamExecutionTest.php`, `Cbt/ExamReviewTest.php`, `Cbt/ExamTimingTest.php`, `Cbt/ExamViolationTest.php`, `Integration/ApiIntegrationReadinessTest.php`, `Integration/Tier2b4CbtNplus1CronTest.php`, `Simulation/Batch5EIntegratedSimulationTest.php`.
- **Dokumen Batch 2 (`docs/security/`, untracked)**:
  - `docs/security/BATCH-2-AUTHORIZATION-AUDIT.md`
  - `docs/security/BATCH-2-IMPLEMENTATION-PLAN.md`
  - `docs/security/BATCH-2-FINAL-CODE-REVIEW.md` (laporan ini)

---

## 3. Review Fase 2A — Journal & Teaching Material

### Kesesuaian & Keamanan
- **`AcademicJournalService::isJournalAdmin` (L23–27)**: Memisahkan hak admin (`super_admin`, `admin_tu`, `principal`, `curriculum`, atau permission `academic.schedule.manage`) dari izin baca `academic.journal.read`.
- **`AcademicJournalService::listJournals` (L32–96)**:
  - Memastikan caller terautentikasi (`401`) dan wajib admin atau memiliki profil `Teacher` (`403` jika non-guru seperti siswa/wali/tamu).
  - Menambahkan isolasi sekolah via `schedule.class.school_id` saat `$currentUser->school_id` terisi (L55–58), serta mengunci non-admin ke `teacher_id = $teacher->id` (L61–63) sehingga filter `teacher_id` pihak ketiga tidak pernah membocorkan jurnal guru lain.
- **`AcademicJournalService::getJournal` (L101–134)**:
  - Menetapkan `school_id` check (`L118–122`) dan kepemilikan guru (`$teacher->id === $journal->teacher_id`, `L129–131`) untuk non-admin.
  - Membatasi kolom relasi ke `teacher:id,user_id,nip,full_name` dan `attendances.student:id,user_id,nis,nisn,full_name` (menghapus `attendances.student.user` dan field PII sensitif lain seperti `nik_enc`, `birth_date`, `phone`, `address`).
- **`JournalController::index` & `show` (L29–48, L79–100)**: Menangkap `HttpException` dan memetakan `401 -> UNAUTHENTICATED`, `403 -> FORBIDDEN`, dan `ModelNotFoundException -> 404 NOT_FOUND`.
- **`TeachingMaterialService` & `TeachingMaterialController`**:
  - `authorizeCivitasRead()` (L315–336) memblokir non-civitas (`guest`) dengan `403`, sambil menjaga keterbacaan bagi civitas sekolah aktif (`teacher`, `homeroom`, `student`, `guardian`, `counselor`, admin akademik).
  - `listTeachingMaterials` (L30–33) & `getTeachingMaterialDetail` (L150–154) menerapkan scoping `uploader.school_id`, dan `authorizeFileAttachmentOwnership` (L341–356) memeriksa `school_id` untuk admin sekalipun serta menangkap `ModelNotFoundException` (`404`) di controller.

### Celah Minor / Jalur Terkait (Pra-Eksisting)
- Lihat **Finding M2** (`createJournal`/`updateJournal`/`deleteJournal` L144, L202, L268 serta `TeachingMaterialService::createVersion`/`deleteTeachingMaterial` L171, L249 belum memvalidasi `school_id` untuk admin lintas sekolah non-`super_admin`).
- **Jalur portal `/me/teacher/journals` (`TeacherAttendanceController`)**: sudah membatasi query ke `where('teacher_id', $teacher->id)` dan kepemilikan `Schedule` (`L30-31`, `L75`).

---

## 4. Review Fase 2B — File Storage & LMS

### Kesesuaian & Keamanan
- **`FileStorageService::canAccessAcademicOrProgramFile` (L593–677)**:
  - Memeriksa `matchesUserSchool($user, $file->school_id)` di awal (`L595`).
  - Mengganti wildcard role lama pada Rule #8 dengan pengecekan per entitas:
    - `LearningMaterial` & `Assignment` (`L606–622`, `L702–741`): memvalidasi `class.school_id`, kepemilikan guru (`teacher_id`), penugasan kelas guru (`homeroom_teacher_id`, `TeachingAssignment`, `Schedule`), serta keaktifan siswa/anak wali di kelas via `ClassStudent::whereNull('left_at')`.
    - `ProgramMaterial` & `ProgramTask` (`L624–635`, `L743–809`): memvalidasi `school_id`, admin/pembuat (`created_by`), pembina/pengajar kelas/program, dan siswa/wali via `ProgramKhususService::resolveEffectiveProgram()` + `target_scope` (`all`, `student`, `class` aktif `whereNull('left_at')`).
    - `TeachingMaterial` (`L637–652`): hanya role civitas aktif + `matchesUserSchool($user, $teachingMaterial->uploader?->school_id)`; role `guest` ditolak.
    - `Announcement` (`L654–659`, `L811–890`): memvalidasi `school_id`, membatasi draf belum terbit / kedaluwarsa (`publish_at` / `expires_at`) hanya untuk pembuat & admin/staff, dan memeriksa `target_type` (`semua`, `role`, `kelas`, `tingkat`).
    - `Trip` (`L661–674`): membatasi ke role civitas/staf dengan `school_id` cocok (`guest` ditolak).
  - Signed URL download (`FileController::url` L88 & `FileStorageService::getFileUrl` L295, `downloadSigned` L342): TTL tetap di-clamp `[30, 300]` detik sesuai kontrak `FileStorageIdorTest`, dan `hasValidSignature()` menolak URL kedaluwarsa/termodifikasi dengan `403`.
- **`LmsService`**:
  - `authorizeFileAttachmentOwnership()` (`L985–1002`) diterapkan pada `createMaterial` (`L150`), `updateMaterial` (`L260`), `createAssignment` (`L458`), `updateAssignment` (`L580`), dan `submitAssignment` (`L737`), sehingga file milik pengguna lain atau sekolah lain ditolak (`403`) saat ditautkan sebagai `file_id`.
  - `authorizeTeacherClassAccess()` (`L977–983`) mengecek `homeroom_teacher_id`, `TeachingAssignment`, dan `Schedule` saat `createMaterial` (`L122`) dan `createAssignment` (`L430`), ditambah `assertSameSchool()` (`L120`, `L428`).
  - `listMaterials`, `getMaterialDetail`, `listAssignments`, dan `getAssignmentDetail` kini memfilter `ClassStudent::whereNull('left_at')` bagi `student`/`guardian`, membatasi `teacher` ke materi/tugas buatannya atau kelas yang diajar/diwalikelasi, dan menolak role non-civitas (`403`).
  - `MaterialController::index`/`store` & `AssignmentController::index`/`store` menangkap `HttpException` dan `ModelNotFoundException` (`404`/`403`).

### Analisis Skenario Konseptual & Celah Teridentifikasi
- **Pengguna sekolah A akses file sekolah B**: untuk `student`/`teacher`/`guardian`, ditolak `403` oleh `matchesUserSchool()`. *Catatan:* lihat **Finding M2** mengenai Rule #1 (`admin`/`principal`/`file.manage` di `FileStorageService.php:408`) dan `LmsService::deleteMaterial`/`deleteAssignment`/`listSubmissions`/`gradeSubmission`.
- **Guru kelas A akses materi kelas B / walas lintas kelas**: ditolak `403` pada `createMaterial`, `createAssignment`, `getMaterialDetail`, `getAssignmentDetail`, dan `canAccessAcademicOrProgramFile`.
- **File milik pengguna lain dipasang sebagai attachment**: ditolak `403` oleh `authorizeFileAttachmentOwnership()`.
- **File valid tidak terkait entitas tujuan**: apabila milik sendiri dan tidak terkait entitas akademik mana pun, pembuat sah tetap bisa mengunduh miliknya sendiri via Rule #2 (`L413`); pengguna lain tidak mendapat akses kecuali ada relasi eksplisit atau ditolak oleh Deny-by-default (`L587`).
- **Jalur portal `/me/teacher/materials` & `/me/teacher/assignments` (`TeacherLmsController`)**: memeriksa `$teacher`, `$this->verifySubjectAccess`/`verifyClassAccess`, serta `$ownedFile->owner_id !== $user->id` (`L113`). Lihat **Finding L1** tentang `resolveFileDownloadUrl` (`TeacherLmsController:523-535`) yang men-generate signed URL tanpa melalui `authorizeFileAccess` jika suatu saat dipanggil untuk file non-milik guru, dan `subject_id` yang belum diperiksa di `LmsService::authorizeTeacherClassAccess`.

---

## 5. Review Fase 2C — Question Bank & `withoutGradeComponent`

### Kesesuaian & Keamanan
- **`QuestionBankService`**:
  - `listQuestionBanks` (`L23–49`) dan `listQuestions` (`L157–212`) memanggil `assertCanAccessBankScope($currentUser)` (`403` untuk `student`/`guardian`/`guest`) dan `applyBankScopeToQuery()` (`L475–498`, menyaring `school_id` serta membatasi non-admin CBT ke `owner_id === $user->id` atau `subject_id` pada `TeachingAssignment`).
  - `createQuestion` (`L217–222`) memanggil `QuestionBank::findOrFail($data['bank_id'])` dan `verifyBankAccess($bank, ..., true)` (`requireWriteOwnership = true`), sehingga guru B yang bukan `owner_id` bank ditolak `403`.
  - `updateQuestion` (`L286–292`) juga memvalidasi akses bank asal maupun `targetBank` bila payload mengubah `bank_id`, mencegah pemindahan soal lintas bank/sekolah.
  - `QuestionBankController::index`/`store` dan `QuestionController::index`/`store` kini memetakan `HttpException` (`403`/`422`) dan `ModelNotFoundException` (`404`) secara tepat.
- **`AssignmentController::withoutGradeComponent` (`L35–65`)**:
  - Memeriksa `$isAdmin || $teacher` (`L41`), menolak `student`/`guardian`/`guest` dengan `403 FORBIDDEN`.
  - Membatasi `school_id` via `whereHas('class', ...)` untuk non-`super_admin` (`L52–54`) dan `teacher_id = $teacher->id` bagi guru non-admin (`L57–59`).

### Celah Jalur Alternatif yang Ditemukan (PENTING)
- **Lihat Finding M1 (`TeacherExamController.php:223-226, 697-700, 516-519`)**: jalur portal `/api/v1/me/teacher/question-banks/{id}/questions`, `/api/v1/me/teacher/questions`, dan `/api/v1/me/teacher/exams` berada di controller terpisah yang tidak memanggil `QuestionBankService` — mengizinkan guru lain pada `subject_id` yang sama menulis soal ke bank milik guru A dan memilih `bank_id` tanpa pengecekan kepemilikan/sekolah saat membuat ujian.

---

## 6. Review Fase 2D — Guest Signature

### Kesesuaian & Keamanan
- **Migrasi `2026_11_29_000058_add_signature_token_to_guests_table.php` (`L1–32`)**:
  - Menambah kolom nullable `signature_token_hash` (`string(64)`) dan `signature_token_expires_at` (`timestamp`), keduanya guarded oleh `Schema::hasColumn()` baik pada `up()` maupun `down()`.
  - Kompatibel dengan baris data guest lama (keduanya nullable).
  - Indeks khusus tidak diperlukan untuk kolom `signature_token_hash` karena `attachSignature()` selalu melakukan lookup primary key `Guest::where('id', $id)->lockForUpdate()->firstOrFail()` lalu memverifikasi hash di aplikasi.
- **`Guest.php` (`L15–39`)**: `signature_token_hash` masuk dalam `$hidden` sehingga tidak pernah terserialisasi pada JSON API maupun `audit_logs` (`$guest->toArray()` pada `GuestService:95`).
- **`GuestService::registerGuest` (`L44–100`)**:
  - Memvalidasi kesamaan `school_id` antara tamu dan `target_user_id` bila keduanya terisi (`L47–50`).
  - Menghasilkan `Str::random(40)`, menyimpan hanya `hash('sha256', $signatureToken)` dan `signature_token_expires_at = $now->copy()->addHours(12)` ke DB (`L64–65`), dan mengembalikan plaintext `$signatureToken` hanya satu kali dalam atribut respons pembuatan (`L100`).
- **`GuestService::attachSignature` (`L236–349`)**:
  - Seluruh verifikasi token dan penulisan berada di dalam `DB::transaction()` menggunakan `Guest::where('id', $id)->lockForUpdate()->firstOrFail()` (`L243–244`).
  - **Fail-closed check (`L251–257`)**: Jika `$hasPersistedToken` bernilai `true` **atau** caller bukan staf berwenang (`!$isAuthorizedStaff`), maka `$hasPersistedToken` wajib ada, `$providedToken !== ''`, `!Carbon::now()->gt($guest->signature_token_expires_at)`, dan `hash_equals((string) $guest->signature_token_hash, hash('sha256', $providedToken))` wajib cocok. Jika gagal → `403`. Tidak ada lagi fallback lolos saat cache/token kosong.
  - **One-time atomic consume (`L320–325`)**: Setelah `File::create`, `signature_token_hash` dan `signature_token_expires_at` di-set `null` di dalam transaksi yang sama. Jika DB melempar exception sebelum commit, transaksi di-rollback sehingga token tetap utuh (tidak hangus prematur); `Storage::disk('local')->put()` (`L306`) hanya berjalan setelah validasi token, status, dan MIME (`finfo`) lulus.
  - **Race condition 2 request konkuren**: Pada PostgreSQL, request ke-2 akan memblok pada `SELECT ... FOR UPDATE` (`L244`) sampai request ke-1 selesai commit; setelah commit, request ke-2 membaca `signature_token_hash === null` dan `signature_file_id !== null` → langsung ditolak `403`.
- **`GuestService::checkoutGuest` (`L215–216`)**: Mengosongkan `signature_token_hash` dan `signature_token_expires_at` di dalam transaksi checkout.

---

## 7. Review Fase 2E — CBT Device Lock

### Kesesuaian & Keamanan
- **`ExamSessionService::verifySessionDeviceLock` (`L1494–1518`)**:
  - Bypass hanya untuk role `admin` / `super_admin` (`L1497–1499`).
  - Memastikan `$session->session_lock_token` wajib non-empty (`L1504–1507`): menutup jendela `null` pasca `proctor unlock` (`L760`) maupun `proctor reset` (`L793`) hingga siswa memanggil `start-session` resmi dengan token ruang.
  - Mewajibkan `X-Exam-Session-Token` (atau `session_lock_token`) tersedia dan cocok via `hash_equals()` (`L1509–1512`), menutup bypass `device_fingerprint` kosong maupun spoofing `X-Device-Fingerprint` tanpa lock token.
  - Apabila `X-Device-Fingerprint` ikut dikirim dan `$session->device_fingerprint` terisi namun tidak cocok via `hash_equals()`, dicatat `anomaly_concurrent_device` dan ditolak `403` (`L1514–1517`).
- **`startOrResumeSession` (`L148–184`)**:
  - Pada resume sesi berstatus `mengerjakan`, bila `$session->session_lock_token` terisi, `X-Exam-Session-Token` wajib cocok (`L150–154`) walaupun `device_fingerprint` awal bernilai `null`. Jika token baru di-clear proktor (`unlock`/`reset`), `start-session` mengizinkan penerbitan `session_lock_token` baru (`L169–171`).
- **`getSessionQuestions` (`L262`, `L413–417`)**: Memanggil `verifySessionDeviceLock` sebelum mengambil soal, dan hanya mengembalikan `session_lock_token` jika caller mengirim token valid (`$hasValidToken ? $session->session_lock_token : null`).
- **`logViolation` (`L604`) & `recordHeartbeat` (`L1128`, `L1136`, `L1214–1217`)**:
  - `logViolation` memanggil `verifySessionDeviceLock($session, $request)` di dalam transaksi `lockForUpdate()` sebelum `increment('violation_count')`.
  - `recordHeartbeat` membaca `X-Device-Fingerprint` header secara konsisten dan tidak lagi mengikat/menimpa `$session->device_fingerprint` secara diam-diam.
- **Frontend (`apps/web/src/app/(portal)/portal/siswa/ujian/[id]/page.tsx:465-478`)**:
  - Pada error `403` saat `getStudentSessionQuestions`: jika pesan mengandung `"sedang terkunci"` (pelanggaran batas toleransi), menampilkan layar terkunci (`setIsLocked(true)`); jika token perangkat hilang atau sesi baru di-unlock pengawas, menghapus token lokal (`cbtSessionLock.setLockToken(examId, null)`) dan membuka modal token ruang (`setTokenModalOpen(true)`) dengan pesan error Bahasa Indonesia.

### Catatan Kompatibilitas Peserta Aktif & UX Tab
- Karena `cbtSessionLock` menyimpan token di `window.sessionStorage`, refresh (`F5`) di tab yang sama tetap berfungsi normal, sedangkan membuka ulang ujian di **tab baru** setelah menutup tab memicu `403` (`Sesi ujian sedang aktif di perangkat lain...`) dan membutuhkan proktor `unlock` + input ulang token ruang (sesuai desain anti-joki Batch 2; dicatat sebagai risiko UX operasional ringan pada Bagian 12).
- Seluruh sesi aktif yang dibuat oleh Batch 1 (`c31a2d8`) sudah memiliki kolom `session_lock_token` (dari migrasi `2026_11_24_000001`).

---

## 8. Migration & Deployment Compatibility

Berdasarkan inspeksi [ci.yml](file:///home/j1nkisaragi/projects/SMPLABUMFIXREV/.github/workflows/ci.yml), [deploy.yml](file:///home/j1nkisaragi/projects/SMPLABUMFIXREV/.github/workflows/deploy.yml), [release.sh](file:///home/j1nkisaragi/projects/SMPLABUMFIXREV/deploy/kit/bin/release.sh), [pre-activate.sh](file:///home/j1nkisaragi/projects/SMPLABUMFIXREV/deploy/hooks/pre-activate.sh), [post-activate.sh](file:///home/j1nkisaragi/projects/SMPLABUMFIXREV/deploy/hooks/post-activate.sh), dan [rollback.sh](file:///home/j1nkisaragi/projects/SMPLABUMFIXREV/deploy/kit/bin/rollback.sh):

1. **Urutan eksekusi deployment**:
   `deploy.yml` me-rsync kode ke `$APP_ROOT/releases/$REL` → memanggil `release.sh` → memasang symlink `.env` & `storage` → menjalankan `pre-activate.sh` (`composer install`, `php artisan migrate --force`, `config:cache`, `route:cache`, `view:cache`, `npm ci`, `npm run build`) → memindah symlink `current` secara atomik (`swap_current`) → menjalankan `post-activate.sh` (restart `sistlabum-web` + reload `sistlabum-fpm` untuk clear OPcache + health check `/api/v1/health`).
2. **Waktu migrasi relatif terhadap aktivasi symlink**:
   `php artisan migrate --force` berjalan di dalam `pre-activate.sh` **sebelum** symlink `current` dipindah ke release baru.
3. **Keamanan bila deployment gagal setelah migrasi**:
   Jika `npm run build` atau health check di `post-activate.sh` gagal, `rollback.sh` mengembalikan symlink `current` ke release Batch 1 (`c31a2d8`). Karena migrasi `000058` hanya menambah 2 kolom **nullable** tanpa `NOT NULL`, tanpa FK wajib, tanpa drop/alter kolom lama, kode Batch 1 (`c31a2d8`) tetap dapat membaca/menulis tabel `guests` tanpa error SQL (tetap kompatibel mundur).
4. **Idempotency migrasi Laravel**:
   `2026_11_29_000058_add_signature_token_to_guests_table.php` menggunakan `Schema::hasColumn()` untuk `up()` dan `down()`, sehingga aman apabila dijalankan ulang / rollback.
5. **Pengingat deploy worker queue**:
   Seperti Batch 1, `post-activate.sh` me-reload `sistlabum-web` dan `sistlabum-fpm`, namun tidak me-restart `sistlabum-queue`; bila ada job/listener terkait nantinya, pastikan status `sistlabum-queue` tetap terpantau pasca deploy.

---

## 9. Test Quality Assessment

Evaluasi jujur terhadap assertion aktual (bukan sekadar jumlah `PASS`):

| Aspek Pengujian | Status | Bukti Aktual / Catatan |
|---|---|---|
| Dua pengguna berbeda | **Terpenuhi** | `JournalTest` (`teacher1` vs `teacher2`), `LmsTest` (`teacher1` vs `teacher2`), `QuestionBankTest` (`teacherUser` vs `otherTeacherUser`), `GuestSignatureTest` (`targetTeacher` vs `otherTeacher`), `TeachingMaterialAuthorizationTest`. |
| Dua kelas berbeda | **Terpenuhi** | `TeacherMaterialSecurityFeatureTest` (`class7A` vs `class7B`), `LmsTest` (`classA` vs `classB` untuk guardian detail & teacher cross-class create). |
| Role berbeda | **Terpenuhi** | `student`, `guardian`, `teacher`, `guest`, `admin`, `librarian` diuji across `JournalTest`, `TeachingMaterialAuthorizationTest`, `QuestionBankTest`, `LmsTest`. |
| Kepemilikan resource & 403 saat ditemukan | **Terpenuhi** | `LearningMaterial` `file_id`, `AssignmentSubmission` `file_id`, `FileStorage` URL `403`, `QuestionBank` `403`, `Journal` `403`, `without-grade-component` `403`, `Guest` `403`, `CBT` `403`. |
| Resource tidak ditemukan (404) | **Terpenuhi** | Teruji pada suite terkait (`GuestSignatureTest:153` 404, `JournalTest`, `LmsTest`, `QuestionBankTest`, `FileStorageIdorTest`). |
| Token hilang, kosong, salah, kedaluwarsa, replay | **Terpenuhi** | `GuestSignatureTest:288-350` (`Cache::flush()` + tanpa token `403`, token sah `201`, replay `403`, >12 jam `403`), `Tier31SecurityHardeningTest:378-404`, `TeacherMaterialSecurityFeatureTest:190-209`, `CbtAuditHardeningTest:639-716`. |
| Sesi CBT fingerprint `null` & spoofing token | **Terpenuhi** | `CbtAuditHardeningTest::test_batch2_cbt_lock_blocks_null_fingerprint_spoofing_unlock_window_and_violation_bypass` menguji start tanpa fingerprint + resume tanpa token (`403`), `log-violation` tanpa token (`403`), jendela `null` pasca `unlock` (`403`), dan spoofing `X-Device-Fingerprint` cocok tanpa lock token (`403`). |
| **Dua sekolah berbeda (multi-school)** | **GAP** | Belum ada test baru Batch 2 yang membuat 2 entity `School` terpisah (`schoolA` vs `schoolB`) untuk menguji langsung `assertSameSchool` / `matchesUserSchool` / `registerGuest` target lintas sekolah `403`/`422`. |
| **Concurrent request `attachSignature`** | **GAP** | Pengujian replay tanda tangan tamu di `GuestSignatureTest` & `Tier31SecurityHardeningTest` bersifat sekuensial (HTTP call ke-1 lalu ke-2), belum ada uji konkurensi paralel dua transaksi database pada `lockForUpdate()`. |
| Cakupan test tambahan yang belum eksplisit | **Minor Gap** | Penolakan `401` pada `/assignments/without-grade-component`, `guest` `403` langsung pada `/materials`/`/assignments`, cross-class `file_id` URL pada `ProgramMaterial`/`ProgramTask`/`Announcement`, dan penolakan `heartbeat` tanpa lock token pada `ExamAnomalyHeartbeatTest` (yang baru disesuaikan agar mengirim token valid) belum memiliki assertion regresi Batch 2 tersendiri. |

---

## 10. API Compatibility & Client Impact

- **Guest Public Registration (`POST /api/v1/public/guests`)**:
  - Jika `school_id` dan `target_user_id` dikirim lintas sekolah, endpoint kini menolak `422` (`GuestService:48-49`).
  - Field baru DB `signature_token_hash` disembunyikan (`$hidden`) sehingga JSON response tetap sama; `signature_token` tetap dikembalikan saat registrasi.
- **Guest Signature (`POST /api/v1/public/guests/{id}/signature`)**:
  - Caller publik **wajib** menyertakan `signature_token` (atau header `X-Guest-Signature-Token`) dalam jendela 12 jam; request publik tanpa token kini selalu ditolak `403` meski cache server kosong/restart.
- **Journals & Teaching Materials (`GET /journals`, `GET /journals/{id}`, `GET /teaching-materials`, `GET /teaching-materials/{id}`)**:
  - Non-guru/non-admin akademik pada `/journals*` dan non-civitas pada `/teaching-materials*` kini mendapat `403` JSON terstruktur (sebelumnya `/journals` mengembalikan `200` daftar kosong atau lolos ke error `500` pada `show()`).
  - Relasi `attendances.student.user` pada detail jurnal tidak lagi dimuat.
- **LMS & Question Bank (`GET /materials`, `GET /assignments`, `GET /assignments/without-grade-component`, `GET /question-banks`, `GET /questions`, `POST /questions`)**:
  - Pengetatan scoping mengembalikan `403 FORBIDDEN` untuk aktor tanpa hak (sebelumnya `question-banks`/`questions` tidak memfilter atau melempar `500 INTERNAL_ERROR` di controller).
- **CBT Student Session Endpoints**:
  - Seluruh endpoint sesi siswa (`/session-questions`, `/save-answer`, `/finish-session`, `/log-violation`, `/heartbeat`) serta resume `start-session` wajib mengirim `X-Exam-Session-Token` (sudah otomatis disisipkan oleh interceptor [api-client.ts](file:///home/j1nkisaragi/projects/SMPLABUMFIXREV/apps/web/src/lib/api/api-client.ts#L76-L95) di web client).
  - `GET /exams/{id}/session-questions` mengembalikan `session_lock_token` hanya bila pemanggil menyertakan token yang valid.
  - **Mobile Client (`apps/mobile`)**: Pencarian pada `apps/mobile/` tidak menemukan referensi langsung ke `without-grade-component`, `signature_token`, `session_lock_token`, atau `X-Exam-Session-Token` saat ini (perlu diperhatikan jika nanti fitur CBT/Buku Tamu diimplementasikan di Kotlin agar menyertakan header `X-Exam-Session-Token` dan field `signature_token`).

---

## 11. Security Findings

### Finding M1 — Medium: Jalur Portal `/me/teacher/*` Memungkinkan Guru Mapel Sama Menulis ke Bank Soal Milik Guru Lain & Menggunakan Bank Lintas Kepemilikan Saat Membuat Ujian
- **Severity:** **Medium**
- **File & Method:**
  - `apps/api/app/Http/Controllers/Api/V1/Teacher/TeacherExamController.php::storeQuestion` (`L223–226`)
  - `apps/api/app/Http/Controllers/Api/V1/Teacher/TeacherExamController.php::storeDirectQuestion` (`L697–700`)
  - `apps/api/app/Http/Controllers/Api/V1/Teacher/TeacherExamController.php::storeExam` (`L516–520`)
- **Bukti Kode:**
```php
// TeacherExamController.php:223-226 & 697-700
$taughtSubjectIds = TeachingAssignment::where('teacher_id', $teacher->id)->pluck('subject_id');
if ($bank->owner_id !== $request->user()->id && ! $taughtSubjectIds->contains($bank->subject_id)) {
    return $this->errorResponse('Akses ditolak: Anda tidak memiliki wewenang pada bank soal ini.', 'FORBIDDEN', 403);
}

// TeacherExamController.php:516-519
$bank = QuestionBank::find($validated['bank_id']);
if (! $bank) {
    return $this->errorResponse('Bank soal tidak ditemukan.', 'NOT_FOUND', 404);
}
```
- **Dampak:** Meskipun `QuestionBankService::createQuestion` (`POST /api/v1/questions`) sudah mengunci penulisan ke `owner_id === $user->id` (`$requireWriteOwnership = true`), rute alternatif portal guru (`POST /api/v1/me/teacher/question-banks/{id}/questions` dan `POST /api/v1/me/teacher/questions`) masih mengizinkan guru lain yang mengampu `subject_id` sama untuk menyuntikkan soal ke bank soal milik guru A, dan `storeExam` tidak memeriksa kepemilikan maupun `school_id` dari `$bank`.
- **Rekomendasi:** Samakan aturan tulis di `TeacherExamController::storeQuestion` dan `storeDirectQuestion` agar hanya mengizinkan `owner_id === $user->id` (serta cek `school_id`), dan pada `storeExam` pastikan `$bank` milik pengguna atau sesuai `subject_id` + `school_id` yang sah.

### Finding M2 — Medium: Pengecualian Multi-Sekolah Belum Konsisten untuk Admin Non-`super_admin` di Rule #1 Storage & Beberapa Method Write/Grade Layanan Akademik
- **Severity:** **Medium** *(Low pada deployment single-school saat ini, Medium untuk skenario multi-tenant)*
- **File & Method:**
  - `apps/api/app/Services/Storage/FileStorageService.php::authorizeFileAccess` (`L408`)
  - `apps/api/app/Services/LmsService.php::deleteMaterial` (`L298`), `deleteAssignment` (`L627`), `listSubmissions` (`L665`), `gradeSubmission` (`L817`)
  - `apps/api/app/Services/TeachingMaterialService.php::createVersion` (`L168–173`), `deleteTeachingMaterial` (`L246–251`)
  - `apps/api/app/Services/AcademicJournalService.php::createJournal` (`L144`), `updateJournal` (`L202`), `deleteJournal` (`L268`)
- **Bukti Kode:**
```php
// FileStorageService.php:407-410 (Rule #1 berjalan sebelum Rule #8 dan tanpa cek school_id)
if ($user->hasRole(['super_admin', 'admin', 'principal']) || $user->hasPermission('file.manage')) {
    return;
}

// LmsService.php:298-304
$material = LearningMaterial::findOrFail($id);
$teacher = Teacher::where('user_id', $currentUser->id)->first();
$isAdmin = $this->checkIsAdmin($currentUser);
if (! $isAdmin && (! $teacher || $teacher->id !== $material->teacher_id)) {
    throw new HttpException(403, '...');
}
```
- **Dampak:** Pada database multi-sekolah, admin sekolah A (`admin`, `admin_tu`, `principal`, atau pemegang `file.manage` / `academic.schedule.manage`) masih dapat mengunduh file atau mengubah/menghapus/menilai materi, tugas, revisi perangkat ajar, dan jurnal milik sekolah B, sedangkan pada jalur `read`/`create`/`update` di Batch 2 sudah dibatasi `school_id`.
- **Rekomendasi:** Terapkan pemeriksaan `school_id` (kecuali `super_admin`) di Rule #1 `FileStorageService` serta panggil `assertSameSchool()` / helper sekolah pada method write/grade yang tersisa.

### Finding L1 — Low: `LmsService::authorizeTeacherClassAccess` Belum Memvalidasi `subject_id` Saat Guru Mengunggah Materi/Tugas Berdasarkan `TeachingAssignment`
- **Severity:** **Low**
- **File & Method:**
  - `apps/api/app/Services/LmsService.php::authorizeTeacherClassAccess` (`L977–983`)
- **Bukti Kode:**
```php
protected function authorizeTeacherClassAccess(Teacher $teacher, SchoolClass $class): void
{
    $allowedClassIds = $this->getTeacherAccessibleClassIds($teacher);
    if (! in_array((string) $class->id, $allowedClassIds, true)) {
        throw new HttpException(403, 'Anda tidak terdaftar sebagai pengajar atau wali kelas pada kelas ini.');
    }
}
```
- **Dampak:** Guru yang mengajar satu mapel di kelas 7-A (mis. Matematika) tetap diizinkan membuat materi/tugas dengan `subject_id` mapel lain di kelas 7-A (sementara wali kelas memang sah mengunggah untuk kelas binaannya seperti pada `LmsTest`).
- **Rekomendasi:** Pertahankan izin penuh kelas untuk `homeroom_teacher_id`, dan bila bukan wali kelas, verifikasi `(teacher_id, class_id, subject_id)` cocok pada `TeachingAssignment` atau `Schedule`.

### Finding L2 — Low: `TeacherLmsController::resolveFileDownloadUrl` Men-generate Signed Download URL Tanpa Cek Kepemilikan Ulang Bila Dipanggil untuk `file_id` Eksternal
- **Severity:** **Low**
- **File & Method:**
  - `apps/api/app/Http/Controllers/Api/V1/Teacher/TeacherLmsController.php::resolveFileDownloadUrl` (`L523–538`)
- **Bukti Kode:**
```php
return URL::temporarySignedRoute(
    'files.download.signed',
    now()->addMinutes(5),
    ['id' => $file->id, 'uid' => $user->id]
);
```
- **Dampak:** Saat ini aman karena `materials()` hanya mengambil `uploaded_by === $user->id`, `storeMaterial()` memvalidasi `$ownedFile->owner_id === $user->id`, dan `submissions()` memverifikasi `$assignment->teacher_id === $teacher->id`. Namun jika di masa depan ada pemanggilan dengan objek `File` lain, helper ini tidak melewati `FileStorageService::getFileUrl()` (dan belum menolak user lintas sekolah bila ada `admin` pada jalur portal).
- **Rekomendasi:** Delegasikan ke `app(FileStorageService::class)->getFileUrl($file->id, $user)['url']` pada kesempatan refaktor berikutnya.

---

## 12. Performance & Regression Risks

1. **Query Performa (`N+1`)**:
   - `FileStorageService::canAccessAcademicOrProgramFile()` berjalan hanya untuk **satu** file pada endpoint `GET /api/v1/files/{id}/url` (bukan endpoint list), memuat relasi `with('class:id,school_id,homeroom_teacher_id')` dan `with('uploader:id,school_id')`. Pada kasus pengumuman/program, jumlah query bounded konstan `O(1)` per file; khusus `$guardian->students` pada `canAccessProgramResource()` (L801) melakukan 1 query `ClassStudent` per anak apabila scope `class` dipakai — sangat kecil dan hanya saat melihat URL satu lampiran program.
   - `LmsService::listMaterials` & `listAssignments` menambahkan 2–3 query pluck ringkas sekali di awal request (`ClassStudent`, `SchoolClass`, `TeachingAssignment`, `Schedule`) sebelum paginasi sehingga terhindar dari N+1 per item.
   - `QuestionBankService::listQuestionBanks` & `listQuestions` menambahkan 1 query pluck `TeachingAssignment` di awal request sebelum paginasi.
   - Tidak ada regresi N+1 pada endpoint list.
2. **Data Lama (`school_id === null`)**:
   - `matchesUserSchool`, `LmsService::assertSameSchool`, `AcademicJournalService::getJournal`, dan `QuestionBankService::applyBankScopeToQuery` menjaga kompatibilitas ketika salah satu sisi `school_id` bernilai `null`. Namun perlu diperhatikan: pada `AcademicJournalService::listJournals` (`L55-58`) dan `TeachingMaterialService::listTeachingMaterials` (`L30-33`), `whereHas` menyaring ketat `school_id = $currentUser->school_id` sehingga data lama berskema `school_id = null` tidak akan tampil di daftar bagi pengguna yang sudah punya `school_id`.
3. **Risiko UX Operasional CBT (`Tab Close`)**:
   - Penyimpanan `session_lock_token` di `sessionStorage` + penolakan `403` saat `start-session` tanpa token lock membuat siswa yang menutup penuh tab/peramban (bukan sekadar F5 refresh) perlu meminta pengawas melakukan `unlock` ruang agar mendapat token kunci baru.

---

## 13. Required Fixes *(Sebelum Commit / Sebelum Dinyatakan Tanpa Gap)*

1. **Tutup jalur tulis alternatif di `TeacherExamController`** (`Finding M1`):
   - Pada `TeacherExamController::storeQuestion` (`L223–226`) dan `storeDirectQuestion` (`L697–700`), wajibkan `$bank->owner_id === $request->user()->id` serta kesesuaian `school_id` (selaras dengan `QuestionBankService::verifyBankAccess($bank, ..., true)`).
   - Pada `TeacherExamController::storeExam` (`L516–519`), verifikasi `$bank->school_id` cocok serta `$bank->owner_id === $user->id` atau `$this->verifySubjectAccess($teacher, $bank->subject_id)`.
2. **Tambahkan test regresi untuk 2 gap yang teridentifikasi di Bagian 9**:
   - Uji **multi-school isolation (`schoolA` vs `schoolB`)** minimal pada Journal, LMS/FileStorage, QuestionBank, dan `GuestService::registerGuest`.
   - Uji **konkurensi `attachSignature`** (simulasi paralel dua transaksi DB atau verifikasi test concurrency PostgreSQL memastikan tepat 1 request menang dan lainnya gagal `403`/`422`).
3. **Konsistensikan `assertSameSchool` / `school_id` check pada sisa endpoint admin/storage** (`Finding M2`):
   - Periksa `school_id` (kecuali `super_admin`) pada `FileStorageService` Rule #1 (`L408`), `LmsService` (`deleteMaterial`, `deleteAssignment`, `listSubmissions`, `gradeSubmission`), `TeachingMaterialService` (`createVersion`, `deleteTeachingMaterial`), dan `AcademicJournalService` (`createJournal`, `updateJournal`, `deleteJournal`).

---

## 14. Optional Improvements

1. Pada `LmsService::authorizeTeacherClassAccess` (`Finding L1`), persempit pengecekan `subject_id` untuk guru mapel non-wali-kelas.
2. Pada `TeacherLmsController::resolveFileDownloadUrl` (`Finding L2`), gunakan `FileStorageService::getFileUrl()` agar seluruh pembuatan signed URL melewati satu pintu otorisasi.
3. Tambahkan assertion regresi eksplisit di test untuk `GET /api/v1/assignments/without-grade-component` (`401` & cross-school `403`) dan `POST /api/v1/exam-sessions/{id}/heartbeat` (penolakan tanpa `X-Exam-Session-Token` dan ketidakbolehan mutasi `device_fingerprint` dari `null`).
4. Evaluasi dukungan pemulihan sesi CBT apabila perangkat yang sama kehilangan `sessionStorage` tanpa mengorbankan keamanan anti-joki (mis. edukasi SOP pengawas atau mekanisme konfirmasi proktor yang sudah tersedia).

---

## 15. Final Commit Readiness Verdict

**READY AFTER MINOR FIXES.**

**Alasan Keputusan:**  
Implementasi inti seluruh 5 fase Batch 2 (`AcademicJournalService`, `TeachingMaterialService`, `FileStorageService` Rule #8, `LmsService`, `QuestionBankService`, `AssignmentController`, migrasi `000058` + `GuestService`, `ExamSessionService`, dan penanganan `403` di halaman CBT frontend) sudah solid, aman secara transaksional/fail-closed, terformat Pint bersih, dan seluruh test suite yang dijalankan (`PHPUnit 326/326`, `Vitest 35/35`, `tsc`, `eslint`) lulus tanpa error. Namun sebelum commit dilakukan, diperlukan perbaikan minor yang terarah pada jalur portal alternatif `TeacherExamController` (`Finding M1`), konsistensi `school_id` untuk admin lintas sekolah pada beberapa titik tersisa (`Finding M2`), serta penambahan test regresi multi-sekolah dan uji konkurensi `attachSignature` agar seluruh gerbang pre-commit terpenuhi tanpa celah.
