# BATCH 8 — A9: TEST & REGRESSION BASELINE

**Tanggal Audit:** 2026-11-30  
**Mode:** Read-Only Verification

---

## 1. Status Pengujian Saat Ini
- **Frontend (`apps/web`)**:
  - `npm run typecheck` (`tsc --noEmit`): **PASS** (exit code `0`).
  - `npm test` (`vitest run`): **122/122 test files PASSED, 1.061/1.061 tests PASSED** (`106.94s`). *(Catatan: exit code `1` di akhir proses hanya karena sandbox `EROFS` saat menulis `node_modules/.vite/vitest/results.json`).*
  - `npm run lint` (`next lint`): **Terblokir sandbox `EROFS`** saat menulis `.next/cache/eslint/`.
- **Backend (`apps/api`)**:
  - Total: **215** `*Test.php` files (`212` Feature, `2` Unit, `1` Concurrency).
  - `php artisan test`: **Tidak dapat dijalankan** karena PostgreSQL pada `127.0.0.1:5432` tidak aktif (`pg_isready` no response).

---

## 2. Verifikasi 27 Item Technical Debt P2/P3
Berdasarkan `docs/security/BATCH-6-BACKEND-TEST-DEBT-AUDIT.md` (2026-11-30, HEAD `8c835fc`):
- Total non-passing items yang tercatat: **30 item** dari 1.707 test (`1.677` passed):
  - **P0**: `0`
  - **P1**: `3` (2 bug double-booking timezone/locking di `TeacherHomeroomController` / `BookingService`; 1 bug RBAC scope di `QuestionBankService`)
  - **P2**: `14` (2 mismatch `BAD_REQUEST` vs `BUSINESS_RULE_VIOLATION`, 2 `RbacAuditDriftCommand`, 9 `UatStagingSeeder`, 1 `ScheduledJobsTest`)
  - **P3**: `13` (4 `AdminTrustedDeviceTest` stale 2FA, 4 `ExamPublishGradebookTest`, 2 `AcademicIntegrationAuditTest`, 2 `SafeEncryptedCast` assertions, 1 `ScheduledJobsTest`)
- **Total P2 + P3 = 27 item** (terverifikasi sesuai baseline).

---

## 3. Kebutuhan Test untuk Batch 8
1. Role dashboard rendering (`/admin` untuk `principal`, `super_admin`, `admin_tu`, `facility_staff`).
2. KPI correctness (denominator presensi, filter tahun ajaran/semester pada jurnal & nilai).
3. Cross-school isolation & cache key isolation (`school_id` A vs B).
4. API permission (`401`/`403` untuk role tanpa izin).
5. Widget failure isolation (kegagalan 1 widget tidak merusak seluruh dashboard).
