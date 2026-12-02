# BATCH 8 — A3: ROLE & PERMISSION MATRIX

**Tanggal Audit:** 2026-11-30  
**Sumber Bukti:** `apps/api/database/seeders/DatabaseSeeder.php` (L46–62), `apps/api/app/Http/Middleware/RequirePermission.php` (L19–58), `apps/web/src/lib/rbac/navigation.ts`, `apps/api/app/Services/Rpt/DashboardService.php` (L45).

---

## 1. Mekanisme Otorisasi & School Scope
- **Backend**: Middleware `permission` (`RequirePermission`) memeriksa `role_codes` atau `permission_codes` yang di-cache 300 detik di `user_perm_cache:{$user->id}`. Role `super_admin` melakukan bypass penuh (L41).
- **School Scope**: Diisolasi pada level query/service menggunakan `$user->school_id` (contoh: `DashboardService.php` L45). **Tidak ada global Eloquent scope** otomatis untuk multi-tenancy.
- **Frontend**: `AdminLayout` memeriksa `canAccessShell(roles, 'admin')` dan `getAdminRoutePermission(pathname)`. `AdminSidebar` memfilter `ADMIN_NAV_SECTIONS` dengan `hasPermission(user, ...)`.

---

## 2. Matriks Role Target Batch 8

| Role Target | Status di `DatabaseSeeder.php` | Akses `/admin` & `/dashboard/executive` | School Scope | Catatan Keamanan & Cakupan |
|---|---|---|---|---|
| **Super Admin** (`super_admin`) | `EXISTS` (L46) | Penuh (bypass `RequirePermission`) | Lintas sekolah (`school_id = null` -> global) | **Risiko**: Jika `super_admin` memiliki `school_id = null`, cache key `dashboard_executive_metrics_global` aman, namun perlu filter sekolah eksplisit di UI. |
| **Kepala Sekolah** (`principal`) | `EXISTS` (L48) | Penuh (`principal` ada di route middleware `reports.php` L22) | Terbatas `school_id` | Read-only pada beberapa quick action (`isReadOnlyRole`). |
| **Wakil Kepala Sekolah** | `NOT IMPLEMENTED` | — | — | **Gap**: Tidak ada role `wakasek` di `DatabaseSeeder.php`. |
| **Operator Sekolah** | `NOT IMPLEMENTED` | — | — | **Gap**: Tidak ada role `operator` di `DatabaseSeeder.php`; biasanya menggunakan `admin_tu`. |
| **Tata Usaha** (`admin_tu`) | `EXISTS` (L47) | Adaptive Workspace (kecuali diberi `dashboard.executive`) | Terbatas `school_id` | Mengelola master data, PPDB, persuratan. |
| **Guru** (`teacher`) | `EXISTS` (L49) | Portal Guru (`/portal/guru`), bukan fokus `/admin` | Terbatas `school_id` & `teacher_id` | Tidak memiliki izin `dashboard.executive`. |
| **Wali Kelas** (`homeroom`) | `EXISTS` (L51) | Portal Guru/Wali Kelas | Terbatas `school_id` & `class_id` | Perlu isolasi kelas binaan. |
| **Pengelola Sarpras** (`facility_staff`) | `EXISTS` (L53) | Adaptive Workspace (`/admin/facilities`, `/admin/assets`) | Terbatas `school_id` | Hanya melihat modul sarpras & aset. |

---

## 3. Temuan Keamanan Otorisasi
1. **Tidak ada Global Tenant Scope**: Isolasi `school_id` bergantung pada kedisiplinan setiap service/query (`if ($schoolId)`). Risiko IDOR atau kebocoran data lintas sekolah jika ada query baru yang lupa memfilter `school_id`.
2. **Role Gap**: `Wakil Kepala Sekolah` dan `Operator Sekolah` belum didefinisikan sebagai role terpisah di seeder.
3. **Cache Key**: `dashboard_executive_metrics_{schoolId}` aman per sekolah, tetapi jika di masa depan ada metrik sensitif per role (mis. BK/Keuangan), cache key harus menyertakan role/permission hash.
