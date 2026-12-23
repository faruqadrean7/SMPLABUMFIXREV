# SIS-DASH-01 — Penerapan desain mobile portal siswa

## Ruang lingkup

Desain diterapkan ke portal Next.js `/portal/siswa/*`, sesuai pilihan pengguna. Android native tidak diubah. Panduan yang digunakan: skill resmi `frontend-design` dari `anthropics/skills`, referensi gambar pengguna, dan token pada `DESIGN_HANDOFF_MOBILE_SISTLABUM.md`.

Fokusnya tampilan dan navigasi. Layanan, aturan bisnis, permission, penyimpanan sesi, database, dan kontrak API tetap memakai implementasi yang ada.

## Arah visual

| Token | Nilai / penggunaan |
|---|---|
| Primer | `#4F46E5`, tindakan utama dan tab aktif |
| Teks | `#0F172A`, judul dan isi |
| Sekunder | `#475569`, keterangan |
| Latar | `#F8FAFC`, halaman |
| Permukaan | `#FFFFFF`, daftar dan formulir |
| Materi | `#F0FDFA` dengan teks `#115E59` |
| Tipografi | Campus Jakarta yang sudah tersedia di proyek |
| Bentuk | Kartu 16 px; tombol/input 12 px; label 8 px |
| Interaksi | Kontrol sentuh minimal 44 px; input terbaca 16 px; fokus keyboard jelas |

Hierarki mobile: header merek dan notifikasi → judul halaman → tugas utama → konten → navigasi bawah. Indigo menjadi fokus ringkasan tugas; jadwal memakai daftar waktu dan materi memakai permukaan teal yang lebih tenang. Halaman panjang memakai scroll biasa; filter yang panjang bisa digeser horizontal. Animasi dekoratif dimatikan pada mobile dan reduced motion dihormati.

## Cakupan menu

Seluruh halaman siswa mendapatkan stylesheet mobile yang dibatasi ke `.student-app`, sehingga tampilan portal lain tidak ikut berubah.

| Kelompok | Layar / menu |
|---|---|
| Utama | Beranda, Menu, Belajar, daftar tugas, detail/pengumpulan tugas, modul ajar, nilai/rapor |
| Agenda | Jadwal, kalender pendidikan, pengumuman |
| Komunikasi | Diskusi/pesan, notifikasi |
| Layanan | Kehadiran, perizinan, poin, ekstrakurikuler, konseling, perpustakaan |
| Pengembangan | Gamifikasi, planner, catatan, kelas virtual |
| Akun | Profil/sesi, dokumen/kartu pelajar, status administrasi, pindah peran, keluar |
| Program khusus | P5, Tahfidz, ICP/Cambridge, Inklusi/PPI; menu mengikuti profil siswa |
| Bantuan | Lapor Aman dan pelacakan laporan memakai komponen layanan yang sudah ada |
| CBT | Halaman informasi mobile; tombol membuka workspace browser yang sudah ada di tab baru |

Layar detail mata pelajaran yang sudah ada juga mewarisi tema mobile. Galeri tidak mencakup setiap detail berparameter, setiap dialog, atau setiap variasi data program khusus.

Lima tab bawah: **Beranda, Belajar, Tugas, Nilai, Menu**. Semua layanan tersedia pada halaman Menu dengan pencarian. Perpindahan dari daftar tugas ke detail memiliki tombol kembali dan pengelolaan fokus. Tautan notifikasi/pengaduan dapat dibuka dalam shell siswa melalui rute presentasi baru, tanpa mengganti layanan API.

## Kriteria penerimaan desain

- AC1: lima tab sesuai referensi, termasuk status aktif dan safe area perangkat.
- AC2: seluruh tujuan menu tetap tersedia, dengan rute program khusus mengikuti data siswa.
- AC3: ringkasan mobile memakai data API; loading/error tugas tidak ditampilkan sebagai kondisi semua tugas selesai.
- AC4: daftar/detail tugas dapat dinavigasi melalui layar sentuh dan tombol kembali.
- AC5: CBT mobile menampilkan informasi dan akses workspace browser, tanpa form token pada layar informasinya.
- AC6: tidak ada luapan horizontal pada dokumen untuk layar yang diverifikasi di 375 dan 390 px.

## Bukti verifikasi

- Uji komponen dan regresi portal: 12 berkas, 48 kasus (10 kasus baru mencakup menu empat program, pencarian, navigasi aktif, keluar, kegagalan data, tenggat, dan informasi CBT).
- Typecheck dan lint dijalankan; lint memiliki peringatan lama, tanpa error.
- Build produksi dijalankan pada salinan sumber di `/private/tmp/sistlabum-student-mobile-build` menggunakan dependency yang sama dan konfigurasi lokal non-rahasia. File `.env` tidak disalin. Keluaran build tidak menimpa server pengembangan pengguna.
- Galeri: 32 layar/variasi dengan data contoh. Pemeriksaan visual: 64 kombinasi rute/viewport ponsel dan beranda pada 768, 1024, 1440 px; total 67 hasil pada `audit/student-mobile-design/review.json`.
- Interaksi browser: buka detail tugas → kembali; navigasi bawah → Menu; pencarian Menu → perpustakaan.
- `git diff --check` dijalankan pada file yang diubah.

## Artefak

- `../design/portal-siswa-konsep/galeri.html`: galeri yang dapat dibuka lokal.
- `../design/portal-siswa-konsep/semua-menu-mobile.png`: papan seluruh layar.
- `../design/portal-siswa-konsep/penerapan-mobile-preview.png`: pratinjau empat layar utama.
- `audit/student-mobile-design/`: screenshot dan catatan hasil browser.

## Batas verifikasi

Pengujian visual memakai respons API mock dan data fiktif. Ini bukan bukti transaksi backend, penerbitan rapor, pengiriman pengaduan, pengumpulan berkas, atau keberhasilan ujian pada server nyata. State loading/kosong/error halaman yang sudah ada dipertahankan. Tidak ada klaim audit aksesibilitas menyeluruh terhadap komponen lama. Layar terkait keuangan tetap mengikuti batasan dan keputusan produk yang sudah ada.

Pada pemeriksaan awal, server pemeriksaan berbagi `.next` dengan server pengembangan yang sudah berjalan dan menimbulkan 404 sementara. Pemeriksaan final halaman terdampak memakai keluaran terpisah di `/private/tmp/sistlabum-student-mobile-next`.
