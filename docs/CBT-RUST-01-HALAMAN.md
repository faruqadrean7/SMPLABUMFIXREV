# CBT-RUST-01 · Peta halaman LabUM Exam

[PRD](CBT-RUST-01-PRD.md) · [Prototipe siswa](../design/cbt-siswa/index.html)

Rute relatif terhadap situs CBT yang diusulkan. Setiap baris mewakili layar atau langkah khusus. Tanda :id mengacu ke sumber daya yang divalidasi server. P0 berlaku kecuali ditandai P1/P2. Panel dan dialog tidak memerlukan URL sendiri. Enam peran di sini merupakan kelompok tanggung jawab, bukan pemberian izin otomatis pada akun SISTLABUM.

## Bersama

| URL | Tujuan dan tindakan |
|---|---|
| / | Pengarah berbasis tujuan dan sesi. Siswa langsung ke ujian. Petugas ke tugas terakhir yang masih sah. |
| /masuk | Login sekolah, penjelasan bantuan, ulangi autentikasi. |
| /auth/callback | Pemeriksaan identitas sementara, lanjutkan ke tujuan internal yang diizinkan atau kembali masuk. |
| /akses | Akses ditolak atau sesi habis, kode bantuan, masuk ulang. |
| /petugas/peran | Khusus petugas multi-peran, pilih penugasan dan ruang lingkup. |
| /keluar | Konfirmasi keluar, akhiri sesi lokal, bersihkan data perangkat bersama setelah sinkron. |

## Siswa · SIS-CBT-01

Tidak ada beranda siswa CBT. Semua langkah /ujian berlangsung dalam konteks akun sendiri. Tautan portal /portal/siswa/cbt menuju pengarah. Login langsung melewati pengarah yang sama setelah autentikasi.

| URL | Layar dan tindakan | Keadaan khusus |
|---|---|---|
| /ujian/tunggu | Jadwal terdekat, waktu WIB, periksa lagi | Belum terdaftar, ruang belum dibuka, lewat jam masuk |
| /ujian/pilih | Pilih mapel, jam dan ruang | Hanya bila beberapa ujian memenuhi syarat |
| /ujian/:id/konfirmasi | Identitas, jadwal, aturan, token dan mulai | Token salah, kedaluwarsa, perangkat lain aktif, soal belum siap |
| /sesi/:id/soal/:nomor | Header, stimulus, input, ragu, sebelumnya, selanjutnya, daftar nomor | Enam variasi soal, media gagal, simpan tertunda, waktu hampir habis |
| /sesi/:id/pemulihan | Validasi sesi dan revisi, lanjut nomor terakhir | Konflik perangkat, antrean tertunda, sudah selesai |
| /sesi/:id/terkunci | Alasan umum, instruksi pengawas, sisa waktu | Terbuka kembali, waktu habis, paksa selesai |
| /sesi/:id/periksa | Jumlah lengkap, belum lengkap dan ragu, buka nomor, dialog konfirmasi | Pengiriman tertunda, batalkan, kirim ulang |
| /sesi/:id/selesai | Bukti server, waktu, jumlah diterima, kembali ke portal | Selesai mandiri, otomatis atau oleh pengawas |
| /sesi/:id/hasil | Hasil milik sendiri sesuai jadwal rilis | Sembunyikan sebelum rilis. Pembahasan sesuai izin tanpa kunci mentah. |

## Guru penyusun · ADM-CBT-01 dan 02

| URL | Halaman dan tindakan |
|---|---|
| /soal | Bank milik sendiri atau dibagikan, pencarian dan filter mapel, CP, bab, tingkat, tipe, versi dan status |
| /soal/bank/:id | Detail bank, metadata, daftar butir, salin dan arsipkan |
| /soal/baru | Pilih tipe dan bank, buat draf |
| /soal/:id/edit | Editor, stimulus bersama, opsi, alternatif kunci, bobot, rubrik, pembahasan dan media |
| /soal/:id/pratinjau | Simulasi desktop dan ponsel dengan proyeksi data siswa |
| /soal/:id/versi | Riwayat, bandingkan dan buat revisi |
| /soal/impor | Unduh template Word/Excel, unggah dan validasi |
| /soal/impor/:id | Kesalahan per baris, pratinjau, konfirmasi impor, unduh laporan |
| /paket | Daftar paket mapel dan pemakaian |
| /paket/:id | Susun manual atau berdasarkan kisi-kisi, cek kuota dan bobot, tinjau A/B, finalisasi |
| /ujian | Ujian yang ditugaskan. Akses penyusunan hanya jika punya izin mengelola ujian. |

## Panitia · ADM-CBT-02, 03 dan 08

| URL | Halaman dan tindakan |
|---|---|
| /ujian | Kalender, daftar, pencarian periode, status, buat dan duplikasi |
| /ujian/baru | Informasi dasar, jenis, mapel, semester dan penanggung jawab |
| /ujian/:id/paket | Pilih paket, aturan acak dan distribusi butir |
| /ujian/:id/aturan | Durasi, KKTP, aturan skor, hasil, pengawasan dan akomodasi peserta |
| /ujian/:id/peserta | Pilih kelas atau peserta, cek kelayakan, pengecualian dan duplikasi |
| /ujian/:id/ruang | Kapasitas, pembagian ruang, sesi, pengawas dan paket |
| /ujian/:id/jadwal | Jam masuk, mulai, tutup dan bentrok peserta atau petugas |
| /ujian/:id/tinjau | Validasi akhir, simulasi, pemetaan nilai, bekukan versi dan terbitkan |
| /ujian/:id | Detail operasional, kesiapan, revisi, pembatalan dan penutupan |
| /ujian/:id/kartu | Pratinjau cetak per ruang atau peserta, tanpa token aktif |
| /ruang/:id/token | Terbitkan, rotasi, cabut, tampilkan token layar penuh dan masa berlaku |
| /ujian/:id/rekap | Kehadiran dan status per ruang, tindak lanjut sebelum arsip |
| /ujian/:id/berita-acara | P1 · Periksa catatan ruang dan cetak PDF gabungan |

## Pengawas · ADM-CBT-04 dan 08

| URL | Halaman dan tindakan |
|---|---|
| /pengawas | Ruang yang ditugaskan hari ini. Satu tugas dapat langsung membuka ruang. |
| /ruang/:id/persiapan | Cek peserta, daftar hadir, kesehatan koneksi dan buka ruang |
| /ruang/:id/token | Tampilkan atau rotasi jika didelegasikan |
| /ruang/:id/monitor | Grid atau tabel langsung, filter status, progres, waktu simpan terakhir, koneksi |
| /ruang/:id/peserta/:pid | Linimasa dan dialog tindakan beralasan, tanpa isi jawaban |
| /ruang/:id/insiden | Tinjau sinyal, catat kejadian dan tindak lanjut |
| /ruang/:id/tutup | Rekonsiliasi status aktif, tertunda dan selesai, tutup ruang |
| /ruang/:id/berita-acara | P1 · Catatan dan verifikasi PDF ruang |

## Guru pemeriksa · ADM-CBT-05 sampai 07

| URL | Halaman dan tindakan |
|---|---|
| /koreksi | Antrean penugasan, progres, filter mapel dan kelas |
| /koreksi/:id/butir/:qid | Koreksi satu nomor lintas peserta, rubrik, komentar dan simpan |
| /koreksi/:id/peserta/:pid | Koreksi per siswa, pemeriksaan kelengkapan |
| /koreksi/:id/revisi | Pratinjau dampak pembetulan, hitung ulang versi baru dengan alasan |
| /hasil/:id | Rekap per kelas, bedakan absen, tertunda, nol dan final |
| /hasil/:id/pemetaan | Cocokkan kelas, komponen, periode, semester dan mapel dengan SISTLABUM |
| /hasil/:id/publikasi | Tinjau hasil final, setujui kiriman sesuai wewenang, atur rilis siswa terpisah |
| /hasil/:id/pengiriman | Lihat bukti penerimaan per siswa dan konflik |
| /hasil/:id/analisis | P1 · Distribusi, kesukaran, daya pembeda, distraktor, CP dan ekspor |
| /hasil/:id/tindak-lanjut | P1 · Konfirmasi peserta remedial atau pengayaan lalu buka wizard ujian baru |

## Koordinator akademik · peninjauan sesuai mandat

| URL | Halaman dan tindakan |
|---|---|
| /koordinator/ujian | Ringkasan pelaksanaan lintas ruang dalam unit penugasan |
| /koordinator/hasil | Rekap progres koreksi dan rilis per kelas, tinjau hasil sesuai hak |
| /koordinator/persetujuan/:id | Tinjau perubahan atau publikasi yang memerlukan persetujuan sekolah. Pembukaan kunci tetap di SISTLABUM. |
| /koordinator/rekonsiliasi | Bandingkan jumlah, versi, skor dan tanda terima, teruskan konflik ke pihak berwenang |
| /koordinator/laporan | P1 · Ekspor rekap dan berita acara dari ruang lingkup yang diizinkan |

## Admin CBT · operasional teknis

| URL | Halaman dan tindakan |
|---|---|
| /admin/sinkronisasi | Status impor master, waktu terakhir dan mulai sinkronisasi |
| /admin/sinkronisasi/:id | Hasil per entitas, konflik ID dan coba ulang |
| /admin/akses | Daftar akun tertaut, status otorisasi dan pencabutan sesi |
| /admin/penugasan | Pemetaan peran ke sekolah, mapel, kelas dan ruang dalam batas hak dari sekolah |
| /admin/integrasi | Kesehatan koneksi identitas dan nilai, antrean gagal dan coba ulang tanpa mengubah skor |
| /admin/operasional | Ketersediaan API, DB, pekerja, koneksi ruang, status cadangan dan pemulihan |
| /admin/audit | Pencarian per tindakan, waktu, petugas dan ID objek. Redaksi data sensitif. |
| /admin/lokal | P2 · Paket server lokal, status otoritas sesi dan rekonsiliasi hasil |

## Aturan lintas layar

- Daftar memiliki kondisi memuat, kosong, filter tanpa hasil, gagal dan coba kembali. Tabel dipaginasi di server. Editor mempertahankan draf saat gagal.
- Semua operasi sensitif menampilkan sasaran, dampak, alasan dan konfirmasi. Jika sesi berubah saat dialog terbuka, ambil keadaan terbaru sebelum mencoba lagi.
- Guru yang menjadi pengawas berpindah konteks secara eksplisit. Di mode pengawas, akses kunci dan jawaban peserta ditolak server. Penugasan ganda pada ujian yang sama perlu aturan sekolah.
- Kepala sekolah yang diberi akses tinjau memakai tampilan koordinator baca saja. Wali melihat nilai yang sudah dirilis melalui portal sekolah. Tidak ada menu CBT wali.
- Petugas yang tidak berwenang tidak mendapat tautan dan tetap ditolak jika mengetik URL sendiri. Daftar izin final perlu dipetakan ke RBAC sekolah sebelum implementasi.
