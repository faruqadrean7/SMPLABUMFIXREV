# BATCH 8 — A7: UI/UX & RESPONSIVE AUDIT

**Tanggal Audit:** 2026-11-30  
**Sumber Bukti:** `apps/web/src/app/(admin)/admin/page.tsx`, `apps/web/src/components/shell/admin/admin-topbar.tsx`, `admin-sidebar.tsx`.

---

## 1. Evaluasi Aspek UI/UX
- **Visual Hierarchy & Data Density**: Baik pada kartu KPI (4 kolom) dan grid 2–3 kolom; menggunakan Tailwind CSS dengan kontras yang jelas.
- **Navigation**: `AdminSidebar` terstruktur per domain (`ADMIN_NAV_SECTIONS`) dan terfilter permission. `AdminTopbar` menampilkan `ActivePeriodBadge`, `RoleSwitcher`, dan `NotificationBell`.
- **Charts & Tables**: **Tidak ada library charting** (hanya progress bar `div`) dan **tidak ada tabel operasional** di `/admin`.
- **States**: Loading (`animate-pulse` skeleton), Error (`Coba Lagi` button), dan Empty state (`gradesByLevel`) sudah tersedia di `admin/page.tsx`. Indikasi *stale data* tersedia melalui `data.cached_at` + tombol `Perbarui Data`.
- **Responsiveness**: Menggunakan breakpoint `sm:`, `md:`, `lg:` secara konsisten; sidebar dapat di-collapse (`sidebarOpen`).

---

## 2. Rekomendasi Terstruktur

| Kategori | Rekomendasi | Bukti / Alasan |
|---|---|---|
| **KEEP** | Pertahankan `AdminLayout`, `AdminSidebar`, `AdminTopbar`, dan pola loading/error state di `admin/page.tsx`. | Sudah stabil, responsive, dan memiliki RBAC guard. |
| **IMPROVE** | Perbaiki *Adaptive Operational Workspace* (`!canViewExecutive`) agar menampilkan KPI ringkas sesuai role, bukan hanya daftar link modul. | Saat ini non-eksekutif hanya melihat daftar kartu navigasi (`admin/page.tsx` L103–179). |
| **ADD** | Tambahkan **Global Period/School Filter**, **Charting Library** (mis. Recharts/Chart.js) untuk tren presensi/nilai, serta **Compact Operational Tables** untuk Approval & Alert. | Dibutuhkan untuk *data-driven enterprise dashboard*. |
| **ADD** | Tambahkan **Activity Center** ringkas (berbasis `AuditLog`) untuk `super_admin` dan `principal`. | Saat ini tidak ada visibilitas aktivitas langsung di `/admin`. |
| **REMOVE** | Tidak ada komponen yang perlu dihapus; semua widget saat ini terhubung ke data nyata. | — |
