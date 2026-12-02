# BATCH 8 — A4: SCHOOL OPERATIONS DOMAIN MAPPING

**Tanggal Audit:** 2026-11-30  
**Sumber Bukti:** `apps/api/app/Models/` (131 models), `apps/api/routes/api/*.php` (15 modul), `apps/web/src/app/(admin)/admin/`.

| # | Domain Operasional | Status | Model Utama | UI Admin (`/admin/...`) | Kebutuhan Dashboard Batch 8 |
|---|---|---|---|---|---|
| 1 | Manajemen Siswa | `EXISTS` | `Student`, `Guardian` | `/admin/master/students` | KPI siswa aktif, status mutasi |
| 2 | Manajemen Guru & GTK | `EXISTS` | `Teacher`, `Staff` | `/admin/master/teachers` | KPI guru aktif, beban mengajar |
| 3 | Akademik | `EXISTS` | `TeachingAssignment`, `TeachingMaterial` | `/admin/academic` | Ringkasan KBM berjalan |
| 4 | Tahun Ajaran & Semester | `EXISTS` | `AcademicYear`, `Semester` | `/admin/master/academic-years` | Filter periode aktif di dashboard |
| 5 | Kelas & Mata Pelajaran | `EXISTS` | `SchoolClass`, `ClassStudent`, `Subject` | `/admin/master/classes`, `subjects` | KPI rombel & distribusi siswa |
| 6 | Jadwal Pelajaran | `EXISTS` | `Schedule`, `TimeSlot` | `/admin/academic/schedules` | Monitoring jadwal kosong/bentrok |
| 7 | Presensi Siswa | `EXISTS` | `Attendance` | `/admin/academic/attendance` | KPI kehadiran harian & alert alpa |
| 8 | Presensi Guru | `EXISTS` | `StaffAttendance`, `LeaveRequest` | `/admin/academic/staff-attendance` | KPI kehadiran guru & izin KBM |
| 9 | Jurnal Mengajar | `EXISTS` | `TeachingJournal` (relasi `Schedule::journals`) | `/admin/academic/journals` | KPI kepatuhan pengisian jurnal |
| 10 | Penilaian | `EXISTS` | `Grade`, `GradeComponent`, `GradePeriod` | `/admin/academic` (Nilai & E-Rapor) | KPI ketuntasan input nilai |
| 11 | CBT & Bank Soal | `EXISTS` | `Exam`, `ExamSession`, `QuestionBank` | `/admin/cbt` | CBT Live Monitor (sudah ada) |
| 12 | Rapor | `EXISTS` | `ReportCard`, `ProgressReport` | `/admin/academic` | Status penerbitan rapor |
| 13 | Mutasi & Kelulusan | `PARTIAL` | `ClassStudent` (`left_at`), `master.promotion.manage` | `/admin/master` | Widget ringkasan mutasi/kelulusan |
| 14 | Ekstrakurikuler | `EXISTS` | `Extracurricular`, `ExtracurricularMember` | `/admin/student-affairs` | Ringkasan keaktifan ekskul |
| 15 | Program Khusus | `EXISTS` | `TahfidzRecord`, `Trip` | `/admin/student-affairs` | Ringkasan program khusus |
| 16 | Administrasi & Dokumen | `PARTIAL` | `Download`, `Bulletin`, `PPDBRequirement` | `/admin/cms`, `/admin/ppdb` | Kelengkapan berkas PPDB/administrasi |
| 17 | Sarana & Prasarana | `EXISTS` | `Facility`, `Room`, `Ticket` | `/admin/facilities`, `/admin/tickets` | Tiket kritis & kondisi ruang |
| 18 | Inventaris | `EXISTS` | `Asset`, `LabEquipment`, `LabLoan` | `/admin/assets` | Aset rusak berat & peminjaman lab |
| 19 | Booking Fasilitas | `EXISTS` | `Booking`, `BookingItem` | `/admin/facilities` | Antrean approval booking |
| 20 | Approval Workflow | `PARTIAL` | `Achievement`, `Booking`, `LeaveRequest` | `/admin/executive/approvals` | Pusat Approval terpadu (Approval Center) |
| 21 | Notifikasi | `EXISTS` | `Notification`, `NotificationLog` | `/admin/notifications` | Integrasi Alert & Notification Center |
| 22 | Laporan Sekolah | `EXISTS` | `Rpt\DashboardController` | `/admin/reports` | Ekspor laporan & drill-down |
| 23 | Audit Log | `EXISTS` | `AuditLog` | `/admin/settings` / `AuditLogController` | Activity Center untuk admin |
| 24 | User, Role & Permission | `EXISTS` | `User`, `Role`, `Permission` | `/admin/settings` | Manajemen akses & audit drift |
| 25 | System Monitoring | `PARTIAL` | `CbtSyncLog`, `cached_at` | Hanya `cached_at` di `/admin` | Status kesehatan queue/cache/sync |
