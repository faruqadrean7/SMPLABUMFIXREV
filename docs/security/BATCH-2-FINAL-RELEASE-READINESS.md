# SISTLABUM Batch 2 — Final Review 2 & Release Readiness Gate

**Tanggal:** 2026-11-29  
**Repository:** `faruqadrean7/SMPLABUMFIXREV`  
**Branch:** `develop`  
**Production Baseline:** `c31a2d895767b48e31a5f3cb2aecd5282b645466` (`c31a2d8`)  
**Mode Audit:** Strictly Read-Only (tidak ada perubahan kode, test, migration, ataupun database production)

---

## 1. Git Baseline

- **Branch aktif:** `develop`
- **HEAD:** `c31a2d895767b48e31a5f3cb2aecd5282b645466`
- **Parent commit:** `f00cec0d88d3067c7b414445c8bbbabe6c469f54`
- **`origin/develop`:** `c31a2d895767b48e31a5f3cb2aecd5282b645466` (sejajar, belum ada commit lokal Batch 2)
- **Ancestor check:** `git merge-base --is-ancestor c31a2d895767b48e31a5f3cb2aecd5282b645466 HEAD` → exit `0` (`ANCESTOR_OK`)
- **Staged files:** `0` (`git diff --cached --name-only` kosong)
- **Modified (unstaged) files:** `41` files (`41 files changed, 2598 insertions(+), 415 deletions(-)`):
  - **Backend app (16 files):** `AssignmentController.php`, `JournalController.php`, `MaterialController.php`, `QuestionBankController.php`, `QuestionController.php`, `TeacherExamController.php`, `TeacherLmsController.php`, `TeachingMaterialController.php`, `Guest.php`, `AcademicJournalService.php`, `ExamSessionService.php`, `GuestService.php`, `LmsService.php`, `QuestionBankService.php`, `FileStorageService.php`, `TeachingMaterialService.php`
  - **Frontend web (1 file):** `apps/web/src/app/(portal)/portal/siswa/ujian/[id]/page.tsx`
  - **Tests (24 files):** `Tier2PostgreSqlConcurrencyTest.php`, `worker.php`, `JournalTest.php`, `LmsTest.php`, `TeachingMaterialAuthorizationTest.php`, 12 file di `tests/Feature/Cbt/`, `GuestSignatureTest.php`, `ApiIntegrationReadinessTest.php`, `Tier2b4CbtNplus1CronTest.php`, `Batch5EIntegratedSimulationTest.php`, `TeacherLmsAndHomeroomTier2BTest.php`, `TeacherMaterialSecurityFeatureTest.php`
- **Untracked files (7 files):**
  - `apps/api/database/migrations/2026_11_29_000058_add_signature_token_to_guests_table.php`
  - `apps/api/tests/Feature/Security/Batch2MultiSchoolIsolationTest.php`
  - `apps/api/tests/Feature/Teacher/TeacherExamAuthorizationHardeningTest.php`
  - `docs/security/BATCH-2-AUTHORIZATION-AUDIT.md`
  - `docs/security/BATCH-2-IMPLEMENTATION-PLAN.md`
  - `docs/security/BATCH-2-FINAL-CODE-REVIEW.md`
  - `docs/security/BATCH-2-REMEDIATION-REPORT.md`
  - *(ditambah dokumen ini: `docs/security/BATCH-2-FINAL-RELEASE-READINESS.md`)*

---

## 2. Diff Integrity

- **Lingkup perubahan:** Seluruh 41 file termodifikasi dan 7 file baru terkait langsung dengan Batch 2 (Fase 2A–2E, remediasi M1/M2/L1/L2, uji multi-school, uji konkurensi PostgreSQL `GuestService`, dan dokumentasi audit keamanan). Tidak ada perubahan unrelated dari modul lain.
- **Migrasi `2026_11_29_000058_add_signature_token_to_guests_table.php`:** Hanya menambahkan kolom `signature_token_hash` (`string(64)->nullable()`) dan `signature_token_expires_at` (`timestamp->nullable()`) pada tabel `guests` menggunakan guard `Schema::hasColumn()`, serta menyediakan `down()` simetris dengan guard. Tidak mengubah migrasi lama dan tidak bersifat destruktif.
- **Pemeriksaan secret & PII:** Pemindaian `git diff` terhadap pola kunci (`APP_KEY=`, `DB_PASSWORD=`, `ADMIN_GATEWAY_SECRET=`, private key, API key) tidak menemukan secret maupun PII nyata; kredensial dalam diff hanya password hash dummy pada fixture PHPUnit.

---

## 3. Security Review

Verifikasi silang implementasi aktual terhadap 11 area keamanan:

| Area Keamanan | Kontrol yang Terverifikasi | Status |
|---|---|---|
| Journal IDOR (`AcademicJournalService`, `JournalController`) | `listJournals` & `getJournal` membatasi guru hanya ke jurnal miliknya; admin non-`super_admin` dibatasi oleh `assertJournalSchoolScope()`; `Controller` memetakan `HttpException` dengan tepat. | **Ditutup** |
| TeachingMaterial Authorization (`TeachingMaterialService`) | Akses baca mewajibkan civitas (`authorizeCivitasRead`), tulis hanya pemilik/admin satu sekolah, dan `assertMaterialSameSchool()` menolak lintas sekolah, pengguna tanpa `school_id`, maupun relasi parent-child inkonsisten. | **Ditutup** |
| File Authorization (`FileStorageService`) | Top-level `matchesUserSchool()` pada non-`super_admin`, TTL signed URL dibatasi `[30, 300]`, Rule #1 (`admin`/`principal`/`file.manage`) dibatasi sekolah & `linkedEntitiesMatchUserSchool()`, Rule #7 memeriksa `student->school_id`, Rule #8 memeriksa tiap tipe entitas akademik/program/pengumuman. | **Ditutup** |
| LMS File Ownership (`LmsService`, `MaterialController`, `AssignmentController`) | `authorizeFileAttachmentOwnership()` memverifikasi kepemilikan `file_id` + school scope di `createMaterial`, `updateMaterial`, `createAssignment`, `updateAssignment`, `submitAssignment`; `deleteMaterial`, `deleteAssignment`, `listSubmissions`, `gradeSubmission` konsisten memverifikasi `school_id` & parent-child scope. | **Ditutup** |
| QuestionBank Ownership (`QuestionBankService`, `QuestionBankController`, `QuestionController`) | Non-pemilik (walaupun mengampu mapel sama) diblokir dari tulis/ubah/hapus dan tidak melihat bank guru lain; `assertBankSchoolIntegrity()` memblokir lintas sekolah, scopeless user, dan bank-subject inkonsisten. | **Ditutup** |
| `TeacherExamController` Write Paths (**M1**) | `storeQuestion`, `storeDirectQuestion`, `storeExam` memanggil `QuestionBankService::authorizeTeacherPortalBankAccess()` (mewajibkan `owner_id`, `TeachingAssignment`, dan `school_id`), memvalidasi `Subject` & `SchoolClass` per `class_id`, dan memblokir pencurian `bank_id` pada `storeExam`. | **Ditutup** |
| Multi-School Isolation (**M2 + Task 3**) | Teruji eksplisit pada `Batch2MultiSchoolIsolationTest` (`schoolA` vs `schoolB`, child ID lintas sekolah, relasi parent-child inkonsisten, admin sekolah A ke B, pengguna tanpa `school_id`, dan kebijakan `super_admin`). | **Ditutup** |
| Guest Signature Replay & Concurrency (`GuestService`) | Token hash SHA-256 persisten di DB (`signature_token_hash`), `lockForUpdate()`, verifikasi fail-closed, penghangusan atomik saat sukses, teruji multi-proses PostgreSQL nyata (`1` sukses, `1` ditolak `403`, replay `403`, rollback gagal transaksi konsisten). | **Ditutup** |
| CBT Device/Session Lock (`ExamSessionService`, Web CBT) | `verifySessionDeviceLock()` fail-closed mewajibkan `session_lock_token` pada `getSessionQuestions`, `saveAnswer`, `logViolation`, `recordHeartbeat`, dan `finishSession`; `recordHeartbeat` tidak menimpa `device_fingerprint` dari `null`; web UI menangani `403` dengan modal token ruang. | **Ditutup** |
| Subject Scope (**L1**) | `LmsService::authorizeTeacherClassAccess()` memeriksa `(teacher_id, class_id, subject_id)` di `TeachingAssignment`/`Schedule` untuk guru mapel non-wali kelas; wali kelas tetap memiliki akses penuh pada kelas perwalian. | **Ditutup** |
| Signed URL Consistency (**L2**) | `TeacherLmsController::resolveFileDownloadUrl()` mendelegasikan pembuatan URL ke `FileStorageService::getFileUrl()` (satu pintu otorisasi, TTL `300s`, dan `school_id` scope). | **Ditutup** |

**Hasil Review Keamanan:** Tidak ada temuan **Critical** atau **High** yang tersisa.

---

## 4. CBT Import Compatibility (`CbtImportMtk01ExamFlowTest`)

### Klasifikasi Kegagalan
1. **Test fixture usang** *(Ya)* dan **Kontrak API berubah secara disengaja pada Fase 2E** *(Ya)* — **BUKAN** regresi nyata pada alur CBT produksi ataupun proses `cbt:import-package`.

### Bukti Teknis & Penelusuran Kontrak
- Pada commit baseline `c31a2d8` (diuji terisolasi di `/tmp/sistlabum-c31a2d8-pure` terhadap DB `sistlabum_baseline_pure`), `CbtImportMtk01ExamFlowTest` **LULUS (`1/1 PASS`, 8 assertions, 2.383ms)**.
- Pada `CbtImportMtk01ExamFlowTest.php` L98–116:
  - `cbt:import-package` dan `$svc->startOrResumeSession($exam->id, ['token' => $this->token], $req)` **berhasil**, dan mengembalikan `$start['session_lock_token']`.
  - Namun pada L102 (`$svc->getSessionQuestions($exam->id, $req)`), L112 (`saveAnswer`), dan L116 (`finishSession`), test memakai `$req = Request::create('/cli/take', 'POST')` yang **tidak menyertakan** header `X-Exam-Session-Token` maupun parameter `session_lock_token`.
  - Sebelum Batch 2, `verifySessionDeviceLock()` masih meloloskan request tanpa token apabila `device_fingerprint` pada sesi bernilai `null`. Setelah Fase 2E, `verifySessionDeviceLock()` (L1509–1512) secara sengaja bersifat **fail-closed** (`HttpException(403)` bila `X-Exam-Session-Token` kosong/tidak cocok).
- **Kesesuaian Klien Web & Mobile:**
  - `apps/web/src/lib/api/api-client.ts` (L78–90) sudah menyisipkan header `X-Exam-Session-Token` dan `X-Device-Fingerprint` secara otomatis untuk seluruh rute `/exams/{id}/(start-session|session-questions|save-answer|log-violation|violations|finish-session)` dan `/exam-sessions/{id}/heartbeat`.
  - `apps/web/src/app/(portal)/portal/siswa/cbt/page.tsx` (L145–149) dan `apps/web/src/app/(portal)/portal/siswa/ujian/[id]/page.tsx` (L377–381, L508–512, L526–530) sudah menyimpan `session_lock_token` ke `sessionStorage` saat `start-session` serta membuka modal token ruang bila terjadi `403`.
  - `apps/mobile/` tidak memiliki endpoint sesi pengerjaan CBT siswa.
- **Kompatibilitas Sesi Berjalan Sebelum Deployment:**
  - Commit baseline `c31a2d8` pada `startOrResumeSession()` sudah menerbitkan `session_lock_token` (`Str::random(64)`) dan klien web `c31a2d8` sudah menyimpannya di `sessionStorage` serta mengirim header `X-Exam-Session-Token`. Oleh karena itu, sesi aktif siswa yang sudah berjalan di peramban saat deploy tetap kompatibel.
  - Apabila terdapat sesi yang baru dibuka oleh pengawas (`session_lock_token` di-reset menjadi `null`) atau `sessionStorage` hilang, server mengembalikan `403` dan halaman CBT menampilkan modal token ruang sehingga siswa memanggil `start-session` untuk memperoleh `session_lock_token` baru.

### Rekomendasi (Tanpa Mengubah Kode Saat Audit)
- Perbarui fixture `apps/api/tests/Feature/Cbt/CbtImportMtk01ExamFlowTest.php` agar meneruskan `$start['session_lock_token']` pada header `X-Exam-Session-Token` di `$req` setelah `startOrResumeSession()` (selaras dengan 10+ file test CBT Batch 2 lain yang sudah diperbarui), **tanpa** melonggarkan `verifySessionDeviceLock()`.

---

## 5. Baseline Failure Comparison

Dilakukan verifikasi langsung terhadap commit baseline **`c31a2d895767b48e31a5f3cb2aecd5282b645466`** menggunakan worktree terpisah (`/tmp/sistlabum-c31a2d8-pure` dengan salinan lengkap `vendor/` agar tidak meminjam `app/` working tree) dan database PostgreSQL terpisah (`sistlabum_baseline_pure` di `127.0.0.1:5433`), lalu dibersihkan kembali setelah selesai:

| File Test | Hasil pada Baseline `c31a2d8` | Hasil pada Batch 2 Lokal | Status Bukti |
|---|---|---|---|
| `tests/Feature/Cbt/ExamPublishGradebookTest.php` | **FAIL:** `3 passed, 4 failed` (HTTP `422` pada L245, L344, L387, L413) | **FAIL identik:** `3 passed, 4 failed` (HTTP `422` pada L245, L344, L387, L413) | **Terbukti PRE-EXISTING** |
| `tests/Feature/Academic/AcademicIntegrationAuditTest.php` | **FAIL:** `3 passed, 2 failed` (DomPDF `%PDF-1.7` vs assertion `%PDF-1.4` pada L507, L842) | **FAIL identik:** `3 passed, 2 failed` (L507, L842) | **Terbukti PRE-EXISTING** |
| `tests/Feature/Teacher/TeacherReadinessFeatureTest.php` | **FAIL:** `12 passed, 1 failed` (`0 >= 1` pada L88) | **FAIL identik:** `12 passed, 1 failed` (L88) | **Terbukti PRE-EXISTING** |
| `tests/Feature/Teacher/TeacherGapRemediationFeatureTest.php` | **FAIL:** `22 passed, 1 failed` (`201` vs `409` pada L342) | **FAIL identik:** `22 passed, 1 failed` (L342) | **Terbukti PRE-EXISTING** |
| `tests/Feature/Cbt/CbtImportMtk01ExamFlowTest.php` | **PASS:** `1 passed, 0 failed` (`8 assertions`, `2383ms`) | **ERROR:** `0 passed, 1 error` (L102 `Token kunci perangkat sesi ujian tidak valid atau hilang`) | **Regresi Fixture Test Baru (Fase 2E)** |

---

## 6. Migration & Rollback Safety

- **Urutan Aktivasi (`deploy/kit/bin/release.sh` & `deploy/hooks/pre-activate.sh`):**
  1. `release.sh` mengambil lock per aplikasi (`lock_app "$app"` via `flock -w 300 9` pada `<app>/.deploy.lock`).
  2. `run_hook "$rel_dir" pre-activate` berjalan **sebelum** `swap_current "$root" "$rel_dir"` (L46 vs L52).
  3. Di dalam `pre-activate.sh`, `php artisan migrate --force` (L35) mengeksekusi migrasi `2026_11_29_000058_add_signature_token_to_guests_table.php` sebelum cache warmup Laravel dan `NODE_ENV=production npm run build` Next.js.
  4. Setelah `swap_current` atomik (`ln -sfn` + `mv -Tf`), `post-activate.sh` me-restart `sistlabum-web.service`, me-reload `sistlabum-fpm.service` (membersihkan OPcache PHP), dan menjalankan health check ke `:3100/` dan `:8000/api/v1/health`.
- **Kegagalan Setelah Migrasi:** Bila `pre-activate.sh` gagal setelah `migrate --force` (mis. `npm run build` gagal), `swap_current` tidak pernah dipanggil dan release Batch 1 (`c31a2d8`) tetap melayani trafik. Bila `post-activate.sh` atau step `Health check` di `deploy.yml` gagal, `rollback.sh` mengembalikan `current` ke `.previous` (`c31a2d8`).
- **Kompatibilitas Skema dengan Batch 1 & Rollback:** Kedua kolom baru (`signature_token_hash`, `signature_token_expires_at`) bersifat `nullable` tanpa mengubah constraint kolom lama, sehingga release Batch 1 (`c31a2d8`) tetap kompatibel sepenuhnya tanpa error SQL jika berdampingan sementara atau setelah `rollback.sh`. (Jika rollback terjadi, migrasi `000058` tetap idempoten karena guard `Schema::hasColumn()`.)
- **Deployment Concurrency:** Terkunci di dua lapis: `concurrency: group: deploy-${{ github.ref }}, cancel-in-progress: false` di `.github/workflows/deploy.yml` dan `flock -w 300 9` di `deploy/kit/lib/common.sh`.

---

## 7. Test Evidence

Seluruh hasil di bawah dilaporkan terpisah sesuai scope aktual tanpa penggabungan angka yang saling overlap:

### PASS
- **Targeted Batch 2 Remediation Run:** `45/45` tests passed (`291` assertions, `6.84s`, `DB_PORT=5433`) — `TeacherExamAuthorizationHardeningTest`, `Batch2MultiSchoolIsolationTest`, `GuestSignatureTest`, `LmsTest`, `TeacherLmsAndHomeroomTier2BTest`.
- **Unified Batch 2 Security & Feature Sweep (14 files):** `129/129` tests passed (`696` assertions, `27.49s`, `DB_PORT=5433`) — `Security/*`, `QuestionBankTest`, `CbtAuditHardeningTest`, `CbtOwnershipAndScopeHardeningTest`, `LmsTest`, `JournalTest`, `TeachingMaterialAuthorizationTest`, `GuestSignatureTest`, `TeacherExamAuthorizationHardeningTest`, `TeacherQuestionBankFeatureTest`, `TeacherMaterialSecurityFeatureTest`, `TeacherLmsAndHomeroomTier2BTest`, `TeacherSystematicIdorSweepTest`.
- **CBT Execution & Security Tests (10 files):** `85/85` tests passed (`1,666` assertions, `11.34s`, `DB_PORT=5433`) — `ExamExecutionTest`, `ExamReviewTest`, `ExamTimingTest`, `ExamViolationTest`, `ExamAnomalyHeartbeatTest`, `ExamAutosaveValidationTest`, `ExamConcurrencyIntegrityTest`, `CbtHardeningAndAnswerLeakTest`, `CbtStudentE2EFlowTest`, `CbtOperationalAndSecurityAuditTest`.
- **PostgreSQL Multi-Process Concurrency (`--testsuite=Concurrency`):** `11/11` tests passed (`136` assertions, `11.52s`, `PG_CONCURRENCY_PORT=5433 PG_CONCURRENCY_REQUIRED=true`) — seluruh `Tier2PostgreSqlConcurrencyTest`, termasuk `test_batch2_conc_guest_signature_allows_only_single_winner_under_parallel_pg_lock`.
- **Laravel Pint (`./vendor/bin/pint --test --dirty`):** **PASS** (exit `0`).
- **Frontend Vitest (`apps/web`, `npx vitest run`):** `122/122` test files, `1,059/1,059` tests passed (`106.20s`).
- **Frontend TypeScript (`apps/web`, `npm run typecheck`):** **PASS** (`0` errors).
- **Frontend ESLint (file terdampak Batch 2: `apps/web/src/app/(portal)/portal/siswa/ujian/[id]/page.tsx`):** `0` errors (`3` pre-existing `@next/next/no-img-element` warnings pada L1251, L1301, L1362).

### FAIL
- **Pre-existing pada Broad Directory Sweep (terbukti gagal identik di `c31a2d8`):**
  - `ExamPublishGradebookTest`: `4` failures (L245, L344, L387, L413 — `422` vs `200`/`403`; 3 lainnya passed).
  - `AcademicIntegrationAuditTest`: `2` failures (L507, L842 — DomPDF `%PDF-1.7` vs `%PDF-1.4`; 3 lainnya passed).
  - `TeacherReadinessFeatureTest`: `1` failure (L88 — jadwal hari Minggu `0 >= 1`; 12 lainnya passed).
  - `TeacherGapRemediationFeatureTest` *(run awal)*: `1` failure (L342 — facility booking conflict `201` vs `409`; 22 lainnya passed).

### ERROR
- **Regresi Fixture Test Baru (Batch 2 Fase 2E):**
  - `CbtImportMtk01ExamFlowTest::test_imported_exam_can_be_taken_end_to_end_and_autograded_without_key_leak` (L102): `HttpException 403` (`Token kunci perangkat sesi ujian tidak valid atau hilang. Hubungi pengawas ruang.`) karena test memanggil `getSessionQuestions()` tanpa `X-Exam-Session-Token`. *(Lulus `1/1` pada baseline `c31a2d8`.)*

### NOT RUN
- Suite penuh `php artisan test` untuk modul non-Batch-2 (`Finance`, `PPDB`, `Bk`, `Sar`, `Hum`, `Std`, `Rpt`, `Unit`, `Cms`, `Core`).
- `apps/web`: `npm run build` dan `npm run lint` menyeluruh di seluruh file frontend (hanya file terdampak Batch 2 yang di-lint langsung).

### UNVERIFIED
- Tidak ada; keempat kegagalan non-Batch-2 yang diamati pada broad sweep telah diverifikasi langsung terhadap baseline `c31a2d8` dalam worktree dan DB terpisah.

---

## 8. Remaining Risks

1. **Test CBT Impor Belum Diselaraskan:** `CbtImportMtk01ExamFlowTest` masih memanggil `ExamSessionService` tanpa `X-Exam-Session-Token` sehingga jika dijalankan penuh di `Feature/Cbt` akan melempar 1 error sebelum fixture-nya diperbarui.
2. **Akun Production Non-`super_admin` Tanpa `school_id`:** Dengan penutupan celah scopeless user pada M2, akun staf/guru/admin sekolah yang `school_id`-nya masih `NULL` (selain `super_admin`) akan ditolak `403` saat mengakses resource bertenant.
3. **Sesi CBT yang Baru Dibuka Pengawas / Hilang `sessionStorage`:** Siswa harus memasukkan token ruang ulang melalui modal CBT untuk memperoleh `session_lock_token` baru (perilaku yang memang disengaja pada Fase 2E demi keamanan anti-joki).

---

## 9. Required Actions

Sebelum melakukan `git commit`:
1. Perbarui fixture test `apps/api/tests/Feature/Cbt/CbtImportMtk01ExamFlowTest.php` agar menyertakan `$start['session_lock_token']` pada header `X-Exam-Session-Token` (tanpa mengubah atau melemahkan `ExamSessionService::verifySessionDeviceLock()`), lalu jalankan ulang `php artisan test tests/Feature/Cbt/CbtImportMtk01ExamFlowTest.php`.
2. Opsional namun disarankan sebelum push: jalankan `npm run build` dan `npm run lint` penuh di `apps/web` untuk menyamai gerbang CI/deploy.

---

## 10. Final Verdict

**READY AFTER REQUIRED FIXES.**

**Alasan Keputusan:**  
Secara arsitektur keamanan, kompatibilitas migrasi/rollback, cakupan M1/M2/L1/L2, isolasi multi-sekolah, dan uji konkurensi PostgreSQL multi-proses, implementasi Batch 2 **tidak memiliki regresi keamanan maupun masalah kompatibilitas rilis**. Keempat kegagalan di luar CBT import pada sweep luas telah **terbukti secara empiris sebagai pre-existing** pada commit baseline `c31a2d8`. Satu-satunya penghalang sebelum `git commit` adalah **1 fixture test (`CbtImportMtk01ExamFlowTest.php`) yang masih usang** (lulus di `c31a2d8`, error di Batch 2 karena belum mengirim `X-Exam-Session-Token` pasca-penerapan strict `session_lock_token` Fase 2E). Setelah fixture test tersebut diperbarui dan lulus, Batch 2 siap untuk di-commit dan diproses sesuai prosedur rilis.
