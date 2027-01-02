# SISTLABUM · Dari layanan sekolah sampai dokumen terbit

**ERP-AUD-01 · Kajian keputusan pada revisi `c4d3184` · Untuk kepala sekolah, kurikulum, TU dan tim pengembang**

**Rekomendasi rilis** — Lanjutkan simulasi internal dengan data fiktif. Tunda penggunaan hasil cetak sebagai dokumen resmi dan pembagian QR rapor kepada publik sampai temuan prioritas pertama ditutup. Ini rekomendasi audit. Pengesahan format dan kebijakan tetap di sekolah.

[Buka ringkasan dan lembar keputusan yang bisa diisi (PDF)](SISTLABUM-LEMBAR-KEPUTUSAN-DIGITAL.pdf)

## 1. Apa yang paling terasa bagi warga sekolah?

Mulai dengan dua layanan yang bisa diselesaikan keluarga dari rumah. **Permohonan surat aktif** melibatkan siswa, TU dan pejabat. **Penerimaan rapor** melibatkan guru, wali kelas, kurikulum, kepala sekolah dan keluarga. Keduanya menguji apakah data cukup dimasukkan sekali, orang yang bertugas tahu apa yang harus dilakukan, dan hasil akhirnya dapat dipercaya.

| Prioritas | Pengalaman yang dituju | Yang perlu disambungkan | Bukti berhasil |
|---|---|---|---|
| 1 · Surat aktif | Siswa memilih keperluan, mengikuti status, memperbaiki bila diminta dan mengunduh hasil. | [Panel permohonan](../../apps/web/src/features/tata-usaha/my-tu-requests-panel.tsx) terpasang pada [portal staf](../../apps/web/src/app/%28portal%29/portal/staf/layanan-surat/page.tsx). [Profil siswa](../../apps/web/src/app/%28portal%29/portal/siswa/profil/page.tsx) memakai layanan TU untuk koreksi data. Lengkapi perjalanan surat siswa dari pengajuan sampai [Dokumen](../../apps/web/src/app/%28portal%29/portal/siswa/dokumen/page.tsx). | Siswa tidak mengetik ulang identitas, tidak menanyakan status lewat pesan pribadi dan menerima satu dokumen dengan nomor yang dapat diverifikasi. |
| 2 · Rapor | Guru melengkapi nilai, wali kelas meninjau data kurang, kurikulum mengunci, kepala sekolah mengesahkan dan keluarga mengunduh. | Cocokkan nilai, izin, presensi per hari, kegiatan, deskripsi dan pejabat dengan PDF. Tampilkan sumber data yang belum lengkap sebelum kunci. | Satu kelas selesai tanpa menyusun ulang format di Word. Nilai nol berbeda dari nilai kosong. Unduhan ulang sesuai edisi yang disahkan. |
| 3 · Pagi sekolah | Piket melihat kedatangan, guru memeriksa kelas, wali kelas menyelesaikan selisih, orang tua melihat hasil. | Terapkan [rancangan manual dan QR kartu](../BE-ACD-03-rancangan-absensi-siswa.md). Bedakan QR kartu, QR sesi, dan QR verifikasi dokumen. | Satu kedatangan dan dua pelajaran tetap satu hari. Terlambat tidak menjadi alpa. Izin dan sakit tidak tertimpa. |
| 4 · Pekerjaan hari ini | Setiap peran melihat tugas, tenggat, siapa yang menunggu dan alasan pengembalian. | Gunakan [antrean persetujuan](../../apps/api/app/Services/Rpt/ApprovalService.php), kalender dan helpdesk yang ada. Tautkan langsung ke pekerjaan asal. Pisahkan persetujuan format dari persetujuan dokumen individual. | Tidak ada pekerjaan tanpa pemilik. Permintaan dikembalikan dengan alasan, perbaikan kembali ke pemeriksa, dan keputusan tercatat. |
| 5 · Riwayat siswa | Sejak daftar ulang hingga lulus, keluarga dan staf berwenang melihat dokumen sesuai periode dan hak akses. | Uji aktivasi akun, dua anak satu wali, perpindahan kelas, perubahan wali, kelulusan dan koreksi arsip. Arahkan masalah pengiriman ke [status integrasi](../INT-00-01-02-INTEGRATION.md). | Tidak ada entri ulang, data ganda atau riwayat kelas lama yang berubah. Catatan BK dan medis tetap terpisah dari tampilan umum. |

Baris di atas adalah usulan prioritas. Daftar [18 alur pemeriksaan admin](SISTLABUM-ADMIN-CEK-HARIAN.md) menyediakan cakupan lebih luas. Audit ini menguji jalur dokumen secara langsung. Modul lainnya dinilai dari sumber dan bukti proyek yang disebutkan, belum diuji ulang seluruhnya.

## 2. Apa yang betul-betul sudah ada?

| Bagian | Bukti pada revisi ini | Batas kesiapan |
|---|---|---|
| Kop | [Pembentuk PDF](../../apps/api/app/Services/Academic/ReportPdfRenderer.php#L261) membaca nama, baris kedua, alamat, kontak dan logo lokal dari [profil situs](../../apps/api/app/Services/SiteSettingService.php#L15). | Perubahan profil situs bisa memengaruhi cetakan baru. Nama penerbit pada verifikasi dapat berasal dari sumber lain. Perlu satu profil penerbit yang disahkan, dengan versi dan logo yang tetap untuk setiap edisi. |
| Templat | [Layanan templat](../../apps/api/app/Services/DocumentTemplateService.php#L15) mengenal rapor semester, laporan bulanan, surat aktif, bukti legalisir, SKL dan disposisi. Ada draf, klon, validasi, tinjauan, aktivasi dan riwayat. | [Editor](../../apps/web/src/features/document-templates/document-template-editor.tsx#L132) membuat jenis bawaan halaman dan menampilkan pratinjau teks. [Halaman akademik](../../apps/web/src/app/%28admin%29/admin/academic/report-templates/page.tsx#L27) memakai rapor semester, [halaman TU](../../apps/web/src/app/%28admin%29/admin/tata-usaha/letter-templates/page.tsx#L27) memakai surat aktif. Enam jenis dalam katalog belum berarti enam cetakan siap digunakan. |
| Surat TU | [Rute TU](../../apps/api/routes/api/tata_usaha.php) mencakup surat, disposisi, arsip, agenda, permohonan dan pengaturan nomor. [Surat layanan](../../apps/api/resources/views/reports/tu-certificate.blade.php#L38) memuat kop, nomor, pemohon, tujuan, QR dan ruang tanda tangan. | [Layanan pengajuan](../../apps/api/app/Http/Controllers/Api/V1/TataUsahaController.php#L200) membedakan surat keterangan, legalisir dan pengajuan lain. Perlu pemetaan eksplisit ke jenis cetak. SKL perlu bukti kelulusan serta persetujuan tersendiri. Pencatatan surat keluar belum membuktikan cetak semua jenis surat. |
| Rapor semester | [Format PDF](../../apps/api/resources/views/reports/report-card.blade.php#L97) memuat nilai, KKTP, predikat, deskripsi, ekskul, karakter, absensi, catatan, blok tanda tangan, QR dan bagian Tahfidz bersyarat. [Layanan rapor](../../apps/api/app/Services/ReportCardService.php#L438) menyusun deskripsi kompetensi. | Templat kalimat penilaian dan desain halaman bekerja di jalur berbeda. Cocokkan kokurikuler, fase, bagian program khusus, tanggapan wali dan halaman pengesahan dengan contoh yang disetujui. Uji cetak satu kelas, ZIP dan cetak ulang. |
| Laporan bulanan | [PDF bulanan](../../apps/api/resources/views/reports/progress-report.blade.php#L86) memuat skor sementara, kehadiran, karakter dan catatan. | Target [BE-GRD-03](../../04_PRD_BACKEND.md#L252) satu halaman belum terpenuhi pada uji padat. Pastikan apakah dimensi karakter memenuhi kebutuhan poin sikap sekolah. Jangan mengubah rumus. |
| Versi dan arsip | Rapor yang telah disimpan dapat diambil dari berkas privat. [Surat TU](../../apps/api/app/Services/TataUsaha/TataUsahaService.php#L509) menyimpan salinan data saat selesai. | Waktu pembentukan berkas, data pejabat dan perubahan sesudah selesai masih perlu diperketat. Bedakan status disetujui, diterbitkan, diganti dan dibatalkan. |

## 3. Hasil uji yang mengubah prioritas

### P0 · Batasi identitas anak saat verifikasi

[WEB-VER-01](../../05_PRD_WEB_PPDB.md#L94) menetapkan nama tersamar, periode dan status keabsahan. [Layanan verifikasi](../../apps/api/app/Services/ProgressReportService.php#L665) menyertakan nama lengkap, NIS, NISN dan kelas. [Controller publik](../../apps/api/app/Http/Controllers/Api/V1/PublicVerificationController.php#L28) meneruskan hasil itu. [Halaman web](../../apps/web/src/app/%28public%29/verifikasi/%5Btoken%5D/page.tsx#L145) menampilkan nama dan kelas. Uji lama bahkan memeriksa NISN lengkap pada laporan bulanan.

**Keputusan yang disarankan** — Batasi keluaran di server sesuai PRD. Dokumen tanpa pengesahan tidak boleh memperlihatkan identitas. Tampilkan jenis dan nomor yang sesuai untuk TU. Uji data yang dikembalikan API beserta tampilan. Perubahan kontrak memerlukan persetujuan, OpenAPI, pembaruan klien dan uji regresi. Tidak ada bukti dari audit ini bahwa data siswa sungguhan pernah diakses pihak luar.

### P0 · Hubungkan templat aktif dengan PDF

Dalam satu sekolah uji, tiga versi disetujui dan diaktifkan melalui API. Setiap versi memiliki teks penanda unik dan pilihan **F4 mendatar** agar perbedaannya mudah diketahui. Pilihan ini hanya untuk pengujian. Penanda tampak di pratinjau ketiganya.

| Dokumen uji | Templat tersimpan | PDF dari aplikasi | Penanda | Halaman |
|---|---|---|---|---|
| Surat keterangan | Aktif, F4 mendatar | A4 tegak | Tidak muncul | 1 |
| Rapor semester | Aktif, F4 mendatar | A4 tegak | Tidak muncul | 2 |
| Laporan bulanan | Aktif, F4 mendatar | A4 tegak | Tidak muncul | 2 |

[Pratinjau](../../apps/api/app/Services/DocumentTemplateService.php#L284) mengembalikan teks contoh dan pengaturan. [Cetakan akhir](../../apps/api/app/Services/Academic/ReportPdfRenderer.php#L28) memakai tampilan Blade dan ukuran A4 tersendiri. Pada laporan bulanan dengan 13 mata pelajaran dan enam dimensi karakter, pengesahan serta QR berpindah ke halaman kedua.

**Keputusan yang disarankan** — Pilih versi menurut sekolah, jenis dan masa berlaku. Jalankan pratinjau PDF berwatermark dan penerbitan melalui pembentuk halaman yang sama. Simpan ID versi saat terbit. Jika format resmi tidak tersedia, izinkan draf dan tahan penerbitan. Untuk laporan satu halaman, tampilkan masalah ruang sebelum pengesahan tanpa membuang data.

### P0 · Samakan penerbit dan pertahankan edisi yang disahkan

- **Kop dan QR.** Ketika nama sekolah uji berbeda dari profil situs, nomor surat pada verifikasi cocok dengan dokumen, sedangkan nama penerbit berbeda. [Kop TU](../../apps/api/app/Services/TataUsaha/TataUsahaService.php#L575) mendahulukan profil situs dan [verifikasi](../../apps/api/app/Services/TataUsaha/TataUsahaService.php#L676) membaca nama sekolah. [Laporan bulanan](../../apps/api/app/Services/ProgressReportService.php#L220) juga menyimpan nama penerbit generik. Gunakan identitas penerbit yang sama pada cetak, arsip dan QR.
- **Cetak ulang TU.** Setelah nama sekolah dan akun pejabat berubah, teks surat tetap sama. Namun, memproses kembali permohonan selesai dengan catatan baru mengubah isi PDF yang diunduh. [Berkas surat](../../apps/api/resources/views/reports/tu-certificate.blade.php#L114) mencetak catatan permohonan terkini. Pisahkan catatan internal dari naskah publik. Koreksi resmi menghasilkan edisi baru dengan alasan dan rujukan edisi lama.
- **Rapor.** Saat nama akun pengesah berubah setelah rekaman berstatus terbit dibuat tetapi sebelum unduhan pertama, cetakan memakai nama akun terbaru. Setelah berkas tersimpan, unduhan ulang kedua rapor identik meski nama akun kembali berubah. [Rapor semester](../../apps/api/app/Services/ReportCardService.php#L1106) dan [laporan bulanan](../../apps/api/app/Services/ProgressReportService.php#L604) dapat membentuk PDF saat unduh. Bekukan nama, jabatan, logo, waktu, nilai, versi dan berkas pada penerbitan. Bila arsip hilang, pulihkan edisi yang sama tanpa mencetak diam-diam dari data terbaru.

## 4. Keputusan yang ditemukan

| Topik | Status yang dapat dipertanggungjawabkan |
|---|---|
| Kurikulum | [Registri keputusan, butir 8](../../KEPUTUSAN_BISNIS_DAN_BATASAN_SISTEM.md) menetapkan Kurikulum Merdeka dan KKTP. Keputusan ini belum mengesahkan susunan rapor, bobot, predikat atau redaksi spesifik. |
| Bentuk laporan | [PRD](../../06_PRD_SYSTEM_ADMIN.md#L169) membedakan laporan kemajuan bulanan dan rapor semester. [Kebutuhan proyek](../../01_REQUIREMENTS.md#L94) menugaskan sekolah menyediakan contoh. [Bukti ERP](SISTLABUM-ERP-18-BUKTI.md#L99) masih mencatat pengesahan format, redaksi dan nomor sebagai pekerjaan terbuka. |
| Nomor surat | [Pola bawaan](../../apps/api/app/Services/TataUsaha/TataUsahaService.php#L51) dapat dikonfigurasi. [Analisis proyek](../PROJECT_ANALYSIS.md#L58) masih meminta pola resmi. Konfigurasi awal tidak membuktikan persetujuan TU. |
| Peran | [Keputusan portal](../uat/PORTAL_DECISIONS_IMPLEMENTATION_REPORT.md#L18) menempatkan antrean persetujuan di portal pimpinan. Staf memakai portal mandiri dan ruang admin sesuai kewenangan. Hak menandatangani setiap jenis surat masih perlu rincian. |
| Keuangan | [Keputusan khusus v1](../DECISION_PENDING_FINANCE.md#L80) mencatat transfer manual, unggah slip, verifikasi petugas berwenang dan tanpa pemblokiran CBT karena tunggakan. Perbarui status lama di daftar pertanyaan saat dokumen tata kelola diselaraskan. Jangan memperluas keputusan CBT ke aturan rapor. |
| Dapodik dan e-Rapor | [Acuan integrasi](../INT-00-01-02-INTEGRATION.md#L21) mencatat rekonsiliasi berkas. Sinkronisasi langsung dua arah masih terbuka pada [daftar keputusan sekolah](../../01_REQUIREMENTS.md#L106). Tetapkan siapa yang menerbitkan rapor semester final untuk mencegah dua versi resmi. |

Direktorat SMP menjelaskan bahwa aplikasi e-Rapor SMP mendukung Dapodik dan penilaian kokurikuler. Gunakan keluaran yang dipakai operator sekolah untuk pembandingan. [Direktorat SMP · e-Rapor](https://ditsmp.kemendikdasmen.go.id/halaman/erapor)

Panduan asesmen memberi ruang penyesuaian format menurut jenjang dan menguraikan pelaporan capaian. Contoh di panduan tidak membuktikan bahwa sekolah telah menyetujui suatu format. [Panduan Pembelajaran dan Asesmen 2025, bagian pelaporan](https://repositori.kemendikdasmen.go.id/33290/1/Panduan%20Pembelajaran%20Asesmen.pdf#page=71)

## 5. Enam keputusan rapat

| No. | Pemilik | Usulan untuk diputuskan | Bukti yang perlu disahkan |
|---|---|---|---|
| 1 | Kepala sekolah dan operator | Tetapkan satu penerbit rapor semester. Jika sekolah memakai e-Rapor SMP sebagai penerbit, SISTLABUM menyiapkan data, mencocokkan hasil dan menyalurkan salinan final sesuai kewenangan. | Keputusan sumber resmi dan contoh rapor kosong atau tersamarkan. |
| 2 | Kepala sekolah dan TU | Sahkan profil kop per jenis dokumen. Pisahkan baris lembaga resmi dari slogan situs. | Logo sumber, nama dan induk lembaga, alamat, kontak, ukuran kertas, margin, garis, tanggal berlaku. |
| 3 | TU | Dahulukan surat aktif dan bukti legalisir. Tentukan kapan nomor dialokasikan, penanganan nomor batal dan status cetak ulang. | Redaksi per jenis, pola nomor, klasifikasi, reset, pejabat dan contoh pengganti. |
| 4 | Kurikulum dan wali kelas | Bedakan laporan bulanan satu halaman dari rapor semester. Tinjau kokurikuler, ekskul, ketidakhadiran, catatan, program khusus dan bagian wali. | Contoh standar serta contoh terpadat, daftar kolom dan aturan nilai yang telah disetujui. |
| 5 | Kepala sekolah dan TU | Pisahkan persetujuan templat, pengesahan isi dan penerbitan. Tetapkan pejabat pengganti dan cara tanda tangan tiap jenis. | Matriks kewenangan dan contoh blok tanda tangan. QR verifikasi saja belum membuktikan penggunaan tanda tangan elektronik tersertifikasi. |
| 6 | Pimpinan, TU dan pengelola data | Tetapkan prosedur koreksi, pencabutan, akses alumni, penyimpanan dan pemulihan arsip. | Keputusan tertulis, contoh edisi koreksi serta hasil uji pemulihan. Masa retensi menunggu ketetapan sekolah. |

Penelusuran repositori, metadata Drive yang terhubung dan sumber publik belum menemukan paket lengkap contoh resmi yang dapat dipastikan berlaku untuk sekolah. Gunakan contoh kosong atau tersamarkan. Jangan memasukkan data anak ke bahan rapat.

## 6. Urutan kerja dan syarat penerimaan

1. **Lindungi verifikasi dan perbaiki arsip terlebih dahulu.** Uji identitas tersamar, dokumen draf, akses keluarga lain, perubahan profil sebelum unduh pertama, cetak ulang, pembatalan dan penggantian edisi.
2. **Buktikan satu surat dari awal sampai akhir.** Hubungkan editor ke cetak, samakan kop dan nomor dengan QR, lalu uji pengajuan siswa, pengembalian, persetujuan dan unduhan. Dua petugas menerbitkan bersamaan tanpa nomor ganda.
3. **Uji satu rombel selama satu periode.** Cocokkan jurnal, izin dan nilai hingga rapor. Sertakan nama panjang, nilai kosong dan nol, pindah kelas, program khusus serta laporan terpadat. Bandingkan cetak fisik dengan contoh yang disahkan.
4. **Perluas setelah penerimaan pengguna.** Pantau waktu penyelesaian surat, pekerjaan lewat tenggat, jumlah entri ulang, selisih nilai dan kegagalan kirim. Tetapkan target setelah mengukur kondisi awal. Uji beban cetak, sinkronisasi CBT, perangkat dan pemulihan arsip. [Daftar bukti yang masih terbuka](SISTLABUM-ERP-18-BUKTI.md#L90)

## 7. Cara audit dan batas bukti

- **Backend** — PostgreSQL 17 sementara melalui soket lokal. PHPUnit menjalankan [DocumentTemplateTest](../../apps/api/tests/Feature/DocumentTemplateTest.php), [TataUsahaTest](../../apps/api/tests/Feature/TataUsaha/TataUsahaTest.php), [ReportCardTest](../../apps/api/tests/Feature/Academic/ReportCardTest.php) dan [ProgressReportTest](../../apps/api/tests/Feature/Academic/ProgressReportTest.php). Hasil 44 uji lulus dengan 320 asersi.
- **Web** — Vitest menjalankan enam berkas uji templat, TU, rapor dan laporan bulanan. Seluruh 37 uji lulus. Lingkungan simulasi browser mencatat peringatan navigasi dan satu koneksi API lokal yang diblokir. Hasil ini belum membuktikan unduh di peramban sebenarnya.
- **Simulasi tambahan sementara** — Gunakan satu sekolah fiktif, buat tiga versi templat dengan teks pembeda, tinjau, aktifkan, lalu selesaikan surat dan siapkan dua rekaman laporan terbit dengan data uji. Unduh melalui API dan baca teks serta ukuran halaman PDF. Ubah nama akun pengesah sebelum dan sesudah unduh, lalu proses ulang catatan surat. Uji ini memeriksa hasil cetak dari data laporan siap terbit. Kalkulasi satu semester penuh dan penerbitan produksi belum diuji melalui skenario ini.
- **Batas** — Belum dilakukan uji pengguna di sekolah, cetak printer, verifikasi fisik tanda tangan, uji beban atau pemeriksaan seluruh alur 18 modul. Migrasi untuk pengujian hanya berlangsung pada basis data sementara. Kajian ini tidak mengubah aplikasi, kontrak, keputusan sekolah atau data produksi.
