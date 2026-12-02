# BATCH 8 — A2: EXISTING ADMIN DASHBOARD AUDIT

**Tanggal Audit:** 2026-11-30  
**Scope:** Seluruh route, endpoint, dan komponen dashboard admin aktual di `apps/web` dan `apps/api`.

---

## 1. Inventaris Route & Endpoint Dashboard

| Item | Lokasi | Sumber Data / Permission | Status |
|---|---|---|---|
| `/admin` (`AdminDashboardPage`) | `apps/web/src/app/(admin)/admin/page.tsx` (L33–750) | `GET /dashboard/executive` (`reportsApi.getExecutiveDashboard()`) atau Adaptive Workspace jika tanpa izin eksekutif | `EXISTS` |
| `/admin/executive` (`ExecutiveDashboardPage`) | `apps/web/src/app/(admin)/admin/executive/page.tsx` (L12–50) | `useExecutiveOverview()` -> `<ExecutiveDashboardPanel />` | `EXISTS` |
| `GET /api/v1/dashboard/executive` | `apps/api/routes/api/reports.php` (L21–22) -> `DashboardController@executive` | `permission:dashboard.executive,executive.dashboard.view,principal` | `EXISTS` |
| `AdminTopbar` (`ActivePeriodBadge`, `NotificationBell`, `RoleSwitcher`) | `apps/web/src/components/shell/admin/admin-topbar.tsx` (L14–136) | `academicYearsApi.getActive()`, `NotificationBell` | `EXISTS` |
| `AdminSidebar` (`ADMIN_NAV_SECTIONS`) | `apps/web/src/components/shell/admin/admin-sidebar.tsx` (L111–335) | `hasPermission(user, ...)` | `EXISTS` |

---

## 2. Audit Komponen & Widget di `/admin` (`AdminDashboardPage`)

Seluruh widget di `/admin` **menggunakan data database nyata** dari `DashboardService::getExecutiveDashboard()` (tidak ada dummy/hardcoded data).

| Komponen / Widget | Lokasi | Sumber Data | Permission | State (Loading/Empty/Error) | Responsive | Status |
|---|---|---|---|---|---|---|
| **Welcome Banner & Sync Status** | `admin/page.tsx` (L213–253) | `user.displayName`, `data.cached_at` | Authenticated | Ada tombol refresh manual | Ya | `EXISTS` |
| **Master KPI Cards (4 kartu)** | `admin/page.tsx` (L256–320) | `master.total_students`, `total_teachers`, `total_classes`, `pending_verifications` | `canViewExecutive` | Fallback `0`, skeleton loading, error retry | `grid-cols-1 sm:grid-cols-2 lg:grid-cols-4` | `EXISTS` |
| **CBT Live Monitor** | `admin/page.tsx` (L325–378) | `cbt.active_students_count`, `ongoing_exams_count`, `active_rooms_count` | `canViewExecutive` | Fallback `0` | `grid-cols-1 lg:grid-cols-3` | `EXISTS` |
| **Presensi Hari Ini** | `admin/page.tsx` (L381–441) | `att.students`, `att.staff` (progress bar Tailwind) | `canViewExecutive` | Fallback `0%` | Ya | `EXISTS` |
| **Ketercapaian Akademik** | `admin/page.tsx` (L445–531) | `syllabus.completion_rate`, `grading.completion_rate`, `gradesByLevel` | `canViewExecutive` | Empty state jika `gradesByLevel.length === 0` | `grid-cols-1 md:grid-cols-2` | `EXISTS` |
| **Kesiswaan & Sarpras Kritis** | `admin/page.tsx` (L534–600) | `affairs` (counseling, violations), `infra` (critical tickets, damaged assets) | `canViewExecutive` | Fallback `0` | `grid-cols-1 md:grid-cols-2` | `EXISTS` |
| **Quick Actions (4 kartu)** | `admin/page.tsx` (L603–747) | Role-aware (`isReadOnlyRole`) | `canViewExecutive` | Statis berbasis role | `grid-cols-1 sm:grid-cols-2 lg:grid-cols-4` | `EXISTS` |
| **Adaptive Operational Workspace** | `admin/page.tsx` (L103–179) | `ADMIN_NAV_SECTIONS` terfilter permission | `!canViewExecutive` | Fallback untuk non-eksekutif | Ya | `PARTIAL` |
| **Global Date/Period Filter** | — | — | — | — | — | `MISSING` |
| **Data Tables & Inline Activity Feed** | — | — | — | — | — | `MISSING` |
| **Interactive Charts (Trend)** | — | — | — | — | — | `MISSING` |

---

## 3. Ringkasan Temuan
1. **Kekuatan**: Dashboard `/admin` sudah terhubung ke API nyata, memiliki loading skeleton (`dashboard-loading`), error state dengan retry (`dashboard-error`), serta fallback *Adaptive Operational Workspace* untuk role non-eksekutif.
2. **Kelemahan**: Tidak ada filter periode/tanggal, tidak ada grafik tren (hanya angka snapshot & progress bar), tidak ada tabel operasional/antrean kerja langsung di `/admin`, dan tidak ada inline activity feed.
