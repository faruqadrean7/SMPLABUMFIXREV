# BATCH 8 — A6: OPERATIONAL COMMAND CENTER DESIGN DISCOVERY

**Tanggal Audit:** 2026-11-30  
**Scope:** Evaluasi kesiapan 5 pusat operasional pada `/admin`.

---

## 1. Kesiapan Lima Pusat Operasional

| Pusat Operasional | Sumber Data Aktual | Ketersediaan Workflow Backend | Aktor Berwenang | Gap & Kebutuhan |
|---|---|---|---|---|
| **1. Action Center** (Pekerjaan tertunda) | `GradeComponent`, `Schedule`, `PPDB`, `Ticket` | `PARTIAL` — Data tersebar di modul masing-masing, belum ada agregator "My Pending Tasks". | Operator/TU, Guru, Sarpras | Perlu endpoint agregasi tugas tertunda per role + deep-link ke form terkait. |
| **2. Approval Center** (Persetujuan) | `Achievement` (`pending`), `Booking` (`diajukan`), `LeaveRequest` | `EXISTS` (parsial) — `/admin/executive/approvals` sudah ada di navigasi (`navigation.ts` L34). | `principal`, `facility_staff`, `admin_tu` | Perlu unifikasi antrean `Achievement`, `Booking`, dan `LeaveRequest` dalam 1 feed persetujuan dengan audit trail. |
| **3. Monitoring Center** (Akademik & Admin) | `DashboardService::getExecutiveDashboard()` | `EXISTS` — CBT Live, Presensi, Silabus, Nilai. | `principal`, `super_admin` | Perlu filter periode/semester, grafik tren, dan drill-down per kelas/mapel. |
| **4. Alert Center** (Masalah & keterlambatan) | `EarlyWarning`, `Ticket` (`darurat`), `Asset` (`rusak_berat`), `Notification` | `PARTIAL` — `NotificationBell` ada di topbar, `EarlyWarning` model ada, namun belum ada banner/panel Alert Center di `/admin`. | `principal`, `counselor`, `facility_staff` | Perlu deduplikasi alert, severity badge, dan mekanisme acknowledge/resolve. |
| **5. Activity Center** (Riwayat aktivitas) | `AuditLog` (`AuditLogService::list()`) | `EXISTS` (backend) — `AuditLogController` tersedia, namun belum terpasang di `/admin`. | `super_admin`, `principal` (`audit.read`) | Perlu widget *Recent Activity Feed* (read-only, paginated, sensitive fields redacted). |
