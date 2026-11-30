# SISTLABUM BATCH 6 — BACKEND TEST DEBT AUDIT

**Tanggal Audit:** 2026-11-30 (10:56–11:15 WIB / 03:56–04:15 UTC)  
**Repository:** `faruqadrean7/SMPLABUMFIXREV`  
**Branch Aktif:** `develop`  
**Baseline:** `f30b9773850c317f440bd120a4e0599da51fd5e8` *(isolated clone `/tmp/batch4-baseline-wt` dengan `vendor/` terpisah)*  
**Current HEAD (Batch 4):** `8c835fc2375f1bfa218517f2c4d84570a9df3773` *(working tree utama)*  
**Mode Audit:** Strictly Read-Only (tanpa modifikasi source code, test, fixture, migrasi, maupun assertion)

---

## 1. Executive Summary & Final Verdict

### Final Verdict: **`READY FOR REMEDIATION`**

Investigasi lengkap terhadap seluruh backend test suite (`Unit`, `Feature`, dan `Concurrency`) pada lingkungan uji terisolasi (PostgreSQL `127.0.0.1:5433`, tanpa menyentuh database produksi `sistlabum_db`) membuktikan:

1. **Verifikasi Ulang Baseline vs Current HEAD (`0` Regresi Batch 4):**
   - **Baseline `f30b977`:** `1,702` tests, `1,669` passed, **`23` failures**, **`10` errors**, `14,651` assertions (`276,130 ms`).
   - **Current HEAD `8c835fc`:** `1,707` tests, `1,677` passed, **`20` failures**, **`10` errors**, `14,719` assertions (`275,744 ms`).
   - Batch 4 menyelesaikan 3 utang baseline dan menambah 5 test keamanan baru tanpa regresi; seluruh **30 item non-passing (20 failures + 10 errors)** 100% terpetakan akar masalahnya.
2. **PostgreSQL Multi-Process & Multi-Connection Concurrency Suite (`100% PASS`):**
   - `--testsuite=Concurrency` (`Tier2PostgreSqlConcurrencyTest`): **`14/14` passed** (`171` assertions, `14,746 ms`).
   - `tests/Feature/Ntf/PostgreSqlConcurrencyTest.php`: **`6/6` passed** (`23` assertions, `499 ms`).
3. **Pemisahan Bug Aplikasi vs Utang Test Infrastructure/Stale Expectation (`30` Item):**
   - **5 Failure berasal dari bug/ketidakselarasan kode produksi (P1/P2):**
     - **2 × P1** pada `TeacherHomeroomController::storeFacilityBooking()` (dan bug serupa di `BookingService::createBooking()`): `Carbon::parse()` tidak menormalisasi timezone ISO-8601 UTC (`...Z`) ke `Asia/Jakarta` (`config('app.timezone')`) sebelum dibandingkan ke kolom `timestamp without time zone` PostgreSQL — **mengakibatkan bypass cek bentrok jadwal fasilitas secara diam-diam (`201` alih-alih `409`)**, ditambah cek bentrok tanpa `DB::transaction`/`lockForUpdate`.
     - **1 × P1** pada `QuestionBankService::assertCanAccessBankScope()`: menolak pengguna dengan permission sah `cbt.bank.write` jika role-nya tidak terdaftar hardcoded di `isCbtAdmin()` (`cbt_manager` mendapat `403`).
     - **2 × P2** pada `RbacService::deleteRole()` dan `UserService::changeStatus()`: melempar `HttpException(400)` tanpa header `X-Error-Code: BUSINESS_RULE_VIOLATION`, sehingga `ApiResponse::handleHttpException()` mengeluarkan `BAD_REQUEST` alih-alih `BUSINESS_RULE_VIOLATION`.
   - **12 Item berasal dari inkonsistensi Seeder / Command SSOT / Constraint DB (P2):**
     - **2 × P2** pada `RbacAuditDriftCommand`: daftar `CANONICAL_ROLES` dan `CANONICAL_ROLE_PERMISSIONS` tertinggal dari `DatabaseSeeder` (`tahfidz_teacher`, `cbt.exam.manage`, `program.manage`).
     - **9 × P2** pada `UatStagingSeeder`: memanggil `DatabaseSeeder` (membuat `PPDBWave` aktif pada `DEFAULT_SCHOOL_ID`) lalu mencoba membuat `PPDBWave` `'Gelombang 1'` berstatus `'aktif'` pada `school_id` yang sama, melanggar index unik `uq_single_active_ppdb_wave`.
     - **1 × P2** pada `ScheduledJobsTest`: fixture membuat 2 `PPDBWave` berstatus `'aktif'` dengan `school_id = null`, melanggar index unik `uq_single_active_ppdb_wave_null_school` (migrasi `000052`).
   - **13 Failure berasal dari stale test expectations / fitur yang sengaja dinonaktifkan (P3):**
     - **4 × P3** `AdminTrustedDeviceTest`: masih menguji alur 2FA wajib saat login admin padahal 2FA dinonaktifkan per `AGENTS.md §6.11` & `09_SECURITY_PRIVACY.md §2`.
     - **4 × P3** `ExamPublishGradebookTest`: fixture tidak mendaftarkan `student1`/`student2` ke `ClassStudent` kelas komponen sehingga filter aktif `P1-14` mengembalikan 0 sesi (`422`).
     - **2 × P3** `AcademicIntegrationAuditTest`: masih mengasumsikan header `%PDF-1.4` dan regex `/Type /Pages` satu baris, sedangkan DomPDF `3.1.6` menghasilkan `%PDF-1.7` dan objek `/Pages` multi-baris (serta `592` perlu dicek lanjut).
     - **2 × P3** `FixInput01Test` & `MePortalApiTest`: `assertDatabaseHas` dengan nilai plaintext terhadap kolom `SafeEncryptedCast` pada `counseling_requests`.
     - **1 × P3** `ScheduledJobsTest`: `assertDatabaseHas` mencari `rule_code = 'ATT_LOW'` & `status = 'aktif'`, sedangkan `EarlyWarningService` (P1-27) sudah distandardisasi ke `'ATTENDANCE_LOW'` & `'open'`.

---

## 2. Scope & Metode Audit

### Ruang Lingkup
- Full Backend Test Suite (`--testsuite=Unit,Feature`) pada Baseline `f30b977` dan Current HEAD `8c835fc`.
- Suite Konkurensi PostgreSQL (`--testsuite=Concurrency` dan `tests/Feature/Ntf/PostgreSqlConcurrencyTest.php`).
- Seluruh 13 kelas test penyumbang 20 failures & 10 errors beserta kode produksi, seeder, command, migrasi, dan model terkait.

### Metode Audit & Catatan Isolasi Lingkungan
1. **Isolasi Lingkungan Eksekusi:**
   - **Current HEAD:** dieksekusi di `/home/j1nkisaragi/projects/SMPLABUMFIXREV/apps/api` pada `127.0.0.1:5433`.
   - **Baseline `f30b977`:** dieksekusi di `/tmp/batch4-baseline-wt/apps/api` (direktori `vendor/` terisolasi penuh, bukan symlink ke working tree utama).
   - **Catatan Penting `phpunit.xml`:** Berkas `apps/api/phpunit.xml` mendefinisikan `<server name="DB_DATABASE" value="sistlabum_testing" force="true"/>`. Oleh karena itu, meski `DB_DATABASE=sistlabum_testing_baseline` dilewatkan via environment saat menjalankan baseline, `force="true"` di `phpunit.xml` mengarahkan kedua eksekusi secara **sekuensial** (tidak bersamaan) ke database uji `sistlabum_testing` pada port `5433`. **Database produksi `sistlabum_db` tidak pernah disentuh.**
2. **Investigasi Root Cause:** Setiap item ditelusuri langsung hingga baris kode test, exception aktual PHPUnit, dan logika produksi/migrasi/seeder terkait; termasuk mendekode payload binary PDF hasil `AcademicIntegrationAuditTest` untuk memastikan apakah ada assertion lanjutan yang juga bermasalah.

---

## 3. Bukti Empiris Eksekusi Suite (B1 & B5)

| Pengujian & Lingkungan | Perintah | Total | Lulus | Gagal | Error | Assertions | Durasi | Status |
|---|---|---:|---:|---:|---:|---:|---:|---|
| **Baseline `f30b977`** (`/tmp/batch4-baseline-wt`) | `DB_PORT=5433 DB_DATABASE=sistlabum_testing_baseline php artisan test --testsuite=Unit,Feature --colors=never` | 1,702 | 1,669 | 23 | 10 | 14,651 | 276,130 ms | Failed (baseline) |
| **Current HEAD `8c835fc`** (`apps/api`) | `DB_PORT=5433 php artisan test --testsuite=Unit,Feature --colors=never` | 1,707 | 1,677 | 20 | 10 | 14,719 | 275,744 ms | Failed (30 pre-existing debt) |
| **PostgreSQL Multi-Process Concurrency** (`apps/api`) | `DB_PORT=5433 PG_CONCURRENCY_PORT=5433 PG_CONCURRENCY_PASSWORD="" PG_CONCURRENCY_REQUIRED=1 php artisan test --testsuite=Concurrency --colors=never` | 14 | 14 | 0 | 0 | 171 | 14,746 ms | **PASS** |
| **PostgreSQL Multi-Connection Concurrency** (`apps/api`) | `DB_PORT=5433 PG_CONCURRENCY_PORT=5433 PG_CONCURRENCY_PASSWORD="" PG_CONCURRENCY_REQUIRED=1 php artisan test tests/Feature/Ntf/PostgreSqlConcurrencyTest.php --colors=never` | 6 | 6 | 0 | 0 | 23 | 499 ms | **PASS** |

*Catatan perbedaan Baseline vs Current:* 3 kegagalan baseline (`ApiRouteAuthorizationAuditTest:109`, `:186`, dan `MeStudentGuardianStaffPortalApiTest:431`) terverifikasi **PASS** pada Current HEAD `8c835fc`, dan 5 test baru di `Batch4SecurityHardeningTest` lulus. Tidak ada test dalam `--testsuite=Unit,Feature` yang dilewati/tidak dijalankan.

---

## 4. Inventaris Lengkap 30 Test Debt (B2 & B3)

### Ringkasan Klasifikasi Prioritas

| Prioritas | Definisi | Jumlah | Rincian |
|---|---|---:|---|
| **P0** | Security vulnerability atau data corruption | **0** | Tidak ada temuan P0 di balik 30 item ini |
| **P1** | Critical business flow, authorization, tenant isolation, atau transaksi | **3** | 2 bug timezone/locking double-booking (`TeacherFacilityBookingFeatureTest`, `TeacherGapRemediationFeatureTest`), 1 bug RBAC scope (`Phase4RouteHarmonizationTest`) |
| **P2** | Functional regression, kontrak error API, atau integrasi seeder/command salah | **14** | 2 kontrak error code `BUSINESS_RULE_VIOLATION` vs `BAD_REQUEST` (`RbacTest`, `UserControllerTest`), 2 drift command SSOT (`RbacAuditDriftTest`), 9 error `UatStagingSeeder`, 1 error fixture partial unique index (`ScheduledJobsTest:72`) |
| **P3** | Test infrastructure, stale fixture, atau test assertion tidak lagi relevan | **13** | 4 ekspektasi 2FA nonaktif (`AdminTrustedDeviceTest`), 4 stale fixture `ClassStudent` (`ExamPublishGradebookTest`), 2 stale assertion PDF `%PDF-1.4` (`AcademicIntegrationAuditTest`), 2 assertion DB plaintext `SafeEncryptedCast` (`FixInput01Test`, `MePortalApiTest`), 1 stale `rule_code`/`status` (`ScheduledJobsTest:189`) |

---

### 4.1 Daftar Detail 20 Failures

| # | Test Class & Method | File : Line | Exception / Assertion Aktual | Sumber Masalah | Root Cause Teknis | Dampak Keamanan & Fungsional | Prio |
|---|---|---|---|---|---|---|---|
| 1 | `TeacherFacilityBookingFeatureTest::test_fix_guru_11_conflicting_facility_booking_returns_409_conflict` | `tests/Feature/Teacher/TeacherFacilityBookingFeatureTest.php:156` | `Expected [409] but received 201` | **Production Code** (`TeacherHomeroomController.php:774-794`) | `config/app.php` memakai `Asia/Jakarta` (UTC+7) dan `bookings.start_at/end_at` adalah `timestamp without time zone`. Test mengirim `toISOString()` (UTC `...Z`). `Carbon::parse($validated['start_at'])` mempertahankan zona UTC sehingga `09:00 WIB` dibandingkan sebagai `02:00`, lolos dari query overlap, serta tanpa `DB::transaction`/`lockForUpdate`. | **Fungsional & Integritas Data:** Klien web/mobile yang mengirim ISO-8601 UTC dapat melakukan **double booking fasilitas secara diam-diam** dan menyimpan jam tergeser 7 jam. | **P1** |
| 2 | `TeacherGapRemediationFeatureTest::test_conflicting_facility_booking_is_rejected_with_409_conflict` | `tests/Feature/Teacher/TeacherGapRemediationFeatureTest.php:342` | `Expected [409] but received 201` | **Production Code** (`TeacherHomeroomController.php:774-794`) | Sama persis dengan #1 (`toISOString()` UTC vs `Carbon::parse()` tanpa konversi ke `config('app.timezone')`). Catatan: `BookingService::createBooking()` (`lines 208-209`) memiliki celah timezone yang sama. | Sama dengan #1 (double-booking bypass + timestamp shift). | **P1** |
| 3 | `Phase4RouteHarmonizationTest::test_b_e_03_cbt_question_banks_and_question_packages_alias_parity` | `tests/Feature/Backend/Phase4RouteHarmonizationTest.php:193` | `Expected [200] but received 403` | **Production Code** (`QuestionBankService.php:462-474`) | Middleware route (`routes/api/cbt.php:20,32`) mengizinkan `permission:cbt.bank.write`. Namun `QuestionBankService::assertCanAccessBankScope()` hanya memeriksa hardcoded role list `isCbtAdmin()` atau `$user->teacher`, menolak akun ber-role kustom (`cbt_manager`) yang sah memiliki `cbt.bank.write`. | **Otorisasi RBAC:** Fitur RBAC kustom tidak berfungsi pada endpoint bank soal CBT; operator non-guru dengan permission sah tetap mendapat `403`. | **P1** |
| 4 | `RbacTest::test_be_auth_03_delete_system_role_fails_with_business_rule_violation` | `tests/Feature/Auth/RbacTest.php:247` | `Failed asserting that 'BAD_REQUEST' is identical to 'BUSINESS_RULE_VIOLATION'` | **Production Code / Kontrak API** (`RbacService.php:135`, `ApiResponse.php:85`) | `RbacService::deleteRole()` melempar `HttpException(400, ...)` tanpa header `X-Error-Code`, sehingga `ApiResponse::handleHttpException()` menghasilkan `BAD_REQUEST`. Controller lain (`AcademicYearController`, `SubjectController`, `RoomController`, `GuardianController`) memetakan `400 -> BUSINESS_RULE_VIOLATION` (atau PRD `04 §1.2` memakai `422 BUSINESS_RULE_VIOLATION`). | **Fungsional / Kontrak Klien:** Klien yang memeriksa `error.code === 'BUSINESS_RULE_VIOLATION'` menerima `BAD_REQUEST`. | **P2** |
| 5 | `UserControllerTest::test_change_status_prevents_self_deactivation` | `tests/Feature/Auth/UserControllerTest.php:314` | `Failed asserting that 'BAD_REQUEST' is identical to 'BUSINESS_RULE_VIOLATION'` | **Production Code / Kontrak API** (`UserService.php:234`, `ApiResponse.php:85`) | Sama seperti #4: `UserService::changeStatus()` melempar `HttpException(400, ...)` tanpa `X-Error-Code: BUSINESS_RULE_VIOLATION`. Perilaku blokir self-deactivation (`400`) sendiri berjalan benar. | Sama dengan #4 (inkonsistensi kode error API). | **P2** |
| 6 | `RbacAuditDriftTest::test_audit_drift_command_detects_unknown_roles` | `tests/Feature/Auth/RbacAuditDriftTest.php:81` | Output tidak memuat `"Peran Tidak Dikenal (Unknown Roles): unrecognized_thirdparty_role"` | **Production Command Drift** (`RbacAuditDriftCommand.php:20-41`) | `DatabaseSeeder.php:50` menambahkan role `tahfidz_teacher`, tetapi `RbacAuditDriftCommand::CANONICAL_ROLES` belum menyertakannya. Saat test menambah `unrecognized_thirdparty_role`, output menjadi `"...: tahfidz_teacher, unrecognized_thirdparty_role"`. | **Operasional / Keamanan Audit:** Command `rbac:audit-drift` menghasilkan false-positive drift pada DB bersih hasil seeding resmi. | **P2** |
| 7 | `RbacAuditDriftTest::test_audit_drift_command_json_output_structure_and_safety` | `tests/Feature/Auth/RbacAuditDriftTest.php:99` | Expected `'CLEAN'`, actual `'INCOMPLETE_DRIFT'` | **Production Command Drift** (`RbacAuditDriftCommand.php:20-194`) | Selain `tahfidz_teacher` tidak ada di `CANONICAL_ROLES`, `DatabaseSeeder.php:255,259,287,291` memberi `cbt.exam.manage` & `program.manage` ke `teacher` dan `homeroom`, yang tidak tercantum di `CANONICAL_ROLE_PERMISSIONS`. | Sama dengan #6 (`rbac:audit-drift --strict` gagal pada seed kanonis). | **P2** |
| 8 | `AdminTrustedDeviceTest::test_remember_device_issues_trusted_token_on_successful_2fa` | `tests/Feature/Auth/AdminTrustedDeviceTest.php:62` | `Failed asserting that null is identical to true` (`mfa_required`) | **Test Usang (Kebijakan Baru)** | `AdminAuthController::login()` (`line 118`) menonaktifkan tantangan 2FA/TOTP secara menyeluruh sesuai `AGENTS.md §6.11` & `09_SECURITY_PRIVACY.md §2`. Test masih mengharapkan fase `mfa_required: true`. | Nihil (2FA memang dinonaktifkan; hanya utang kebersihan suite). | **P3** |
| 9 | `AdminTrustedDeviceTest::test_invalid_trusted_device_token_still_requires_2fa` | `tests/Feature/Auth/AdminTrustedDeviceTest.php:108` | `Failed asserting that null is identical to true` | **Test Usang (Kebijakan Baru)** | Sama dengan #8. | Nihil. | **P3** |
| 10 | `AdminTrustedDeviceTest::test_expired_trusted_device_token_requires_2fa` | `tests/Feature/Auth/AdminTrustedDeviceTest.php:123` | `Failed asserting that null is identical to true` | **Test Usang (Kebijakan Baru)** | Sama dengan #8. | Nihil. | **P3** |
| 11 | `AdminTrustedDeviceTest::test_trusted_device_token_is_bound_to_specific_user` | `tests/Feature/Auth/AdminTrustedDeviceTest.php:151` | `Failed asserting that null is identical to true` | **Test Usang (Kebijakan Baru)** | Sama dengan #8. | Nihil. | **P3** |
| 12 | `ExamPublishGradebookTest::test_be_cbt_05_can_publish_cbt_exam_results_to_gradebook_successfully` | `tests/Feature/Cbt/ExamPublishGradebookTest.php:245` | `Expected [200] but received 422` | **Test Fixture Usang** (`ExamPublishGradebookTest.php:146-200`) | `ExamGradingService::publishToGradebook()` (`lines 925-938`, hardening P1-14) memfilter sesi ujian hanya untuk siswa yang terdaftar aktif (`left_at IS NULL`) di `class_students` milik `$component->class_id`. Fixture `setUp()` tidak pernah membuat baris `ClassStudent` bagi `student1` dan `student2` di `$classA`, sehingga `$sessions->isEmpty()` melempar `422`. | Nihil pada kode produksi (justru P1-14 mencegah kebocoran nilai lintas kelas); test tidak lagi menguji publish gradebook karena setup kurang. | **P3** |
| 13 | `ExamPublishGradebookTest::test_be_cbt_05_respects_individual_grade_lock_unless_overwrite_specified` | `tests/Feature/Cbt/ExamPublishGradebookTest.php:344` | `Expected [200] but received 422` | **Test Fixture Usang** | Sama dengan #12 (`ClassStudent` tidak dibuat di `setUp()`). | Sama dengan #12. | **P3** |
| 14 | `ExamPublishGradebookTest::test_be_cbt_05_teacher_cannot_force_overwrite_locked_grades_without_privilege` | `tests/Feature/Cbt/ExamPublishGradebookTest.php:387` | `Expected [403] but received 422` | **Test Fixture Usang** | Sama dengan #12 (`$sessions->isEmpty()` di line 936 melempar `422` sebelum pengecekan `403` `overwrite_locked` di line 942). | Sama dengan #12. | **P3** |
| 15 | `ExamPublishGradebookTest::test_be_cbt_05_admin_can_force_overwrite_locked_grades` | `tests/Feature/Cbt/ExamPublishGradebookTest.php:413` | `Expected [200] but received 422` | **Test Fixture Usang** | Sama dengan #12 (`ClassStudent` tidak dibuat di `setUp()`). | Sama dengan #12. | **P3** |
| 16 | `AcademicIntegrationAuditTest::test_be_grd_audit_complete_end_to_end_academic_pipeline` | `tests/Feature/Academic/AcademicIntegrationAuditTest.php:507` | `Failed asserting that Binary String: 0x255044462d312e37... starts with "%PDF-1.4"` | **Test Assertion Usang** | `ReportPdfRenderer` memakai `dompdf 3.1.6 + CPDF` (`CPDF::PDF_VERSION = '1.7'`), menghasilkan `%PDF-1.7` (hasil decode membuktikan teks `E-PROGRESS REPORT BULANAN` dan `/verifikasi/` ada di stream tak terkompresi; baris `592` pada E-Rapor juga mengasumsikan `%PDF-1.4`). | Nihil pada produksi (PDF valid `1.7` ter-render); test gagal sebelum mencapai uji immutability snapshot di baris `597-618`. | **P3** |
| 17 | `AcademicIntegrationAuditTest::test_be_grd_audit_pdf_multi_page_support_and_no_truncation` | `tests/Feature/Academic/AcademicIntegrationAuditTest.php:842` | `Failed asserting that Binary String: 0x255044462d312e37... starts with "%PDF-1.4"` | **Test Assertion Usang** | Header adalah `%PDF-1.7` (bukan `1.4`). Selain itu, hasil decode stream membuktikan baris `846` (`'/\/Type \/Pages \/Kids \[.*\] \/Count [2-9]/'`) juga tidak cocok karena DomPDF menulis newline di antara `/Type /Pages`, `/Kids [...]`, dan `/Count 2` (`"\/Type \/Pages\n\/Kids [6 0 R\n14 0 R\n]\n\/Count 2"`), sementara `MPL-1`..`MPL-14` dan catatan walas lengkap ter-render. | Nihil pada produksi (multi-page PDF ter-render lengkap tanpa pemotongan). | **P3** |
| 18 | `FixInput01Test::test_fix_input_01_student_counseling_accepts_notes_as_reason_fallback` | `tests/Feature/Fix/FixInput01Test.php:230` | `Failed asserting that a row in [counseling_requests] matches plaintext topic & notes` | **Test Assertion Usang** (`SafeEncryptedCast`) | `CounselingRequest` mengenkripsi kolom `topic`, `notes`, `rejection_reason` at-rest dengan `SafeEncryptedCast`. Test tetap memakai `assertDatabaseHas` dengan string plaintext. | Nihil pada produksi (enkripsi data BK berjalan sesuai `09_SECURITY_PRIVACY.md`). | **P3** |
| 19 | `MePortalApiTest::test_cond_03_counseling_request_with_valid_explicit_topic` | `tests/Feature/Portal/MePortalApiTest.php:598` | `Failed asserting that a row in [counseling_requests] matches plaintext topic` | **Test Assertion Usang** (`SafeEncryptedCast`) | Sama dengan #18. | Sama dengan #18. | **P3** |
| 20 | `ScheduledJobsTest::test_be_sched_01_daily_attendance_summary_and_early_warning` | `tests/Feature/Console/ScheduledJobsTest.php:189` | `assertDatabaseHas('early_warnings', ['rule_code' => 'ATT_LOW', 'status' => 'aktif'])` gagal; aktual di DB: `rule_code = 'ATTENDANCE_LOW'`, `status = 'open'` | **Test Assertion Usang** | `DailyAttendanceSummaryCommand` (P1-27) mendelegasikan evaluasi ke `EarlyWarningService::evaluateRules()`, yang menulis kode kanonis `'ATTENDANCE_LOW'` dan status `'open'`, sedangkan test masih memeriksa skema lama `'ATT_LOW'` / `'aktif'`. | Nihil pada produksi (`EarlyWarningTest` dan filter API sudah memakai `ATTENDANCE_LOW` & `open`). | **P3** |

---

### 4.2 Daftar Detail 10 Errors

| # | Test Class & Method | File : Line | Exception Aktual | Sumber Masalah | Root Cause Teknis | Dampak Keamanan & Fungsional | Prio |
|---|---|---|---|---|---|---|---|
| 21–29 | `UatSeederTest` (9 method: `test_uat_seed_01_seeder_executes_successfully_and_creates_all_12_personas`, `...academic_and_class_assignments...`, `...student_and_guardian_relations...`, `...ppdb_applicant_data...`, `...initial_approval_queue_records...`, `...seeder_is_fully_idempotent`, `test_uat_seed_02_non_uat_accounts...`, `...repeated_seeding...`, `test_uat_seed_03_student_affairs_and_public_relations...`) | `tests/Feature/Auth/UatSeederTest.php:67, 149, 197, 220, 241, 267, 533, 550, 686` | `SQLSTATE[23505]: Unique violation uq_single_active_ppdb_wave (school_id = 00000000-0000-0000-0000-000000000001)` | **Seeder Conflict** (`UatStagingSeeder.php:154, 241` vs `DatabaseSeeder.php:441`) | `UatStagingSeeder::run()` memanggil `(new DatabaseSeeder)->run()` di baris 154 (yang membuat `PPDBWave` `'Gelombang 1 Reguler & Prestasi 2026/2027'` berstatus `'aktif'` pada `00000000-...-0001`), lalu di baris 241 mencoba `PPDBWave::firstOrCreate(['name' => 'Gelombang 1'], ['school_id' => $schoolId, 'status' => 'aktif', ...])`. Pada `DEFAULT_SCHOOL_ID`, baris ke-2 melanggar partial unique index `uq_single_active_ppdb_wave` (`school_id WHERE status = 'aktif'`). *(Test #10 `test_uat_seed_02_tenant_relations...` lulus karena memakai `UAT_SCHOOL_ID` UUID berbeda).* | **Fungsional / Operasional Staging:** `php artisan db:seed --class=UatStagingSeeder` gagal total pada lingkungan default staging/testing yang memakai `DEFAULT_SCHOOL_ID` sebelum seluruh persona/data UAT terisi. | **P2** |
| 30 | `ScheduledJobsTest::test_be_sched_01_ppdb_close_wave_closes_expired_waves` | `tests/Feature/Console/ScheduledJobsTest.php:72` | `SQLSTATE[23505]: Unique violation uq_single_active_ppdb_wave_null_school` | **Test Fixture vs DB Constraint** (`ScheduledJobsTest.php:63-78`) | Test membuat 2 record `PPDBWave` berstatus `'aktif'` tanpa `school_id` (`school_id = null`): `$expiredWave` (line 63) dan `$activeWave` (line 72). Migrasi `2026_11_28_000052` menambahkan partial unique index `uq_single_active_ppdb_wave_null_school` yang hanya mengizinkan 1 gelombang aktif bila `school_id IS NULL`. | **Fungsional Test:** Command `ppdb:close-wave` tidak teruji pada CI; pada skenario multi-sekolah, tiap sekolah berbeda (`school_id` berbeda) boleh punya 1 gelombang aktif sendiri. | **P2** |

---

## 5. Penilaian Kualitas Pengujian (B4)

| Aspek Test Quality | Temuan Audit | Penilaian |
|---|---|---|
| **Apakah test menguji behavior yang dimaksud?** | Mayoritas suite menguji perilaku nyata (HTTP, RBAC, DB constraint). Namun pada `ExamPublishGradebookTest` (4 test) dan `AcademicIntegrationAuditTest` (baris 507–618 terhenti sebelum immutability check), kegagalan dini pada setup/header assertion memutus eksekusi assertion utama di bawahnya. `AdminTrustedDeviceTest` menguji perilaku 2FA yang sudah dihapus secara kebijakan. | **Perlu Perbaikan** |
| **Apakah mock menutupi bug?** | Tidak ada penggunaan `Mockery`/`::mock()` pada 13 kelas yang gagal. `Queue::fake()`, `Mail::fake()`, dan `Http::fake()` di suite lain hanya memalsukan transport eksternal/async (sesuai `10_TESTING_QA.md §2`). Justru bug nyata `TeacherHomeroomController::storeFacilityBooking()` terdeteksi langsung karena tidak di-mock. | **Baik** |
| **Konsistensi fixture & seeder** | Terdapat konflik internal antara `DatabaseSeeder` dan `UatStagingSeeder` pada `ppdb_waves` (`uq_single_active_ppdb_wave`), serta drift antara `DatabaseSeeder` dan `RbacAuditDriftCommand`. `ExamPublishGradebookTest` kurang relasi `ClassStudent`. | **Bermasalah (P2/P3)** |
| **Isolasi database** | Seluruh 13 kelas test bermasalah memakai `RefreshDatabase`, dan `TestCase::tearDown()` mereset `Carbon::setTestNow()`. `PostgreSqlConcurrencyTest` & `Tier2PostgreSqlConcurrencyTest` sengaja commit nyata untuk menguji MVCC PostgreSQL multi-koneksi/multi-proses dan membersihkan ID yang dibuat di `tearDown()`. Catatan: `phpunit.xml` memaksa `DB_DATABASE=sistlabum_testing` (`force="true"`), sehingga runner paralel pada DB yang sama dapat bertabrakan jika tidak dipisahkan per proses/DB. | **Baik (dengan catatan `force="true"`)** |
| **Uji transaksi & concurrency** | Suite `Concurrency` (`14/14` pass, 171 assertions) dan `PostgreSqlConcurrencyTest` (`6/6` pass, 23 assertions) menguji race condition nyata dengan `proc_open` + barrier + `pg_backend_pid()` berbeda (Finance, PPDB, `Role::ensureSystemRole`, `GradeRecorder`, Guest signature, Student program, Tahfidz, `authorizeFileAttachment`). **Celah ditemukan:** jalur `POST /api/v1/me/teacher/facility-bookings` (`TeacherHomeroomController::storeFacilityBooking`) belum memiliki transaksi/`lockForUpdate` maupun uji konkurensi. | **Kuat di domain inti; kurang di Facility Booking** |
| **Ketergantungan urutan eksekusi & nondeterminisme** | Tidak ditemukan kegagalan bergantung urutan atau fluky pada seluruh 30 item backend (hasil baseline `f30b977` dan current `8c835fc` deterministik 100%). | **Deterministik** |

---

## 6. Remediation Plan Prioritas & Dependensi (B6 — Tanpa Eksekusi)

### Urutan Implementasi yang Disarankan

1. **Wave 1 — Perbaikan Production Code P1 (Prioritas Tertinggi):**
   - **[REM-B6-01 | P1] `TeacherHomeroomController::storeFacilityBooking()` & `BookingService::createBooking()`:**
     - **Perubahan Production Code:** Normalisasikan `$startAt` dan `$endAt` ke `config('app.timezone')` (`Carbon::parse(...)->timezone(config('app.timezone'))`) sebelum validasi overlap dan penyimpanan DB. Bungkus pengecekan konflik + `Booking::create()` di `TeacherHomeroomController` dalam `DB::transaction()` dengan `Facility::where('id', $facilityId)->lockForUpdate()->first()` (serta samakan status aktif/pending `['menunggu', 'diajukan', 'disetujui', 'approved', 'pending']`).
     - **Perubahan Test:** Pertahankan assertion `409` pada `TeacherFacilityBookingFeatureTest:156` dan `TeacherGapRemediationFeatureTest:342`; tambahkan uji payload `...Z` (UTC) yang tersimpan akurat sebagai WIB dan uji bentrok jadwal.
   - **[REM-B6-02 | P1] `QuestionBankService::assertCanAccessBankScope()` & `applyBankScopeToQuery()`:**
     - **Perubahan Production Code:** Izinkan pengguna yang lolos permission `cbt.bank.write` (tidak hanya hardcoded role list `isCbtAdmin()` / `$user->teacher`) atau selaraskan cakupan kepemilikan (`owner_id`) bagi pemegang permission `cbt.bank.write` non-guru agar `cbt_manager` tidak ditolak `403` saat mengakses `/question-banks` dan `/question-packages`.
     - **Perubahan Test:** `Phase4RouteHarmonizationTest:193` harus lulus tanpa melonggarkan assertion; tambahkan uji isolasi sekolah bagi pemegang role kustom `cbt.bank.write`.

2. **Wave 2 — Perbaikan Production Code & Seeder P2:**
   - **[REM-B6-03 | P2] Kontrak Error `RbacService::deleteRole()` & `UserService::changeStatus()`:**
     - **Keputusan Desain (Perlu Konfirmasi Singkat / Konsistensi PRD):** `04_PRD_BACKEND.md §1.2` menetapkan `422 BUSINESS_RULE_VIOLATION` / `400 VALIDATION_FAILED`, sedangkan banyak controller eksisting (`AcademicYearController`, `SubjectController`, `RoomController`, `GuardianController`) memakai HTTP `400` dengan `error.code = 'BUSINESS_RULE_VIOLATION'`, dan `RbacTest:246-247` + `UserControllerTest:313-314` menguji HTTP `400` + `'BUSINESS_RULE_VIOLATION'`.
     - **Perubahan Production Code:** Kirim header `['X-Error-Code' => 'BUSINESS_RULE_VIOLATION']` pada `HttpException(400, ...)` di `RbacService::deleteRole()` dan `UserService::changeStatus()` (atau tangani eksplisit di `RbacController::destroy` & `UserController::changeStatus` agar konsisten dengan controller master lain tanpa melanggar ekspektasi klien `400`).
   - **[REM-B6-04 | P2] Sinkronisasi `RbacAuditDriftCommand` vs `DatabaseSeeder`:**
     - **Perubahan Production Code:** Tambahkan `'tahfidz_teacher'` ke `CANONICAL_ROLES` dan `CANONICAL_ROLE_PERMISSIONS` di `RbacAuditDriftCommand.php`, serta sinkronkan `cbt.exam.manage` dan `program.manage` pada `teacher` dan `homeroom` (pastikan konsisten dengan `docs/rbac-matrix.md` dan `DatabaseSeeder.php`).
     - **Dependency:** Harus dijalankan sebelum `RbacAuditDriftTest` (`lines 81, 99`) dapat hijau.
   - **[REM-B6-05 | P2] Resolusi Konflik `PPDBWave` di `UatStagingSeeder`:**
     - **Perubahan Seeder (`UatStagingSeeder.php:241`):** Sebelum `PPDBWave::firstOrCreate(['name' => 'Gelombang 1'], ...)`, periksa apakah sudah ada `PPDBWave` berstatus `'aktif'` pada `$schoolId` (mis. bawaan `DatabaseSeeder`: `'Gelombang 1 Reguler & Prestasi 2026/2027'`). Jika ada gelombang aktif lain pada `$schoolId` tersebut, gunakan/perbarui gelombang tersebut atau nonaktifkan (`status => 'ditutup'`) gelombang sebelumnya secara terkendali (atau hindari duplikasi gelombang aktif dengan `school_id` sama). *Catatan:* `UatSeederTest:222,292,645` mengasumsikan nama `'Gelombang 1'`, sehingga menonaktifkan gelombang default milik `DatabaseSeeder` atau menyelaraskan nama gelombang dalam transaksi `UatStagingSeeder` akan membuat seluruh 9 test `UatSeederTest` lulus tanpa mengubah kontrak assertion-nya.

3. **Wave 3 — Pembersihan Test Fixture & Stale Expectations P3 (Non-Production / Test Only):**
   - **[REM-B6-06 | P2/P3] `ScheduledJobsTest::test_be_sched_01_ppdb_close_wave_closes_expired_waves` (`line 72`):**
     - **Perubahan Test Fixture:** Berikan `School` berbeda (`schoolA->id` dan `schoolB->id`) untuk `$expiredWave` dan `$activeWave` agar mematuhi partial unique index `uq_single_active_ppdb_wave` & `uq_single_active_ppdb_wave_null_school` sambil tetap menguji bahwa `ppdb:close-wave` hanya menutup gelombang kedaluwarsa.
   - **[REM-B6-07 | P3] `ScheduledJobsTest::test_be_sched_01_daily_attendance_summary_and_early_warning` (`line 189`):**
     - **Perubahan Test:** Perbarui ekspektasi `assertDatabaseHas('early_warnings', ...)` ke skema kanonis P1-27 (`'rule_code' => 'ATTENDANCE_LOW'`, `'status' => 'open'`).
   - **[REM-B6-08 | P3] `ExamPublishGradebookTest` (`lines 245, 344, 387, 413`):**
     - **Perubahan Test Fixture:** Tambahkan record `ClassStudent` di `setUp()` untuk mendaftarkan `$this->student1` dan `$this->student2` ke `$classA` (`joined_at`), sehingga skenario publish gradebook dan `overwrite_locked` (`200` & `403`) benar-benar teruji pasca-hardening P1-14.
   - **[REM-B6-09 | P3] `FixInput01Test:230` & `MePortalApiTest:598`:**
     - **Perubahan Test:** Ganti `assertDatabaseHas` plaintext pada kolom terenkripsi `counseling_requests.{topic,notes}` dengan pola verifikasi ciphertext DB non-plaintext + dekripsi Eloquent (`CounselingRequest::findOrFail(...)`), mengikuti pola `MeStudentGuardianStaffPortalApiTest::test_be_fe_portal_student_counseling_request_flow`.
   - **[REM-B6-10 | P3] `AcademicIntegrationAuditTest` (`lines 507, 592, 842, 846`):**
     - **Perubahan Test:** Perbarui assertion header PDF dari `'%PDF-1.4'` ke `'%PDF-1.7'` (atau prefix `'%PDF-1.'`) agar sesuai dengan keluaran nyata `dompdf 3.1.6`, serta gunakan flag regex multiline/dotall (`/\/Type\s+\/Pages.*\/Kids\s+\[.*\].*\/Count\s+[2-9]/s`) pada baris `846` agar membaca objek `/Pages` multi-baris DomPDF, sehingga assertion lanjutan (`508–618`) benar-benar ikut tereksekusi.
   - **[REM-B6-11 | P3] `AdminTrustedDeviceTest` (`lines 62, 108, 123, 151`):**
     - **Rekomendasi:** Fitur 2FA & Trusted Device wajib sudah dinonaktifkan secara permanen sesuai kebijakan `AGENTS.md §6.11` dan `09_SECURITY_PRIVACY.md §2` (`AdminAuthController.php:118`). Dengan persetujuan operator, hapus/arsipkan `AdminTrustedDeviceTest` atau ganti dengan uji kontrak bahwa `/api/v1/auth/admin/login` mengabaikan `trusted_device_token` dan langsung menerbitkan sesi tanpa tantangan MFA.

---

## 7. Hal yang Belum Dapat Diverifikasi

1. **Assertion Lanjutan di Balik Kegagalan Awal:** Pada `AcademicIntegrationAuditTest::test_be_grd_audit_complete_end_to_end_academic_pipeline`, eksekusi berhenti di baris `507` sebelum mencapai baris `511–618` (e-rapor semester PDF & immutability snapshot). Meskipun inspeksi template `report-card.blade.php` dan decode stream multi-page sudah memverifikasi konten teksnya, eksekusi aktual baris `511–618` baru terverifikasi setelah `%PDF-1.4` diperbaiki. Hal serupa berlaku untuk assertion lanjutan `UatSeederTest` setelah `PPDBWave` konflik diselesaikan.
2. **Isolasi DB Terpisah untuk Baseline via `phpunit.xml`:** Karena `phpunit.xml` menetapkan `<server name="DB_DATABASE" value="sistlabum_testing" force="true"/>`, pemisahan fisik DB `sistlabum_testing_baseline` vs `sistlabum_testing` tidak berlaku otomatis lewat env tanpa mengedit `phpunit.xml` (dilarang pada fase read-only); kedua run dilakukan berurutan pada `sistlabum_testing` port `5433`.

---

## 8. Acceptance Criteria Tahap Implementasi (Batch 6)

Remediasi Batch 6 dinyatakan **SELESAI** apabila seluruh kriteria berikut lulus setelah perubahan terakhir:
1. **Full Backend Suite Hijau Penuh:** `DB_PORT=5433 php artisan test --testsuite=Unit,Feature` lulus **`100%` (`0` failures, `0` errors)** tanpa `continue-on-error` dan tanpa melemahkan assertion keamanan/integritas.
2. **Concurrency Suite Hijau:** `DB_PORT=5433 PG_CONCURRENCY_REQUIRED=1 php artisan test --testsuite=Concurrency` dan `tests/Feature/Ntf/PostgreSqlConcurrencyTest.php` tetap lulus `100%`.
3. **Bug Produksi P1/P2 Terverifikasi dengan Uji Regresi:**
   - Double booking fasilitas dengan payload ISO-8601 UTC (`...Z`) ditolak `409 CONFLICT`, tersimpan dalam zona waktu aplikasi (`Asia/Jakarta`), dan terlindungi `DB::transaction`/`lockForUpdate`.
   - Role kustom dengan permission `cbt.bank.write` tetap dapat mengakses endpoint bank soal sesuai cakupan sekolahnya.
   - `rbac:audit-drift` berstatus `CLEAN` pada fresh `DatabaseSeeder`, dan `UatStagingSeeder` sukses idempoten pada `DEFAULT_SCHOOL_ID`.
4. **Laravel Pint & CI Gate:** Seluruh file PHP yang diubah lolos `./vendor/bin/pint --test` dan `deploy.yml` siap menghapus `continue-on-error: true` (pada koordinasi Batch 5).
