# SIS-DASH-01 — Revisi fondasi tema portal siswa

## Tujuan tahap ini

Menanggapi masukan bahwa desain awal monoton dan kurang berkarakter. Prioritas revisi adalah tema, ikon, dan penataan pada Beranda, Belajar, dan Menu. Ini bukan klaim bahwa semua detail dari 32 layar telah dirancang ulang.

## Referensi dan keputusan

- Gambar pengguna: header berwarna yang menjadi identitas, kartu jadwal yang menyambung ke header, dan hub ikon untuk layanan.
- [Google Classroom di Google Play](https://play.google.com/store/apps/details?id=com.google.android.apps.classroom): acuan pengelompokan pembelajaran, materi, dan tugas. Aset dan logo Google tidak disalin.
- [Peran warna Material Design](https://m3.material.io/styles/color/the-color-system/): warna untuk membedakan penekanan dan fungsi, dengan pasangan warna teks/latar yang diperiksa.
- Pencarian Mobbin terhalang persyaratan paket berbayar; tidak ada hasil Mobbin yang dijadikan referensi atau diklaim telah ditinjau.

## Sistem visual

| Peran | Latar | Teks / ikon | Rasio kontras |
|---|---|---|---|
| Utama | `#137A63` | `#FFFFFF` | 5,26:1 |
| Belajar | `#E5F2FF` | `#2266A6` | 5,25:1 |
| Tugas | `#FFF2CD` | `#93621B` | 4,70:1 |
| Jadwal | `#E1F3E8` | `#217452` | 4,94:1 |
| Kegiatan | `#FFEBE3` | `#AE5036` | 4,56:1 |
| Bantuan | `#FCE9EE` | `#A24363` | 5,12:1 |
| Nilai | `#EDEAFB` | `#65549E` | 5,36:1 |

Warna adalah usulan desain yang diterapkan atas permintaan pengguna untuk mengganti arah visual awal; bukan perubahan identitas resmi sekolah. Campus Jakarta tetap dipakai agar tipografi konsisten dengan proyek. Ikon berasal dari Lucide yang sudah tersedia, diberi latar dua warna; label selalu menyertai ikon.

## Penataan

```
Beranda                    Belajar                   Menu
Header hijau               Judul + pencarian         Judul + pencarian
Sapaan + ilustrasi         Sampul sains              Identitas digital
Tiket jadwal               Sampul matematika         Kelompok ikon belajar
Hub 4 × 2 ikon             Sampul bahasa             Kelompok layanan
Ringkasan tugas kuning     Progres + akses materi    Kelompok akun/bantuan
Jadwal dan kabar sekolah   Navigasi bawah            Navigasi bawah
```

- Area sambutan menjadi ciri utama Beranda. Ringkasan tugas dipadatkan menjadi strip; jadwal menjadi daftar ringan.
- Warna dan ilustrasi mapel berdasarkan identitas mata pelajaran, sehingga tidak berubah ketika daftar dicari atau diurutkan ulang.
- Hub menu memakai tiga kolom agar semua nama layanan tetap terbaca; Beranda memakai delapan pintasan yang paling relevan.
- Ilustrasi tas, buku, sains, angka, dan globe dibuat sebagai SVG asli dalam kode, tanpa dependency baru atau gambar anak nyata.

## File

- `apps/web/src/features/portal/student-visual-theme.tsx`: pemetaan warna dan ilustrasi.
- `apps/web/src/app/(portal)/portal/siswa/student-fresh-theme.css`: tema dan penataan mobile.
- `student-mobile-dashboard.tsx`, `student-mobile-menu.tsx`, serta halaman pembelajaran: penerapan utama.
- `design/portal-siswa-konsep/galeri.html`: galeri tema terbaru; `galeri-v1.html` menyimpan versi lama.
- `docs/audit/student-mobile-fresh/`: bukti visual dengan data contoh/API mock.

## Validasi dan batasan

Uji terkait, lint, typecheck, dan build terisolasi dijalankan untuk revisi ini. Pemeriksaan visual meliputi enam halaman pada 375/390 px dan Beranda pada 768/1024/1440 px. Rasio di tabel dihitung dari token, bukan klaim audit aksesibilitas menyeluruh. Layout program khusus, state data, kontrak API, dan otorisasi menggunakan implementasi yang sudah ada. Tidak ada perubahan DB atau dependency.
