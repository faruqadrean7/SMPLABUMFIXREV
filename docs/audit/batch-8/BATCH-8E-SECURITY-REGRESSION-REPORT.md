# BATCH 8E — SECURITY REGRESSION REPORT

- **Tenant Isolation**: `DashboardService::resolveExecutiveContext()` memaksa `$user->school_id` untuk non-`super_admin` dan menolak user tanpa `school_id` (`403`).
- **Cache Isolation**: Cache key menyertakan `school_id`, `academic_year_id`, `semester_id`, dan tanggal.
- **AuditLog Exposure**: `getExecutiveActivity()` hanya mengekspos kolom non-sensitif (`id`, `action`, `entity`, `entity_id`, `actor_role`, `actor_name`, `created_at`).
- **Authorization**: Seluruh endpoint baru dilindungi middleware `permission:...`.
