# BATCH 8E — PERFORMANCE REPORT

- **API Modularisasi**: 5 endpoint modular (`/overview`, `/attendance`, `/academic`, `/approvals`, `/alerts`) dipanggil paralel via `Promise.allSettled` sehingga tidak terjadi waterfall API.
- **Caching**: `DashboardService` menggunakan `Cache::remember(..., 120)` dengan key terisolasi per `school_id`, `academic_year_id`, `semester_id`, dan tanggal; CBT Live tetap real-time.
- **Pengukuran p95 (≤ 1,5s)**: **NOT MEASURED** (PostgreSQL & staging load environment tidak tersedia di sandbox ini).
