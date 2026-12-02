# BATCH 8C — IMPLEMENTATION REPORT

**Tanggal:** 2026-11-30  
**Branch / HEAD:** `develop` @ `6e5772410d409c215682c4f63a550c6e099d0661`  
**Status:** `IMPLEMENTED — READY FOR REVIEW` (PHP syntax, Pint, dan TypeScript typecheck lulus; PHPUnit masih terblokir PostgreSQL).

## File yang Diubah
1. `apps/api/app/Services/Rpt/DashboardService.php`
   - Memperluas `getExecutiveApprovals()` untuk menyertakan `leave_requests` (`LeaveRequest::where('status', 'pending')` terisolasi `school_id`).
   - Menambahkan `getExecutiveActivity()` berbasis `AuditLog` dengan pagination (`per_page` maks 50), isolasi `school_id`, dan pemilihan kolom aman.
2. `apps/api/app/Http/Controllers/Api/V1/Rpt/DashboardController.php`
   - Menambahkan `executiveActivity()`.
3. `apps/api/routes/api/reports.php`
   - Mendaftarkan `GET /api/v1/dashboard/executive/activity` dengan middleware `permission:audit.read,dashboard.executive,executive.dashboard.view,principal`.
4. `apps/web/src/features/reports/reports-api.ts`
   - Menambahkan `getExecutiveActivity()`.
