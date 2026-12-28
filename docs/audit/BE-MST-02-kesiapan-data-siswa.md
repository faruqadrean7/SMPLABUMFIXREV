# Kesiapan input data siswa

**Keputusan sementara — gunakan data fiktif untuk UAT.** Pemeriksaan lokal tidak memastikan keamanan instalasi yang akan dipakai sekolah.

## Alur operator sekolah

1. Pastikan sekolah pada akun operator benar. Periksa tahun ajaran aktif, tingkat, wali kelas, kapasitas dan rombel sebelum impor. Akun non-superadmin tanpa sekolah ditolak pada jalur master dan BK yang diperketat.
2. Masukkan satu siswa fiktif dari menu master siswa. Gunakan NIS, NISN, NIK, nama, jenis kelamin, tempat dan tanggal lahir, serta tanggal masuk. Periksa tanggal masuk setelah tanggal lahir. Saat menyunting, kosongkan NIK dan nomor KK jika tidak berubah.
3. Untuk impor, unduh templat CSV. Simpan kolom identitas sebagai teks agar nol di depan tidak hilang. Gunakan tanggal YYYY-MM-DD atau DD-MM-YYYY. Header Indonesia, ekspor Master_Siswa, dan ekspor Dapodik didukung. Untuk Master_Siswa, tanggal lahir dibentuk dari kolom hari, bulan, dan tahun bila tersedia.
4. Periksa laporan per baris. Mode pembaruan mempertahankan nilai kosong sebagai kosong, tidak membuat NISN, NIK, atau tanggal fiktif, dan hanya mencocokkan identitas yang benar-benar tersedia. Penempatan memakai tahun ajaran aktif. Jika tanggal masuk tidak tersedia, tanggal penempatan kelas memakai awal tahun ajaran dan tanggal masuk siswa tetap kosong. Nama kelas baru dapat membuat rombel baru, jadi periksa ejaan terlebih dahulu. Pindah kelas dilakukan melalui menu khusus.
5. Setiap baris Master_Siswa dan Dapodik disimpan sebagai snapshot terenkripsi dengan seluruh posisi kolom, termasuk kolom yang belum aman dipetakan. Snapshot dipakai untuk audit, pemetaan ulang, dan pemeriksaan schema drift tanpa menghilangkan data sumber.
6. Periksa hubungan siswa dan wali. Nama saja tidak cukup untuk menggabungkan wali dua anak. Verifikasi kontak dan wali utama dengan sumber resmi sekolah sebelum mengaktifkan akun. Tes saudara kandung dan dua wali dengan nama sama.
7. Aktifkan akun setelah data diperiksa. Pembuatan massal mencakup semua siswa aktif dalam kelas terpilih atau seluruh sekolah bila kelas tidak dipilih, beserta wali terkait. Filter pencarian lain tidak membatasi proses. Bagikan sandi awal hanya kepada pemilik akun melalui kanal yang disetujui sekolah. Jangan simpan tangkapan layar atau ekspor sandi.
8. Coba masuk dengan akun uji. Admin dan portal web menampilkan layar penggantian sandi sementara, lalu pengguna masuk ulang. Pastikan akun lama tidak lagi dapat memakai sesi yang dicabut setelah penyetelan ulang.
9. Cocokkan data pada buku induk, daftar kelas, portal anak dan portal wali. Pastikan tidak ada siswa lain yang terlihat. Gunakan menu perubahan status untuk kelulusan atau perpindahan dan periksa riwayatnya.

## Perubahan bagi pengelola aplikasi

- Endpoint akun individual siswa, wali, dan guru memerlukan kata sandi 8–128 karakter. Pengiriman tanpa kata sandi ditolak. Pembuatan massal menghasilkan sandi acak berbeda dan tidak menyetel ulang akun lama.
- Instalasi baru memerlukan sandi superadmin awal melalui prompt tersembunyi atau variabel proses INITIAL_ADMIN_PASSWORD. Jangan simpan nilainya dalam repositori. Seeder tidak merotasi akun yang sudah ada.
- Form siswa memakai kolom database yang sudah tersedia untuk opsi alamat domisili sama dengan alamat KTP. Perubahan alamat KTP ikut memperbarui domisili selama opsi aktif.
- Tidak ada migrasi atau pembaruan otomatis atas data lama. Redaksi audit baru tidak mengubah riwayat lama. Periksa kebijakan akses dan retensi sebelum menangani arsip lama.

## Pemeriksaan sebelum data nyata

- [ ] Jalankan [pemeriksaan agregat PostgreSQL](BE-MST-02-preflight.sql) pada salinan staging yang disetujui. Tinjau semua jumlah di atas nol. Skrip tidak menampilkan identitas, memperbaiki baris, atau memvalidasi isi NIK terenkripsi.
- [ ] Konfirmasi semua akun aktif yang mengelola data terhubung ke sekolah yang tepat. Periksa juga data lama dengan sekolah kosong dan pengguna multi-role.
- [ ] Verifikasi akun demo tidak aktif di lingkungan nyata. Rotasi kredensial lama yang pernah dibagikan. Pastikan akses produksi dan rahasia dikelola terpisah.
- [ ] Verifikasi kewajiban ganti sandi pada API secara independen dari UI sebelum mengizinkan data nyata. Layar web saja tidak menjamin pembatasan semua klien.
- [ ] Uji alur dengan dua sekolah, dua kelas, dua wali dan akun siswa fiktif melalui browser terhubung ke API staging. Periksa juga dokumen pribadi, ekspor, rujukan BK, perubahan wali, dan pencabutan akses.
- [ ] Uji pemulihan cadangan database beserta berkas dan kunci enkripsi pada lingkungan terpisah. Periksa penyimpanan privat, notifikasi, serta akses audit.
- [ ] Ukur waktu pencarian, impor, ekspor dan pembuatan akun dengan volume fiktif setara sekolah. Impor dan pembuatan akun masih sinkron. Tentukan batas operasional melalui hasil pengukuran.
- [ ] Konfirmasi alur dan kewenangan dengan operator sekolah, penanggung jawab BK dan pengelola sistem. Periksa CI serta persetujuan rilis.
