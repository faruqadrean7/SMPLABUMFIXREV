# BATCH 8B — ROLE-BASED WORKSPACE REPORT

## Pemetaan Role Aktual
- **`super_admin` & `principal`**: Mengakses penuh 5 modul dashboard eksekutif (`/dashboard/executive/{overview,attendance,academic,approvals,alerts}`).
- **`admin_tu`, `facility_staff`, `student_affairs`, `counselor`, `librarian`, `ppdb_committee`, `bendahara`, `public_relations`**: Mengakses *Adaptive Operational Workspace* (`data-testid="dashboard-adaptive-workspace"`) yang memfilter modul berdasarkan `ADMIN_NAV_SECTIONS` dan `hasPermission(user, ...)`.
- **`wakasek` & `operator`**: Tetap berstatus **PROPOSAL** (tidak dibuat di Batch 8B).
