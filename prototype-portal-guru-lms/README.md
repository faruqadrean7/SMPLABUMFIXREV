# Prototipe HTML/CSS/JS — Portal Guru & LMS Terpadu (SMP Lab Malang)

Folder ini berisi prototipe UI interaktif mandiri (**tanpa build step / tanpa framework eksternal**) yang menggabungkan seluruh rancangan dari **Dokumen 13 Halaman Portal Guru – LMS**, melengkapi bab navigasi yang belum terlampir (Data Siswa, Ledger Nilai, Komunikasi, Pengumuman, Kehadiran, Profil), serta menutup seluruh **celah integrasi dengan modul SISTLABUM eksisting dan PRD `12_BUGFIX_PORTAL_GURU.md`**.

## Cara Menjalankan
1. Buka langsung [index.html](file:///Users/macbookprom12020/SISTLABUM/prototype-portal-guru-lms/index.html) di browser modern, **atau**
2. Jalankan server statis lokal dari root repo:
   ```bash
   python3 -m http.server 8091 --directory prototype-portal-guru-lms
   ```
   lalu buka `http://localhost:8091`.

## Struktur File
- `index.html` — Shell responsif Teacher Workspace (sidebar navy eksekutif, topbar dengan pencari cepat & pengalih multi-peran `Guru Mapel / Wali Kelas / Guru BK`, drawer & bottom navigation mobile, modal, toast).
- `styles.css` — Tema `.portal-guru` (*executive navy* `#0f172a` + `#1e3a8a`), kontrol form kontras tinggi (`color-scheme: light` per `FIX-GURU-02`), tabel ledger, tombol presensi, dan layout responsif.
- `data.js` — Data fiktif ilustratif guru SMP Lab Malang (`Ibu Rina Wulandari, S.Pd.`) untuk 3 kelas ampuan (`VIII-A`, `VIII-B`, `VII-C`), jurnal/presensi, tugas berskor dinamis, bank soal, CBT monitoring, perizinan, poin/BK, dan sarpras.
- `app.js` — Logika interaktif seluruh modul Portal Guru.

## Peta Fitur & Perbaikan Bug yang Diintegrasikan
1. **Seluruh Bab Dokumen 13 Halaman + Penyesuaian Mockup:**
   - **Dashboard Guru:** 7 widget ringkasan, 3 tombol aksi cepat, jadwal mengajar hari ini, **Pekerjaan yang Harus Diselesaikan**, deteksi dini siswa berisiko (tautan ke rujukan BK), dan aktivitas terbaru (tanpa AI pajangan & tanpa menu `Fees`).
   - **Jadwal Mengajar:** Tampilan Harian & Mingguan **read-only** sesuai aturan dokumen Hal. 5 (tanpa drag-and-drop ubah jadwal langsung) + modal *Ajukan Perubahan Jadwal*.
   - **Kelas Saya (Detail 8 Tab) & Mata Pelajaran:** Daftar kelas yang ditugaskan saja (anti-IDOR), CP/TP, rencana pembelajaran.
   - **Materi Pembelajaran:** Form authoring multi-konten (8 tipe konten, Draft/Published, jadwal terbit) + **Statistik Akses & Ketuntasan** siswa.
   - **Tugas & Penilaian:** Individual grading dengan **Rubrik klik-skor**, **Penilaian Massal (Bulk Table)**, dan **Riwayat Perubahan Nilai (Audit)**. Memperbaiki `FIX-GURU-03` (validasi nilai dinamis `0..max_score`, misal tugas maks 50) dan `FIX-GURU-04` (tugas 0 submission berstatus *Belum Ada Pengumpulan*, deadline default masa depan).
   - **Bank Soal & Ujian CBT:** 8 tipe soal termasuk Stimulus, LOTS/MOTS/HOTS, kepemilikan *Pribadi vs Berbagi Sekolah*, proteksi anti-duplikat & input opsi/kunci (`FIX-GURU-05/06`), **Monitoring Live dari backend**, koreksi esai, dan **Analisis Kualitas Butir Soal**.
2. **Integrasi SISTLABUM & `FIX-GURU-01..12`:**
   - **Jurnal & Presensi Kelas Terpadu (`FIX-GURU-01`, `FIX-GURU-02`):** Satu transaksi simpan jurnal + presensi siswa menghasilkan ringkasan nyata `H/S/I/A`.
   - **Wali Kelas, Perizinan, Poin, Rujukan BK & Program Khusus (`FIX-GURU-07` s.d. `FIX-GURU-10`):** Lihat berkas lampiran izin, keputusan Setujui/Tolak persisten, pencatatan poin siswa, rujukan BK privat, dan monitoring P5/Tahfidz/ICP/PPI.
   - **Komunikasi, Kepegawaian & Sarpras (`FIX-GURU-11`, `FIX-GURU-12`):** Forum Jawaban Resmi Guru, Pengumuman, Notifikasi, Presensi Kerja/Cuti/Slip Gaji, Booking Fasilitas valid & Tiket Sarpras, serta Profil & Sesi Guru **tanpa 2FA** (`AGENTS.md §6.11`).
