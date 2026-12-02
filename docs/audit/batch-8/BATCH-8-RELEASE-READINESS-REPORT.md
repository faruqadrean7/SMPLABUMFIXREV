# BATCH 8 — INTEGRATED RELEASE READINESS REPORT

**Tanggal:** 2026-11-30  
**Branch / HEAD:** `develop` @ `6e5772410d409c215682c4f63a550c6e099d0661`  
**Final Verdict:** `IMPLEMENTED WITH BLOCKERS`

---

## 1. Ringkasan Batch 8A–8E
- **Batch 8A**: Perbaikan akurasi KPI (`attendance_today`, `syllabus_completion`, `teacher_grading_completion`), isolasi tenant & cache, modularisasi 5 endpoint + facade backward-compatible, serta `Batch8ADashboardFoundationTest.php`.
- **Batch 8B**: Integrasi 5 endpoint modular di `/admin` (`Promise.allSettled`) dengan *graceful degradation*.
- **Batch 8C**: Penambahan `leave_requests` di `getExecutiveApprovals()` dan `getExecutiveActivity()` berbasis `AuditLog` berpaginasi.
- **Batch 8D**: Dukungan parameter filter `{ school_id?, academic_year_id?, semester_id? }` pada `reports-api.ts` dan `admin/page.tsx`.
- **Batch 8E**: Audit performa, aksesibilitas, *analytics completion*, *test debt*, dan *security regression*.

## 2. Daftar File Kode yang Berubah
- `apps/api/app/Services/Rpt/DashboardService.php`
- `apps/api/app/Http/Controllers/Api/V1/Rpt/DashboardController.php`
- `apps/api/routes/api/reports.php`
- `apps/api/tests/Feature/Rpt/Batch8ADashboardFoundationTest.php`
- `apps/web/src/features/reports/reports-api.ts`
- `apps/web/src/app/(admin)/admin/page.tsx`

## 3. Status Quality Gate & Blocker Rilis
- `tsc --noEmit`: **PASS**
- `php -l` & `./vendor/bin/pint --test`: **PASS**
- `vitest`: **122/122 files (1.061 tests) PASS**
- **Blocker Rilis**: Eksekusi PHPUnit (`Batch8ADashboardFoundationTest` & `tests/Feature/Rpt/`) dan pengukuran p95 API wajib dijalankan di CI/staging dengan PostgreSQL aktif sebelum merge/release ke produksi.
