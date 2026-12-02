# BATCH 8D — DRILL-DOWN & SECURITY REPORT

- **Drill-Down**: Kartu KPI & Quick Actions di `/admin` mengarah ke modul detail aktual (`/admin/cbt/monitor`, `/admin/academic`, `/admin/executive/approvals`, `/admin/reports`).
- **Keamanan**: Seluruh route detail dilindungi `AdminLayout` (`getAdminRoutePermission`) di frontend dan middleware `permission` + `school_id` di backend.
