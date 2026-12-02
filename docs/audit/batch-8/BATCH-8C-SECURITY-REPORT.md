# BATCH 8C — SECURITY REPORT

## Ringkasan Keamanan
1. **Tenant Isolation**: `getExecutiveApprovals()` dan `getExecutiveActivity()` menggunakan `resolveExecutiveContext($request)`, sehingga non-`super_admin` terisolasi ketat pada `$user->school_id`.
2. **AuditLog Exposure**: `getExecutiveActivity()` membatasi `select()` hanya pada kolom non-sensitif dan tidak mengekspos `old_value`/`new_value` atau kredensial.
3. **Authorization**: Seluruh endpoint baru dilindungi middleware `permission:...` di `routes/api/reports.php`.
