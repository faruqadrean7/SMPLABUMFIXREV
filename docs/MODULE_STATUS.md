# Status Modul & Submodul — SIM Sekolah SMP LAB Malang

> **Legenda Status:** `Not Started` | `In Progress` | `Testing` | `Completed` | `Blocked`  
> **Pembaruan Terakhir:** 05 Desember 2026 (Phase 0 selesai)

| No | Modul | DB & Migrasi | Backend API | Frontend Web | Testing | Status Keseluruhan |
|---|---|---|---|---|---|---|
| **01** | **Tata Usaha (TU)** | Lengkap (`tu_letters`, `tu_documents`, `tu_service_requests`, `tu_agendas`, `tu_numbering_configs` + Buku Induk) | Lengkap (`/api/v1/tata-usaha/*` + Penomoran Formal + Audit) | Lengkap (Dashboard TU + 12 Submodul Interaktif) | PHPUnit + Vitest Lulus | `Completed` |
| **02** | **Kepegawaian (HRM)** | Lengkap (`employee_profiles` + `hrm_contracts`, `hrm_assignments`, `hrm_performance_reviews`, `hrm_payrolls`, `hrm_offboardings`) | Lengkap (`/api/v1/hrm/*` + Audit & School Scope) | Lengkap (Guru, Pegawai, Cuti, Jadwal + 13 Submodul Interaktif) | PHPUnit + Vitest Lulus | `Completed` |
| **03** | **Kesiswaan** | Lengkap (`students`, `class_students`, `alumni` + `student_mutations`, `student_scholarships`, `student_organizations`) | Lengkap (`/api/v1/kesiswaan/*` + Poin/Lomba + Audit) | Lengkap (Biodata, Ortu, Poin, Lomba + 11 Submodul Interaktif) | PHPUnit + Vitest Lulus | `Completed` |
| **04** | **Akademik & Kurikulum** | Lengkap (T.A, Kelas, Mapel, Jadwal, Nilai + Kurikulum, CP/TP, Kalender, Modul Ajar, Asesmen) | Lengkap (`/api/v1/akademik/*` + KBM/Rapor + Audit) | Lengkap (KBM, Nilai, Rapor + 9 Submodul Interaktif) | PHPUnit + Vitest Lulus | `Completed` |
| **05** | **Keuangan** | Lengkap (Tagihan, Biaya, Bayar + `finance_cash_transactions`, `finance_budgets`, `finance_honorariums`, `finance_reconciliations`) | Lengkap (`/api/v1/keuangan/*` + Finance Core + Audit) | Lengkap (SPP, Tagihan, Bayar + 10 Submodul Interaktif) | PHPUnit + Vitest Lulus | `Completed` |
| **06** | **Absensi** | Lengkap (KBM & Staf + `attendance_qr_sessions`, `attendance_scan_logs`, `attendance_event_logs`, `attendance_parent_notifications`) | Lengkap (`/api/v1/absensi/*` + Presensi Core + Audit) | Lengkap (KBM, Staf, Izin + 6 Submodul Interaktif) | PHPUnit + Vitest Lulus | `Completed` |
| **07** | **Sarana & Prasarana** | Lengkap (Fasilitas, Aset, Tiket + `sarpras_rooms`, `sarpras_asset_loans`, `sarpras_asset_movements`, `sarpras_procurements`, `sarpras_disposals`) | Lengkap (`/api/v1/sarpras/*` + Facilities/Assets + Audit) | Lengkap (Booking, Aset QR, Tiket + 13 Submodul Interaktif) | PHPUnit + Vitest Lulus | `Completed` |
| **08** | **Perpustakaan** | Lengkap (`library_books`, `loans` + `library_categories`, `library_members`, `library_ebooks`) | Lengkap (`/api/v1/perpustakaan/*` + Library Core + Audit) | Lengkap (Katalog Buku + 7 Submodul Interaktif) | PHPUnit + Vitest Lulus | `Completed` |
| **09** | **Bimbingan Konseling (BK)** | Ada (Kasus & Early Warning) | Ada (Enkripsi & Audit) | Lengkap (Kerangka 6 Submodul) | Ada | `Completed` |
| **10** | **PPDB (SPMB)** | Lengkap (4 Tahap) | Lengkap (4 Tahap + WA + Aktivasi) | Lengkap (Admin + Calon Siswa) | Lengkap | `Completed` |
| **11** | **Humas** | Lengkap (`humas_social_posts`, `humas_activity_docs`, `humas_parent_broadcasts`, `partnerships`) | Lengkap (`/api/v1/humas/*` + Guestbook/CMS + Audit) | Lengkap (Buku Tamu, CMS + 4 Submodul Interaktif) | PHPUnit + Vitest Lulus | `Completed` |
| **12** | **UKS & Kesehatan** | Lengkap (`uks_health_profiles`, `uks_periodic_checks`, `uks_visits`, `uks_medicines`, `uks_referrals`) | Lengkap (`/api/v1/uks/*` + Enkripsi & Audit) | Lengkap (Ringkasan UKS + 6 Submodul Interaktif) | PHPUnit + Vitest Lulus | `Completed` |
| **13** | **Ekstrakurikuler** | Lengkap (`extracurriculars`, `extracurricular_members`, `extracurricular_journals`, `ekskul_achievements`) | Lengkap (`/api/v1/ekskul/*` + Audit) | Lengkap (Data Ekskul + 3 Submodul Interaktif) | PHPUnit + Vitest Lulus | `Completed` |
| **14** | **Digital Learning (LMS & CBT)** | Lengkap (CBT + Materi + Tugas + `lms_videos`, `lms_discussions`) | Lengkap (CBT/LMS + `/api/v1/digital-learning/*` + Audit) | Lengkap (CBT, LMS + 2 Submodul Interaktif) | PHPUnit + Vitest Lulus | `Completed` |
| **15** | **Pelaporan dan Manajemen** | Lengkap (Agregasi Lintas Modul + `report_export_logs`) | Lengkap (Executive/Reports + `/api/v1/pelaporan/*` + Export & Audit) | Lengkap (Dashboard Eksekutif + 5 Submodul Interaktif) | PHPUnit + Vitest Lulus | `Completed` |

---

## Status Fondasi Bersama (Shared Components)

| Komponen | Kondisi | Status |
|---|---|---|
| Central Authentication (Sanctum + Login Admin/Portal/PPDB) | Berjalan | `Completed` |
| Centralized RBAC (Role, Permission, Guard Route, 15 Akun Modul) | Berjalan | `Completed` |
| Audit Trail (`audit_logs` + UI Audit Log) | Berjalan | `Completed` |
| Notification Center | Tersedia | `In Progress` |
| Document & File Storage | Tersedia (disk `local`, validasi MIME/size) | `Completed` |
| School Settings | Tersedia dasar | `In Progress` |
