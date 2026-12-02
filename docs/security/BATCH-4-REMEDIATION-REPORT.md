# SISTLABUM BATCH 4 — SECURITY REMEDIATION & TEST DEBT REPORT

**Tanggal:** 2026-11-30  
**Repository:** `faruqadrean7/SMPLABUMFIXREV`  
**Branch:** `develop`  
**Baseline Git:**
- Batch 1: `c31a2d895767b48e31a5f3cb2aecd5282b645466`
- Batch 2: `289da4f324f4f1373bd9ede2584a0bf17d166fdb`
- Batch 3: `f30b9773850c317f440bd120a4e0599da51fd5e8` (`HEAD` == `origin/develop`)
- Production Active Release: `20261129181206-f30b977`

---

## 1. Ringkasan Eksekutif

Batch 4 menutup seluruh residual security findings dari Batch 3 (`F-04` sampai `F-07`) serta memverifikasi dan menuntaskan `L1`–`L2`, sekaligus menyelesaikan pre-existing test debt di backend dan frontend Vitest serta mengaudit release governance operasional tanpa mengubah perilaku fungsional UI produksi.

Status akhir per temuan:
- **F-04 (Null Relation Guard — Ekstrakurikuler):** **FIXED & VERIFIED**
- **F-05 (School Scoping & Mass Assignment Guard — Store/Update Ekstrakurikuler):** **FIXED & VERIFIED**
- **F-06 (File Attachment AuthZ & Concurrency Lock — FileStorageService, Download, Ekstrakurikuler, LMS, Teaching Material, Program Khusus):** **FIXED & VERIFIED**
- **F-07 (Multi-School Tahfidz Scoping & Guardian Policy Isolation):** **FIXED & VERIFIED**
- **L1 (Teacher Class/Subject LMS Scope):** **ALREADY RESOLVED (di `289da4f`) + Explicit Regression Guard**
- **L2 (Centralized Signed URL Resolution):** **COMPLETED** (`TeacherLmsController::resolveFileDownloadUrl` sudah ada di `289da4f`; dua sisa bypass di `TeacherLmsController::submissions()` dan `ComplaintService::getComplaintDetail()` ditutup di Batch 4)
- **Backend Test Debt (`MeStudentGuardianStaffPortalApiTest` & `ApiRouteAuthorizationAuditTest`):** **FIXED & VERIFIED**
- **Frontend Vitest Debt (`4` files / `5` tests):** **FIXED & VERIFIED**

---

## 2. Detail Remediasi Keamanan (Phase 1)

### 2.1 F-04 — Null Relation Guard pada Modul Ekstrakurikuler
- **File:** [ExtracurricularService.php](file:///home/j1nkisaragi/projects/SMPLABUMFIXREV/apps/api/app/Services/Std/ExtracurricularService.php)
- **Akar Masalah:** `updateMember()`, `removeMember()`, `deleteJournal()`, dan `deleteDocument()` belum melakukan null guard pada relasi `$member->extracurricular`, `$member->student`, `$journal->extracurricular`, dan `$doc->extracurricular`. Saat induk atau siswa di-soft-delete (`deleted_at` terisi), pemanggilan metode otorisasi bertipe non-nullable memicu `TypeError` (HTTP `500`), atau pada `deleteDocument()` melewati pemeriksaan konsistensi sekolah (`assertEkskulAccessConsistency()`). Pada `removeMember()`, cabang `$isSelf` juga tidak memverifikasi konsistensi sekolah `student` dan `user`.
- **Perbaikan:**
  1. Memeriksa `! $user` dengan `HttpException(401, 'Unauthenticated')` secara konsisten di `updateMember()`, `removeMember()`, `deleteJournal()`, `createDocument()`, dan `deleteDocument()`.
  2. Fail-closed `403` apabila `$member->extracurricular === null`, `$member->student === null` (`updateMember`), `$journal->extracurricular === null`, atau `$doc->extracurricular === null`.
  3. Memanggil `assertEkskulAccessConsistency($user, ...)` dan memverifikasi `file->school_id` via `matchesUserSchool($user, $doc->file->school_id)` pada `deleteDocument()`.
  4. Pada cabang `$isSelf` di `removeMember()`, mewajibkan `$member->student !== null`, kecocokan `(string) $member->student->user_id === (string) $user->id`, dan `$this->fileStorageService->matchesUserSchool($user, $member->student->school_id)`.

### 2.2 F-05 — School Scoping & Mass Assignment Guard pada Request/Service Ekstrakurikuler
- **File:**
  - [StoreExtracurricularRequest.php](file:///home/j1nkisaragi/projects/SMPLABUMFIXREV/apps/api/app/Http/Requests/Std/StoreExtracurricularRequest.php)
  - [UpdateExtracurricularRequest.php](file:///home/j1nkisaragi/projects/SMPLABUMFIXREV/apps/api/app/Http/Requests/Std/UpdateExtracurricularRequest.php)
  - [ExtracurricularService.php](file:///home/j1nkisaragi/projects/SMPLABUMFIXREV/apps/api/app/Services/Std/ExtracurricularService.php)
- **Akar Masalah:** `StoreExtracurricularRequest` dan `UpdateExtracurricularRequest` belum menyertakan aturan `'school_id' => ['nullable', 'uuid']`, sehingga spoofing `school_id` oleh admin/kesiswaan sekolah lain terbuang di validator (berujung `201`/`200`) alih-alih ditolak `403`, sedangkan `super_admin` tidak dapat memilih `school_id`. Di service, pengelola non-`super_admin` tanpa `school_id` (`null`) juga dapat membuat data tanpa tenant pada skema multi-sekolah, dan `updateExtracurricular()` masih meneruskan `$ekskul->update($data)` langsung.
- **Perbaikan:**
  1. Menambahkan `'school_id' => ['nullable', 'uuid']` pada kedua FormRequest.
  2. Pada `createExtracurricular()` dan `updateExtracurricular()`:
     - Non-`super_admin` ditolak `403` apabila mengirim `school_id` berbeda dari `user->school_id` / `ekskul->school_id`.
     - Non-`super_admin` scopeless (`empty($user?->school_id)`) ditolak fail-closed `403` whenever `School::query()->exists()` (tetap menjaga kompatibilitas test single-tenant historis tanpa row `schools`).
     - `super_admin` divalidasi bahwa `school_id` tujuan benar-benar ada di tabel `schools` (`422` bila tidak ditemukan).
  3. Mengganti `$ekskul->update($data)` dengan explicit field allowlist (`name`, `coach_id`, `category`, `description`, `quota`, `schedule_day`, `schedule_time`, `is_active`, plus `school_id` hanya bila `super_admin`).

### 2.3 F-06 — File Attachment AuthZ & Concurrency Hardening
- **File:**
  - [FileStorageService.php](file:///home/j1nkisaragi/projects/SMPLABUMFIXREV/apps/api/app/Services/Storage/FileStorageService.php)
  - [ExtracurricularService.php](file:///home/j1nkisaragi/projects/SMPLABUMFIXREV/apps/api/app/Services/Std/ExtracurricularService.php)
  - [DownloadService.php](file:///home/j1nkisaragi/projects/SMPLABUMFIXREV/apps/api/app/Services/DownloadService.php)
  - [LmsService.php](file:///home/j1nkisaragi/projects/SMPLABUMFIXREV/apps/api/app/Services/LmsService.php)
  - [TeachingMaterialService.php](file:///home/j1nkisaragi/projects/SMPLABUMFIXREV/apps/api/app/Services/TeachingMaterialService.php)
  - [ProgramKhususService.php](file:///home/j1nkisaragi/projects/SMPLABUMFIXREV/apps/api/app/Services/ProgramKhususService.php)
- **Perbaikan:**
  1. Pada `FileStorageService::authorizeFileAccess()` aturan ke-7 (`Student` context): apabila `$studentId` ada namun `$student` null/soft-deleted, fail-closed `403` alih-alih jatuh ke aturan berikutnya.
  2. Pada `FileStorageService::authorizeFileAttachment()`:
     - Menggunakan `File::where('id', $fileId)->lockForUpdate()->first()` di dalam transaksi.
     - Memeriksa konsistensi `$file->school_id !== $resourceSchoolId` untuk semua aktor (termasuk `super_admin`).
     - Memuat pemilik `User::withTrashed()->find($file->owner_id)` untuk memastikan user pemilik tidak berasal dari sekolah berbeda maupun berstatus soft-deleted (`trashed()`).
  3. Memperluas & mempublikasikan `FileStorageService::isSensitiveDomainFile()` agar mencakup `owner_type` (`'complaint'`, `'complaint_pending'`, `'Applicant'`, `'Student'`, `Student::class`, `'Teacher'`, `'Guest'`, `'question_import'`) serta bucket sensitif (`'leave-attachments'`, `'payment-proofs'`, `'private-complaints'`, `'salary-slips'`).
  4. Memindahkan `authorizeFileAttachment()` ke dalam `DB::transaction()` pada `ExtracurricularService::createDocument()` (dengan `lockForUpdate()` pada `Extracurricular`) dan `DownloadService::createDownload()`.
  5. Menyelaraskan `LmsService::authorizeFileAttachmentOwnership()`, `TeachingMaterialService::authorizeFileAttachmentOwnership()`, dan `ProgramKhususService::assertTeacherFileAccess()` agar menolak `empty($file->object_key)`, menolak berkas dari `isSensitiveDomainFile()`, dan menolak `empty($file->owner_id)`.

### 2.4 F-07 — Multi-School Tahfidz Scoping & Guardian Child Policy Isolation
- **File:**
  - [ProgramKhususService.php](file:///home/j1nkisaragi/projects/SMPLABUMFIXREV/apps/api/app/Services/ProgramKhususService.php)
  - [GuardianChildPolicy.php](file:///home/j1nkisaragi/projects/SMPLABUMFIXREV/apps/api/app/Policies/GuardianChildPolicy.php)
- **Perbaikan:**
  1. `assertCanManageTahfidzAssessments()` kini menolak fail-closed `403` bagi non-`super_admin` scopeless saat `School::query()->exists()`, mengganti syarat lama `&& ! empty($user->school_id)` menjadi `assertRecordSchoolAccess($user, $targetStudent->school_id)`, memvalidasi konsistensi `school_id` pada `activeClasses` siswa, dan membatasi query `TeachingAssignment` sesuai sekolah user.
  2. `listTahfidzStudentsForTeacher()` dan `listTahfidzRecordsForTeacher()` (serta `listMaterialsForTeacher`, `listTargetsForTeacher`, `listTasksForTeacher`) tidak lagi mencampur `orWhereNull('school_id')` ke user bertenant; saat `$user->school_id` terisi, hanya data sekolah tersebut yang dikembalikan, dan `listTahfidzRecordsForTeacher()` memvalidasi parameter filter `student_id` melalui `assertCanManageTahfidzAssessments()`.
  3. `updateTahfidzRecord()` & `deleteTahfidzRecord()` kini fail-closed `403` apabila `$record->student === null` bagi non-`super_admin`.
  4. `GuardianChildPolicy::viewChild()` menambahkan pengecekan konsistensi `school_id` pada `guardian`, `student`, dan `student->user` (jika ada).

### 2.5 L1 & L2 — LMS Subject Scope & Centralized Signed URL Resolution
- **L1 ([LmsService.php](file:///home/j1nkisaragi/projects/SMPLABUMFIXREV/apps/api/app/Services/LmsService.php) & [TeacherLmsController.php](file:///home/j1nkisaragi/projects/SMPLABUMFIXREV/apps/api/app/Http/Controllers/Api/V1/Teacher/TeacherLmsController.php)):** Diverifikasi telah terselesaikan di Batch 2 (`289da4f`) melalui `applyTeacherSubjectClassScope()` dan `teacherCanAccessClassAndSubject()`. Ditambahkan regresi eksplisit di `Batch4SecurityHardeningTest::test_batch4_l1_l2_lms_subject_scope_and_centralized_signed_url_resolution`.
- **L2 ([TeacherLmsController.php](file:///home/j1nkisaragi/projects/SMPLABUMFIXREV/apps/api/app/Http/Controllers/Api/V1/Teacher/TeacherLmsController.php) & [ComplaintService.php](file:///home/j1nkisaragi/projects/SMPLABUMFIXREV/apps/api/app/Services/ComplaintService.php)):**
  1. `TeacherLmsController::resolveFileDownloadUrl()` sudah mendelegasikan ke `$this->fileStorageService->getFileUrl($file->id, $user, 300)` sejak `289da4f`.
  2. Menutup sisa URL mentah di `TeacherLmsController::submissions()` (`avatar_url`) yang sebelumnya membangun `url("/api/v1/files/{$sub->student->photo_file_id}/download")`; kini menggunakan `student.photoFile` dan `resolveFileDownloadUrl()` (dengan fallback aman `null` bila `HttpException`).
  3. Menutup sisa pembuatan signed URL langsung di `ComplaintService::getComplaintDetail()` yang sebelumnya memanggil `URL::temporarySignedRoute('files.download.signed', ...)`; kini didelegasikan sepenuhnya ke `app(FileStorageService::class)->getFileUrl($file->id, $currentUser, 300)`.

---

## 3. Detail Remediasi Test Debt (Phase 2 & 3)

### 3.1 Phase 2 — Backend Test Debt
1. **`MeStudentGuardianStaffPortalApiTest::test_be_fe_portal_student_counseling_request_flow`** ([MeStudentGuardianStaffPortalApiTest.php](file:///home/j1nkisaragi/projects/SMPLABUMFIXREV/apps/api/tests/Feature/Portal/MeStudentGuardianStaffPortalApiTest.php)):
   - Mempertahankan `SafeEncryptedCast` pada `CounselingRequest`.
   - Assertion DB kini membuktikan data mentah di kolom `topic` dan `notes` tersimpan terenkripsi (bukan plaintext `'Konsultasi Penjurusan IPA/IPS'`), model `CounselingRequest::find()` dapat mendekripsi dengan benar, serta membuktikan `guardianUser1` dan `teacherUser1` ditolak (`403`) saat mencoba membaca `/api/v1/counseling/requests/{id}`.
2. **`ApiRouteAuthorizationAuditTest` & `routes/api/auth.php`** ([routes/api/auth.php](file:///home/j1nkisaragi/projects/SMPLABUMFIXREV/apps/api/routes/api/auth.php), [ApiRouteAuthorizationAuditTest.php](file:///home/j1nkisaragi/projects/SMPLABUMFIXREV/apps/api/tests/Feature/Audit/ApiRouteAuthorizationAuditTest.php)):
   - Memasang `->middleware('throttle:10,5')` pada `POST /api/v1/auth/2fa/{setup,verify,challenge}` (endpoint `410 Gone` sesuai `AGENTS.md §6.11`).
   - Mendokumentasikan analisis keamanan dan menambahkan rute publik yang memang disengaja ke `PUBLIC_ROUTE_WHITELIST`: `GET|HEAD` & `POST api/v1/auth/activate-guardian` (onboarding akun terenkripsi satu-kali pakai) serta `POST api/v1/public/complaints/attachments/{presign,{token}/confirm,confirm}` (pra-unggahan bukti pengaduan anonim dengan throttle `30,1`, MIME/magic-bytes check, dan re-encode pembersih EXIF).

### 3.2 Phase 3 — Frontend Vitest Debt (`4` Files / `5` Tests)
1. [fe-antifake-02.test.tsx](file:///home/j1nkisaragi/projects/SMPLABUMFIXREV/apps/web/src/test/fe-antifake-02.test.tsx): Menyesuaikan assertion empty-state Cambridge sesuai teks UI aktual di `cambridge/page.tsx` (`"Belum Ada Data Mapel Khusus & Kesiapan Checkpoint"`) sambil mempertahankan guard anti-fabrikasi.
2. [fe-student-multiprogram-dashboard.test.tsx](file:///home/j1nkisaragi/projects/SMPLABUMFIXREV/apps/web/src/test/fe-student-multiprogram-dashboard.test.tsx): Menyesuaikan assertion empty-state widget ICP sesuai teks UI aktual di `icp-widget.tsx` (`"Belum Ada Data Nilai Mapel Khusus ICP (English, Mathematics, Science)"`).
3. [fe-siswa-ui-01-academic-pages.test.tsx](file:///home/j1nkisaragi/projects/SMPLABUMFIXREV/apps/web/src/test/fe-siswa-ui-01-academic-pages.test.tsx): Menambahkan mock `@/lib/auth-context`, `QueryClientProvider`, dan spy `useStudentDashboard`, serta menambah verifikasi state loading, empty state, dan tombol coba lagi (`refetch`).
4. [tier33-erapor-ui.test.tsx](file:///home/j1nkisaragi/projects/SMPLABUMFIXREV/apps/web/src/test/tier33-erapor-ui.test.tsx): Menambahkan mock `@/lib/auth-context` dan spy `useStudentDashboard` untuk konteks siswa terautentikasi di `SiswaNilaiPage`.
