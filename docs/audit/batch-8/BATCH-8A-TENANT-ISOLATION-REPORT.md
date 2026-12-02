# BATCH 8A — TENANT ISOLATION REPORT

## 1. Desain Isolasi Tenant
- Diimplementasikan melalui `DashboardService::resolveExecutiveContext(Request $request)`.
- **Non-`super_admin`**: Wajib memiliki `$user->school_id` (jika null, mengembalikan `403`). Parameter `?school_id=` pada request **diabaikan** sehingga admin sekolah A tidak dapat membaca data sekolah B.
- **`super_admin`**: Dapat mengakses lintas sekolah (`school_id = null` / global) atau memfilter sekolah tertentu via `?school_id=`.

## 2. Isolasi Cache Key
- Seluruh cache key di `DashboardService` menggunakan format:
  `dashboard_exec_{module}_{schoolId|global}_ay{academicYearId|none}_sem{semesterId|none}_{YYYY-MM-DD}`
- Menjamin tidak ada kebocoran cache antar sekolah, antar periode akademik, maupun antar hari.
