# SISTLABUM · Audit relasi dan rencana kerja ERP

**ERP-AUD-01 · Dokumen kerja v1 · Keputusan rilis ditahan sampai bukti P0 lengkap**

Dasar pemeriksaan adalah salinan kerja lokal pada HEAD `0b1daa3`, termasuk perubahan CBT yang belum dikomit. Catat ulang revisi dan hasil saat menjalankan tugas. Dokumen ini merencanakan implementasi. Tidak ada perubahan aplikasi, kontrak API, skema, atau konfigurasi produksi dalam audit ini.

## 1. Keputusan arsitektur

Pertahankan [15 kelompok admin](../../apps/web/src/lib/rbac/navigation.ts) dan ID lamanya. Angka 14 di indeks PRD lama merujuk pengelompokan dokumen. Gunakan 18 sebagai target navigasi setelah modul baru lulus uji. Jangan menampilkan menu kosong. Portal siswa, wali, guru, pegawai, web publik, aplikasi Android dan CBT tetap menjadi klien sesuai hak akses.

| Delapan usulan | Tempat kerja yang disarankan | Batas tanggung jawab |
|---|---|---|
| Kelulusan & Alumni | 03 Kesiswaan | Satu keputusan kelulusan, tautan dari Akademik, gunakan direktori dan survei yang ada |
| Mutu & Akreditasi | **16 baru** | Indikator, bukti terverifikasi, audit dan perbaikan |
| Perencanaan & Program | **17 baru** | Sasaran, program, capaian. RKAS dan realisasi tetap di 05 |
| Integrasi pendidikan | 01 TU → Pusat Data | Perluas rekonsiliasi Dapodik. Konektor resmi hanya jika ada akses dan kontrak |
| Beasiswa & Bantuan | 03 Kesiswaan | Pengajuan sampai penetapan. Transaksi dan potongan di 05 |
| Kegiatan & Kalender | Kalender global | Tampilan gabungan. Perubahan dilakukan pada sumber kegiatan |
| Helpdesk | **18 baru** | Antrean dan distribusi lintas unit dengan referensi ke layanan asal |
| Perlindungan siswa | 09 BK & Perlindungan, 03 untuk disiplin | Akses kasus dibatasi per penugasan. Tidak otomatis menambah poin |

Nomor 16–18 menunjukkan posisi menu. Urutan pengerjaan mengikuti dependensi di bagian 5.

## 2. Hasil audit dan prioritas perbaikan

**Teramati** berarti jalur kode ditemukan. **Belum terbukti** berarti perlu uji atau penelusuran lanjutan. **Usulan** berarti pekerjaan baru. Kelulusan satu rangkaian uji tidak menjamin semua transisi di bawah ini.

| ID / prioritas | Bukti dan dampak | Tugas dan bukti penerimaan |
|---|---|---|
| ERP-01 / P0 | [Kelulusan massal](../../apps/api/app/Services/PromotionService.php#L250) mengisi `kuliah` saat membuat alumni SMP. [Individual](../../apps/api/app/Services/StudentAffairs/KesiswaanService.php#L189) memakai `lanjut_studi` serta merekam tanggal, tahun dan tujuan. Pembatalan massal dapat menghapus alumni privat tanpa respons survei. | Satukan aturan kedua jalur. Jangan mengasumsikan tujuan lulusan. Uji dua jalur dengan siswa setara, proses ulang dan pembatalan. Satu alumni per siswa, riwayat konsisten, data lama tetap ada. Laporkan kandidat koreksi historis untuk persetujuan, tanpa koreksi otomatis. |
| ERP-02 / P0 | [Rust](../../apps/cbt-api/src/grading.rs#L251) mengantrekan nilai dengan versi tetap 1, mengabaikan hasil sebagian operasi tulis dan mengembalikan queued. [Publikasi Laravel](../../apps/api/app/Services/Cbt/ExamGradingService.php#L898) tersedia untuk ujian Laravel. Konsumen peristiwa Rust sampai buku nilai belum ditemukan di sumber yang diperiksa. | Telusuri dahulu worker eksternal. Jika belum ada, siapkan kontrak penerimaan dan konfirmasi. Simpan job, item dan peristiwa secara atomik. Uji kegagalan tulis, kirim ulang, koreksi versi baru, nilai nol, periode terkunci, dan identitas salah sekolah. Cocokkan jumlah serta nilai tiap peserta di kedua sisi. |
| ERP-03 / P0 | [Kunci per sekolah](../../apps/api/app/Services/Cbt/CbtAccessService.php) tersedia di Laravel. Penerapan kunci yang sama saat masuk langsung melalui [sesi Rust](../../apps/cbt-api/src/session.rs) belum terbukti. | Uji portal, tautan langsung, sesi lama dan dua sekolah. Saat terkunci, siswa tidak dapat memulai ujian baru. Pengawas tetap bertugas. Tentukan kebijakan sesi aktif bersama sekolah sebelum perubahan. Jangan hilangkan jawaban. |
| ERP-04 / P0 | [Fungsi visibilitas sidebar](../../apps/web/src/lib/rbac/navigation.ts#L18) selalu mengembalikan true. Ini belum membuktikan kebocoran API. Rapor memuat template deskripsi lintas daftar mapel sehingga cakupan sekolah perlu diuji. | Telusuri pemanggil, bandingkan menu, URL, API, ekspor, lampiran dan tindakan massal setiap peran. Uji dua sekolah, dua kelas dan dua keluarga. Rekam 401, 403 atau 404 sesuai kontrak. Jangan mengandalkan sidebar sebagai pengaman. |
| ERP-05 / P0 | [Renderer surat TU](../../apps/api/app/Services/TataUsaha/TataUsahaService.php#L539) mengambil nama sekolah dan kepala sekolah saat unduh. Pergantian penandatangan berpotensi mengubah cetak ulang. | Terbitkan surat uji, ganti profil dan pejabat pada fixture, unduh ulang. Verifikasi identitas, nomor, QR dan berkas lama tetap sama. Jika berbeda, bekukan data saat terbit. |
| ERP-06 / P1 | [Kalender siswa](../../apps/api/app/Http/Controllers/Api/V1/Student/MeStudentPortalController.php#L205) mengambil kalender akademik dan kegiatan sekolah dengan batas 30 dan 20 terurut tanggal. Agenda mendatang bisa terlewat bila data lama banyak. | Uji lebih dari 30 dan 20 entri lama disertai kegiatan mendatang. Filter rentang tanggal sebelum membatasi, sertakan perubahan dan pembatalan sesuai izin. |

## 3. Matriks 18 modul dan relasi wajib

Kolom tengah memuat sumber kode atau jalur awal pemeriksaan. Kolom kanan adalah kontrak perilaku yang harus dibuktikan. Setiap baris menjadi satu tugas INT dengan pemilik modul sumber dan penguji dari modul tujuan.

| ID · modul | Titik pemeriksaan | Hubungan dan uji penerimaan |
|---|---|---|
| INT-01 TU | [TU](../../apps/api/routes/api/tata_usaha.php), [master](../../apps/api/routes/api/master.php) | Buku induk membaca siswa dan pegawai yang sama. Impor Dapodik → bandingkan → pilih kolom → audit. Impor ulang tidak menduplikasi akun. Surat hanya memakai identitas terverifikasi. |
| INT-02 Kepegawaian | [HRM](../../apps/api/routes/api/hrm.php) | Guru ↔ pegawai ↔ akun → pengampu, wali kelas, absensi dan penggajian. Ubah penugasan efektif semester depan. Jadwal lama tetap ada, akses baru tepat waktu, satu pembayaran per hak. |
| INT-03 Kesiswaan | [Kesiswaan](../../apps/api/routes/api/kesiswaan.php) | Siswa ↔ wali ↔ riwayat rombel → jadwal, LMS, CBT, presensi dan tagihan. Uji pindah kelas di tengah semester, wali dicabut dan kelulusan dibatalkan. Riwayat terdahulu tetap utuh. |
| INT-04 Akademik | [Rapor](../../apps/api/app/Services/ReportCardService.php#L179) | Tahun, semester, kelas, mapel dan guru → jurnal → nilai, karakter, kehadiran, ekskul → rapor. Cocokkan rincian, nilai kosong dan nol. Koreksi setelah kunci wajib berizin dan tercatat. |
| INT-05 Keuangan | [Keuangan](../../apps/api/routes/api/finance.php), [anggaran](../../apps/api/routes/api/keuangan_workspace.php) | SPMB, bantuan, tagihan wali, payroll dan program → transaksi → laporan. Kirim pembayaran dua kali, batalkan satu transaksi sah dan cocokkan saldo, bukti, piutang serta rekap. |
| INT-06 Absensi | [Absensi](../../apps/api/routes/api/absensi_workspace.php), [akademik](../../apps/api/routes/api/academic.php) | Jadwal dan izin disetujui → rekap harian → wali, rapor, peringatan dini. Uji scan ganda, keterlambatan dan koreksi izin. Bedakan rekap siswa, pegawai dan kegiatan. |
| INT-07 Sarpras | [Fasilitas](../../apps/api/routes/api/facilities.php) | Ruang master ↔ jadwal, kegiatan, pemesanan dan perawatan. Dua pemesanan bentrok hanya satu disetujui. Tiket merujuk aset dan teknisi yang benar. |
| INT-08 Perpustakaan | [Pustaka](../../apps/api/routes/api/library_workspace.php) | Siswa aktif → anggota → pinjaman → stok dan pengembalian. Aktivasi ulang tidak menggandakan anggota. Kembalikan satu buku dua kali, stok hanya bertambah satu kali. |
| INT-09 BK | [BK](../../apps/api/routes/api/bk_workspace.php), [rujukan](../../apps/api/routes/api/counseling.php) | Pengaduan atau peringatan → pemeriksaan petugas → rujukan → tindak lanjut. Uji petugas di luar kasus. Identitas pelapor, catatan dan lampiran tidak muncul di pencarian umum atau notifikasi. |
| INT-10 SPMB | [Aktivasi](../../apps/api/app/Services/PPDBEnrollmentService.php#L160) | Daftar ulang → siswa, akun, wali, kelas, UKS dan anggota perpustakaan. Ulangi aktivasi dan uji dua saudara dengan wali sama. Rekonsiliasi pembayaran sebelum dan setelah aktivasi. |
| INT-11 Humas | [CMS](../../apps/api/routes/api/cms.php), [aduan](../../apps/api/app/Services/ComplaintService.php#L157) | Hanya kegiatan terbit untuk publik. Aduan sensitif menuju petugas terbatas. Uji pembatalan publikasi, pelacakan anonim dan pemisahan data alumni privat dari direktori publik. |
| INT-12 UKS | [UKS](../../apps/api/routes/api/uks_workspace.php) | Identitas siswa → profil kesehatan → kunjungan, obat dan rujukan. Uji aktivasi ulang, pencatatan obat dan pembatalan. Data medis rinci tidak mengalir ke rapor atau dashboard umum. |
| INT-13 Ekskul | [Ekskul](../../apps/api/routes/api/ekskul_workspace.php), [siswa](../../apps/api/routes/api/student_affairs.php) | Pendaftaran → anggota disetujui → jurnal, presensi dan evaluasi → rapor. Bandingkan kedua jalur pencatatan. Anggota keluar tidak dihitung dua kali atau mengubah rapor lama. |
| INT-14 Digital Learning | [CBT](../../apps/api/routes/api/cbt.php), [portal](../../apps/api/routes/api/portal.php) | Kelas → tugas atau ujian → koreksi → komponen nilai resmi → rapor. Uji ERP-02 dan ERP-03. Kunci jawaban tidak terkirim ke siswa. |
| INT-15 Pelaporan | [Persetujuan](../../apps/api/app/Services/Rpt/ApprovalService.php), [laporan](../../apps/api/routes/api/reports.php) | Cocokkan angka dashboard, ekspor dan transaksi dengan sekolah, semester serta tanggal yang sama. Dua persetujuan serentak menghasilkan satu keputusan sah dan jejak audit. |
| INT-16 Mutu · usulan | Menunggu INT-15, INT-17 | Bukti dari pemilik data → validasi → temuan → perbaikan. Uji bukti kedaluwarsa, ditolak dan sumber yang direvisi. Tidak menyalin isi kasus pribadi. |
| INT-17 Perencanaan · usulan | Menunggu INT-05, INT-15 | Sasaran → program → pos RKAS → realisasi → evaluasi. Total satu pos yang dipakai beberapa kegiatan tidak dihitung berulang. |
| INT-18 Layanan · usulan | Menunggu INT-01, INT-07, INT-09, INT-11 | Satu permohonan → satu unit penanggung jawab → status kembali ke pemohon. Dua tiket bernomor sama dari unit berbeda tidak tertukar. Aduan sensitif tidak masuk antrean umum. |

## 4. Template rapor dan surat

### Fondasi yang dipakai kembali

[ReportCardService](../../apps/api/app/Services/ReportCardService.php#L434) sudah memilih deskripsi berdasarkan rentang atau predikat dan merakit snapshot semester. [Unduhan rapor](../../apps/api/app/Services/ReportCardService.php#L1093) mengenali arsip disetujui atau terbit. [ReportPdfRenderer](../../apps/api/app/Services/Academic/ReportPdfRenderer.php) menggunakan Dompdf dan Blade untuk [rapor](../../apps/api/resources/views/reports/report-card.blade.php), [laporan bulanan](../../apps/api/resources/views/reports/progress-report.blade.php), [surat layanan](../../apps/api/resources/views/reports/tu-certificate.blade.php) dan [disposisi](../../apps/api/resources/views/reports/tu-disposition.blade.php). Jadikan tampilan sekarang sebagai versi awal. Bedakan template kalimat deskripsi, tata letak cetak, dan dokumen individual yang sudah disahkan.

### Cara operator membuat template yang diusulkan

1. Buka **Akademik → Penilaian & Rapor → Template Cetak** atau **Tata Usaha → Persuratan → Template Surat**. Pilih jenis, duplikasi versi bawaan, beri nama, tentukan unit, periode berlaku dan ukuran kertas. Kedua menu memakai komponen editor yang sama dengan izin terpisah.
2. Panel kiri berisi bagian yang diizinkan. Tengah menampilkan pratinjau per halaman. Panel kanan mengatur urutan, visibilitas bagian opsional, margin, logo, perataan, judul dan kolom. Bagian wajib diberi tanda terkunci. Sediakan pengurutan lewat tombol agar dapat dipakai dengan keyboard.
3. Sisipkan variabel lewat pemilih yang menunjukkan asal dan contoh fiktif. Larang ekspresi kode, HTML bebas, URL aset eksternal dan kueri data. Tolak variabel tak dikenal, aset milik sekolah lain dan isi yang tidak sesuai konteks dokumen.
4. Simpan draf → validasi → buat PDF contoh berwatermark → ajukan tinjauan → pejabat berwenang menyetujui → aktifkan pada tanggal efektif. Penolakan wajib menyimpan alasan. Maksimal satu versi aktif per sekolah, jenis, sasaran dan periode yang sama. Versi aktif diklon untuk revisi.
5. Pada penerbitan aktual, operator memilih kelas atau permohonan. Tampilkan sumber data, kesalahan per baris dan ringkasan siap cetak. Pratinjau tidak memakai nomor resmi. Persetujuan template tidak otomatis mengesahkan isi dokumen.
6. Simpan versi, snapshot, identitas penandatangan saat terbit, waktu, nomor bila relevan, referensi berkas, checksum dan status verifikasi. Unduh ulang mengambil arsip asli. Koreksi membuat edisi baru yang merujuk edisi lama. QR lama menunjukkan status dokumen sesuai kewenangan. Pembatalan penerbitan diaudit.

### TPL-01 · Rapor semester dan laporan bulanan

**Pemilik** kurikulum dan wali kelas, pengesahan oleh kepala sekolah sesuai alur yang berlaku. Gunakan data yang dibekukan untuk periode tersebut. Template tidak boleh mengubah nilai, rumus, predikat atau keputusan kelulusan.

| Bagian | Sumber | Aturan cetak |
|---|---|---|
| Kop, siswa, rombel, semester | Profil sekolah, buku induk, riwayat kelas | Gunakan kelas saat periode laporan, termasuk ketika siswa telah pindah |
| Mapel, nilai akhir, deskripsi | Buku nilai terkunci dan template deskripsi | Ulangi judul tabel tiap halaman. Tandai data belum lengkap, jangan ubah kosong menjadi nol |
| Kehadiran, ekskul, karakter, catatan | Rekap semester, keanggotaan dan evaluasi, wali kelas | Jangan menyertakan rincian UKS atau catatan konseling |
| Pengesahan | Pejabat, tanggal, QR dan nomor halaman | Sisakan ruang tanda tangan. QR hanya memverifikasi keaslian, tidak membuka PDF privat |

Contoh deskripsi dengan variabel yang telah didukung

> {nama_siswa} menunjukkan capaian yang baik dalam {tp_tertinggi} pada {mata_pelajaran}. Latihan berikutnya dapat difokuskan pada {tp_terendah}.

Sediakan juga pemilih `{nilai_akhir}`, `{predikat}`, dan `{kktp}`. Jangan tampilkan kalimat yang kehilangan isi ketika tujuan pembelajaran belum tersedia. Laporan bulanan menggunakan ringkasan satu halaman sesuai PRD. Bila teks melampaui ruang, tandai untuk koreksi sebelum terbit.

**Uji** dua semester, dua sekolah, nama dan catatan panjang, karakter khusus, banyak mapel, perpindahan kelas, tanpa ekskul, rapor terkunci, orang tua yang sudah dicabut aksesnya, cetak massal yang gagal sebagian, dan perbandingan PDF lama sesudah versi berubah. Target QA untuk 500 rapor kurang dari 10 menit perlu diuji terpisah.

### TPL-02 · Surat TU

Mulai dari surat keterangan aktif dan bukti legalisir. Pertahankan disposisi sebagai jenis tersendiri. Tambahkan SKL setelah ERP-01 dan keputusan resmi sekolah. Bedakan surat masuk yang diarsipkan dari surat keluar yang dibuat dan diberi nomor.

Contoh rancangan surat aktif berikut memakai **variabel usulan**. Redaksi resmi dan pola nomor perlu disahkan sekolah.

> {kop_sekolah}
>
> **SURAT KETERANGAN AKTIF**
>
> Nomor {nomor_surat}
>
> Yang bertanda tangan di bawah ini, {nama_pejabat}, selaku {jabatan}, menerangkan bahwa {nama_siswa}, NIS {nis}, terdaftar sebagai siswa aktif kelas {kelas} di {nama_sekolah} pada tahun ajaran {tahun_ajaran}.
>
> Surat ini diterbitkan untuk {keperluan}.
>
> {tempat_terbit}, {tanggal_terbit}  
> {jabatan}  
> {ruang_tanda_tangan}  
> {nama_pejabat} · {qr_verifikasi}

Ambil kop dan pejabat dari profil serta penugasan yang berlaku, siswa dan kelas dari master, keperluan dari permohonan yang diverifikasi. Nomor berasal dari konfigurasi TU yang ada. Reservasi nomor dalam transaksi pada penerbitan, kunci per seri dan periode, serta pakai kunci idempotensi agar klik ulang tidak menciptakan nomor lain. Jika render gagal, lanjutkan percobaan yang sama. Jangan mendaur ulang nomor surat yang dibatalkan.

**Uji** pemohon sendiri dan pengguna lain, siswa nonaktif, permohonan belum selesai, dua penerbit bersamaan, nomor lintas tahun, QR dicabut, teks berbahaya, logo hilang, PDF multipagina serta cetak ulang setelah pergantian kepala sekolah. Portal hanya dapat mengunduh dokumen miliknya yang telah memenuhi status layanan.

### TPL-00 · Kontrak teknis bersama

Rancang entitas logis keluarga template, versi, penugasan periode, dokumen terbit dan riwayat persetujuan. Inventarisasi kolom dan relasi existing terlebih dahulu. Gunakan kembali ID asli rapor atau layanan, penyimpanan privat, izin, penomoran, audit dan antrean. Dokumen lama tanpa versi tetap dibaca dari arsip. Uji migrasi aditif dan pengembalian tampilan lama tanpa menghapus riwayat. Definisikan operasi daftar, klon, validasi, pratinjau, tinjau, aktifkan, terbitkan dan cabut di PRD serta OpenAPI sebelum membuat rute baru. Perubahan lintas klien membutuhkan persetujuan.

## 5. Urutan pelaksanaan dan kriteria selesai

| Tahap | ID tugas dan pemilik | Dependensi serta hasil yang harus dibuktikan |
|---|---|---|
| 0 | QA-00 · QA dan tim platform | Bekukan revisi, siapkan DB pengujian terisolasi dan fixture dua sekolah. Simpan hasil bagian 6, inventaris rute → izin → service → data → klien. Catat selisih sebagai tiket dengan ID INT. |
| 1 | ERP-01 sampai ERP-05 · Kesiswaan, CBT, IAM, TU | Selesaikan temuan P0. Tunjukkan uji sebelum dan sesudah, termasuk pembatalan dan kegagalan antarservice. Tahan rilis pada jalur terdampak sampai lulus. |
| 2 | TPL-00 → TPL-01 dan TPL-02 · Akademik, TU | Setelah ERP-04 dan ERP-05. Setujui contoh sekolah, periksa PDF hasil nyata dengan data fiktif. Pilot satu kelas dan satu jenis surat. SKL menunggu ERP-01. |
| 3 | EXT-01 · Kesiswaan dan BK | Setelah INT-03, 09, 11. Lengkapi verifikasi kelulusan, riwayat ijazah dan pelacakan alumni. Pisahkan penanganan kasus dari poin. Bukti pengaduan hanya untuk petugas yang ditunjuk. |
| 3 | EXT-02 · Kesiswaan dan Keuangan | Setelah INT-03 dan 05. Wali mengajukan → petugas verifikasi → keputusan → penyaluran atau potongan → rekonsiliasi. Tolak duplikasi manfaat yang sama. Syarat seleksi dari sekolah. |
| 3 | EXT-03 · TU dan Akademik | ERP-06, INT-01 dan 07. Tambah kalender gabungan dengan ID sumber, rentang dan filter. Rekonsiliasi data pendidikan memakai pratinjau, alasan, validasi duplikat dan laporan kesalahan per baris. |
| 4 | INT-18 · Koordinator layanan | Katalog, antrean lintas unit, detail tiket, penugasan, tenggat dan laporan. Status tetap milik unit asal. Uji pengalihan, pengembalian, penyelesaian dan pemohon yang berbeda. |
| 5 | INT-17 · Pimpinan dan bendahara | RKJM → RKT → program → kegiatan → usulan RKAS → realisasi → evaluasi. Simpan PIC, periode, indikator, target dan capaian. Uji revisi program tanpa mengubah jurnal keuangan. |
| 6 | INT-16 · Tim mutu | Versi instrumen → indikator → pemilik bukti → verifikasi → audit → temuan → tindak lanjut dan penutupan. Hubungkan program INT-17. Uji penolakan, revisi, pembatasan akses, histori dan ekspor tersaring. |
| 7 | QA-01 · QA dan perwakilan unit | Jalankan seluruh INT, E2E-01 sampai E2E-10, uji beban, pemulihan dan UAT. Rilis bertahap dengan opsi menonaktifkan fitur baru tanpa memutus layanan lama. |

## 6. Bukti pemeriksaan dan syarat rilis

**Hasil lokal pada salinan kerja ini** mencakup 3.157 tes lulus dari rangkaian yang benar-benar dijalankan. Uji memakai konfigurasi pengujian, tanpa mengubah pengaturan produksi. Jalankan perintah dari folder aplikasi masing-masing.

| Lingkup | Cara uji | Hasil |
|---|---|---|
| Laravel · apps/api | `php vendor/bin/phpunit --testsuite Unit`, lalu Feature dan Concurrency secara terpisah | Unit 6/6, Feature 1.881/1.881, Concurrency 15/15. PostgreSQL lokal khusus pengujian. Total 16.925 asersi. |
| Web · apps/web | `npm run typecheck -- --incremental false`, `npm run lint`, `npm test -- --minWorkers=1 --maxWorkers=3 --reporter=dot` | Typecheck lulus, lint lulus dengan peringatan, 1.234/1.234 tes pada 171 berkas. Sejumlah panggilan API lokal ditolak sandbox selama Vitest. Hasil ini tidak membuktikan hubungan browser ke server aktif. |
| Build web | `npm run build` | Konfigurasi awal ditolak penjagaan jalur login admin. Build lulus dengan jalur dan rahasia gateway acak sementara khusus proses uji. Konfigurasi deployment belum diverifikasi. |
| Web CBT · apps/cbt | Typecheck tanpa incremental, lint, build | Ketiganya lulus. Build mengenali halaman masuk, belum membuktikan alur siswa dan pengawas sampai selesai. |
| Rust · apps/cbt-api | `cargo test --locked --offline`, `cargo fmt --check`, `cargo clippy --locked --offline --all-targets -- -D warnings` | 21/21 tes dan format lulus. Clippy gagal pada [proctor.rs](../../apps/cbt-api/src/proctor.rs#L392) karena perbandingan panjang dengan nol. Ganti asersi konstan dengan pengujian validasi alasan nyata. |
| Android · apps/mobile | Gradle 8.10.2, JDK 17, SDK lokal, `--offline testDebugUnitTest` | Kompilasi debug berhasil. Task unit menyatakan NO-SOURCE, nol uji dieksekusi. Tambah pengujian dan jalankan di perangkat atau emulator. |
| PHP · gaya kode | `php vendor/bin/pint --test --format=json` | Gagal. Antara lain urutan impor di routes/api/cbt.php dan format kelas di migrasi lama. Pisahkan koreksi gaya dari perubahan fungsional, jangan menulis ulang migrasi yang sudah dirilis. |
| Browser | `npm run test:e2e -- --list --reporter=list` | 68 skenario di 20 berkas terdaftar. [Skenario propagasi](../../apps/web/e2e/08-admin-to-portal-propagation.spec.ts#L56) menulis nilai. Eksekusi menunggu server uji yang terisolasi dari data operasional. |

### Bukti lintas modul yang dapat diulang

- [Aktivasi dan profil turunan](../../apps/api/tests/Feature/Integration/StudentLifecycleSyncTest.php) menguji sinkronisasi UKS dan anggota perpustakaan secara idempoten. [Pembayaran SPMB dan HRM](../../apps/api/tests/Feature/Integration/PpdbFinanceAndHrmSyncTest.php) mencakup keuangan pendaftaran dan pemetaan pegawai.
- [Kesiapan API](../../apps/api/tests/Feature/Integration/ApiIntegrationReadinessTest.php) mencakup data master, kelas, nilai, presensi, akses portal dan siklus CBT Laravel. Jalur Rust memerlukan pembuktian terpisah dengan basis data layanan dan konsumen nilai aktif.
- [Rapor dan QR](../../apps/api/tests/Feature/Integration/Tier33EraporKurikulumTest.php) mencakup deskripsi, PDF dan arsip. [Uji paralel PostgreSQL](../../apps/api/tests/Concurrency/Tier2PostgreSqlConcurrencyTest.php) mencakup pembayaran, nomor bukti, aktivasi, nilai dan pemesanan fasilitas. Belum membuktikan penerbitan nomor surat paralel.

### Rencana verifikasi sebelum menyatakan sistem siap

1. Siapkan basis data ERP dan CBT terisolasi, akun fiktif dua sekolah, dua wali, dua anak bersaudara, dua rombel, dua semester dan peran petugas terbatas. Pastikan URL web, API, autentikasi, worker, antrean, penyimpanan dan notifikasi hanya menunjuk sarana uji.
2. Jalankan [E2E-01–10](../../10_TESTING_QA.md#L24) beserta 68 skenario browser. Petakan setiap hasil ke INT dan revisi yang sama. Rekam lulus, gagal, dilewati dan alasan. Uji penerimaan, izin, rapor, CBT Rust, tiket, benturan ruangan, isolasi wali dan aduan anonim sampai tampilan terakhir.
3. Ulangi transaksi dengan koneksi terputus dan pemrosesan ganda. Bandingkan identitas, periode, jumlah, nominal dan status sebelum serta sesudah. Cocokkan perubahan data dengan audit. Bila berbeda, hentikan rilis alur tersebut dan simpan contoh fiktif yang dapat diulang.
4. Uji beban sesuai [target QA](../../10_TESTING_QA.md#L38), pemulihan cadangan di lingkungan terisolasi, kegagalan antrean, perangkat Android, unduhan PDF dan QR lewat perangkat berbeda. Hindari memuat nilai atau rincian sensitif dalam notifikasi dan log.
5. Minta validasi unit sekolah untuk format rapor, redaksi, pejabat dan nomor surat, kebijakan sesi ujian aktif, syarat kelulusan, bantuan, instrumen mutu dan aturan anggaran. Catat versi keputusan tanpa mengarang aturan sekolah.

**Format tiket** — ID · pemilik · dependensi · revisi · kondisi awal · langkah uji · hasil yang diharapkan · hasil aktual · bukti tersamarkan · risiko · pemulihan · peninjau.

**Syarat selesai setiap tiket** — uji normal, input tidak valid, tanpa login, tanpa izin, batas sekolah dan kepemilikan, percobaan ulang serta audit. Untuk UI sertakan kondisi memuat, kosong, gagal dan coba lagi. Perbarui PRD, OpenAPI dan klien bila kontrak berubah. Lint, typecheck, pengujian, build, tinjauan manusia dan UAT harus tercatat. Rilis hanya setelah temuan P0 ditutup dan seluruh alur kritis dibuktikan.
