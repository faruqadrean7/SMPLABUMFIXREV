# Batch 6A — Backend P1 Remediation Report

- **Repository:** `faruqadrean7/SMPLABUMFIXREV`
- **Branch / Local Baseline:** `develop` (`8c835fc2375f1bfa218517f2c4d84570a9df3773`)
- **Database Environment:** Isolated PostgreSQL testing database `sistlabum_testing` (`127.0.0.1:5433`)
- **Production Status:** **NOT DEPLOYED** (local edits and local isolated tests only)
- **Date:** 2026-11-30

---

## 1. Remediated P1 Issues

### 1.1 P1-A / P1-C: Teacher Facility Double-Booking, Timezone Normalization & Concurrency Lock Ordering
- **`apps/api/app/Services/Sar/BookingService.php`:**
  - Added `parseAppTimestamp(string $value): Carbon` normalizing `Z`, explicit offsets (e.g. `+07:00`), and naive timestamps once to `config('app.timezone', 'Asia/Jakarta')` across `checkAvailability()` and `createBooking()`.
  - Wrapped `createBooking()` conflict verification + insert inside `DB::transaction()` acquiring `Facility::where(...)->lockForUpdate()` followed by `Booking` conflict `lockForUpdate()` check.
  - Updated `decideBooking()` to acquire locks deterministically in `Facility -> Booking` order (`Booking::where('id', $id)->value('facility_id')` -> `Facility::lockForUpdate()` -> `Booking::lockForUpdate()->findOrFail($id)`) to eliminate deadlock cycles across concurrent `createBooking()`, `decideBooking()`, and `ApprovalService::reviewApproval()`.
  - Added `assertFacilitySchoolAccess()` and `assertBookingSchoolAccess()` and hardened `listBookings()`, `getBooking()`, `cancelBooking()`, and `getSummary()` so:
    - Scopeless non-`super_admin` users (`school_id = null`) fail closed (`403` on targeted access; `whereRaw('1 = 0')` on list/summary) when `School::query()->exists()` or target facility/booking is tenanted.
    - Bookings with `school_id = null` attached to another school's facility cannot leak into School A lists, summaries, detail reads, decisions, or cancellations.
- **`apps/api/app/Http/Controllers/Api/V1/Teacher/TeacherHomeroomController.php`:**
  - `storeFacilityBooking()` normalizes timestamps via `BookingService::parseAppTimestamp()`, validates `start_at < end_at`, locks `Facility` then overlapping `Booking` rows across active statuses `['menunggu', 'diajukan', 'disetujui', 'approved', 'pending']` inside `DB::transaction()`, and returns `409 CONFLICT` on collision.
  - Both `facilities()` and `storeFacilityBooking()` resolve `$user->school_id ?? $teacher->school_id`, fail closed `403` for scopeless accounts when `School::query()->exists()`, and avoid attributing bookings to a hardcoded fallback UUID.
- **`apps/api/app/Services/Rpt/ApprovalService.php`:**
  - `reviewApproval()` enforces deterministic `Facility -> Booking` lock ordering before overlap check on approve, and rejects scopeless/cross-school booking approvals (`403`) even when `booking.school_id` is `null` and only `facility.school_id` is tenanted.
  - `getPendingApprovals()` fails closed (`whereRaw('1 = 0')`) for scopeless non-`super_admin` users across leave requests, bookings, and report cards when `School::query()->exists()`.

### 1.2 P1-B: Custom RBAC Role Authorization & Tenant Isolation on QuestionBankService
- **`apps/api/app/Services/QuestionBankService.php`:**
  - Removed role-name authorization shortcuts in `isCbtAdmin()`: requires explicit `cbt.bank.write` permission (never granted globally to teacher profiles) while keeping `super_admin` and `owner_id` boundaries intact.
  - Enforces `assertCanAccessBankScope()` (`super_admin` or `hasPermission('cbt.bank.write')`) and `assertSubjectSchoolIntegrity()` on both `createQuestionBank()` and `updateQuestionBank()` (preventing cross-school `subject_id` reassignment).
  - Hardened `applyBankScopeToQuery()` and `assertBankSchoolIntegrity()` to fail closed when `empty($user->school_id) && School::query()->exists()`.
  - Added `isTrustedCliImport(?Request $request)` requiring strict internal request attribute `$request->attributes->get('trusted_cli_import') === true && $request->path() === 'cli/cbt-import'` so `ImportCbtExamPackage` CLI (`cbt:import-package`) continues working for unpermissioned seed owners without exposing any HTTP bypass.
- **`apps/api/app/Console/Commands/ImportCbtExamPackage.php`:**
  - `requestAs(User $user)` sets `$req->attributes->set('trusted_cli_import', true)`.
- **`apps/api/app/Services/Cbt/QuestionImportService.php`:**
  - Aligned `verifyBankAccess()` with permission-driven RBAC (`cbt.bank.write` + ownership + school scope).

### 1.3 Tests Added
- **`apps/api/tests/Feature/Security/Batch6aP1RemediationTest.php`:** 5 test methods verifying UTC/`+07:00`/naive timezone overlap detection, midnight-crossing & cross-school facility isolation, `BookingService` availability/decision consistency under PHP `UTC`, custom RBAC role (`cbt_manager`) with `cbt.bank.write` + immediate revocation via `RbacService` + cross-school `subject_id` create/update rejection, and fail-closed isolation for scopeless users & null-school bookings across `TeacherHomeroomController`, `BookingService`, and `ApprovalService`.
- **`apps/api/tests/Concurrency/Tier2PostgreSqlConcurrencyTest.php` & `worker.php`:** Verified multi-process PostgreSQL double-booking serialization on concurrent teacher facility booking requests.

---

## 2. Verification Results (Post Final Edit)

- **PHP Pint style check (`./vendor/bin/pint --test` on all 9 modified/created PHP files):** `passed` (`exit 0`).
- **Targeted + High-1 Verified Suite (`Batch6aP1RemediationTest`, `BeCbtImportMtk01Test`, `CbtImportMtk01ExamFlowTest`, `TeacherFacilityBookingFeatureTest`, `TeacherGapRemediationFeatureTest`, `Phase4RouteHarmonizationTest`, `FacilityAndBookingTest`, `FacilityBookingConcurrencyTest`, `QuestionBankTest`, `CbtOwnershipAndScopeHardeningTest`, `CbtAuditHardeningTest`, `Batch2MultiSchoolIsolationTest`, `Batch3SecurityHardeningTest`, `Batch4SecurityHardeningTest`, `ApiRouteAuthorizationAuditTest`, `ExecutiveApprovalTest`, `TeacherQuestionBankFeatureTest`):** **145 passed / 145 tests, 937 assertions (`exit 0`)**.
- **PostgreSQL Multi-Process Concurrency Suite (`--testsuite=Concurrency`, `PG_CONCURRENCY_REQUIRED=1`):** **15 passed / 15 tests, 178 assertions (`exit 0`)**.
- **Full Backend Suite (`--testsuite=Unit,Feature`) + Transitional Debt Gate (`check-test-debt.php`):**
  - **1712 tests total:** **1685 passed**, **17 pre-existing failures**, **10 pre-existing errors**, **0 skipped**, **14768 assertions**.
  - **Test debt delta vs Batch 4 baseline (30):** Reduced from 30 to **27** (the 3 previously failing Batch 6A P1 tests in `TeacherFacilityBookingFeatureTest` and `Phase4RouteHarmonizationTest` now pass).
  - **`check-test-debt.php`:** Matched **27 / 27** P2/P3 manifest items, **0 unexpected failures/errors** (`PASS: Zero new failures outside bounded P2/P3 transitional manifest (expires 2026-12-14)`).
- **Independent Review Gate (Batch 6A):** **PASS** (0 Critical, 0 High, 0 Medium).
