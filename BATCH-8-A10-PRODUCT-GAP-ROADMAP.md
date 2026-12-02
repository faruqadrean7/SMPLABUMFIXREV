# BATCH 8 — A10: PRODUCT GAP MATRIX & PRIORITIZED ROADMAP

**Tanggal Audit:** 2026-11-30

---

## 1. Product Gap Matrix

| ID | Modul / Area | Gap | Prioritas | Kompleksitas | Fase |
|---|---|---|---|---|---|
| **GAP-01** | KPI Presensi & Akademik (`DashboardService.php`) | Denominator presensi bias (`total_recorded` bukan wajib hadir); jurnal & nilai tidak terfilter semester/tahun ajaran aktif. | **P0** | M | Batch 8B |
| **GAP-02** | Isolasi Tenant & Cache | Tidak ada global tenant scope; jika query baru lupa `where('school_id', ...)`, berisiko kebocoran lintas sekolah. | **P0** | M | Batch 8A |
| **GAP-03** | Single Point of Failure Dashboard | `/admin` bergantung pada 1 endpoint monolith; kegagalan 1 metrik merusak seluruh halaman. | **P1** | M | Batch 8A |
| **GAP-04** | Role `wakasek` & `operator` | Belum didefinisikan sebagai role terpisah di `DatabaseSeeder.php`. | **P1** | S | Batch 8A |
| **GAP-05** | Approval Center Terpadu | `LeaveRequest` belum tergabung dengan `Achievement` & `Booking` di antrean approval. | **P1** | M | Batch 8C |
| **GAP-06** | Global Filter (Periode & Sekolah) | `/admin` belum memiliki filter tahun ajaran/semester/tanggal atau pemilih sekolah untuk `super_admin`. | **P1** | M | Batch 8D |
| **GAP-07** | Adaptive Workspace Non-Eksekutif | Role non-eksekutif hanya melihat daftar link modul tanpa KPI operasional harian mereka. | **P2** | M | Batch 8B |
| **GAP-08** | Alert & Activity Center | Belum ada panel Alert terdeduplikasi & Activity Feed (`AuditLog`) di `/admin`. | **P2** | M | Batch 8C |
| **GAP-09** | Charting & Drill-down | Belum ada library chart untuk tren & belum ada tabel drill-down langsung. | **P2** | L | Batch 8D |
| **GAP-10** | 3 P1 & 27 P2/P3 Test Debt | Technical debt pengujian backend Batch 6 masih terbuka. | **P3** (untuk test debt P2/P3) | L | Batch 8E |

---

## 2. Roadmap Usulan (Batch 8A–8E)
- **Batch 8A (Foundation & Isolation)**: Modularisasi endpoint dashboard per domain/widget (graceful degradation), standarisasi role `wakasek`/`operator`, dan penguatan school-scope guard.
- **Batch 8B (Operational KPIs)**: Perbaikan formula & denominator KPI (`DashboardService.php`) dengan filter tahun ajaran/semester aktif + KPI ringkas untuk non-eksekutif.
- **Batch 8C (Command Centers)**: Implementasi Action Center, Approval Center terpadu (`Achievement`, `Booking`, `LeaveRequest`), Alert Center, dan Activity Center (`AuditLog`).
- **Batch 8D (Reporting & Drill-down)**: Filter periode/sekolah global, integrasi library chart ringan, dan tabel drill-down operasional.
- **Batch 8E (Hardening & Optimization)**: Optimasi query/index, uji beban p95 ≤ 1,5s di staging, aksesibilitas, dan penyelesaian test debt.
