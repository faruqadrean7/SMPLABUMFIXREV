# BATCH 8 — ADMIN OPERATIONAL DASHBOARD & COMMAND CENTER
## Consolidated Audit Report (Phase 0)

**Tanggal Audit:** 2026-11-30  
**Repository:** `faruqadrean7/SMPLABUMFIXREV` (`develop` @ `6e5772410d409c215682c4f63a550c6e099d0661`)  
**Final Verdict:** `READY WITH BLOCKERS`

---

## 1. Executive Summary
Dashboard admin SMPLABUM saat ini (`/admin` dan `/admin/executive`) sudah memiliki fondasi yang kuat: terhubung ke database nyata melalui `DashboardService::getExecutiveDashboard()`, memiliki RBAC guard (`RequirePermission` di backend dan `AdminLayout`/`AdminSidebar` di frontend), serta mendukung loading/error/empty state. Namun, sebelum masuk ke implementasi Batch 8 (*Admin Operational Dashboard & Command Center*), terdapat **blocker P0/P1** pada akurasi formula KPI (bias denominator presensi dan ketiadaan filter tahun ajaran/semester aktif), ketiadaan isolasi tenant otomatis, *single point of failure* pada endpoint tunggal dashboard, serta belum tersedianya role `wakasek` dan `operator` di seeder.

## 2. Current Architecture
- **Frontend**: Next.js `14.2.15`, React `18.3.1`, TypeScript, Tailwind CSS, TanStack Query `^5.59.16`, Axios (`apiClient`).
- **Backend**: Laravel `^13.17` (PHP `^8.3`), Sanctum `^4.0`, Custom RBAC (`RequirePermission`), PostgreSQL (`131` Eloquent models), Cache (`database` default).
- Detail lengkap: `BATCH-8-A1-APPLICATION-INVENTORY.md`.

## 3. Existing Dashboard Inventory
- `/admin` (`AdminDashboardPage`): 7 blok fungsional (`EXISTS`) + *Adaptive Operational Workspace* (`PARTIAL`).
- `MISSING`: Global Date/Period Filter, Interactive Charts, Data Tables, Inline Activity Feed.
- Detail lengkap: `BATCH-8-A2-EXISTING-DASHBOARD-AUDIT.md`.

## 4. Role & Permission Matrix
- `17` role teridentifikasi di `DatabaseSeeder.php` (`super_admin`, `principal`, `admin_tu`, `teacher`, `homeroom`, `facility_staff`, dll.).
- `Wakil Kepala Sekolah` dan `Operator Sekolah` belum ada sebagai role terpisah (`NOT IMPLEMENTED`).
- Detail lengkap: `BATCH-8-A3-ROLE-PERMISSION-MATRIX.md`.

## 5. School Operations Domain Mapping
- Dari `25` domain operasional yang diaudit: `20` `EXISTS`, `5` `PARTIAL` (Mutasi/Kelulusan, Administrasi/Dokumen, Approval Workflow, System Monitoring, serta beberapa sub-fitur pelaporan).
- Detail lengkap: `BATCH-8-A4-SCHOOL-OPERATIONS-MAPPING.md`.

## 6. KPI Data Source Readiness
- **2 READY**: Total Siswa Aktif, Status Booking Fasilitas (pending).
- **6 NEEDS DATA FIX**: Total Guru Aktif, Kehadiran Siswa, Kehadiran Guru, Kelengkapan Jurnal, Kelengkapan Nilai, Jumlah Approval Pending.
- **1 REQUIRES BUSINESS DECISION**: Jumlah Masalah Operasional.
- **1 NOT AVAILABLE**: Kelengkapan Administrasi.
- Detail lengkap: `BATCH-8-A5-KPI-DATA-SOURCE-AUDIT.md`.

## 7. Operational Command Center Readiness
- **Monitoring Center** (`EXISTS`), **Approval Center** (`EXISTS` parsial, perlu gabung `LeaveRequest`), **Activity Center** (backend `AuditLogController` `EXISTS`, UI `MISSING`), **Action Center** & **Alert Center** (`PARTIAL`).
- Detail lengkap: `BATCH-8-A6-OPERATIONAL-COMMAND-CENTER.md`.

## 8. UI/UX Assessment
- **KEEP**: `AdminLayout`, `AdminSidebar`, `AdminTopbar`, loading/error states.
- **IMPROVE**: *Adaptive Operational Workspace* untuk non-eksekutif.
- **ADD**: Global Filter, Charting Library, Compact Tables, Activity Feed.
- Detail lengkap: `BATCH-8-A7-UIUX-AUDIT.md`.

## 9. Performance & Security Findings
- Cache `dashboard_executive_metrics_{schoolId}` aman per sekolah, namun `grades_by_grade_level` dan `syllabus_completion` berpotensi lambat tanpa filter periode aktif.
- Kegagalan 1 query merusak seluruh `/admin` karena bergantung pada 1 endpoint tunggal.
- Detail lengkap: `BATCH-8-A8-PERFORMANCE-SECURITY-AUDIT.md`.

## 10. Test Baseline
- Frontend `typecheck` **PASS**, `vitest` **122/122 files (1.061/1.061 tests) PASS**.
- Backend PHPUnit tidak dapat dijalankan di sesi ini (PostgreSQL port `5432` tidak aktif).
- `BATCH-6-BACKEND-TEST-DEBT-AUDIT.md` mencatat `3` item P1 dan `27` item P2/P3.
- Detail lengkap: `BATCH-8-A9-TEST-BASELINE.md`.

## 11. Product Gap Matrix & 12. Prioritized Roadmap
- **2 P0**, **4 P1**, **3 P2**, **1 P3** (test debt).
- Roadmap: **Batch 8A** (Foundation & Isolation) -> **8B** (KPI Fixes) -> **8C** (Command Centers) -> **8D** (Reporting & Drill-down) -> **8E** (Hardening & Test Debt).
- Detail lengkap: `BATCH-8-A10-PRODUCT-GAP-ROADMAP.md`.

## 13. Proposed Target Architecture & 14. Proposed Navigation
- Pisahkan `GET /dashboard/executive` menjadi endpoint modular per widget/center agar kegagalan 1 widget terisolasi (*graceful degradation*), tetap menggunakan `AdminLayout` + `AdminSidebar` + `AdminTopbar` dengan tambahan Global Period/School Filter.

## 15. Proposed Dashboard Wireframe Description
- **Top Bar**: Active Period Badge, Global Filter (Tahun Ajaran/Semester/Sekolah untuk Super Admin), Notification Bell, Role Switcher.
- **Row 1**: 4 Master KPI Cards (Siswa, Guru, Rombel, Approval Pending).
- **Row 2**: Action Center & Approval Center (tabbed compact table).
- **Row 3**: Monitoring Center (CBT Live + Presensi & Tren Kehadiran).
- **Row 4**: Alert Center & Activity Center (AuditLog feed).

## 16. Acceptance Criteria (Batch 8 Implementation)
- Semua KPI menggunakan denominator dan filter periode aktif yang terverifikasi.
- Kegagalan 1 widget tidak memblokir widget lain.
- Isolasi `school_id` dan permission teruji untuk seluruh role target.

## 17. Dependencies and Risks
- **Dependensi**: Keputusan bisnis definisi "Masalah Operasional" dan "Kelengkapan Administrasi"; penyediaan role `wakasek` dan `operator`.
- **Risiko**: Regresi lintas sekolah jika query baru lupa filter `school_id`; performa agregasi tanpa index periode.

## 18. Implementation Recommendation
- Mulai dari **Batch 8A & 8B** terlebih dahulu (perbaikan KPI, isolasi tenant, dan modularisasi endpoint) sebelum membangun UI Command Center (8C).

## 19. Explicit Non-Goals
- Tidak mengganti framework (Next.js/Laravel) atau menulis ulang sistem.
- Tidak membangun modul keuangan/chat real-time baru di luar PRD.

## 20. Final Verdict
**`READY WITH BLOCKERS`** — Arsitektur dan UI dasar sudah siap, tetapi perbaikan formula KPI (P0), penguatan isolasi tenant (P0), dan modularisasi endpoint dashboard (P1) wajib diselesaikan pada awal Batch 8A/8B.
