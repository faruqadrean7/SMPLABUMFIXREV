# BATCH 8 — A5: KPI & DATA SOURCE AUDIT

**Tanggal Audit:** 2026-11-30  
**Sumber Bukti:** `apps/api/app/Services/Rpt/DashboardService.php` (L41–255).

---

## 1. Evaluasi Detail KPI

| KPI | Sumber Tabel & Field Aktual | Formula Aktual di `DashboardService.php` | Masalah / Risiko Data | Status |
|---|---|---|---|---|
| **Total Siswa Aktif** | `students` (`status` in `['aktif', 'active']`, `school_id`) | `Student::whereIn('status', ['aktif', 'active'])->count()` (L222) | Konsisten dan akurat. | `KPI READY` |
| **Total Guru Aktif** | `teachers` (`school_id`) | `Teacher::query()->count()` (L223) | Tidak memfilter status aktif/nonaktif guru. | `KPI NEEDS DATA FIX` |
| **Kehadiran Siswa** | `attendances` (`att_date`, `status`) | `$studentHadir / $totalStudentAtt * 100` (L114) | **Bias Denominator**: Menggunakan jumlah baris presensi yang tercatat hari ini (`$totalStudentAtt`), bukan jumlah siswa yang wajib hadir sesuai jadwal hari ini. | `KPI NEEDS DATA FIX` |
| **Kehadiran Guru** | `staff_attendances` (`att_date`, `status`) | `$staffHadir / $totalStaffAtt * 100` (L121) | **Bias Denominator**: Menggunakan baris tercatat hari ini, bukan total guru/staf aktif yang wajib hadir. | `KPI NEEDS DATA FIX` |
| **Kelengkapan Jurnal** | `schedules`, `teaching_journals` | `schedulesWithJournals / totalSchedules * 100` (L132) | Tidak ada filter `academic_year_id`/`semester_id`; `has('journals')` hanya mengecek minimal 1 jurnal pernah dibuat, bukan kepatuhan mingguan/semester. | `KPI NEEDS DATA FIX` |
| **Kelengkapan Nilai** | `grade_components`, `grades` | `componentsWithGrades / totalComponents * 100` (L149) | Tidak ada filter semester aktif; `whereHas('grades')` bernilai benar meski baru 1 siswa yang dinilai. | `KPI NEEDS DATA FIX` |
| **Jumlah Approval Pending** | `achievements` (`pending`), `bookings` (`diajukan`) | `pendingAchievements + pendingBookings` (L245) | Belum mencakup `LeaveRequest` (izin KBM) atau pengajuan lain yang memerlukan persetujuan pimpinan. | `KPI NEEDS DATA FIX` |
| **Jumlah Masalah Operasional** | `tickets` (`darurat` / `tinggi`+`pending`), `assets` (`rusak_berat`), `counseling_cases` | Terpisah di `infrastructure_status` & `student_affairs_follow_up` (L187–219) | Perlu definisi bisnis agregat "masalah operasional" lintas modul. | `KPI REQUIRES BUSINESS DECISION` |
| **Status Booking Fasilitas** | `bookings` (`status`) | Hanya count `status = 'diajukan'` (L232) | Belum menampilkan breakdown disetujui/ditolak/selesai hari ini. | `KPI READY` (untuk pending) |
| **Kelengkapan Administrasi** | — | Belum ada agregasi di `DashboardService` | Belum ada definisi & query terstandar (mis. kelengkapan berkas PPDB/rapor). | `KPI NOT AVAILABLE` |

---

## 2. Ringkasan Kesiapan KPI
- **KPI READY**: 2 (`Total Siswa Aktif`, `Status Booking Fasilitas` pending)
- **KPI NEEDS DATA FIX**: 6 (`Total Guru Aktif`, `Kehadiran Siswa`, `Kehadiran Guru`, `Kelengkapan Jurnal`, `Kelengkapan Nilai`, `Jumlah Approval Pending`)
- **KPI REQUIRES BUSINESS DECISION**: 1 (`Jumlah Masalah Operasional`)
- **KPI NOT AVAILABLE**: 1 (`Kelengkapan Administrasi`)
