# QA-01 · Kesiapan operasional admin SMP

Pendamping [bukti ERP-18](./SISTLABUM-ERP-18-BUKTI.md). Seluruh kotak masih menunggu pemeriksaan pengguna pada revisi terbaru. Hasil tes revisi lama tidak berlaku otomatis.

## Persiapan dan kriteria penerimaan

Gunakan lingkungan uji dengan data fiktif, akun petugas per unit, satu akun baca saja, dan satu sekolah pembanding. Pastikan periode aktif, rombel, wali, guru dan ruang sudah diisi. Arahkan email, WA, dan pembayaran ke kanal uji. Siapkan cadangan dan verifikasi pemulihan sebelum menggunakan data sekolah. Pastikan migrasi ditinjau, ADMIN_LOGIN_PATH unik, HTTPS, penyimpanan privat, antrean dan penjadwal aktif. Instal dependensi dari lockfile terbaru untuk QR. Jangan menjalankan seeder akun umum pada data operasional.

Untuk setiap baris, simpan satu data yang valid, muat ulang, lalu cocokkan dengan akun penerimanya. Coba isian kosong, duplikat, klik ganda, batal, dan gangguan jaringan. Pastikan kesalahan terlihat, isian dapat diperbaiki, tidak muncul sukses palsu atau data ganda. Cek URL langsung dengan akun tanpa izin dan akun sekolah lain. Pastikan tindakan penting tercatat tanpa isi sensitif. Uji hapus hanya pada data uji yang memang boleh dihapus.

| Cek | Modul | Alur harian dan hasil yang harus terlihat |
|---|---|---|
| [ ] | 01 Tata Usaha | Catat surat masuk, disposisikan, proses permohonan, cetak surat, lalu ubah profil sekolah. Arsip lama harus konsisten. Cocokkan versi template aktif dengan cetakan. |
| [ ] | 02 Kepegawaian | Tambah pegawai, kontrak, penugasan dan cuti. Cocokkan beban kerja, jadwal, izin, dan slip dengan akun pegawai yang sesuai. |
| [ ] | 03 Kesiswaan | Tautkan wali, pindahkan rombel, cetak kartu, luluskan siswa kelas IX. Pastikan hanya satu alumni dan wali hanya melihat anak terkait. |
| [ ] | 04 Akademik | Buat jadwal dan jurnal, masukkan nilai, cetak rapor dan periksa versi template. Cocokkan nilai di portal setelah publikasi. Periksa bahwa versi terkunci tidak berubah. |
| [ ] | 05 Keuangan | Buat tagihan, verifikasi pembayaran uji dua kali, cocokkan bukti, piutang, laporan kas dan saldo portal. Hanya satu transaksi sah. |
| [ ] | 06 Absensi | Buat sesi, pindai QR dan cocokkan teks kode sesi. Pilih sesi pada check-in dan periksa rekap. Tutup sesi lalu pastikan check-in ditolak. Uji perangkat fingerprint terpisah bila digunakan. |
| [ ] | 07 Sarpras | Buka Inventaris Barang, cetak dua label berbeda dan cocokkan hasil pemindaian dengan masing-masing aset. Coba aset ke-101, kamera dan pemindai USB. Simpan draf opname, lanjutkan, tandai satu barang hilang dan selesaikan. Kondisi terakhir barang hilang harus tetap. Periksa juga peminjaman, mutasi, pengadaan dan tiket. |
| [ ] | 08 Perpustakaan | Pinjam dan kembalikan buku serta alat lab. Periksa stok, riwayat, denda dan batas stok nol. |
| [ ] | 09 BK | Proses rujukan sampai tindak lanjut. Periksa audit baca serta pembatasan catatan. Pastikan rincian kasus tidak muncul di helpdesk atau notifikasi. |
| [ ] | 10 SPMB | Proses pendaftaran sampai daftar ulang dan aktivasi. Periksa akun siswa, relasi wali, rombel dan tagihan tanpa duplikasi. |
| [ ] | 11 Humas | Unggah berita bergambar, cek tampilan publik, tarik publikasi dan cek ulang. Periksa pengaduan anonim dan pengiriman pengumuman ke akun uji. |
| [ ] | 12 UKS | Catat kunjungan dan pemberian obat, cek pengurangan stok sekali, larangan obat kedaluwarsa dan akses rujukan. |
| [ ] | 13 Ekstrakurikuler | Tambahkan pembina dan anggota, catat presensi, prestasi dan predikat. Cocokkan hasil pada rapor yang masih terbuka. |
| [ ] | 14 Digital Learning | Ubah lampiran materi dan tugas, kumpulkan sebagai siswa dan nilai sebagai guru. Uji kunci CBT dari portal dan alamat langsung Rust, kelanjutan sesi aktif, serta publikasi nilai dua kali tanpa duplikasi. |
| [ ] | 15 Pelaporan | Bandingkan angka per periode dan rombel dengan transaksi sumber. Buka PDF dan lembar kerja hasil ekspor, cek akses serta data kosong. |
| [ ] | 16 Mutu | Isi versi instrumen resmi, buat indikator dan bukti. Tolak tanpa alasan, coba bukti kedaluwarsa, lalu verifikasi bukti valid. Tautkan temuan ke program dan tutup dengan tindak lanjut. |
| [ ] | 17 Perencanaan | Buat RKJM dan RKT, aktifkan, tambah aktivitas, pilih periode, cek pagu dan realisasi dengan kode RKAS berulang, lalu simpan evaluasi. Angka kegiatan tidak membukukan jurnal kas. |
| [ ] | 18 Helpdesk | Buat tiket, ambil tugas, alihkan unit, kembalikan dengan catatan, selesaikan dan periksa urutan riwayat. Pastikan petugas sekolah lain tidak dapat ditugaskan. |

## Catatan keputusan rilis

- Tunda penggunaan alur yang gagal menyimpan, menghasilkan data ganda, menampilkan data di luar kewenangan, atau mengubah nilai dan saldo yang sudah disahkan.
- Dua integrasi CBT masih tercatat terbuka di bukti ERP-18. Pastikan pekerja sinkronisasi nilai Rust ke Laravel dan pengiriman status kunci sekolah ke Rust benar-benar aktif sebelum ujian.
- Pastikan format rapor, surat, instrumen mutu dan aturan anggaran disahkan sekolah. Tinjau data alumni lama sebelum menerapkan migrasi normalisasi yang tidak mengembalikan status per baris.
- Kamera web memerlukan izin kamera dan dukungan BarcodeDetector untuk QR. Pemindai USB dengan akhiran Enter atau input manual dapat dipakai di browser lain. Kode QR absensi mengidentifikasi sesi. Pemindaian teks saja tidak mencatat kehadiran.
- Catat setiap temuan dengan nomor modul, peran, langkah, hasil yang diharapkan, hasil aktual dan bukti yang sudah disamarkan. Hindari memasukkan identitas anak atau catatan medis.
