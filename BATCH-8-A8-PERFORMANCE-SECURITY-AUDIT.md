# BATCH 8 — A8: PERFORMANCE, SECURITY & RELIABILITY AUDIT

**Tanggal Audit:** 2026-11-30  
**Target Desain:** Dashboard API p95 ≤ 1,5s, tanpa agregasi tak terbatas, tanpa kebocoran lintas sekolah/role.

---

## 1. Temuan Performa & Skalabilitas
1. **Cache Strategy (`DashboardService.php` L75)**: Metrik agregat di-cache 120 detik (`CACHE_STORE=database` default). CBT Live (L48–71) tidak di-cache (real-time).
2. **Potensi Query Berat**:
   - `grades_by_grade_level` (L160–175) melakukan join 4 tabel (`grades` -> `students` -> `class_students` -> `classes` -> `grade_levels`) tanpa filter `academic_year_id` atau `semester_id`. Seiring bertambahnya data tahunan, agregasi ini akan melambat.
   - `syllabus_completion` & `teacher_grading_completion` menggunakan `has('journals')` / `whereHas('grades')` pada seluruh tabel tanpa batas periode.
3. **Resilience Widget**: Seluruh `/admin` bergantung pada **1 endpoint tunggal** (`GET /dashboard/executive`). Jika satu query gagal, seluruh dashboard gagal (*single point of failure*).

---

## 2. Temuan Keamanan & Isolasi
1. **School Scope pada Cache Key**: `dashboard_executive_metrics_{$schoolId ?? 'global'}` (L74) sudah memisahkan cache per `school_id`.
2. **Ketiadaan Global Tenant Scope**: Isolasi `school_id` dilakukan manual di setiap query (`if ($schoolId)`). Risiko tinggi jika ada query baru yang lupa menambahkan filter `school_id`.
3. **Permission & Rate Limiting**: Dilindungi `auth:sanctum` dan `permission:...` (`RequirePermission`). `AuditLogService::redactSensitive()` (L70–83) sudah menyensor `password`, `token`, `nik`, `secret`, `api_key`.
4. **Keterbatasan Pengukuran**: Pengujian beban/p95 aktual tidak dijalankan pada sesi ini karena PostgreSQL lokal tidak aktif dan mutasi/beban ke produksi dilarang. Pengujian p95 harus dilakukan di staging dengan dataset representatif.
