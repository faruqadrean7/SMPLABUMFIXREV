# BATCH 8A — KPI VALIDATION REPORT

**Tanggal:** 2026-11-30  
**Sumber Bukti:** `apps/api/app/Services/Rpt/DashboardService.php` (`computeAttendanceToday`, `computeAcademicProgress`) vs `BATCH-8A-KPI-DEFINITION.md`.

## 1. Validasi Formula
- **`attendance_today.students`**:
  - `total_expected` menghitung siswa unik aktif (`status IN ['aktif', 'active']`) yang terdaftar pada kelas aktif (`class_students.left_at IS NULL`).
  - `total_recorded` menggunakan `COUNT(DISTINCT student_id)` sehingga duplikasi baris presensi tidak dihitung ganda.
  - `unrecorded_count = max(0, total_expected - total_recorded)` — siswa tanpa catatan tidak dianggap hadir.
  - Timezone eksplisit `Asia/Jakarta`. (**PASS**)
- **`syllabus_completion` & `teacher_grading_completion`**:
  - Terfilter oleh `academic_year_id` dan `semester_id` aktif.
  - Jika periode belum dikonfigurasi (`!$academicYearId`), mengembalikan `period_configured: false` dan `completion_rate: 0`. (**PASS**)

## 2. Blocker
- Eksekusi PHPUnit (`test_batch8a_attendance_kpi_uses_expected_students_denominator_and_deduplicates`) tertunda hingga PostgreSQL test aktif.
