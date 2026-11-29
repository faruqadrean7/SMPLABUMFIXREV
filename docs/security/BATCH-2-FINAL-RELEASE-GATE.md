# SISTLABUM Batch 2 — Final Release Gate (Read-Only)

**Tanggal:** 2026-11-29  
**Repository:** `faruqadrean7/SMPLABUMFIXREV`  
**Branch:** `develop`  
**Production Baseline (Batch 1):** `c31a2d895767b48e31a5f3cb2aecd5282b645466` (`c31a2d8`)  
**Mode Pemeriksaan:** Strictly Read-Only (tidak ada perubahan kode, test, migration, konfigurasi, staging, commit, push, maupun deployment)

---

## 1. Git Integrity

- **Branch aktif:** `develop`
- **HEAD:** `c31a2d895767b48e31a5f3cb2aecd5282b645466`
- **Parent commit:** `f00cec0d88d3067c7b414445c8bbbabe6c469f54`
- **Keselarasan dengan `origin/develop`:** `c31a2d895767b48e31a5f3cb2aecd5282b645466` (sejajar, belum ada commit baru)
- **Ancestor check:** `git merge-base --is-ancestor c31a2d895767b48e31a5f3cb2aecd5282b645466 HEAD` → exit `0` (`ANCESTOR_OK`)
- **Staged files:** `0` (`git diff --cached --name-only` kosong)
- **Modified (unstaged) files (`42` files, `2602 insertions(+)`, `415 deletions(-)`):**
  - **Backend app (16 files):**
    - `apps/api/app/Http/Controllers/Api/V1/AssignmentController.php`
    - `apps/api/app/Http/Controllers/Api/V1/JournalController.php`
    - `apps/api/app/Http/Controllers/Api/V1/MaterialController.php`
    - `apps/api/app/Http/Controllers/Api/V1/QuestionBankController.php`
    - `apps/api/app/Http/Controllers/Api/V1/QuestionController.php`
    - `apps/api/app/Http/Controllers/Api/V1/Teacher/TeacherExamController.php`
    - `apps/api/app/Http/Controllers/Api/V1/Teacher/TeacherLmsController.php`
    - `apps/api/app/Http/Controllers/Api/V1/TeachingMaterialController.php`
    - `apps/api/app/Models/Guest.php`
    - `apps/api/app/Services/AcademicJournalService.php`
    - `apps/api/app/Services/Cbt/ExamSessionService.php`
    - `apps/api/app/Services/GuestService.php`
    - `apps/api/app/Services/LmsService.php`
    - `apps/api/app/Services/QuestionBankService.php`
    - `apps/api/app/Services/Storage/FileStorageService.php`
    - `apps/api/app/Services/TeachingMaterialService.php`
  - **Frontend web (1 file):**
    - `apps/web/src/app/(portal)/portal/siswa/ujian/[id]/page.tsx`
  - **Tests (25 files):**
    - `apps/api/tests/Concurrency/Tier2PostgreSqlConcurrencyTest.php`
    - `apps/api/tests/Concurrency/worker.php`
    - `apps/api/tests/Feature/Academic/JournalTest.php`
    - `apps/api/tests/Feature/Academic/LmsTest.php`
    - `apps/api/tests/Feature/Academic/TeachingMaterialAuthorizationTest.php`
    - `apps/api/tests/Feature/Cbt/CbtAuditHardeningTest.php`
    - `apps/api/tests/Feature/Cbt/CbtHardeningAndAnswerLeakTest.php`
    - `apps/api/tests/Feature/Cbt/CbtImportMtk01ExamFlowTest.php`
    - `apps/api/tests/Feature/Cbt/CbtLoadSimulationTest.php`
    - `apps/api/tests/Feature/Cbt/CbtOperationalAndSecurityAuditTest.php`
    - `apps/api/tests/Feature/Cbt/CbtStudentE2EFlowTest.php`
    - `apps/api/tests/Feature/Cbt/ExamAnomalyHeartbeatTest.php`
    - `apps/api/tests/Feature/Cbt/ExamAutosaveValidationTest.php`
    - `apps/api/tests/Feature/Cbt/ExamConcurrencyIntegrityTest.php`
    - `apps/api/tests/Feature/Cbt/ExamExecutionTest.php`
    - `apps/api/tests/Feature/Cbt/ExamReviewTest.php`
    - `apps/api/tests/Feature/Cbt/ExamTimingTest.php`
    - `apps/api/tests/Feature/Cbt/ExamViolationTest.php`
    - `apps/api/tests/Feature/Cbt/QuestionBankTest.php`
    - `apps/api/tests/Feature/Guest/GuestSignatureTest.php`
    - `apps/api/tests/Feature/Integration/ApiIntegrationReadinessTest.php`
    - `apps/api/tests/Feature/Integration/Tier2b4CbtNplus1CronTest.php`
    - `apps/api/tests/Feature/Simulation/Batch5EIntegratedSimulationTest.php`
    - `apps/api/tests/Feature/Teacher/TeacherLmsAndHomeroomTier2BTest.php`
    - `apps/api/tests/Feature/Teacher/TeacherMaterialSecurityFeatureTest.php`
- **Untracked files (`8` files sebelum penulisan dokumen gate ini):**
  - `apps/api/database/migrations/2026_11_29_000058_add_signature_token_to_guests_table.php` (32 baris)
  - `apps/api/tests/Feature/Security/Batch2MultiSchoolIsolationTest.php` (726 baris)
  - `apps/api/tests/Feature/Teacher/TeacherExamAuthorizationHardeningTest.php` (482 baris)
  - `docs/security/BATCH-2-AUTHORIZATION-AUDIT.md` (272 baris)
  - `docs/security/BATCH-2-IMPLEMENTATION-PLAN.md` (155 baris)
  - `docs/security/BATCH-2-FINAL-CODE-REVIEW.md` (349 baris)
  - `docs/security/BATCH-2-REMEDIATION-REPORT.md` (231 baris)
  - `docs/security/BATCH-2-FINAL-RELEASE-READINESS.md` (171 baris)
- **Lingkup, Secret, & PII Check:**
  - Tidak ada file `.env`, secret production, private key, credential asli, maupun PII nyata (`NO_SECRET_MATCH` pada pemindaian `app/`, `tests/`, `database/` serta `git diff`). Seluruh perubahan murni berada dalam lingkup Batch 2.

---

## 2. Security Review

Seluruh 11 area keamanan Batch 2 telah terverifikasi bersih tanpa bypass, kebocoran token, fail-open, atau regresi akses sah:

1. **Journal IDOR & School Isolation:** `AcademicJournalService` + `JournalController` membatasi guru hanya pada jurnal miliknya, menerapkan `assertJournalSchoolScope()` pada read, create, update, dan delete (termasuk admin ber-permission `academic.schedule.manage` non-`super_admin` dan validasi parent-child jadwal-kelas-mapel-guru).
2. **FileStorageService Authorization:** Top-level `matchesUserSchool()`, complaint guard scoped ke school, Rule #1 (`admin`, `principal`, `file.manage`) dibatasi oleh `matchesUserSchool()` + `linkedEntitiesMatchUserSchool()`, TTL signed URL `[30, 300]`, Rule #7 memverifikasi `student->school_id`, Rule #8 memeriksa eksplisit tiap entitas akademik/program/pengumuman, serta `getFileUrl()` fail-closed terhadap visibilitas non-`publik`/`public`.
3. **LMS Authorization (Material, Assignment, Submission, Grading):** `authorizeFileAttachmentOwnership()` memblokir penautan `file_id` lintas user/sekolah; `assertLearningRecordSchoolScope()` diterapkan menyeluruh termasuk pada `deleteMaterial`, `deleteAssignment`, `listSubmissions`, dan `gradeSubmission` (disertai `student->school_id`); `AssignmentController::withoutGradeComponent()` & `linkGradeComponent()` juga terisolasi sekolah.
4. **TeachingMaterialService Ownership & Scope:** `authorizeCivitasRead()` pada baca, pembatasan revisi/hapus ke pemilik/admin satu sekolah, `assertMaterialSameSchool()` pada detail/`createVersion`/`deleteTeachingMaterial` (cek konsistensi `uploader`, `subject`, `gradeLevel`, `file`, `parent.uploader`), serta validasi `subject`/`gradeLevel` saat create.
5. **AcademicJournalService School Scope:** Pengguna non-`super_admin` tanpa `school_id` (`null`) terisolasi pada `listJournals` (`whereNull('school_id')`) dan ditolak `403` pada detail/mutasi jadwal bertenant via `assertJournalSchoolScope()`.
6. **QuestionBank Ownership & Teacher Portal Write Paths (M1):** `QuestionBankService::authorizeTeacherPortalBankAccess()` dan `assertBankSchoolIntegrity()` dipakai terpusat oleh `TeacherExamController` (`storeQuestion`, `storeDirectQuestion`, `storeExam`, serta endpoint bank/soal portal guru) — memblokir non-pemilik bermapel sama, guru lintas sekolah, guru tanpa `TeachingAssignment`, dan pencurian `bank_id` pada `storeExam`.
7. **Guest Signature Token, Expiry, Persistence & Concurrency:** Token SHA-256 persisten (`signature_token_hash`, masa berlaku 12 jam), verifikasi fail-closed tanpa fallback cache saat token hilang/kedaluwarsa, `lockForUpdate()` PostgreSQL dengan penghangusan atomik pasca-sukses, dan konsistensi rollback transaksi teruji multi-proses (`pg_backend_pid()` berbeda).
8. **CBT Device Fingerprint & Session Lock:** `ExamSessionService::verifySessionDeviceLock()` mewajibkan `X-Exam-Session-Token` cocok (fail-closed) pada `getSessionQuestions`, `saveAnswer`, `logViolation`, `recordHeartbeat`, dan `finishSession`; `recordHeartbeat()` tidak menimpa `device_fingerprint` dari `null`; klien web (`api-client.ts`, `cbt/page.tsx`, `[id]/page.tsx`) sudah mengirim token & menangani `403`.
9. **Signed URL & File Download Authorization (L2):** `TeacherLmsController::resolveFileDownloadUrl()` mendelegasikan pembuatan URL ke `FileStorageService::getFileUrl()`, disertai validasi sekolah di `storeMaterial()` dan `submissions()`.
10. **Homeroom & Subject/Class Assignment Isolation (L1):** `LmsService::authorizeTeacherClassAccess()` memeriksa `(teacher_id, class_id, subject_id)` pada `TeachingAssignment`/`Schedule` untuk guru mapel non-wali kelas (sambil mempertahankan hak penuh wali kelas pada kelas perwaliannya).
11. **Super-Admin Compatibility:** Kebijakan akses lintas sekolah `super_admin` dipertahankan di seluruh service terkait (`FileStorageService`, `LmsService`, `TeachingMaterialService`, `AcademicJournalService`, `QuestionBankService`, `GuestService`, dan jalur `/api/v1/questions`), tanpa melonggarkan kewajiban profil `Teacher` pada portal `/me/teacher/*`.

---

## 3. Migration & Deployment Compatibility

- **Migration `2026_11_29_000058_add_signature_token_to_guests_table.php`:**
  - Idempoten (`if (! Schema::hasColumn(...))` di `up()`, `if (Schema::hasColumn(...))` di `down()`).
  - Menambahkan `signature_token_hash` (`VARCHAR(64) NULL`) dan `signature_token_expires_at` (`TIMESTAMP NULL`) pada tabel `guests`, aman terhadap row eksisting dan kompatibel penuh dengan release Batch 1 (`c31a2d8`).
- **Urutan Deploy & Failure Behavior (`deploy/kit/bin/release.sh`, `deploy/hooks/pre-activate.sh`, `deploy/hooks/post-activate.sh`, `.github/workflows/deploy.yml`):**
  - `release.sh` mengunci deploy per app (`flock -w 300 9` via `lock_app`) dan mengeksekusi `pre-activate.sh` **sebelum** `swap_current`.
  - Di `pre-activate.sh`, `php artisan migrate --force` berjalan sebelum cache warmup & `npm run build`. Jika `pre-activate.sh` gagal setelah migrasi berhasil, `swap_current` tidak dijalankan sehingga `current` tetap melayani Batch 1 (`c31a2d8`).
  - Bila aktivasi `post-activate.sh` atau `Health check` (`:3100/` & `:8000/api/v1/health`) di `deploy.yml` gagal, `rollback.sh` mengembalikan `current` ke `.previous` (`c31a2d8`) dan membersihkan OPcache FPM melalui `post-activate`.

---

## 4. Test Evidence Consolidation

> **Catatan Relevansi Working Tree Terkini & Overlap:**  
> Satu-satunya file kode/test yang diubah setelah run `45/45`, `129/129`, `11/11`, `Vitest`, `TypeScript`, dan `ESLint` adalah `apps/api/tests/Feature/Cbt/CbtImportMtk01ExamFlowTest.php` (+4 baris header test). Tidak ada perubahan sama sekali pada kode produksi PHP, migrasi, atau frontend web setelah run tersebut, sehingga seluruh hasil suite terkait tetap valid; `CbtImportMtk01ExamFlowTest`, suite `85/85`, dan `Pint` dijalankan langsung *sesudah* edit terakhir tersebut. Beberapa file test CBT/LMS/Guest muncul di lebih dari satu kelompok di bawah (`TeacherExamAuthorizationHardeningTest`, `Batch2MultiSchoolIsolationTest`, `GuestSignatureTest`, `LmsTest`, `TeacherLmsAndHomeroomTier2BTest` juga tercakup di `129/129`), sehingga angka tidak dijumlahkan sebagai total tunggal.

| Kategori / Suite | Status | Jumlah | Durasi & Keterangan Relevansi |
|---|---|---|---|
| **Targeted Batch 2 Remediation (5 files)** (`TeacherExamAuthorizationHardeningTest`, `Batch2MultiSchoolIsolationTest`, `GuestSignatureTest`, `LmsTest`, `TeacherLmsAndHomeroomTier2BTest`) | **PASS** | `45/45` (`291` assertions) | `6.84s` (`DB_PORT=5433`). Relevan (tidak ada kode produksi berubah sesudah run ini). |
| **Unified Batch 2 Security & Feature Sweep (14 files)** (`Security/*`, `QuestionBankTest`, `CbtAuditHardeningTest`, `CbtOwnershipAndScopeHardeningTest`, LMS/Journal/TeachingMaterial/Guest/Teacher) | **PASS** | `129/129` (`696` assertions) | `27.49s` (`DB_PORT=5433`). Overlap dengan 5 file Targeted Remediation; tetap relevan. |
| **CBT Execution & Security Tests (10 files)** (`ExamExecutionTest`, `ExamReviewTest`, `ExamTimingTest`, `ExamViolationTest`, `ExamAnomalyHeartbeatTest`, `ExamAutosaveValidationTest`, `ExamConcurrencyIntegrityTest`, `CbtHardeningAndAnswerLeakTest`, `CbtStudentE2EFlowTest`, `CbtOperationalAndSecurityAuditTest`) | **PASS** | `85/85` (`1,666` assertions) | `10.87s` (`DB_PORT=5433`). Dijalankan **setelah** edit terakhir `CbtImportMtk01ExamFlowTest.php`. |
| **`CbtImportMtk01ExamFlowTest` (isolated)** | **PASS** | `1/1` (`9` assertions) | `2.50s` (`DB_PORT=5433`). Dijalankan **setelah** perbaikan fixture header `X-Exam-Session-Token`. |
| **PostgreSQL Multi-Process Concurrency (`--testsuite=Concurrency`)** | **PASS** | `11/11` (`136` assertions) | `11.52s` (`PG_CONCURRENCY_PORT=5433 PG_CONCURRENCY_REQUIRED=true`). Termasuk race test `GuestService::attachSignature` dengan 2 `pg_backend_pid()` berbeda. Relevan. |
| **Laravel Pint (`./vendor/bin/pint --test --dirty`)** | **PASS** | Seluruh file PHP dirty | Dijalankan pada pemeriksaan akhir ini (exit `0`). |
| **Frontend Vitest (`apps/web`, `npx vitest run`)** | **PASS** | `122` files / `1,059` tests | `106.20s`. Tidak ada file frontend diubah sesudah run ini. |
| **Frontend TypeScript (`apps/web`, `npm run typecheck`)** | **PASS** | `0` errors | Relevan terhadap working tree terkini. |
| **Frontend ESLint (`apps/web` file terdampak Batch 2)** | **PASS** | `0` errors (`3` warnings pra-ada) | Pada `src/app/(portal)/portal/siswa/ujian/[id]/page.tsx` (L1251, L1301, L1362). Relevan. |
| **Pre-existing Baseline Failures (4 kelompok)** (`ExamPublishGradebookTest`, `AcademicIntegrationAuditTest`, `TeacherReadinessFeatureTest`, `TeacherGapRemediationFeatureTest`) | **FAIL (Pre-existing)** | 4 + 2 + 1 + 1 failures | Terbukti gagal identik di baseline `c31a2d8` (worktree terisolasi `/tmp/sistlabum-c31a2d8-pure`, DB `sistlabum_baseline_pure`). |
| **ERROR** | **NONE** | `0` | Error terakhir pada `CbtImportMtk01ExamFlowTest` sudah terselesaikan (`1/1 PASS`). |
| **Suite Non-Batch-2 & Build Frontend Lengkap** (`Finance`, `PPDB`, `Bk`, `Sar`, `Hum`, `Std`, `Rpt`, `Unit`, `Cms`, `Core`; `apps/web` `npm run build` & full `npm run lint`) | **NOT RUN** | — | Akan dieksekusi oleh workflow CI/Deploy (`.github/workflows/ci.yml` & `.github/workflows/deploy.yml`) setelah push. |
| **UNVERIFIED** | **NONE** | `0` | Seluruh kegagalan yang ditemukan telah diverifikasi langsung ke `c31a2d8`; kode produksi & frontend tidak berubah pasca-pengujian terkait. |

---

## 5. Final Verdict

**READY TO COMMIT**

Seluruh perubahan Batch 2 (Fase 2A–2E, remediasi M1/M2/L1/L2, uji isolasi multi-sekolah, uji konkurensi PostgreSQL, dan perbaikan fixture `CbtImportMtk01ExamFlowTest.php`) konsisten secara keamanan, kompatibel dengan skema/rollback Batch 1, bersih Pint, serta lolos seluruh uji terkait tanpa temuan residual Critical maupun High.

### Daftar File yang Akan Masuk Commit

**Modified (42 files):**
- `apps/api/app/Http/Controllers/Api/V1/AssignmentController.php`
- `apps/api/app/Http/Controllers/Api/V1/JournalController.php`
- `apps/api/app/Http/Controllers/Api/V1/MaterialController.php`
- `apps/api/app/Http/Controllers/Api/V1/QuestionBankController.php`
- `apps/api/app/Http/Controllers/Api/V1/QuestionController.php`
- `apps/api/app/Http/Controllers/Api/V1/Teacher/TeacherExamController.php`
- `apps/api/app/Http/Controllers/Api/V1/Teacher/TeacherLmsController.php`
- `apps/api/app/Http/Controllers/Api/V1/TeachingMaterialController.php`
- `apps/api/app/Models/Guest.php`
- `apps/api/app/Services/AcademicJournalService.php`
- `apps/api/app/Services/Cbt/ExamSessionService.php`
- `apps/api/app/Services/GuestService.php`
- `apps/api/app/Services/LmsService.php`
- `apps/api/app/Services/QuestionBankService.php`
- `apps/api/app/Services/Storage/FileStorageService.php`
- `apps/api/app/Services/TeachingMaterialService.php`
- `apps/api/tests/Concurrency/Tier2PostgreSqlConcurrencyTest.php`
- `apps/api/tests/Concurrency/worker.php`
- `apps/api/tests/Feature/Academic/JournalTest.php`
- `apps/api/tests/Feature/Academic/LmsTest.php`
- `apps/api/tests/Feature/Academic/TeachingMaterialAuthorizationTest.php`
- `apps/api/tests/Feature/Cbt/CbtAuditHardeningTest.php`
- `apps/api/tests/Feature/Cbt/CbtHardeningAndAnswerLeakTest.php`
- `apps/api/tests/Feature/Cbt/CbtImportMtk01ExamFlowTest.php`
- `apps/api/tests/Feature/Cbt/CbtLoadSimulationTest.php`
- `apps/api/tests/Feature/Cbt/CbtOperationalAndSecurityAuditTest.php`
- `apps/api/tests/Feature/Cbt/CbtStudentE2EFlowTest.php`
- `apps/api/tests/Feature/Cbt/ExamAnomalyHeartbeatTest.php`
- `apps/api/tests/Feature/Cbt/ExamAutosaveValidationTest.php`
- `apps/api/tests/Feature/Cbt/ExamConcurrencyIntegrityTest.php`
- `apps/api/tests/Feature/Cbt/ExamExecutionTest.php`
- `apps/api/tests/Feature/Cbt/ExamReviewTest.php`
- `apps/api/tests/Feature/Cbt/ExamTimingTest.php`
- `apps/api/tests/Feature/Cbt/ExamViolationTest.php`
- `apps/api/tests/Feature/Cbt/QuestionBankTest.php`
- `apps/api/tests/Feature/Guest/GuestSignatureTest.php`
- `apps/api/tests/Feature/Integration/ApiIntegrationReadinessTest.php`
- `apps/api/tests/Feature/Integration/Tier2b4CbtNplus1CronTest.php`
- `apps/api/tests/Feature/Simulation/Batch5EIntegratedSimulationTest.php`
- `apps/api/tests/Feature/Teacher/TeacherLmsAndHomeroomTier2BTest.php`
- `apps/api/tests/Feature/Teacher/TeacherMaterialSecurityFeatureTest.php`
- `apps/web/src/app/(portal)/portal/siswa/ujian/[id]/page.tsx`

**Added / Untracked (9 files termasuk dokumen gate ini):**
- `apps/api/database/migrations/2026_11_29_000058_add_signature_token_to_guests_table.php`
- `apps/api/tests/Feature/Security/Batch2MultiSchoolIsolationTest.php`
- `apps/api/tests/Feature/Teacher/TeacherExamAuthorizationHardeningTest.php`
- `docs/security/BATCH-2-AUTHORIZATION-AUDIT.md`
- `docs/security/BATCH-2-IMPLEMENTATION-PLAN.md`
- `docs/security/BATCH-2-FINAL-CODE-REVIEW.md`
- `docs/security/BATCH-2-REMEDIATION-REPORT.md`
- `docs/security/BATCH-2-FINAL-RELEASE-READINESS.md`
- `docs/security/BATCH-2-FINAL-RELEASE-GATE.md`

### Ringkasan Perubahan
- **Fase 2A–2E:** Penutupan IDOR Journal & TeachingMaterial, FileStorage Rule #8 + LMS `file_id`, isolasi guru QuestionBank + akses `withoutGradeComponent`, token tanda tangan tamu persisten SHA-256 (`000058`) + `lockForUpdate()`, dan penguncian ketat `session_lock_token` CBT beserta modal `403` frontend.
- **Remediasi M1, M2, L1, L2:** Penutupan jalur tulis non-pemilik `TeacherExamController` (`storeQuestion`, `storeDirectQuestion`, `storeExam`), konsistensi isolasi multi-sekolah & penolakan scopeless/parent-child inkonsisten lintas service, subject scope `LmsService::authorizeTeacherClassAccess()`, serta delegasi `TeacherLmsController::resolveFileDownloadUrl()` ke `FileStorageService::getFileUrl()`.
- **Pengujian:** Penambahan test multi-school (`Batch2MultiSchoolIsolationTest`), test M1 (`TeacherExamAuthorizationHardeningTest`), test konkurensi PostgreSQL `GuestService::attachSignature`, regresi L1/L2, dan sinkronisasi fixture `CbtImportMtk01ExamFlowTest.php`.

### Daftar Risiko Residual
1. Akun production non-`super_admin` dengan `school_id = NULL` tidak lagi diizinkan mengakses data bertenant (`403`).
2. Sesi CBT yang di-reset pengawas (`session_lock_token = NULL`) atau kehilangan `sessionStorage` mewajibkan siswa memasukkan ulang token ruang di modal CBT.
3. Empat kelompok test pra-ada (`ExamPublishGradebookTest`, `AcademicIntegrationAuditTest`, `TeacherReadinessFeatureTest`, `TeacherGapRemediationFeatureTest`) masih memiliki kegagalan baseline yang berasal dari sebelum Batch 2.

### Rekomendasi Pesan Commit
```text
fix(security): harden Batch 2 authorization, multi-school isolation, guest signature, and CBT lock

- Close Journal, TeachingMaterial, LMS file_id, and Private File authorization IDOR paths
- Enforce strict question bank ownership and TeachingAssignment/school scoping across QuestionBankService & TeacherExamController (M1)
- Standardize cross-school, scopeless-user, and parent-child school consistency checks across FileStorageService, LmsService, AssignmentController, TeachingMaterialService, AcademicJournalService, and GuestService (M2)
- Enforce strict subject scoping for non-homeroom teachers in LmsService (L1) and centralize signed download URLs in TeacherLmsController via FileStorageService::getFileUrl() (L2)
- Persist SHA-256 guest signature_token_hash with 12h expiry and lockForUpdate atomic consumption (migration 000058)
- Enforce fail-closed session_lock_token verification in CBT sessions and handle 403 lock modal in web exam UI
- Add multi-school isolation, M1, L1, L2, and multi-process PostgreSQL guest signature concurrency tests
```
