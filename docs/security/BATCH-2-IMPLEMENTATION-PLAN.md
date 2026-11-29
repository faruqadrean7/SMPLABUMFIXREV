# SISTLABUM — Batch 2 Implementation Plan (Authorization, IDOR & Private Resource Security)

Dokumen ini memecah perbaikan Batch 2 menjadi **5 sub-batch kecil, terukur, dan dapat diverifikasi** berdasarkan hasil audit pada `docs/security/BATCH-2-AUTHORIZATION-AUDIT.md`.

---

## Aturan Eksekusi Bersama

- Setiap sub-batch dikerjakan, diuji, dan diverifikasi terpisah sebelum berlanjut ke sub-batch berikutnya.
- Tidak ada migrasi destruktif (`dropColumn`, perubahan tipe kolom destruktif, `migrate:fresh`) terhadap data produksi.
- Semua endpoint baru/yang diperketat wajib menyertakan minimal: skenario *happy path* pemilik sah, penolakan lintas pengguna (`403`), penolakan unauthenticated (`401`), dan batas validasi/aturan bisnis.

---

## Fase 2A — Journal IDOR & TeachingMaterial Access Hardening

### Target File
- `apps/api/routes/api/academic.php`
- `apps/api/app/Http/Controllers/Api/V1/JournalController.php`
- `apps/api/app/Services/AcademicJournalService.php`
- `apps/api/app/Http/Controllers/Api/V1/TeachingMaterialController.php`
- `apps/api/app/Services/TeachingMaterialService.php`
- `apps/api/tests/Feature/Academic/JournalTest.php`

### Langkah Perubahan
1. Pada `AcademicJournalService`:
   - Pisahkan definisi admin akademik (`super_admin`, `admin_tu`, `principal`, `curriculum`, atau permission `academic.schedule.manage`) dari izin baca guru (`academic.journal.read`).
   - Pada `listJournals`: jika bukan admin akademik, wajib memiliki profil `Teacher` (jika tidak ada -> kembalikan `403` atau kosong? Tetap tolak `403` bagi role non-pengajar/non-admin agar endpoint jurnal tidak bocor ke `student`/`guardian`/`guest`) dan filter strictly `where('teacher_id', $teacher->id)` serta `school_id` jika terisi.
   - Pada `getJournal`: periksa `$currentUser`; hanya izinkan admin akademik di sekolah yang sama atau guru pemilik (`$teacher && $journal->teacher_id === $teacher->id`). Jika bukan -> lempar `HttpException(403)`. Batasi field serialisasi `student` & `user` atau pastikan hanya pihak berwenang yang bisa mengakses.
2. Pada `JournalController::show`: tangkap `HttpException` dan petakan `403` -> `'FORBIDDEN'` (bukan `500 INTERNAL_ERROR`).
3. Pada `TeachingMaterialService` & `TeachingMaterialController`:
   - Pada `listTeachingMaterials` dan `getTeachingMaterialDetail`: blokir role eksternal (`guest`/non-civitas) dengan `403`, terapkan filter `school_id` milik user bila ada, pertahankan akses baca untuk civitas sekolah (`teacher`, `homeroom`, `student`, `admin`).
   - Pada `authorizeFileAttachmentOwnership`: pastikan admin akademik pun tetap terikat `school_id` atas `File::findOrFail($fileId)`, dan tangkap `ModelNotFoundException` di `TeachingMaterialController`.

### Kriteria Verifikasi 2A
- PHPUnit `JournalTest`, `TeachingMaterialTest`, `TeachingMaterialAuthorizationTest`, `TeacherJournalAttendanceFeatureTest`: **100% PASS**.
- Test baru: `student`, `guardian`, `guest`, dan `teacher2` mendapat `403` pada `GET /api/v1/journals` dan `GET /api/v1/journals/{id}` milik `teacher1`.

---

## Fase 2B — Private File Access Scoping (`FileStorageService`), Test Regresi Materi Privat & LMS `file_id`

### Target File
- `apps/api/app/Services/Storage/FileStorageService.php`
- `apps/api/app/Services/LmsService.php`
- `apps/api/tests/Feature/Teacher/TeacherMaterialSecurityFeatureTest.php`
- `apps/api/tests/Feature/Academic/LmsTest.php`

### Langkah Perubahan
1. **Perbaiki test expired signed URL di `TeacherMaterialSecurityFeatureTest.php`:**
   - Ganti pemanggilan `$storageService->getFileUrl($fileId, $this->userMtk, -60)` dengan pembentukan URL kedaluwarsa menggunakan `URL::temporarySignedRoute('files.download.signed', Carbon::now()->subSeconds(60), ['id' => $fileId, 'uid' => $this->userMtk->id])` (atau `$this->travel(305)->seconds()`), agar aturan clamp `[30, 300]` di `FileStorageService::getFileUrl` tetap utuh sesuai `FileStorageIdorTest`.
2. **Perketat `FileStorageService::authorizeFileAccess` Rule #8 per entitas:**
   - Ganti wildcard role check dengan pemeriksaan scope eksplisit per model yang merujuk `$file->id`:
     - `LearningMaterial`: guru pemilik (`teacher.user_id === $user->id`), admin akademik (`school_id` cocok), siswa yang terdaftar aktif di `class_id`, atau wali murid anak yang terdaftar di `class_id`.
     - `Assignment`: sama dengan `LearningMaterial` (`class_id` terkait).
     - `ProgramMaterial` / `ProgramTask`: guru pembimbing program / admin akademik, atau siswa yang cocok `program_type`-nya (dan `assigned_student_id` jika diisi khusus individu).
     - `TeachingMaterial`: civitas aktif (`teacher`, `homeroom`, `student`, `admin_tu`, `principal`, `curriculum`) pada `school_id` yang sama (`guest` ditolak `403`).
     - `Announcement` / `Trip`: civitas sesuai target pengumuman/trip dan `school_id`.
   - Evaluasi pemeriksaan kepemilikan modul spesifik (`Ticket`, `Partnership`, `LibraryBook`) atau pastikan `LmsService` tidak pernah menautkan `file_id` milik modul/user lain.
3. **Tambahkan `file_id` ownership & class/subject check di `LmsService`:**
   - Buat helper `authorizeFileAttachmentOwnership(string $fileId, User $user, ?Student $student = null)` di `LmsService` (mengizinkan `$file->owner_id === $user->id`, atau untuk siswa `$file->owner_id === $student->id || $file->owner_id === $user->id`, dengan `school_id` yang cocok).
   - Terapkan di `createMaterial`, `updateMaterial`, `createAssignment`, `updateAssignment`, dan `submitAssignment`.
   - Pada `createMaterial` & `createAssignment`: jika non-admin (`$teacher`), wajib verifikasi bahwa `$teacher` mengajar `class_id` atau `subject_id` tersebut (atau wali kelas terkait sesuai kebijakan repo).
   - Pada `listMaterials`, `getMaterialDetail`, `listAssignments`, `getAssignmentDetail`: tolak user yang tidak memiliki role siswa/wali/guru pengajar/admin akademik dengan `403`, dan batasi `guardian` hanya pada kelas anak asuhnya.

### Kriteria Verifikasi 2B
- PHPUnit `TeacherMaterialSecurityFeatureTest` (**5/5 PASS**), `FileStorageIdorTest`, `LmsTest`, `LmsNotificationPrivacyTest`, `TeacherLmsAndHomeroomTier2BTest`: **100% PASS**.
- Test baru: siswa kelas 7-B mendapat `403` pada `GET /api/v1/files/{id}/url` untuk `LearningMaterial` kelas 7-A; siswa gagal melampirkan `file_id` milik guru ke `submitAssignment` (`403`).

---

## Fase 2C — Question Bank Ownership & Isolasi Guru

### Target File
- `apps/api/app/Services/QuestionBankService.php`
- `apps/api/app/Http/Controllers/Api/V1/AssignmentController.php`
- `apps/api/tests/Feature/Cbt/QuestionBankTest.php`
- `apps/api/tests/Feature/Teacher/TeacherQuestionBankFeatureTest.php`

### Langkah Perubahan
1. Pada `QuestionBankService::listQuestionBanks` dan `listQuestions`:
   - Jika `$user` bukan admin/panitia CBT sekolah (`super_admin`, `admin_tu`, `curriculum`, `principal`, atau `cbt.exam.manage`), saring daftar bank & soal ke `owner_id === $teacher->id` atau mata pelajaran yang diampu guru, serta batasi `school_id`.
2. Pada `QuestionBankService::createQuestion`:
   - Ambil `$bank = QuestionBank::findOrFail($data['bank_id'])` dan panggil `verifyBankAccess($bank, $request->user(), true)` di awal transaksi sebelum membuat `Question`.
3. Pada `AssignmentController::withoutGradeComponent`:
   - Pastikan hanya `$teacher` atau admin akademik yang dapat memanggilnya (`403` untuk siswa/wali/tamu).

### Kriteria Verifikasi 2C
- PHPUnit `QuestionBankTest`, `TeacherQuestionBankFeatureTest`, `ExamOwnershipGuardTest`: **100% PASS**.
- Test baru: guru B tidak melihat bank/soal milik guru A dan mendapat `403` saat `POST /api/v1/questions` ke `bank_id` milik guru A.

---

## Fase 2D — Guest Signature Persisted Token Hash & Atomic Verification

### Target File
- Migrasi baru (non-destruktif): `apps/api/database/migrations/2026_11_29_000058_add_signature_token_to_guests_table.php`
- `apps/api/app/Models/Guest.php`
- `apps/api/app/Services/GuestService.php`
- `apps/api/tests/Feature/Guest/GuestSignatureTest.php`
- `apps/api/tests/Feature/Integration/Tier31SecurityHardeningTest.php`

### Langkah Perubahan
1. Tambah dua kolom nullable non-destruktif pada tabel `guests`:
   - `signature_token_hash` (`string`, 64, nullable) — tersimpan persisten di DB (disembunyikan di `$hidden` pada `Guest.php`).
   - `signature_token_expires_at` (`timestamp`, nullable).
2. Pada `GuestService::registerGuest`:
   - Tetap generate `Str::random(40)`, simpan `signature_token_hash = hash('sha256', $signatureToken)` dan `signature_token_expires_at = now()->addHours(12)` langsung pada row `Guest` (dan opsional tetap hapus `Cache` lama jika ada).
   - Validasi `target_user_id` berada pada `school_id` yang sama bila `school_id` diberikan.
3. Pada `GuestService::attachSignature`:
   - Bungkus verifikasi dan penyimpanan dalam `DB::transaction()` dengan `Guest::where('id', $id)->lockForUpdate()->firstOrFail()`.
   - Verifikasi wajib: bila `$guest->signature_token_hash !== null` **atau** rute dipanggil via `/public/guests/{id}/signature` tanpa pengguna terautentikasi berwenang, token wajib dikirim, `signature_token_expires_at` belum lewat (`now()->lte(...)`), dan `hash_equals($guest->signature_token_hash, hash('sha256', $providedToken))` harus cocok — jika `signature_token_hash === null` dan caller adalah unauthenticated publik, tolak dengan `403` (fail-closed, tidak pernah meloloskan token kosong!).
   - Kosongkan `signature_token_hash = null` dan `signature_token_expires_at = null` secara atomik di dalam transaksi yang sama saat tanda tangan tersimpan.
4. Pada `GuestService::checkoutGuest`:
   - Kosongkan `signature_token_hash = null` dan `signature_token_expires_at = null`.
5. Perbarui `GuestSignatureTest.php` agar membuat kunjungan melalui `registerGuest()` atau mengisi `signature_token_hash` uji pada fixture `setUp()` serta meneruskan `signature_token` yang sah.

### Kriteria Verifikasi 2D
- PHPUnit `GuestSignatureTest`, `GuestTest`, `Tier31SecurityHardeningTest`: **100% PASS**.
- Test baru: simulasi kedaluwarsa (> 12 jam) atau cache `flush` pada `POST /public/guests/{id}/signature` **tanpa** `signature_token` maupun dengan token kedaluwarsa sama-sama ditolak `403`; pengiriman token ganda (concurrent/replay) -> kedua ditolak `403`/`422`.

---

## Fase 2E — CBT Device Fingerprint & Strict `session_lock_token` Enforcement

### Target File
- `apps/api/app/Services/Cbt/ExamSessionService.php`
- `apps/web/src/features/cbt/cbt-api.ts`
- `apps/web/src/app/(portal)/portal/siswa/ujian/[id]/page.tsx`
- `apps/api/tests/Feature/Cbt/CbtAuditHardeningTest.php`
- Suite test CBT terdampak bila memanggil endpoint tanpa token lock dari `start-session`.

### Langkah Perubahan
1. **Backend `ExamSessionService::verifySessionDeviceLock`:**
   - Jika `$session->session_lock_token` terisi, **wajibkan** header `X-Exam-Session-Token` (atau input `session_lock_token`) tersedia DAN cocok via `hash_equals` — tidak boleh dilewati hanya karena `X-Device-Fingerprint` cocok atau kosong, dan tidak boleh dilewati ketika `$session->device_fingerprint` bernilai `null`.
   - Jika `$session->device_fingerprint` terisi dan request mengirim `X-Device-Fingerprint` yang berbeda, tetap catat `anomaly_concurrent_device` dan tolak `403`.
   - Jika `$session->session_lock_token === null` (misalnya pasca proktor `unlock` atau `reset`), tolak akses langsung ke `session-questions`, `save-answer`, `finish-session`, `heartbeat`, dan `log-violation` dengan `403` agar siswa harus melakukan `start-session` (dengan token ruang resmi) untuk menerbitkan `session_lock_token` baru.
2. **`startOrResumeSession` & `getSessionQuestions`:**
   - Pada `getSessionQuestions` (`L413`): jangan mengembalikan `session_lock_token` kepada request yang tidak sudah memegang `session_lock_token` yang valid (karena validasi `verifySessionDeviceLock` di atas sudah menjamin pemanggil adalah pemegang kunci).
   - Pada `startOrResumeSession`: bila `$session->status === 'mengerjakan'` dan sudah punya `session_lock_token`, resume hanya diizinkan bila `X-Exam-Session-Token` cocok (atau setelah di-reset oleh pengawas via `unlock`/`reset`). Pertimbangkan pula jika siswa tidak punya lock token (mis. browser tab tertutup total pada perangkat dengan `device_fingerprint` yang sama dan `user_agent` sama): evaluasi apakah perlu izin re-issue oleh pengawas atau hanya lewat `session_lock_token` yang persisten di `localStorage` pada perangkat yang sama.
   - Pastikan `recordHeartbeat` membaca `X-Device-Fingerprint` header secara konsisten, tidak memodifikasi `device_fingerprint` dari `null` menjadi nilai baru diam-diam, dan `logViolation` ikut memanggil `verifySessionDeviceLock`.
3. **Frontend CBT (`cbt-api.ts` & `ujian/[id]/page.tsx`):**
   - Simpan `sistlabum_cbt_lock_${examId}` dan `sistlabum_cbt_device_fp` secara aman agar tetap bertahan saat tab reload/reopen di peramban yang sama (`sessionStorage` fallback ke penyimpanan tab/peramban sesuai kebijakan `AGENTS.md`, atau tangani `403` di `ujian/[id]/page.tsx` dengan pesan Bahasa Indonesia yang jelas meminta siswa memasukkan token ruang / menghubungi pengawas bila sesi terkunci).

### Kriteria Verifikasi 2E
- PHPUnit `CbtAuditHardeningTest`, `CbtHardeningAndAnswerLeakTest`, `ExamExecutionTest`, `ExamConcurrencyIntegrityTest`, `ExamAnomalyHeartbeatTest`, `ExamProctorRoomIsolationTest`, `ExamViolationTest`: **100% PASS**.
- Vitest CBT web + `tsc --noEmit` + `next build`: **PASS**.
- Test baru: seluruh 4 celah CBT (start tanpa `device_fingerprint` + akses tokenless, spoofing `X-Device-Fingerprint` tanpa `X-Exam-Session-Token`, jendela null pasca `unlock`/`reset`, dan `logViolation` tanpa lock token) semuanya ditolak `403`.

---

## Ringkasan Persetujuan & Titik Henti

- Dokumen audit dan rencana implementasi ini **tidak** mengubah kode produksi maupun database.
- Implementasi akan dimulai dari **Fase 2A** secara bertahap hanya setelah mendapat persetujuan eksplisit dari operator terhadap temuan audit dan rencana fase di atas.
