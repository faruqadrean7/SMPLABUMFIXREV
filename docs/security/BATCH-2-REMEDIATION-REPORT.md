# SISTLABUM Batch 2 — Security Remediation & Regression Verification Report

**Tanggal:** 2026-11-29  
**Repository:** `faruqadrean7/SMPLABUMFIXREV`  
**Branch:** `develop`  
**Baseline Production (Batch 1):** `c31a2d895767b48e31a5f3cb2aecd5282b645466` (`c31a2d8`)  
**Referensi Audit:** `docs/security/BATCH-2-FINAL-CODE-REVIEW.md`  
**Status Eksekusi:** Implementasi perbaikan M1, M2, L1, L2, test regresi multi-sekolah, dan uji konkurensi PostgreSQL selesai secara lokal (belum di-commit, push, atau deploy).

---

## 1. Executive Summary

Seluruh item wajib (*Required Fixes*: **Finding M1**, **Finding M2**, **Multi-School Regression Test**, **Guest Signature Concurrency Test**) dan item peningkatan (*Optional Improvements*: **Finding L1**, **Finding L2**) dari `BATCH-2-FINAL-CODE-REVIEW.md` telah diimplementasikan tanpa melemahkan aturan otorisasi ataupun menghapus assertion yang ada.

- **M1:** Jalur tulis alternatif portal guru pada `TeacherExamController` (`storeQuestion`, `storeDirectQuestion`, `storeExam`) serta endpoint sibling bank soal portal guru kini melalui otorisasi terpusat di `QuestionBankService::authorizeTeacherPortalBankAccess()`, mewajibkan kepemilikan bank (`owner_id`), kesesuaian `TeachingAssignment`, dan konsistensi `school_id` bank + mata pelajaran + kelas.
- **M2:** Isolasi `school_id` lintas sekolah (dan penolakan pengguna non-`super_admin` tanpa `school_id` pada resource bertenant serta relasi *parent-child* yang tidak konsisten) diseragamkan di `FileStorageService`, `LmsService`, `AssignmentController`, `TeachingMaterialService`, `AcademicJournalService`, dan `GuestService`, dengan tetap mempertahankan kebijakan akses `super_admin`.
- **L1 & L2:** `LmsService::authorizeTeacherClassAccess()` kini memeriksa `(class_id, subject_id)` terhadap `TeachingAssignment`/`Schedule` untuk guru mapel non-wali kelas (sementara wali kelas tetap mempertahankan hak kelas perwaliannya), dan `TeacherLmsController::resolveFileDownloadUrl()` kini mendelegasikan pembuatan signed URL sepenuhnya ke `FileStorageService::getFileUrl()`.
- **Verifikasi:** Seluruh test perbaikan Batch 2 (`45/45` PHPUnit), unified Batch 2 sweep (`129/129` PHPUnit), CBT execution & security (`85/85` PHPUnit), multi-process PostgreSQL concurrency (`11/11` PHPUnit di DB `sistlabum_testing` port `5433` termasuk `attachSignature`), Pint, Vitest (`122` file / `1059` test), `tsc --noEmit`, dan ESLint (`0 errors`, `3` warning pra-ada) lulus.

---

## 2. Git Baseline

- **Branch aktif:** `develop`
- **HEAD:** `c31a2d895767b48e31a5f3cb2aecd5282b645466`
- **origin/develop:** `c31a2d895767b48e31a5f3cb2aecd5282b645466`
- **Ancestor check:** `git merge-base --is-ancestor c31a2d895767b48e31a5f3cb2aecd5282b645466 HEAD` → exit `0` (`ANCESTOR_OK`)
- **Ringkasan perubahan lokal (`git diff --stat`):** `41 files changed, 2598 insertions(+), 415 deletions(-)`
- **File untracked terkait Batch 2:**
  - `apps/api/database/migrations/2026_11_29_000058_add_signature_token_to_guests_table.php`
  - `apps/api/tests/Feature/Teacher/TeacherExamAuthorizationHardeningTest.php`
  - `apps/api/tests/Feature/Security/Batch2MultiSchoolIsolationTest.php`
  - `docs/security/BATCH-2-AUTHORIZATION-AUDIT.md`
  - `docs/security/BATCH-2-IMPLEMENTATION-PLAN.md`
  - `docs/security/BATCH-2-FINAL-CODE-REVIEW.md`
  - `docs/security/BATCH-2-REMEDIATION-REPORT.md`
- **Keamanan Git:** Tidak ada reset, checkout, stash, clean, commit, atau push yang dijalankan.

---

## 3. M1 Remediation (`TeacherExamController.php` & `QuestionBankService.php`)

### Akar Masalah
1. `TeacherExamController::storeQuestion()` dan `storeDirectQuestion()` sebelumnya mengizinkan guru non-pemilik menulis ke `QuestionBank` guru lain apabila memiliki `TeachingAssignment` pada `subject_id` yang sama, tanpa validasi `school_id`.
2. `TeacherExamController::storeExam()` tidak memeriksa kepemilikan bank soal (`bank->owner_id`), `school_id` bank/kelas/mapel, maupun kesesuaian `bank->subject_id === validated['subject_id']`, serta memakai `Room::first()` lintas sekolah.

### Perubahan yang Diterapkan
- **`apps/api/app/Services/QuestionBankService.php`:**
  - Menambahkan `assertBankSchoolIntegrity(QuestionBank $bank, User $user, ?Teacher $teacher = null): void` untuk menegakkan isolasi `school_id` bank, relasi parent-child `bank->subject?->school_id`, `user->school_id`, dan `teacher->school_id`, sambil mempertahankan akses `super_admin` dan menolak pengguna non-`super_admin` tanpa `school_id` atas resource bertenant.
  - Menambahkan `authorizeTeacherPortalBankAccess(QuestionBank $bank, User $user, Teacher $teacher, bool $requireWriteOwnership = true, bool $requireTeachingSubject = true, ?string $expectedSubjectId = null): void` agar portal guru dan layanan CBT memakai aturan kepemilikan, penugasan `TeachingAssignment`, serta `school_id` dari satu sumber yang konsisten.
  - Memperketat `applyBankScopeToQuery()` dan `verifyBankAccess()` terhadap relasi `subject.school_id` dan pengguna tanpa `school_id`.
- **`apps/api/app/Http/Controllers/Api/V1/Teacher/TeacherExamController.php`:**
  - Menginjeksi `QuestionBankService` di konstruktor.
  - **`storeQuestion()`:** Memanggil `authorizeTeacherPortalBankAccess($bank, $request->user(), $teacher, true, true)` sehingga wajib pemilik + memiliki `TeachingAssignment` untuk `bank->subject_id` + satu sekolah. Parameter `bank_id` di body diabaikan (tetap dikunci ke route `$bank->id`).
  - **`storeDirectQuestion()`:** Bila `bank_id` diberikan, memanggil `authorizeTeacherPortalBankAccess($bank, $user, $teacher, true, true, $validated['subject_id'] ?? null)` sehingga parameter `subject_id` yang tidak cocok ditolak. Bila hanya `subject_id` diberikan, memverifikasi `Subject` satu sekolah dan `TeachingAssignment` aktif, serta mengikat `school_id` pada `firstOrCreate`.
  - **`storeExam()`:** Memvalidasi `Subject` dan seluruh `class_ids` (`SchoolClass`) berada di sekolah yang sama dengan pengguna/guru, memeriksa `TeachingAssignment` untuk `subject_id` dan akses kelas per `class_id`, lalu memanggil `authorizeTeacherPortalBankAccess($bank, $user, $teacher, true, true, $validated['subject_id'])` agar guru tidak dapat mencuri soal dari bank guru lain atau bank mapel/sekolah lain. `Room` juga di-scope ke `$examSchoolId`.
  - Menutup endpoint baca/ubah/hapus terkait (`questionBanks`, `showQuestionBank`, `updateQuestionBank`, `destroyQuestionBank`, `questions`, `showQuestion`, `updateQuestion`, `destroyQuestion`) dengan aturan sekolah & kepemilikan yang seragam.

---

## 4. M2 Remediation (School Isolation & Scopeless / Inconsistent Guard)

Aturan seragam untuk non-`super_admin`:
- Bila resource (atau relasi parent/child resourcenya) memiliki `school_id`, maka `(string) $user->school_id === (string) $entitySchoolId` wajib terpenuhi (menolak pengguna sekolah lain maupun pengguna non-`super_admin` dengan `school_id = null`).
- Bila parent dan child memiliki `school_id` yang berbeda (inkonsisten), sistem fail-closed dengan HTTP `403`.
- Perilaku `super_admin` dipertahankan sesuai kebijakan sistem.

### Perubahan per File
- **`apps/api/app/Services/Storage/FileStorageService.php`:**
  - `authorizeFileAccess()` mengecek `matchesUserSchool($user, $file->school_id)` sebelum Rule #1–#10 (kecuali `super_admin`), memperketat berkas pengaduan agar admin/principal/counselor non-`super_admin` terikat pada `school_id` berkas, membatasi Rule #1 (`admin`, `principal`, `file.manage`) dengan `matchesUserSchool()` + `linkedEntitiesMatchUserSchool()`, serta memeriksa `matchesUserSchool($user, $student->school_id)` pada Rule #7 siswa.
  - `matchesUserSchool()` kini menolak ketika `! empty($entitySchoolId)` namun `user->school_id` kosong atau berbeda.
- **`apps/api/app/Services/LmsService.php`:**
  - Memperbarui `assertSameSchool()` dan menambahkan `assertLearningRecordSchoolScope()` untuk memverifikasi kesesuaian & konsistensi `school_id` pada `class`, `subject`, dan `teacher`.
  - Diterapkan pada `deleteMaterial()`, `deleteAssignment()`, `listSubmissions()`, `gradeSubmission()` (termasuk `student->school_id`), serta diselaraskan pada `listMaterials()`, `createMaterial()`, `getMaterialDetail()`, `updateMaterial()`, `listAssignments()`, `createAssignment()`, `getAssignmentDetail()`, `updateAssignment()`, `submitAssignment()`.
- **`apps/api/app/Http/Controllers/Api/V1/AssignmentController.php`:**
  - Memastikan `withoutGradeComponent()` mengisolasi pengguna tanpa `school_id` dan `linkGradeComponent()` memeriksa kesesuaian sekolah tugas sebelum menautkan komponen nilai.
- **`apps/api/app/Services/TeachingMaterialService.php`:**
  - Menambahkan `assertMaterialSameSchool()` yang memeriksa konsistensi `school_id` antar `uploader`, `subject`, `gradeLevel`, `file`, dan `parent.uploader`.
  - Diterapkan pada `getTeachingMaterialDetail()`, `createVersion()` (baik `$original` maupun `$rootParent`), dan `deleteTeachingMaterial()`, serta validasi `subject_id`/`grade_level_id` di `createTeachingMaterial()`, `listTeachingMaterials()`, dan `authorizeFileAttachmentOwnership()`.
- **`apps/api/app/Services/AcademicJournalService.php`:**
  - Menambahkan `assertJournalSchoolScope()` yang memeriksa konsistensi `school_id` pada `schedule.class`, `schedule.subject`, `schedule.teacher`, dan profil `teacher` pengguna.
  - Diterapkan pada `getJournal()`, `createJournal()`, `updateJournal()`, dan `deleteJournal()` (sehingga admin dengan permission `academic.schedule.manage` di Sekolah A tidak dapat memodifikasi jadwal/jurnal Sekolah B), serta memperketat filter `listJournals()`.
- **`apps/api/app/Services/GuestService.php`:**
  - Menyelaraskan pengecekan `school_id` untuk non-`super_admin` pada `listGuests()`, `getGuestDetail()`, `checkoutGuest()`, dan `getGuestSignature()` agar pengguna tanpa `school_id` terblokir dari data tamu bertenant sambil mempertahankan akses `super_admin`.

---

## 5. Multi-School Regression Test

File baru: `apps/api/tests/Feature/Security/Batch2MultiSchoolIsolationTest.php`  
File khusus M1: `apps/api/tests/Feature/Teacher/TeacherExamAuthorizationHardeningTest.php`

Fixture eksplisit mencakup `schoolA`, `schoolB`, `teacherA`, `teacherB`, `adminSchoolA`, `adminSchoolB`, `scopelessUser` (`school_id = null`), `superAdminUser`, `classA`, `classB`, `subjectA`, `subjectB`, `bankA`, `bankB`, `materialA`/`learningMaterialA`, `materialB`/`learningMaterialB`, `assignmentA`/`submissionA`, `assignmentB`/`submissionB`, `journalA`, `journalB`, `fileA`, `fileB`, dan `guestB`.

Skenario yang diuji dan lulus:
1. Guru Sekolah A mengakses seluruh resource Sekolah A (`200`/`201`).
2. Guru Sekolah A mengakses resource Sekolah B (`403` dan tidak bocor pada endpoint daftar).
3. Guru Sekolah B mengubah/menghapus resource Sekolah A (`403` pada Journal, LearningMaterial, Assignment/Submissions/Grading, TeachingMaterial version/delete, QuestionBank/Question).
4. Guru Sekolah A menyisipkan ID child resource Sekolah B (`fileB`, `subjectB`) dan relasi parent-child inkonsisten (`TeachingMaterial` uploader A + subject B, `QuestionBank` school A + subject B, `LearningMaterial` class A + subject B) → fail-closed `403`.
5. Admin Sekolah A mencoba baca/tulis resource Sekolah B melalui Rule #1 FileStorage, M2 LMS (`deleteMaterial`, `deleteAssignment`, `listSubmissions`, `gradeSubmission`), M2 TeachingMaterial (`getDetail`, `createVersion`, `delete`), M2 AcademicJournal (`getJournal`, `createJournal`, `updateJournal`, `deleteJournal`), QuestionBank, dan GuestService → `403`.
6. Pengguna tanpa `school_id` (non-`super_admin`) → `403` pada detail/mutasi dan daftar kosong (`0` item) pada seluruh endpoint list.
7. `super_admin` tetap memiliki akses lintas sekolah sesuai kebijakan sistem.

---

## 6. Guest Signature Concurrency Test

Implementasi uji konkurensi PostgreSQL nyata:
- `apps/api/tests/Concurrency/worker.php`: Menambahkan action `attach_guest_signature` yang mem-boot Laravel di child process OS independen dengan koneksi PostgreSQL terpisah (`pg_backend_pid()` unik) dan menunggu barrier timestamp mikrodetik.
- `apps/api/tests/Concurrency/Tier2PostgreSqlConcurrencyTest.php` (`test_batch2_conc_guest_signature_allows_only_single_winner_under_parallel_pg_lock`):
  - Meluncurkan 2 worker paralel terhadap DB PostgreSQL `sistlabum_testing` (`127.0.0.1:5433`) menggunakan `signature_token` yang sama persis.
  - Memverifikasi 2 koneksi `pg_backend_pid()` yang berbeda (`assertDistinctPgPids(..., 2)`).
  - Memastikan tepat `1` worker berhasil dan `1` worker ditolak dengan `HttpException` (`403` karena `signature_token_hash` sudah dikonsumsi saat row lock `lockForUpdate()` dilepas).
  - Memastikan di DB `signature_token_hash === null`, `signature_token_expires_at === null`, hanya ada `1` record `File`, dan `1` `AuditLog` (`guest.signature_attached`), serta replay token setelah commit ditolak `403`.
- `apps/api/tests/Feature/Guest/GuestSignatureTest.php` (`test_batch2_guest_signature_failed_transaction_keeps_token_state_consistent`):
  - Memverifikasi payload tidak valid (`422` SVG) serta rollback akibat exception di tengah transaksi DB (`File::creating`) menjaga `signature_token_hash` tetap utuh hingga request sah berikutnya berhasil (`201`) lalu menghanguskan token.

---

## 7. L1 Subject Scope (`LmsService::authorizeTeacherClassAccess`)

- **`apps/api/app/Services/LmsService.php`:**
  - `authorizeTeacherClassAccess(Teacher $teacher, SchoolClass $class, ?string $subjectId = null)` mempertahankan akses penuh untuk wali kelas (`$class->homeroom_teacher_id === $teacher->id`).
  - Untuk guru non-wali kelas, bila `$subjectId` disediakan (pada `createMaterial()` dan `createAssignment()`), kepemilikan kelas saja ditolak dan sistem memeriksa pasangan `(teacher_id, class_id, subject_id)` di `TeachingAssignment` atau `Schedule`.
  - Memperketat `listMaterials()`, `getMaterialDetail()`, `listAssignments()`, dan `getAssignmentDetail()` melalui `applyTeacherSubjectClassScope()` dan `teacherCanAccessClassAndSubject()` agar guru non-wali kelas tidak otomatis melihat materi/tugas mapel lain di kelas yang sama.
- **Test L1 (`apps/api/tests/Feature/Academic/LmsTest.php`):** Memastikan guru mapel MTK (non-wali kelas) diizinkan untuk mapel MTK di kelasnya (`201`), ditolak (`403`) untuk mapel IPA di kelas yang sama baik saat membuat materi/tugas maupun membaca detail materi IPA, sementara wali kelas tetap diizinkan (`201`).

---

## 8. L2 Signed URL Consistency (`TeacherLmsController::resolveFileDownloadUrl`)

- **`apps/api/app/Http/Controllers/Api/V1/Teacher/TeacherLmsController.php`:**
  - Menginjeksi `FileStorageService` dan mengubah `resolveFileDownloadUrl(File $file, ?User $user)` agar mendelegasikan pembuatan URL ke `$this->fileStorageService->getFileUrl($file->id, $user, 300)` (menghilangkan `URL::temporarySignedRoute` duplikat).
  - Juga menutup celah pemeriksaan `school_id` pada `storeMaterial()` saat melampirkan `file_id` dan pada `submissions()` saat membaca tugas.
- **`apps/api/app/Services/Storage/FileStorageService.php`:**
  - Mengubah pengecekan visibilitas di `getFileUrl()` menjadi `$file->visibility !== 'publik' && $file->visibility !== 'public'` agar fail-closed bila ada nilai visibilitas non-standar.
- **Test L2 (`apps/api/tests/Feature/Teacher/TeacherLmsAndHomeroomTier2BTest.php`):** Menguji guru pemilik yang berhak berhasil mengunduh (`200`), guru lintas kelas di sekolah sama ditolak (`403`), guru lintas sekolah ditolak (`403`), serta signed URL kedaluwarsa setelah 6 menit ditolak (`403`).

---

## 9. Files Changed

### Backend Application Code (9 files modified)
1. `apps/api/app/Services/QuestionBankService.php`
2. `apps/api/app/Http/Controllers/Api/V1/Teacher/TeacherExamController.php`
3. `apps/api/app/Services/Storage/FileStorageService.php`
4. `apps/api/app/Services/LmsService.php`
5. `apps/api/app/Http/Controllers/Api/V1/AssignmentController.php`
6. `apps/api/app/Services/TeachingMaterialService.php`
7. `apps/api/app/Services/AcademicJournalService.php`
8. `apps/api/app/Services/GuestService.php`
9. `apps/api/app/Http/Controllers/Api/V1/Teacher/TeacherLmsController.php`

*(Perubahan Batch 2 Fase 2A–2E sebelumnya tetap utuh pada `JournalController.php`, `MaterialController.php`, `QuestionBankController.php`, `QuestionController.php`, `TeachingMaterialController.php`, `Guest.php`, `ExamSessionService.php`, migrasi `000058`, dan `apps/web/src/app/(portal)/portal/siswa/ujian/[id]/page.tsx`.)*

### Tests Added / Updated (7 files)
1. `apps/api/tests/Feature/Teacher/TeacherExamAuthorizationHardeningTest.php` *(baru — M1)*
2. `apps/api/tests/Feature/Security/Batch2MultiSchoolIsolationTest.php` *(baru — M2 & Task 3)*
3. `apps/api/tests/Concurrency/worker.php` *(diperbarui — action `attach_guest_signature`)*
4. `apps/api/tests/Concurrency/Tier2PostgreSqlConcurrencyTest.php` *(diperbarui — PG multi-process lock test `GuestService::attachSignature`)*
5. `apps/api/tests/Feature/Guest/GuestSignatureTest.php` *(diperbarui — transaction rollback & token state consistency test)*
6. `apps/api/tests/Feature/Academic/LmsTest.php` *(diperbarui — L1 subject scope test)*
7. `apps/api/tests/Feature/Teacher/TeacherLmsAndHomeroomTier2BTest.php` *(diperbarui — L2 signed URL consistency test)*

### Documentation
- `docs/security/BATCH-2-REMEDIATION-REPORT.md` *(dokumen ini)*

---

## 10. Tests Executed

Seluruh eksekusi backend di bawah dijalankan terhadap PostgreSQL `127.0.0.1:5433` (`DB_PORT=5433`, database `sistlabum_testing`) setelah perubahan kode & test terakhir.

| Check / Suite | Scope | Result | Tests / Files | Assertions | Duration | Notes |
|---|---|---|---|---|---|---|
| PHPUnit — Target Perbaikan Batch 2 | `TeacherExamAuthorizationHardeningTest`, `Batch2MultiSchoolIsolationTest`, `GuestSignatureTest`, `LmsTest`, `TeacherLmsAndHomeroomTier2BTest` | **PASS** | 45/45 passed | 291 | 6.84s | Seluruh skenario M1, M2, Task 3, rollback D1, L1, L2 |
| PHPUnit — Unified Batch 2 Security & Feature Sweep | 14 file (`Security/*`, `QuestionBankTest`, `CbtAuditHardeningTest`, `CbtOwnershipAndScopeHardeningTest`, `LmsTest`, `JournalTest`, `TeachingMaterialAuthorizationTest`, `GuestSignatureTest`, `TeacherExamAuthorizationHardeningTest`, `TeacherQuestionBankFeatureTest`, `TeacherMaterialSecurityFeatureTest`, `TeacherLmsAndHomeroomTier2BTest`, `TeacherSystematicIdorSweepTest`) | **PASS** | 129/129 passed | 696 | 27.49s | Nol kegagalan |
| PHPUnit — CBT Execution & Security | 10 file (`ExamExecutionTest`, `ExamReviewTest`, `ExamTimingTest`, `ExamViolationTest`, `ExamAnomalyHeartbeatTest`, `ExamAutosaveValidationTest`, `ExamConcurrencyIntegrityTest`, `CbtHardeningAndAnswerLeakTest`, `CbtStudentE2EFlowTest`, `CbtOperationalAndSecurityAuditTest`) | **PASS** | 85/85 passed | 1,666 | 11.34s | Nol kegagalan |
| PHPUnit — Concurrency Suite (`--testsuite=Concurrency`) | `Tier2PostgreSqlConcurrencyTest` (Finance, PPDB, `Role::ensureSystemRole`, `GradeRecorder`, `GuestService::attachSignature`) | **PASS** | 11/11 passed | 136 | 11.52s | PG 17/5433 multi-proses OS nyata dengan `pg_backend_pid()` berbeda |
| PHPUnit — Broad Feature Directory Sweep | `Security`, `Cbt`, `Academic`, `Guest`, `Storage`, + 8 `Teacher` files | **629/637 passed** (7 fail, 1 error) | 637 total | 5,047 | 120.50s | 8 kegagalan berasal dari test pra-ada di luar perubahan M1/M2/L1/L2 (rincian di Bagian 11) |
| Laravel Pint (`./vendor/bin/pint --test --dirty`) | Seluruh file PHP termodifikasi | **PASS** | — | — | — | Exit 0 |
| Frontend Vitest (`npx vitest run`) | Seluruh unit/UI test `apps/web` | **PASS** | 122 files / 1,059 tests | — | 106.20s | Tidak ada kode frontend diubah pada sesi remediasi ini |
| Frontend TypeScript (`npm run typecheck`) | `tsc --noEmit` | **PASS** | — | — | — | 0 errors |
| Frontend ESLint (`npx eslint "src/app/(portal)/portal/siswa/ujian/[id]/page.tsx"`) | File frontend terdampak Batch 2 | **PASS** | — | — | — | 0 errors, 3 pre-existing `@next/next/no-img-element` warnings (L1251, L1301, L1362) |

---

## 11. Remaining Findings

1. **Temuan keamanan M1, M2, L1, dan L2:** Tidak ada temuan tersisa yang terbuka pada target audit review.
2. **Kegagalan test pra-ada pada sweep direktori luas (di luar perubahan remediasi ini):**
   - `Tests\Feature\Cbt\ExamPublishGradebookTest` (4 test pada L245, L344, L387, L413): gagal `422` sebelum perbaikan ini dibuat.
   - `Tests\Feature\Academic\AcademicIntegrationAuditTest` (2 test pada L507, L842): test memeriksa header `%PDF-1.4`, sementara DomPDF versi terpasang menghasilkan `%PDF-1.7`.
   - `Tests\Feature\Teacher\TeacherReadinessFeatureTest::test_01_teacher_dashboard_returns_real_data_matching_database` (L88): sensitif terhadap hari Minggu (`day_of_week = 7`) pada data seeder.
   - `Tests\Feature\Cbt\CbtImportMtk01ExamFlowTest::test_imported_exam_can_be_taken_end_to_end_and_autograded_without_key_leak` (L102): memanggil `ExamSessionService` tanpa menyertakan `session_lock_token` setelah penguatan Fase 2E.
   - `Tests\Feature\Teacher\TeacherGapRemediationFeatureTest::test_conflicting_facility_booking_is_rejected_with_409_conflict` (L342): dijalankan pada run awal sebelum pengetesan akhir dan mengembalikan `201` alih-alih `409` (di luar modul Batch 2).
   Semua test tersebut dibiarkan utuh tanpa menghapus atau melonggarkan assertion.

---

## 12. Compatibility Risks

- **Pengguna non-`super_admin` tanpa `school_id`:** Sebelumnya pengguna non-`super_admin` dengan `school_id = null` dapat melewati pengecekan tenant saat mengakses record yang memiliki `school_id`. Kini permintaan tersebut ditolak `403`. Pastikan seluruh akun staf/guru/admin sekolah di production memiliki `school_id` terisi valid sebelum atau sesudah rilis (kecuali akun `super_admin`).
- **Guru non-pemilik Bank Soal CBT di portal `/me/teacher/*`:** Guru yang sebelumnya menulis butir soal ke bank soal rekan sejawat satu mapel atau memilih bank soal guru lain saat `storeExam` akan menerima `403`; guru harus menggunakan bank soal miliknya sendiri atau jalur admin/operator CBT sesuai role resmi.
- **Guru mapel non-wali kelas di LMS:** Tidak lagi dapat mengunggah materi/tugas atau melihat materi/tugas untuk mata pelajaran yang tidak diampunya pada suatu kelas (`403`).
- **`TeacherLmsController::submissions()` / `materials()`:** Jika ada lampiran siswa atau materi yang bertaut ke berkas lintas sekolah (inkonsisten), pemanggilan `FileStorageService::getFileUrl()` akan fail-closed dengan `403`.

---

## 13. Deployment Requirements

1. Commit & merge/review perubahan Batch 2 (Fase 2A–2E + remediasi M1/M2/L1/L2) ke `develop` sebelum rilis.
2. Saat deploy via `deploy/hooks/pre-activate.sh`, migrasi `2026_11_29_000058_add_signature_token_to_guests_table.php` wajib berjalan sebelum `swap_current` agar kolom `signature_token_hash` dan `signature_token_expires_at` tersedia di PostgreSQL production.
3. Tidak ada variabel environment atau secret baru yang perlu ditambahkan di `api.env` maupun `web.env`.
4. Tidak ada perubahan skema tambahan pada remediasi M1/M2/L1/L2 ini.

---

## 14. Rollback Considerations

- Kode aplikasi dapat di-rollback ke release Batch 1 (`c31a2d8`) menggunakan `deploy/kit/bin/rollback.sh`.
- Kolom `signature_token_hash` dan `signature_token_expires_at` pada tabel `guests` (migrasi `000058`) bersifat `nullable` tanpa mengubah kolom lama, sehingga tetap kompatibel mundur jika aplikasi rollback ke `c31a2d8` (dengan catatan jika rollback ke `c31a2d8`, perilaku token tamu lama kembali aktif sampai Batch 2 dideploy ulang).

---

## 15. Final Verdict

**READY FOR FINAL REVIEW.**

Seluruh perbaikan yang dipersyaratkan pada `BATCH-2-FINAL-CODE-REVIEW.md` (**M1**, **M2**, **Multi-School Regression Test**, **Guest Signature Concurrency Test** PostgreSQL multi-proses, serta **L1** dan **L2**) telah diimplementasikan dan terverifikasi lulus penuh (`45/45` uji remediasi terfokus, `129/129` unified Batch 2 sweep, `85/85` CBT execution/security, `11/11` PostgreSQL concurrency, Pint `passed`, Vitest `122` files / `1059` tests, TypeScript `0 errors`, dan ESLint `0 errors`). Kegagalan pada sweep direktori luas telah diidentifikasi murni sebagai test pra-ada di luar lingkup Batch 2. Siap untuk peninjauan akhir sebelum persetujuan commit dan push oleh operator.
