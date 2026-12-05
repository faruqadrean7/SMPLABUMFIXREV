# Roadmap Implementasi Bertahap — SIM Sekolah SMP LAB Malang

> **Prinsip Pengerjaan:** Dikerjakan per modul secara berurutan dengan siklus wajib:  
> **1. FE (UI/UX & Kontrak) → 2. BE (DB, Migration, API, Service) → 3. Audit (RBAC, IDOR, Validasi, Privasi) → 4. Testing (PHPUnit, Vitest, E2E) → 5. Deploy & Update Dokumentasi.**  
> **Ketentuan:** Modul **10. PPDB (SPMB 4 Tahap)** dan **Buku Induk** yang sudah aktif dipertahankan dan tidak dirombak ulang.

---

## Ringkasan Fase Pengerjaan

| Fase | Fokus Pekerjaan | Target Modul |
|---|---|---|
| **Phase 0** *(Selesai)* | Project Discovery, Audit Repo, Arsitektur, ERD, RBAC, Sidebar 15 Modul, 15 Akun Modul | Seluruh Fondasi Perencanaan |
| **Phase 1** | Verifikasi & Penguatan Fondasi Bersama (Auth, RBAC, Notification Center, Document Manager, Audit Log, School Settings) | Shared Components |
| **Phase 2** | Konsolidasi Master Data (Sekolah, Tahun Ajaran, Semester, Kelas, Mapel, Ruangan) | Master Data |
| **Phase 3A** | **01. Tata Usaha** (Surat Masuk/Keluar, Disposisi, Arsip Digital, Legalisir, Surat Keterangan, Agenda) | Modul 01 |
| **Phase 3B** | **02. Kepegawaian (HRM)** (Identitas/Keluarga, Kontrak, SK, Jabatan, Beban Kerja JTM, Kinerja, Sertifikasi, Pensiun) | Modul 02 |
| **Phase 3C** | **03. Kesiswaan** (Riwayat Kelas, Mutasi Masuk/Keluar, Kenaikan Kelas, Kelulusan, Beasiswa, OSIS, Kartu Pelajar, Alumni) | Modul 03 |
| **Phase 3D** | **04. Akademik & Kurikulum** (Kurikulum, CP/TP, Modul Ajar, Kalender Akademik, UTS/UAS, Kenaikan/Kelulusan Akademik) | Modul 04 |
| **Phase 3E** | **05. Keuangan** (Kas Masuk/Keluar, Anggaran, RAPBS/RKAS, Penggajian, Honorarium, Bukti Transaksi, Rekonsiliasi) | Modul 05 |
| **Phase 3F** | **06. Absensi** (QR Code Scan, Fingerprint Bridge, Absensi Kegiatan, Keterlambatan, Rekap, Notifikasi Ortu) | Modul 06 |
| **Phase 3G** | **07. Sarpras** (Inventaris Ruangan/Gedung/Lab/IT, Peminjaman/Pengembalian, Mutasi Aset, Pengadaan, Penyusutan & Penghapusan) | Modul 07 |
| **Phase 4A** | **08. Perpustakaan** (Kategori DDC, Anggota, Sirkulasi Pinjam/Kembali/Perpanjang, Denda, E-Book, Laporan Literasi) | Modul 08 |
| **Phase 4B** | **09. Bimbingan Konseling (BK)** (Enkripsi catatan konseling individu/kelompok, penanganan kasus, tindak lanjut, komunikasi ortu) | Modul 09 |
| **Phase 4C** | **11. Humas** (Media Sosial, Dokumentasi Kegiatan, Broadcast Ortu, Mitra & MoU Industri) | Modul 11 |
| **Phase 4D** | **12. UKS & Kesehatan** (DB Kesehatan Siswa akses terbatas, Kunjungan UKS, Pertolongan Pertama, Stok Obat, Pemeriksaan Berkala, Rujukan) | Modul 12 |
| **Phase 4E** | **13. Ekstrakurikuler** (Pembina, Pendaftaran Anggota, Jadwal & Presensi, Nilai Ekskul, Prestasi, Sertifikat PDF) | Modul 13 |
| **Phase 5** | **14. Digital Learning (LMS & CBT)** (Diskusi Kelas, Video Pembelajaran, Kuis LMS, Penguatan Keamanan & Analisis Butir Soal CBT) | Modul 14 |
| **Phase 6** | **15. Pelaporan & Manajemen** (Agregasi seluruh 15 modul ke Dashboard Kepsek, Ekspor PDF & Excel resmi) | Modul 15 |
| **Phase 7** | **Testing Menyeluruh & Production Release** (Uji regresi penuh, keamanan/OWASP, performa query, backup & recovery, deploy) | Seluruh Sistem |

---

## Siklus Standar Pengerjaan per Modul (FE → BE → Audit → Testing → Deploy)

1. **FE (Frontend):**
   - Lengkapi halaman daftar, detail, tambah/edit, filter, pencarian, empty/loading/error state, serta komponen reusable di `apps/web/src/features/<modul>/`.
   - Gunakan `apiClient` (`src/lib/api/api-client.ts`) + React Hook Form + Zod.
2. **BE (Backend & DB):**
   - Buat migrasi ter-normalisasi (FK, indeks, soft delete jika relevan, kolom audit).
   - Implementasi Model, FormRequest, Service Layer (transaksi `DB::transaction()` untuk proses lintas modul), Controller tipis, dan rute ber-permission.
3. **Audit (Keamanan & Kualitas):**
   - Verifikasi `deny-by-default` permission middleware, proteksi IDOR (cakupan sekolah/kelas/anak), validasi unggahan file, dan pencatatan `audit_logs`.
4. **Testing:**
   - PHPUnit (happy path, validasi 422, 401, 403 IDOR, kasus batas).
   - Vitest + TypeScript check (`tsc --noEmit`).
   - Playwright E2E untuk alur kritis.
5. **Deploy & Dokumentasi:**
   - Jalankan migrasi & seeder idempoten, verifikasi `next build`, perbarui `docs/MODULE_STATUS.md` & `CHANGELOG.md`.
