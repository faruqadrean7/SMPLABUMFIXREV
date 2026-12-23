# Pemeriksaan redesign web admin dan portal

Pemeriksaan ini mencakup 66 berkas halaman admin dan 70 berkas halaman portal pada `apps/web/src/app`. Aplikasi Android tidak termasuk. Inventaris setiap halaman ada di [WEB-REDESIGN-136-PAGES.csv](WEB-REDESIGN-136-PAGES.csv).

## Metode dan batas pembacaan

- Setiap berkas `page.tsx` dibaca dan ditelusuri hingga dua tingkat impor lokal untuk menginventarisasi form, tabel, petunjuk state, aksesibilitas, izin, dan tata letak. Kolom `tidak` pada CSV berarti pola itu tidak ditemukan secara statis. Kolom tersebut bukan bukti fitur tersebut tidak ada.
- Ada tujuh berkas yang mengalihkan pengguna ke rute lain. Halaman menu tanpa data jarak jauh tidak memerlukan state loading, kosong, dan error data.
- Seluruh halaman admin diwarisi oleh layout admin. Halaman guru, siswa, dan orang tua memakai layout role masing-masing. Staf dan kepala sekolah diwarisi oleh layout portal bersama. Gaya baru terikat pada `school-ui`, sehingga halaman publik tidak terkena tema ini.
- Sebanyak 20 berkas TSX yang berubah dibandingkan dengan salinan sumber tepat sebelum redesign. Saat itu perbedaannya hanya impor CSS dan tambahan nama kelas. Setelah audit aksesibilitas, `student-dialog.tsx` juga memperoleh 13 nama kontrol untuk pembaca layar. Tidak ada perubahan pada handler, rute, izin, validasi, atau pemanggilan data dalam pekerjaan redesign. Perubahan backend dan formulir dari pekerjaan terdahulu masih ada di working tree dan bukan bagian dari kesimpulan ini.

## Pemeriksaan visual dan interaksi

| Area | Bukti | Hasil |
| --- | --- | --- |
| Dashboard siswa | [Sebelum](web-redesign-visual/dashboard-siswa-sebelum.png), [sesudah](web-redesign-visual/dashboard-siswa-sesudah.png) | Diperiksa pada lebar 390, 768, 1366, dan 1920 piksel. Tidak ada luapan horizontal pada fixture. |
| Form siswa | [Sebelum](web-redesign-visual/form-siswa-sebelum.png), [sesudah](web-redesign-visual/form-siswa-sesudah.png) | Empat lebar layar diperiksa. Pengisian dan submit data fiktif lulus pada 390 dan 1366 piksel. |
| Komponen admin dan tabel | [Desktop sebelum](web-redesign-visual/admin-sebelum-desktop.png), [desktop sesudah](web-redesign-visual/admin-sesudah-desktop.png), [mobile sebelum](web-redesign-visual/admin-sebelum-mobile.png), [mobile sesudah](web-redesign-visual/admin-sesudah-mobile.png) | Fixture memakai komponen `KpiCard` dan `DataTable` asli. Tidak ada luapan horizontal pada 390 dan 1366 piksel. |
| Form wali | Uji browser lokal dengan data fiktif | Pengisian dan submit lulus pada 390 dan 1366 piksel. |

Seluruh perbandingan gambar memakai fixture lokal dengan data fiktif. Gambar admin menggabungkan komponen produksi dalam fixture dan bukan tangkapan layar sesi admin penuh. Data produksi tidak digunakan.

## State dan aksesibilitas

`school-ui.css` kini menyatukan tampilan field, tabel, pesan error, loading skeleton, kontrol disabled, dan fokus keyboard. Preferensi gerak berkurang dihormati. Dari inventaris statis, 131 halaman atau impor terdekatnya memiliki petunjuk loading, 125 petunjuk kosong, 126 petunjuk error, dan 129 petunjuk disabled. Beberapa sisanya adalah rute pengalihan atau halaman menu. Angka ini bukan bukti bahwa semua cabang state bekerja saat runtime.

Kontrol akses tetap menggunakan layout dan kode terdahulu. Perbandingan sumber tidak menunjukkan perubahan handler atau izin oleh redesign. Uji akses per role untuk seluruh rute memerlukan sesi pengguna dan backend yang aktif. Audit axe untuk fixture admin, dashboard siswa, dan form siswa tidak menemukan pelanggaran WCAG 2 A/AA dan WCAG 2.1 A/AA pada ukuran yang diperiksa setelah perbaikan kontras dan nama kontrol. Audit aksesibilitas pada seluruh rute belum dilakukan.

## Pengujian akhir

- `npm run typecheck` lulus.
- `npm run lint` lulus dengan peringatan yang sudah ada.
- `npm test` lulus, 166 berkas uji dan 1.197 tes.
- `npm run build` lulus dengan konfigurasi gateway admin sementara untuk build lokal.
- Pratinjau browser lulus tanpa luapan horizontal pada lebar yang tercatat di tabel.
- Uji axe pada fixture admin di 390 dan 1366 piksel serta dashboard dan form siswa di 390, 768, 1366, dan 1920 piksel tidak menemukan pelanggaran pada aturan WCAG yang dijalankan.

## Status penerimaan

- Inventaris seluruh 136 berkas halaman selesai secara statis.
- Gaya bersama dan contoh visual sebelum serta sesudah tersedia.
- Verifikasi visual serta interaksi masih berbasis layar dan komponen perwakilan. Pemeriksaan runtime setiap rute, setiap state, aksesibilitas lengkap, dan izin lintas role belum terbukti oleh hasil ini. Jangan menyatakan gerbang tersebut lulus hanya dari inventaris statis.
