# BATCH 8 — A1: APPLICATION INVENTORY & ARCHITECTURE ASSESSMENT

**Tanggal Audit:** 2026-11-30  
**Branch / HEAD:** `develop` @ `6e5772410d409c215682c4f63a550c6e099d0661`  
**Mode:** Read-Only Audit

---

## 1. Ringkasan Eksekutif
SMPLABUM (SISTLABUM) adalah sistem informasi manajemen sekolah terintegrasi dengan arsitektur **decoupled monorepo** di bawah direktori `apps/`:
- `apps/api`: Backend REST API berbasis **Laravel 13.17** (PHP `^8.3`).
- `apps/web`: Frontend Web & Admin Portal berbasis **Next.js 14.2.15** (React `^18.3.1`, TypeScript).
- `apps/mobile`: Aplikasi Mobile Android (Kotlin).

Arsitektur saat ini **solid dan memadai** untuk kebutuhan Batch 8 (Admin Operational Dashboard & Command Center). Tidak diperlukan penggantian framework atau penulisan ulang sistem.

---

## 2. Inventaris Teknis Terverifikasi

| Komponen | Teknologi / Implementasi Aktual | Lokasi Bukti |
|---|---|---|
| **Frontend Framework** | Next.js `14.2.15` (App Router), React `^18.3.1`, TypeScript | `apps/web/package.json` (L21–23) |
| **Backend Framework** | Laravel `^13.17`, PHP `^8.3`, modular routes (`routes/api/*.php`) | `apps/api/composer.json` (L9, L12), `apps/api/routes/api.php` (L5–21) |
| **Authentication** | Laravel Sanctum `^4.0` + Refresh Token Cookie (`ManagesRefreshCookies`) | `apps/api/composer.json` (L13), `apps/api/app/Http/Controllers/Api/V1/AuthController.php`, `AdminAuthController.php` |
| **Authorization / RBAC** | Custom RBAC (`Role`, `Permission`, middleware `permission` -> `RequirePermission`) — **bukan** Spatie | `apps/api/app/Http/Middleware/RequirePermission.php` (L19–58), `apps/api/bootstrap/app.php` (L41) |
| **Database & Models** | PostgreSQL (`pgsql`), **131 Eloquent Models** | `apps/api/phpunit.xml`, `apps/api/app/Models/` |
| **Dashboard Admin Saat Ini** | `/admin` (`AdminDashboardPage`) & `/admin/executive` (`ExecutiveDashboardPage`) | `apps/web/src/app/(admin)/admin/page.tsx`, `apps/web/src/app/(admin)/admin/executive/page.tsx` |
| **Layout & Navigasi** | `AdminLayout`, `AdminSidebar` (`ADMIN_NAV_SECTIONS`), `AdminTopbar` | `apps/web/src/app/(admin)/admin/layout.tsx`, `apps/web/src/components/shell/admin/` |
| **Design System & UI** | Tailwind CSS `^3.4.14`, `lucide-react` `^0.454.0`, `sonner` `^2.0.8`, custom UI primitives | `apps/web/package.json`, `apps/web/src/components/ui/` |
| **State Management** | `@tanstack/react-query` `^5.59.16` + React Context (`useAuth`) | `apps/web/package.json` (L17) |
| **API Client** | `axios` `^1.7.7` via `apiClient` | `apps/web/src/lib/api/api-client.ts` |
| **Charting Library** | **Tidak ada** library chart terpasang (menggunakan progress bar Tailwind CSS) | `apps/web/package.json` |
| **Notification Mechanism** | `NotificationBell` di `AdminTopbar` + `Notification` / `NotificationLog` models | `apps/web/src/components/shell/admin/admin-topbar.tsx` (L82), `apps/api/app/Models/Notification.php` |
| **Cache Layer** | Laravel Cache (`CACHE_STORE=database` default), `Cache::remember` di `DashboardService` (120s) & `RequirePermission` (300s) | `apps/api/config/cache.php` (L18), `apps/api/app/Services/Rpt/DashboardService.php` (L75) |
| **Logging & Audit Trail** | `AuditLog` model, `AuditLogService` (dengan `redactSensitive`), `Auditable` trait, `RecordAuditLogJob` | `apps/api/app/Services/AuditLogService.php`, `apps/api/app/Traits/Auditable.php` |
| **Testing Framework** | Backend: PHPUnit `^12.5.12` (215 test files). Frontend: Vitest `^2.1.3` (122 test files), Playwright `^1.64.1` | `apps/api/phpunit.xml`, `apps/web/package.json` |

---

## 3. Diagram Arsitektur Aktual

```mermaid
flowchart LR
  User["Admin / Pimpinan / Staf"] --> NextJS["apps/web (Next.js 14 App Router)"]
  NextJS -->|"TanStack Query + Axios (apiClient)"| Sanctum["Laravel Sanctum + RequirePermission"]
  Sanctum -->|"Route /api/v1/dashboard/executive"| DashCtrl["Rpt\\DashboardController"]
  DashCtrl --> DashSvc["Rpt\\DashboardService"]
  DashSvc -->|"Real-time (CBT Live)"| PG["PostgreSQL (131 Models)"]
  DashSvc -->|"Cache::remember 120s"| Cache["Cache Store (database)"]
  DashSvc --> Audit["AuditLogService / RecordAuditLogJob"]
```
