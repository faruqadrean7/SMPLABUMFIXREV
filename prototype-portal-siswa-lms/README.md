# Prototipe HTML/CSS/JS — Portal Siswa & LMS Terpadu (SMP Lab Malang)

Folder ini berisi prototipe UI interaktif mandiri (**tanpa build step / tanpa framework eksternal**) yang menggabungkan seluruh rancangan dari **Dokumen 24 Halaman Portal Siswa – LMS** serta menutup seluruh **celah integrasi terhadap sistem SISTLABUM** yang sudah ada.

## Cara Menjalankan
1. Buka langsung [index.html](file:///Users/macbookprom12020/SISTLABUM/prototype-portal-siswa-lms/index.html) di browser modern (Chrome/Safari/Edge), **atau**
2. Jalankan server statis sederhana dari root repo:
   ```bash
   python3 -m http.server 8090 --directory prototype-portal-siswa-lms
   ```
   lalu buka `http://localhost:8090`.

## Struktur File
- `index.html` — Kerangka portal responsif (sidebar desktop, drawer & bottom navigation mobile, bilah atas dengan pencari global & pengalih program khusus, mode kiosk CBT, modal & toast).
- `styles.css` — Desain UI berbasis token tema Portal Siswa SISTLABUM (`--siswa-sky`, `--siswa-indigo`, `--siswa-mint`, `--siswa-sun`, `--siswa-coral`, `--siswa-grape`), kartu membulat, kontras WCAG AA, target sentuh ramah HP.
- `data.js` — Data fiktif ilustratif untuk siswa SMP Lab Malang (`Ahmad Rasyid · Kelas VIII-A`), 6 mata pelajaran, tugas, ujian CBT, jadwal/kalender, nilai, forum/pesan, kehadiran, perpustakaan, dokumen, program khusus, gamifikasi, planner, dan catatan.
- `app.js` — Logika interaktif seluruh modul, simulasi pengumpulan tugas berversi & snapshot, simulator CBT 8 tipe soal, dan navigasi antar-menu.

## Peta Cakupan Fitur
1. **Seluruh Bab Dokumen 24 Halaman:**
   - **Dashboard Utama:** Sapaan + maskot **Labi**, progres target mingguan, 6 kartu ringkasan aktivitas, jadwal hari ini, tugas segera dikerjakan (5 warna status), grafik perkembangan pribadi, pengumuman terbaru.
   - **Pembelajaran Saya:** Kartu mata pelajaran + halaman detail **7 tab** (`Beranda`, `Materi`, `Tugas`, `Kuis`, `Ujian`, `Diskusi`, `Nilai`), materi bertipe PDF/Video/Interaktif HTML/Presentasi, kunci jadwal publikasi, tandai selesai, & simulasi garis bilangan interaktif.
   - **Tugas Saya:** Layout *master-detail*, 6 filter status, 6 metode pengumpulan (`Upload File`, `Jawaban Teks`, `Link URL`, `Foto Pekerjaan`, `Pilihan Ganda`, `Proyek Multi-file`), simpan draf, rubrik, feedback guru, serta **snapshot bukti pengumpulan permanen**.
   - **Ujian & Kuis (CBT):** Halaman pra-ujian & token (`LAB8A2`), mode kiosk bebas distraksi, timer hitung mundur, peta nomor soal 4 warna, ragu-ragu, lapor masalah soal, **8 tipe soal** (`PG`, `PG Kompleks`, `Benar/Salah`, `Isian`, `Menjodohkan`, `Soal Gambar`, `Esai`, `Upload`), serta halaman hasil & pembahasan.
   - **Jadwal & Kalender:** Tampilan Harian, Mingguan, Bulanan (read-only dari Modul Akademik) dengan overlay tugas, ujian, praktik, ekskul, kegiatan sekolah, & libur.
   - **Nilai & Progres:** 100% privat tanpa leaderboard yang mempermalukan siswa; menampilkan bobot, status publikasi guru, tren bulanan, dan rekomendasi belajar positif.
   - **Diskusi & Pesan:** Forum diskusi mapel (jawaban resmi guru, pin/lock, lapor konten) & pesan pribadi terbatas ke guru/wali kelas/BK dengan banner audit moderasi.
   - **Pengumuman, Kehadiran (heatmap ramah HP + ajukan izin/koreksi), Perpustakaan Digital & E-Book, Dokumen Saya (Kartu Pelajar Digital & Rapor QR + pembatasan dokumen sensitif), Profil & Riwayat Sesi (tanpa 2FA sesuai `AGENTS.md`).**
   - **Fitur Tambahan (Bab 14):** Gamifikasi personal (badge, streak, target mingguan), Personal Learning Planner, Catatan Belajar per mapel/bab, dan Kelas Virtual (tautan eksternal & rekaman).
2. **Integrasi Celah dengan SISTLABUM Eksisting:**
   - Pengalih **Program Khusus** dinamis di top bar (`Reguler · P5`, `Tahfidz`, `ICP · Cambridge`, `Inklusi · PPI`).
   - Modul **Kesiswaan (Poin & Ekskul)**, **Bimbingan Konseling (BK Privat)**, **Lapor Aman / Anti-Bullying**, dan **Status Administrasi / Keuangan (Pending Decision)**.
