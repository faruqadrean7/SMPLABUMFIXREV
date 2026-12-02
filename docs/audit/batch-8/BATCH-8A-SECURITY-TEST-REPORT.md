# BATCH 8A — SECURITY & TENANT ISOLATION VALIDATION REPORT

**Tanggal:** 2026-11-30  
**Sumber Bukti:** `apps/api/app/Services/Rpt/DashboardService.php` (`resolveExecutiveContext`), `apps/api/routes/api/reports.php`.

## 1. Validasi Isolasi Tenant
- **Non-`super_admin`**: `resolveExecutiveContext()` memaksa `$schoolId = $user->school_id` dan melempar `HttpException(403)` jika `school_id` kosong. Parameter `?school_id=` diabaikan sepenuhnya. (**Severity: PASS / Mitigated**)
- **`super_admin`**: Dapat mengakses global (`school_id = null`) atau memfilter via `?school_id=`. (**Severity: PASS**)

## 2. Validasi Cache Isolation
- Seluruh cache key di `DashboardService` menggunakan format `dashboard_exec_{module}_{schoolId|global}_ay{ayId|none}_sem{semId|none}_{YYYY-MM-DD}`. Tidak ada potensi *cache collision* lintas sekolah, periode, atau tanggal. (**Severity: PASS**)

## 3. Blocker
- Pengujian dinamis (`Batch8ADashboardFoundationTest::test_batch8a_tenant_isolation_prevents_cross_school_override_and_cache_leakage`) belum dapat dieksekusi karena PostgreSQL lokal tidak aktif.
