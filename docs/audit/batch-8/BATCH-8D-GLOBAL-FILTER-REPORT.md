# BATCH 8D — GLOBAL FILTER REPORT

- **State & Parameter**: `academicYearId`, `semesterId` pada `AdminDashboardPage` (`apps/web/src/app/(admin)/admin/page.tsx`) diteruskan sebagai `filterParams` ke seluruh 5 endpoint modular (`overview`, `attendance`, `academic`, `approvals`, `alerts`).
- **Keamanan**: Backend `DashboardService::resolveExecutiveContext()` memvalidasi `school_id` dari `$user->school_id` untuk non-`super_admin`.
