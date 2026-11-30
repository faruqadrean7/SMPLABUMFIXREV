# SISTLABUM BATCH 4 — TEST RESULTS & VERIFICATION MATRIX

**Tanggal:** 2026-11-30  
**Lingkungan Uji:**
- Backend DB: PostgreSQL `127.0.0.1:5433` (`sistlabum_testing`, terisolasi dari DB produksi)
- Backend Suite Post-Edit & Post-Pint: Laravel / PHPUnit 11 + Laravel Pint
- Frontend Suite: Vitest, TypeScript (`tsc --noEmit`), ESLint (`next lint`), Next.js Production Build (`next build`)

---

## 1. Ringkasan Eksekusi Pengujian

| Kategori Pengujian | Ruang Lingkup / Perintah | Total | Lulus | Gagal / Error | Durasi | Status |
|---|---|---:|---:|---:|---:|---|
| **Laravel Pint** | `./vendor/bin/pint --test` pada seluruh 17 file PHP Batch 4 | 17 file | 17 | 0 | — | **PASS** |
| **PostgreSQL Multi-Process Concurrency** | `DB_PORT=5433 PG_CONCURRENCY_REQUIRED=1 php artisan test --testsuite=Concurrency` | 14 test (171 assertions) | 14 | 0 | 14,709 ms | **PASS** |
| **Batch 1–4 Security & Module Regression Sweep** | `DB_PORT=5433 php artisan test ...` (42 file target + `Batch4SecurityHardeningTest`) | 297 test (3,048 assertions) | 297 | 0 | 36,521 ms | **PASS** |
| **Full Backend Suite (Post-Pint)** | `DB_PORT=5433 php artisan test --testsuite=Unit,Feature` | 1,707 test (14,719 assertions) | 1,677 | 20 fail / 10 error *(100% pre-existing)* | 300,023 ms | **PASS WITH PRE-EXISTING DEBT** |
| **Frontend Vitest (Standalone)** | `npm --prefix apps/web run test -- --run` | 122 file / 1,061 test | 1,061 | 0 | 104.84 s | **PASS** |
| **Frontend Typecheck** | `npm --prefix apps/web run typecheck` (`tsc --noEmit`) | Seluruh workspace web | 0 error | 0 | — | **PASS** |
| **Frontend Lint** | `npm --prefix apps/web run lint` (`next lint`) | Seluruh workspace web | 0 error | 0 *(hanya warning pre-existing)* | — | **PASS** |
| **Frontend Production Build** | `NEXT_PUBLIC_API_BASE_URL=/api/v1 NEXT_PUBLIC_APP_NAME=SISTLABUM ADMIN_LOGIN_PATH=/admin-masuk npm --prefix apps/web run build` | Seluruh route Next.js | Sukses | 0 | — | **PASS** |

---

## 2. Rincian Pengujian Batch 4 Baru & Test Debt yang Diselesaikan

### 2.1 Security & Regression Tests (`apps/api/tests/Feature/Security/Batch4SecurityHardeningTest.php`)
- `test_batch4_f04_null_relations_and_deleted_entities_fail_closed_without_500`: membuktikan `updateMember`, `removeMember`, `deleteJournal`, dan `deleteDocument` tidak pernah melempar `TypeError` (`500`) ketika relasi induk/siswa null/soft-deleted atau `file->school_id` berbeda, melainkan menolak fail-closed `401`/`403`.
- `test_batch4_f05_extracurricular_request_school_scope_and_mass_assignment`: membuktikan spoofing `school_id` lintas sekolah oleh admin/kesiswaan ditolak `403` pada store/update, akun scopeless ditolak `403` saat `School` ada, `super_admin` dapat menentukan `school_id` valid dan ditolak `422` untuk UUID non-eksisten, serta update tidak mengubah kepemilikan via mass-assignment.
- `test_batch4_f06_file_attachment_blocks_sensitive_domains_null_or_deleted_owners_and_cross_school`: membuktikan berkas modul sensitif (`complaint`, `Applicant`, `Student`, `Teacher`, `Guest`, `question_import`, bucket sensitif), berkas tanpa `object_key`, pemilik `User` soft-deleted/beda sekolah, serta berkas lintas sekolah pada `FileStorageService`, `ExtracurricularService`, `DownloadService`, `LmsService`, `TeachingMaterialService`, dan `ProgramKhususService` ditolak fail-closed (`403`/`404`).
- `test_batch4_f07_tahfidz_multi_school_scoping_and_guardian_isolation`: membuktikan pembatasan sekolah ketat (tanpa kebocoran `orWhereNull('school_id')`), penolakan `403` bagi pengelola Tahfidz scopeless pada skema multi-sekolah, validasi filter `student_id`, fail-closed `updateTahfidzRecord`/`deleteTahfidzRecord` bila relasi siswa terhapus, serta isolasi sekolah pada `GuardianChildPolicy::viewChild()`.
- `test_batch4_l1_l2_lms_subject_scope_and_centralized_signed_url_resolution`: memverifikasi proteksi scope `(class_id, subject_id)` guru LMS (`L1`) serta konsistensi signed URL terpusat pada `TeacherLmsController::submissions()` (`avatar_url`) dan `ComplaintService::getComplaintDetail()` melalui `FileStorageService::getFileUrl()` (`L2`).

### 2.2 PostgreSQL Multi-Process Concurrency (`apps/api/tests/Concurrency/Tier2PostgreSqlConcurrencyTest.php`)
- `test_batch4_conc_upsert_tahfidz_profile_is_atomic_under_parallel_pg_lock`: `3` worker OS paralel mengeksekusi `upsertTahfidzProfile` pada siswa yang sama melalui koneksi PostgreSQL terpisah (`pg_backend_pid()` berbeda) -> **14/14 suite pass**.
- `test_batch4_conc_file_attachment_authorization_is_serialized_under_pg_lock`: `2` worker OS paralel menjalankan transaksi + `authorizeFileAttachment(..., lockForUpdate)` pada berkas dan domain sasaran secara konkuren -> **pass tanpa anomali data atau deadlock**.

### 2.3 Pre-Existing Test Debt yang Lulus Setelah Perbaikan
- **Backend:**
  - `MeStudentGuardianStaffPortalApiTest::test_be_fe_portal_student_counseling_request_flow`: **PASS** (mempertahankan `SafeEncryptedCast`, memverifikasi ciphertext DB non-plaintext + dekripsi Eloquent + penolakan `403` bagi wali/guru tidak berhak).
  - `ApiRouteAuthorizationAuditTest`: **PASS** (termasuk `throttle:10,5` pada endpoint `410` 2FA di `routes/api/auth.php` dan whitelist terdokumentasi untuk `activate-guardian` serta `public/complaints/attachments/*`).
- **Frontend (`4` file / `5` test):**
  - `src/test/fe-antifake-02.test.tsx`: **PASS**
  - `src/test/fe-student-multiprogram-dashboard.test.tsx`: **PASS**
  - `src/test/fe-siswa-ui-01-academic-pages.test.tsx`: **PASS**
  - `src/test/tier33-erapor-ui.test.tsx`: **PASS**

---

## 3. Daftar Lengkap Pre-Existing Failures & Errors di Full Backend Run (`1,707` tests)

Pada eksekusi penuh `DB_PORT=5433 php artisan test --testsuite=Unit,Feature` pasca-Pint (`1,707` test: `1,677` passed, `20` failed, `10` errors, `14,719` assertions, `300,023 ms`), **tidak ada satu pun kegagalan/error yang berasal dari kode atau pengujian Batch 4**. Seluruh `30` item non-passing berikut merupakan utang pengujian pre-existing di luar Batch 4:

### 3.1 Failures (`20` tests — Pre-Existing di Luar Batch 4)
1. `AcademicIntegrationAuditTest::test_be_grd_audit_complete_end_to_end_academic_pipeline` (`AcademicIntegrationAuditTest.php:507`) — assertion substring plaintext pada binary PDF terkompresi DomPDF.
2. `AcademicIntegrationAuditTest::test_be_grd_audit_pdf_multi_page_support_and_no_truncation` (`AcademicIntegrationAuditTest.php:842`) — sama (binary PDF terkompresi DomPDF).
3. `AdminTrustedDeviceTest::test_remember_device_issues_trusted_token_on_successful_2fa` (`AdminTrustedDeviceTest.php:62`) — ekspektasi 2FA TDT lama vs kebijakan 2FA dinonaktifkan (`AGENTS.md §6.11`).
4. `AdminTrustedDeviceTest::test_invalid_trusted_device_token_still_requires_2fa` (`AdminTrustedDeviceTest.php:108`) — idem.
5. `AdminTrustedDeviceTest::test_expired_trusted_device_token_requires_2fa` (`AdminTrustedDeviceTest.php:123`) — idem.
6. `AdminTrustedDeviceTest::test_trusted_device_token_is_bound_to_specific_user` (`AdminTrustedDeviceTest.php:151`) — idem.
7. `RbacAuditDriftTest::test_audit_drift_command_detects_unknown_roles` (`RbacAuditDriftTest.php:81`) — pre-existing RBAC drift check.
8. `RbacAuditDriftTest::test_audit_drift_command_json_output_structure_and_safety` (`RbacAuditDriftTest.php:99`) — idem.
9. `RbacTest::test_be_auth_03_delete_system_role_fails_with_business_rule_violation` (`RbacTest.php:247`) — pre-existing status/validation mismatch.
10. `UserControllerTest::test_change_status_prevents_self_deactivation` (`UserControllerTest.php:314`) — pre-existing controller/status test.
11. `Phase4RouteHarmonizationTest::test_b_e_03_cbt_question_banks_and_question_packages_alias_parity` (`Phase4RouteHarmonizationTest.php:193`) — `403` vs `200` pada alias `cbt_question_banks`.
12. `ExamPublishGradebookTest::test_be_cbt_05_can_publish_cbt_exam_results_to_gradebook_successfully` (`ExamPublishGradebookTest.php:245`) — pre-existing `422`.
13. `ExamPublishGradebookTest::test_be_cbt_05_respects_individual_grade_lock_unless_overwrite_specified` (`ExamPublishGradebookTest.php:344`) — idem.
14. `ExamPublishGradebookTest::test_be_cbt_05_teacher_cannot_force_overwrite_locked_grades_without_privilege` (`ExamPublishGradebookTest.php:387`) — idem.
15. `ExamPublishGradebookTest::test_be_cbt_05_admin_can_force_overwrite_locked_grades` (`ExamPublishGradebookTest.php:413`) — idem.
16. `ScheduledJobsTest::test_be_sched_01_daily_attendance_summary_and_early_warning` (`ScheduledJobsTest.php:189`) — pre-existing `early_warnings` mismatch.
17. `FixInput01Test::test_fix_input_01_student_counseling_accepts_notes_as_reason_fallback` (`FixInput01Test.php:230`) — pre-existing assertion DB plaintext `counseling_requests` terhadap `SafeEncryptedCast` (`9d9dcd3`).
18. `MePortalApiTest::test_cond_03_counseling_request_with_valid_explicit_topic` (`MePortalApiTest.php:598`) — idem (`SafeEncryptedCast` vs `assertDatabaseHas` plaintext).
19. `TeacherFacilityBookingFeatureTest::test_fix_guru_11_conflicting_facility_booking_returns_409_conflict` (`TeacherFacilityBookingFeatureTest.php:156`) — pre-existing `201` vs `409`.
20. `TeacherGapRemediationFeatureTest::test_conflicting_facility_booking_is_rejected_with_409_conflict` (`TeacherGapRemediationFeatureTest.php:342`) — idem.

### 3.2 Errors (`10` tests — Pre-Existing di Luar Batch 4)
1–9. `UatSeederTest` (`UatSeederTest.php:67, 149, 197, 220, 241, 267, 533, 550, 686`): `SQLSTATE[23505] Unique violation uq_single_active_ppdb_wave` pada `UatStagingSeeder`.
10. `ScheduledJobsTest::test_be_sched_01_ppdb_close_wave_closes_expired_waves` (`ScheduledJobsTest.php:72`): `SQLSTATE[23505] Unique violation uq_single_active_ppdb_wave_null_school`.

*Catatan Vitest:* Pada satu eksekusi awal paralel saat CPU terbebani penuh oleh full PHPUnit + `next build`, `fix-guru-01.test.tsx:192` sempat gagal fluky, tetapi langsung **PASS (4/4)** saat dijalankan terisolasi (`3.74s`) maupun pada eksekusi penuh standalone (`122/122` file, `1,061/1,061` test, `104.84s`).
