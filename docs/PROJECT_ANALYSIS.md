# Analisis Proyek — SIM Sekolah SMP LAB Malang (SISTLABUM)

> **Status Dokumen:** Phase 0 — Project Discovery & Gap Analysis  
> **Tanggal:** 05 Desember 2026  
> **Basis Analisis:** Kondisi aktual repository `/Users/macbookprom12020/SISTLABUM` (branch `develop`)

---

## 1. Ringkasan Kondisi Repository Saat Ini

Proyek **SISTLABUM** bukan repository kosong — sudah terdapat fondasi sistem portal sekolah terpadu (monorepo) yang sangat kaya:

| Komponen | Lokasi | Stack & Versi Aktual | Skala Saat Ini |
|---|---|---|---|
| **Backend API** | `apps/api/` | PHP `^8.3`, Laravel Framework `^13.17`, Sanctum `^4.0`, PostgreSQL, Redis (`predis`), DomPDF `^3.1`, PHPWord `^1.4`, PHP QRCode `^6.0` | **82** migrations, **84** controllers (`Api/V1`), **97** services |
| **Web & Admin** | `apps/web/` | Next.js `14.2.15` (App Router), React `18.3.1`, TypeScript `5.6.3`, Tailwind CSS `3.4.14`, React Query `5.59.16`, React Hook Form + Zod, Axios | **142** halaman (`page.tsx`), kerangka sidebar **15 modul** |
| **Testing** | `apps/api/tests/`, `apps/web/src/test/`, `apps/web/e2e/` | PHPUnit `^12.5.12`, Vitest `2.1.3`, Playwright `1.64.1` | Suite fitur, RBAC, keamanan, dan E2E tersedia |
| **Mobile** | `apps/mobile/` | Android Kotlin (tersedia di monorepo) | Pendamping portal |

---

## 2. Pemetaan 15 Modul Ekosistem Terhadap Sistem Eksisting

> **Aturan Mutlak:** Modul **10. PPDB (SPMB 4 Tahap)** dan **Buku Induk** (Siswa, Pegawai, Rekonsiliasi Dapodik) yang sudah berjalan **tidak diubah/dirusak** — seluruh pengembangan baru berintegrasi dengan keduanya.

| No | Modul | Kondisi Saat Ini di Repo | Status | Celah / Pekerjaan Lanjutan |
|---|---|---|---|---|
| **01** | **Tata Usaha (TU)** | Buku Induk Siswa, Buku Induk Pegawai, & Rekonsiliasi Dapodik sudah ada. Submodul persuratan, disposisi, legalisir, arsip digital, surat keterangan, agenda, formulir baru berupa kerangka UI (`/admin/modul/tata-usaha/*`). | `In Progress` | Bangun DB + API + UI penuh untuk Surat Masuk/Keluar, Disposisi Kepsek, Arsip Digital, Legalisir, Surat Keterangan, Agenda, & Template Dokumen. |
| **02** | **Kepegawaian (HRM)** | Data Guru (`/admin/master/teachers`), Data Pegawai (`/admin/master/employees`), Cuti/Izin, & Jadwal Mengajar sudah ada. Submodul kontrak, SK, beban kerja, PKG, sertifikasi, penggajian, pensiun masih kerangka UI. | `In Progress` | Lengkapi tabel & API HRM (Kontrak, SK, Beban Kerja JTM, Penilaian Kinerja, Sertifikasi, Pensiun) + integrasi ke Akademik, Absensi, & Keuangan. |
| **03** | **Kesiswaan** | Biodata Siswa (`/admin/master/students`), Orang Tua/Wali (`/admin/master/guardians`), Poin Disiplin & Lomba sudah ada. Mutasi, Kenaikan Kelas massal, Kelulusan, Beasiswa, OSIS, Kartu Pelajar, Alumni masih kerangka UI. | `In Progress` | Bangun proses bisnis Mutasi Masuk/Keluar, Kenaikan Kelas (menjaga histori rombel), Kelulusan, Beasiswa, Kartu Pelajar QR, & Alumni. |
| **04** | **Akademik & Kurikulum** | Tahun Ajaran, Kelas/Rombel, Mapel, Jadwal, Jurnal Guru, Nilai, E-Rapor, Progress Report sudah ada. Manajemen Kurikulum, CP/TP, Kalender Akademik, Kenaikan/Kelulusan Akademik masih kerangka UI. | `In Progress` | Lengkapi Manajemen Kurikulum (bobot penilaian dinamis), CP/TP, Modul Ajar, Kalender Akademik, & sinkronisasi dengan CBT & Kesiswaan. |
| **05** | **Keuangan** | Jenis Biaya, Tagihan, Verifikasi Pembayaran, Tunggakan, Laporan Keuangan, Rekening/VA sudah ada. Kas Masuk/Keluar, Anggaran, RAPBS/RKAS, Penggajian, Honorarium, Rekonsiliasi masih kerangka UI. | `In Progress` | Bangun Buku Kas Masuk/Keluar, Anggaran & RAPBS/RKAS, Penggajian (integrasi HRM), Honorarium, & Rekonsiliasi transaksi dengan audit trail immutable. |
| **06** | **Absensi** | Presensi KBM Harian, Presensi Guru/Staf, & Izin KBM sudah ada. QR Code scan, Fingerprint sync, Absensi Kegiatan, Keterlambatan, Rekap & Notifikasi Ortu masih kerangka UI. | `In Progress` | Implementasikan generator/scanner QR Absensi, modul Keterlambatan, Absensi Kegiatan, Rekap Harian/Bulanan, & Notifikasi ketidakhadiran ke Ortu. |
| **07** | **Sarana & Prasarana** | Fasilitas & Booking (`/admin/facilities`), Aset QR (`/admin/assets`), & Tiket Kerusakan (`/admin/tickets`) sudah ada. Peminjaman/Pengembalian, Mutasi Aset, Pengadaan, Penyusutan & Penghapusan masih kerangka UI. | `In Progress` | Lengkapi siklus hidup aset (Pengadaan → Inventaris → Peminjaman → Perawatan → Mutasi → Penyusutan & Penghapusan) + integrasi ke Keuangan & TU. |
| **08** | **Perpustakaan** | Katalog & Inventaris Buku (`/admin/library`) sudah ada. Kategori DDC, Anggota, Sirkulasi Peminjaman/Pengembalian, Denda, E-Book, Laporan Literasi masih kerangka UI. | `In Progress` | Bangun sirkulasi penuh (Pinjam, Kembali, Perpanjang, Hitung Denda otomatis), sinkron keanggotaan dari Kesiswaan, & pembaca E-Book. |
| **09** | **Bimbingan Konseling (BK)** | Kasus & Catatan BK + Early Warning sudah ada (`/admin/counseling`). Konseling Individu/Kelompok terstruktur, Tindak Lanjut, & Komunikasi Ortu terenkripsi perlu dilengkapi. | `In Progress` | Pastikan enkripsi at-rest & audit baca ketat pada seluruh catatan konseling, layanan individu/kelompok, & log komunikasi orang tua. |
| **10** | **PPDB (SPMB)** | Alur 4 tahap resmi SMP LAB Malang + pembayaran + seleksi + daftar ulang + aktivasi akun siswa/ortu sudah berjalan. | `Completed` | **Dipertahankan.** Hanya pastikan integrasi mulus ke Kesiswaan (Buku Induk & Rombel) & Keuangan. |
| **11** | **Humas** | Buku Tamu & Pengaduan (`/admin/public-relations`) + CMS Portal Sekolah (`/admin/cms`) sudah ada. Medsos planner, Dokumentasi kegiatan, Broadcast Ortu, & Mitra/MoU masih kerangka UI. | `In Progress` | Tambahkan manajemen Mitra/MoU, Dokumentasi Kegiatan, & integrasi Broadcast ke Notification Center. |
| **12** | **UKS & Kesehatan** | Baru memiliki halaman kerangka `/admin/uks` dan 6 submodul placeholder. Belum ada tabel/API khusus UKS. | `Not Started` | Bangun skema DB kesehatan siswa (dengan akses terbatas/rahasia), Kunjungan UKS, Pertolongan Pertama, Stok Obat, Pemeriksaan Berkala, & Rujukan. |
| **13** | **Ekstrakurikuler** | Halaman `/admin/student-affairs/extracurriculars` sudah ada. Pendaftaran anggota, Jadwal latihan, Presensi ekskul, Penilaian rapor ekskul, & Sertifikat perlu dilengkapi. | `In Progress` | Bangun manajemen Pembina, Anggota, Jadwal, Presensi latihan, Nilai Ekskul, Prestasi, & Generator Sertifikat PDF. |
| **14** | **Digital Learning (LMS & CBT)** | Bank Soal, Paket & Jadwal Ujian, Live Monitor CBT, Bahan Ajar, & Tugas Siswa sudah ada. Diskusi kelas, Kuis LMS, Video Pembelajaran, & Analisis Hasil Ujian perlu disempurnakan. | `In Progress` | Lengkapi fitur LMS (diskusi, video, kuis, rekap belajar) dan pastikan keamanan ujian CBT (token, randomisasi, timer, auto-submit, analisis butir soal). |
| **15** | **Pelaporan & Manajemen** | Pusat Laporan (`/admin/reports`), Dashboard Eksekutif (`/admin/executive`), & Persetujuan sudah ada. Rekap lintas 15 modul + Ekspor PDF/Excel terpadu perlu dilengkapi. | `In Progress` | Hubungkan agregasi data nyata dari seluruh 15 modul ke Dashboard Kepala Sekolah & layanan ekspor PDF/Excel. |

---

## 3. Identifikasi Risiko Teknis & Bisnis

1. **Risiko Regresi Modul Eksisting (PPDB & Buku Induk):** Perubahan skema tabel `students`, `guardians`, `teachers`, `employees`, atau `applicants` dapat memengaruhi fitur yang sudah lulus uji. **Mitigasi:** Migrasi selalu bersifat *additive* (menambah kolom nullable atau tabel relasi baru) dan diuji dengan regresi PHPUnit sebelum merge.
2. **Keamanan Data Sensitif (BK, Kesehatan UKS, Keuangan, PII Siswa):** Kebocoran data konseling atau rekam kesehatan siswa berisiko tinggi (IDOR / privilege escalation). **Mitigasi:** Enkripsi kolom sensitif, guard permission per endpoint (`deny-by-default`), audit log baca/tulis, serta isolasi cakupan kelas/anak.
3. **Konsistensi Riwayat Akademik Lintas Tahun Ajaran:** Jika kenaikan kelas hanya menimpa kolom `class_id` di `students`, histori kelas lama hilang. **Mitigasi:** Gunakan tabel pivot `class_students` / `enrollments` berindeks `academic_year_id` dan `semester_id`.
4. **Ketidaksinkronan Kontrak API Frontend–Backend:** Menulis endpoint baru tanpa tipe TypeScript yang sinkron. **Mitigasi:** Seluruh endpoint baru wajib melalui `apiClient` (`apps/web/src/lib/api/api-client.ts`) dengan tipe DTO eksplisit.

---

## 4. Pertanyaan Keputusan Pemilik Sekolah (Sebelum Fase Implementasi Modul Terkait)

Sebelum masuk ke pengerjaan detail modul bisnis terkait, keputusan berikut perlu dikonfirmasi:
1. **Tata Usaha (Modul 01):** Format penomoran surat masuk/keluar resmi SMP LAB Malang (mis. `001/SMP-LAB/TU/XII/2026`).
2. **Keuangan (Modul 05):** Struktur komponen gaji/tunjangan & format resmi RAPBS/RKAS sekolah.
3. **Akademik (Modul 04):** Bobot komponen nilai (Harian/Formatif, Sumatif, PTS, PAS) sesuai kebijakan kurikulum aktif SMP LAB Malang.
4. **Absensi (Modul 06):** Merek/protokol mesin fingerprint yang digunakan (jika akan diintegrasikan langsung) atau cukup impor log CSV/API bridge.
5. **Keputusan Prioritas:** Urutan modul yang ingin dikerjakan terlebih dahulu setelah Fase Fondasi & Master Data disetujui (rekomendasi: **01 TU → 02 Kepegawaian → 03 Kesiswaan → 04 Akademik → 05 Keuangan → 06 Absensi → 07 Sarpras**, dst.).
