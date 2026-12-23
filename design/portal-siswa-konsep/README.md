# Konsep Portal Siswa SISTLABUM

## Tema terbaru

`galeri.html` kini menampilkan arah tema hijau dengan ikon dua warna dan ilustrasi mapel, berfokus pada Beranda, Belajar, dan Menu sesuai masukan terbaru. Lihat `../../docs/SIS-DASH-01-TEMA-RUANG-BELAJAR.md`. Galeri 32 layar versi awal disimpan sebagai `galeri-v1.html`.

## Penerapan ke portal Next.js

Desain mobile telah diterapkan ke portal siswa. Lihat `galeri.html` untuk 32 layar/variasi, `semua-menu-mobile.png` untuk papan lengkap, dan `../../docs/SIS-DASH-01-MOBILE-DESIGN.md` untuk cakupan serta hasil verifikasi.

Bagian di bawah mendokumentasikan mockup gambar awal.

Status: mockup visual, bukan aplikasi interaktif atau implementasi produksi.

Artefak: `portal-siswa-mobile.png`.

## Dasar rancangan

- Referensi visual pengguna: login, beranda, tugas, navigasi bawah.
- `docs/DESIGN_HANDOFF_MOBILE_SISTLABUM.md`: warna indigo, lima tab, materi, pengumpulan tugas, kartu pelajar digital.
- `07_PRD_MOBILE.md`: konteks aktivitas siswa.
- `06_PRD_SYSTEM_ADMIN.md`: konteks dashboard dan LMS siswa.
- `09_SECURITY_PRIVACY.md`: seluruh identitas dan aktivitas di mockup adalah data contoh.

## Layar

1. Masuk: NIS/username, kata sandi, pemulihan akun.
2. Beranda: tenggat tugas, kartu pelajar, jadwal hari ini, materi baru.
3. Belajar: pencarian mata pelajaran, progres materi, akses materi PDF.
4. Detail tugas: instruksi, lampiran, pemilihan berkas, kumpulkan, simpan draf.

Navigasi: Beranda, Belajar, Tugas, Nilai, Menu. Layar Nilai dan Menu belum divisualisasikan.

## Pembuatan

Dibuat dengan tool bawaan imagegen, jenis `ui-mockup`, menggunakan gambar pengguna sebagai referensi. Ringkasan prompt: buat papan desain empat layar mobile SISTLABUM berbahasa Indonesia, warna indigo #4F46E5 dan latar #F8FAFC, hierarki judul yang jelas, ikon garis konsisten, navigasi bawah lima tab, data contoh Alya Pratama kelas 8A, serta alur masuk, beranda, belajar, dan unggah tugas PDF maksimal 5 MB.

## Validasi dan batasan

- Ditinjau secara visual: empat layar tersedia, teks Indonesia, navigasi dan warna konsisten, data contoh ditandai pada papan.
- Tidak ada perubahan kode aplikasi, DB, kontrak API, atau konfigurasi keamanan.
- Mockup raster tidak membuktikan aksesibilitas, responsivitas, validasi unggahan, autentikasi, atau keberhasilan pengumpulan tugas.
- Sebelum implementasi, selaraskan perbedaan ketentuan CBT antara PRD mobile dan dokumen handoff; mockup ini hanya menampilkan informasi akses browser seperti referensi pengguna.
- Berkas ini bukan file Figma yang dapat diedit.
