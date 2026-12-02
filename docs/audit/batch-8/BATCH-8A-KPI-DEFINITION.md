# BATCH 8A — KPI DEFINITION

## 1. `attendance_today.students` (Timezone: `Asia/Jakarta`)
- **Denominator (`total_expected`)**: Jumlah siswa unik dengan `status IN ('aktif', 'active')` yang terdaftar pada kelas aktif (`class_students.left_at IS NULL`) di sekolah terkait.
- **Recorded (`total_recorded`)**: Jumlah siswa unik (`COUNT(DISTINCT student_id)`) yang memiliki catatan presensi pada tanggal hari ini.
- **Unrecorded (`unrecorded_count`)**: `max(0, total_expected - total_recorded)` — siswa yang belum dicatat **tidak** dianggap hadir.
- **Attendance Rate (`attendance_rate` & `rate`)**: `(hadir / total_expected) * 100` (0 jika `total_expected = 0`).
- **Recording Completeness (`recording_completeness`)**: `(total_recorded / total_expected) * 100` (0 jika `total_expected = 0`).

## 2. `syllabus_completion`
- Terfilter berdasarkan `academic_year_id` aktif (atau parameter `?academic_year_id`).
- Jika periode belum dikonfigurasi, mengembalikan `period_configured: false` dan `completion_rate: 0`.

## 3. `teacher_grading_completion`
- Terfilter berdasarkan `semester_id` aktif (atau parameter `?semester_id`).
- Jika periode belum dikonfigurasi, mengembalikan `period_configured: false` dan `completion_rate: 0`.
