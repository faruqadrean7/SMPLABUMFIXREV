# Rencana Relasi & Integrasi Antar-Modul — SIM Sekolah SMP LAB Malang

Dokumen ini mendefinisikan kontrak relasi data dan alur integrasi antar-modul pada arsitektur **Modular Monolith** SIM Sekolah SMP LAB Malang.

## 1. Prinsip Utama
1. **Single Source of Truth**: Data master identitas tidak diduplikasi antar-modul (`schools`, `users`, `students`, `teachers`, `employee_profiles`, `academic_years`, `school_classes`, `subjects`).
2. **Isolasi Kolom `students`**: Kolom-kolom lengkap pada tabel `students` (Buku Induk) tidak diubah oleh modul hilir; modul hilir cukup merujuk `student_id`.
3. **Komunikasi via Service Layer**: Integrasi lintas modul dilakukan melalui *service* khusus (seperti `StudentLifecycleSyncService`), bukan manipulasi langsung tabel internal modul lain dari controller.
4. **Batasan Privasi (BK & UKS)**: Modul lain boleh memicu *signal* atau inisialisasi profil dasar, namun catatan klinis/konseling terenkripsi (`*_enc`) hanya dapat diakses oleh pemegang izin khusus (`counseling.case.read` / `uks.manage`) dan selalu diaudit tanpa plaintext.

---

## 2. Alur Utama dari SPMB (Modul 10) ke Seluruh Ekosistem

```text
[10. PPDB / SPMB]
   └─► POST /api/v1/ppdb/applications/{id}/enroll (PPDBEnrollmentService::enrollApplicant)
          ├── users (Akun Siswa berbasis NISN + Akun Wali)
          ├── students (Buku Induk Lengkap)
          ├── guardians + student_guardians (Orang Tua / Wali)
          ├── class_students (Penempatan Kelas awal, opsional)
          └── StudentLifecycleSyncService::syncAfterStudentEnrolled($student)
                 ├── uks_health_profiles (Profil kesehatan awal terenkripsi)
                 └── library_members (Keanggotaan perpustakaan otomatis)
```

---

## 3. Matriks Relasi 15 Modul

| Modul Sumber | Entitas / Event Sumber | Modul Tujuan | Relasi / Efek Integrasi |
|---|---|---|---|
| **10. PPDB (SPMB)** | `enrollApplicant` (`status = enrolled`) | **01. TU, 03. Kesiswaan, 12. UKS, 08. Perpus** | Membuat `users`, `students`, `guardians`, `class_students`, lalu menyinkronkan `uks_health_profiles` & `library_members`. |
| **01. Tata Usaha** | `tu_letters`, `tu_service_requests`, `tu_documents` | **02. HRM, 03. Kesiswaan** | Penomoran formal & layanan surat merujuk ke identitas siswa dan pegawai. |
| **02. Kepegawaian (HRM)** | `teachers`, `employee_profiles`, `hrm_assignments` | **04. Akademik, 05. Keuangan, 13. Ekskul** | Guru pengampu, wali kelas, pembina ekskul, serta dasar penggajian/honorarium. |
| **03. Kesiswaan** | `students`, `student_points`, `student_mutations` | **04. Akademik, 05. Keuangan, 09. BK** | Status siswa aktif/mutasi memengaruhi kelas, tagihan SPP, dan *early warning* BK. |
| **04. Akademik** | `school_classes`, `subjects`, `schedules`, `grades` | **06. Absensi, 14. LMS & CBT** | Rombel & jadwal menjadi acuan absensi KBM serta ruang belajar/ujian CBT. |
| **05. Keuangan** | `invoices`, `payments`, `finance_cash_transactions` | **10. PPDB, 03. Kesiswaan, 15. Pelaporan** | Tagihan pendaftaran/SPP/kegiatan per `student_id` & rekap kas masuk/keluar. |
| **06. Absensi** | `attendance_qr_sessions`, `attendance_scan_logs` | **09. BK, 15. Pelaporan** | Ketidakhadiran beruntun memberi sinyal *early warning* ke BK dan statistik kehadiran. |
| **07. Sarpras** | `sarpras_rooms`, `assets`, `sarpras_asset_loans` | **04. Akademik, 08. Perpus, 12. UKS** | Referensi ruangan kelas/lab/UKS/perpustakaan dan inventaris fasilitas. |
| **08. Perpustakaan** | `library_members`, `loans` | **03. Kesiswaan, 15. Pelaporan** | Keanggotaan siswa/guru, status bebas pustaka saat mutasi/lulus, dan laporan literasi. |
| **09. BK** | `counseling_cases`, `bk_sessions`, `bk_follow_ups` | **15. Pelaporan (Agregat saja)** | Terisolasi & terenkripsi; Pelaporan hanya membaca jumlah agregat tanpa isi catatan. |
| **11. Humas** | `humas_activity_docs`, `humas_parent_broadcasts`, `partnerships` | **03. Kesiswaan, 04. Akademik, 13. Ekskul** | Publikasi kegiatan sekolah, komunikasi orang tua, dan kemitraan eksternal. |
| **12. UKS** | `uks_health_profiles`, `uks_visits`, `uks_referrals` | **15. Pelaporan (Agregat saja)** | Terenkripsi at-rest; Pelaporan hanya membaca jumlah kunjungan tanpa isi keluhan/diagnosa. |
| **13. Ekstrakurikuler** | `extracurricular_members`, `ekskul_achievements` | **03. Kesiswaan, 04. Akademik** | Keanggotaan, presensi latihan, nilai ekskul, dan sertifikat prestasi siswa. |
| **14. Digital Learning** | `lms_videos`, `lms_discussions`, `exams`, `assignments` | **04. Akademik, 15. Pelaporan** | Pembelajaran daring & CBT terhubung ke kelas/mapel (kunci jawaban CBT tidak diekspos). |
| **15. Pelaporan** | `PelaporanWorkspaceService`, `report_export_logs` | **Semua Modul (Read-Only)** | Agregasi statistik lintas modul & ekspor CSV/Excel/PDF ber-audit log. |
