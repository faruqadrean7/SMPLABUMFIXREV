# BE-ACD-03 · Rancangan absensi siswa

**Status usulan · Prioritas P0 · Modul Akademik**

Dokumen pendamping untuk sekolah dapat dibaca di [ringkasan dan contoh layar (PDF)](BE-ACD-03-rancangan-absensi-siswa.pdf). Rancangan ini belum mengubah aplikasi, basis data, atau kontrak API.

**Rekomendasi** — Mulai dari daftar kelas yang diisi guru. Tambahkan pemindai QR di gerbang setelah kartu dan perangkat lolos uji. Sekolah dapat memakai salah satu metode atau keduanya. Siswa tidak perlu membawa ponsel.

| Pertanyaan | 1. Tanpa mesin absensi | 2. Dengan pemindai QR |
|---|---|---|
| Siapa yang mencatat? | Guru di kelas atau petugas piket di gerbang | Petugas mengawasi siswa yang menunjukkan kartu pelajar |
| Apa yang diperlukan? | Portal di HP atau komputer yang sudah tersedia. Saat offline gunakan daftar cetak. | Kartu cetak, pemindai QR 2D, komputer gerbang, akun petugas dan koneksi ke portal |
| Apa yang dibuktikan? | Guru melihat siswa mengikuti pelajaran. Petugas dapat mengonfirmasi kedatangan secara manual. | Kartu dibaca saat siswa datang. Kehadiran di kelas tetap diperiksa guru. |
| Apa yang masuk rekap? | Status sesi, atau kedatangan bila dicatat di gerbang | Satu kedatangan per siswa per tanggal sekolah |

**Batas tahap pertama** — Kedatangan dan kehadiran per sesi pelajaran. Usulan ini belum mencakup pemindaian pulang. Pemindaian kedua pada hari yang sama selalu diperiksa sebagai pengulangan. Waktu pulang yang tidak tersedia ditampilkan sebagai tanda pisah.

## 1. Cara kerja di sekolah

### Metode 1 · Tanpa mesin absensi

1. Guru membuka **Portal Guru → Presensi**, memilih tanggal dan sesi mengajar. Bila ada dua pertemuan untuk kelas dan mata pelajaran yang sama, guru memilih jam yang benar. Portal memuat daftar siswa sesuai rombel pada tanggal itu.
2. Guru memeriksa kelas. Tombol **Tandai hadir** mengisi siswa yang belum ditandai saja. Izin dan sakit yang disetujui serta hasil koreksi tetap terlihat. Guru menandai pengecualian dengan **Sakit, Izin, Alpa, Terlambat**. Siswa yang belum diperiksa tetap **Belum dicatat**.
3. Guru meninjau jumlah per status, lalu menekan **Simpan presensi**. Misalnya, dari 36 siswa ada 32 hadir, 1 terlambat, 1 sakit, 1 izin dan 1 alpa. Jumlah harus cocok dengan daftar kelas. Data belum lengkap tidak boleh ditampilkan sebagai sesi selesai.
4. Bila sekolah ingin mencatat waktu tiba tanpa mesin, petugas memilih **Gerbang → Catat manual**, mencari siswa dalam sekolahnya, mencocokkan identitas dan mengonfirmasi kedatangan. Hanya pencatatan di gerbang yang menghasilkan waktu tiba.
5. Jika semua perangkat tidak tersedia, guru atau piket mencatat di daftar cetak terbatas. Saat portal pulih, petugas memasukkan data dengan penanda susulan, alasan, serta waktu sebenarnya bila diketahui. Waktu input disimpan terpisah. Ikuti prosedur sekolah untuk pengamanan lembar tersebut.

### Metode 2 · Pemindai QR kartu pelajar

1. Petugas masuk dengan akun masing-masing, membuka **Absensi → Gerbang → Pindai kartu**, memeriksa sekolah, tanggal, jam perangkat terhadap jam server dan koneksi. Gunakan satu pemindai per jalur saat uji awal.
2. Siswa menunjukkan kartu. Usulan perangkat adalah pemindai QR **2D USB dengan mode papan ketik (HID)** yang mengirim hasil baca diikuti Enter. Uji model nyata sebelum membeli banyak unit, termasuk pada kartu yang sudah dilaminasi.
3. Portal menerima kode pada kolom khusus, mengirim satu permintaan dan menunggu respons. Server memeriksa akses petugas, sekolah, kartu aktif, status siswa, hari sekolah, izin dan kedatangan yang sudah tersimpan. Petugas mencocokkan siswa dengan kartu untuk mencegah titip absen.
4. Portal menampilkan **Masuk tercatat**, **Terlambat**, **Sudah tercatat**, atau **Perlu diperiksa**. Bunyi pemindai hanya berarti kode terbaca. Petugas menunggu hasil dari server. Setelah selesai, layar membersihkan data siswa dan mengembalikan fokus ke kolom pindai.
5. Jika kartu tertinggal, rusak atau ditolak, pindahkan siswa ke jalur manual. Petugas memverifikasi identitas dan memilih alasan. Bila koneksi putus, periksa hasil permintaan terakhir sebelum mencatat ulang. Jangan menyimpan kode QR di peramban untuk dikirim belakangan.

**Contoh satu hari** — Kartu siswa uji dipindai pukul 06.52. Pemindaian ulang pukul 06.54 menampilkan jam pertama. Guru mencatat hadir pada dua sesi. Rekap menampilkan **1 hari hadir, 1 kedatangan, 2 sesi**. Jika hanya dua sesi itu yang dicatat, rekap tetap satu hari dan jam gerbang kosong. Jam contoh ini tidak menetapkan batas terlambat.

## 2. Aturan saat data bertemu

| Kejadian | Keputusan yang diusulkan |
|---|---|
| Hanya ada catatan kelas | Gunakan aturan harian yang sudah ada. Jangan membuat baris gerbang atau menebak jam datang. |
| Hanya ada catatan gerbang | Tampilkan kedatangan dan status harian. Sesi yang belum diisi tetap kosong. |
| Masuk gerbang tetapi alpa pada satu sesi | Pertahankan keduanya. Wali kelas memeriksa perbedaan. Jangan menandai semua pelajaran hadir. |
| Siswa belum dipindai dan kelas belum diisi | Tampilkan **Belum dicatat**. Wali kelas memeriksa izin dan mengonfirmasi alpa jika sesuai. Tanpa bukti tidak ada alpa otomatis. |
| Sudah ada izin/sakit yang disetujui, lalu siswa datang | Tahan perubahan otomatis. Catat konflik untuk wali kelas, termasuk bila persetujuan datang sesudah pemindaian. Petugas gerbang tidak perlu melihat alasan medis. |
| Kedatangan dicatat manual lalu QR dibaca, atau sebaliknya | Kembalikan hasil yang sudah ada beserta jam pertama. Hanya koreksi berizin dengan alasan dapat mengubahnya. Jika status bertentangan, minta pemeriksaan. |
| Kartu hilang, dicabut, tidak dikenal atau milik sekolah lain | Tolak tanpa menampilkan identitas. Verifikasi manual. Petugas berwenang mencabut kartu hilang dan menerbitkan pengganti. |
| Dua gerbang membaca kartu bersamaan atau respons hilang | Satu penyimpanan berhasil. Permintaan lain membaca catatan tersebut. Tidak ada perhitungan, audit keberhasilan atau notifikasi ganda. |
| Pemindai mati atau jaringan putus | Pakai input manual jika portal terhubung. Jika seluruh jaringan putus, gunakan daftar cetak lalu cocokkan dengan data server sebelum input susulan. |

**Rekap** — Kelompokkan dahulu per siswa dan tanggal lokal sekolah. Pertahankan perilaku [AttendanceAggregator](../apps/api/app/Services/Academic/AttendanceAggregator.php) untuk data yang sudah sah. Gerbang menjadi acuan harian jika tersedia. Tanpa gerbang, urutan prioritas sesi saat ini adalah hadir → terlambat → sakit → izin → alpa. Terlambat dihitung hadir dalam persentase dan ditampilkan terpisah. Detail per sesi tetap tersedia meskipun status harian berbeda. Jangan mengubah rumus rapor. Tandai selisih yang masih perlu diperiksa sebelum menutup rekap.

**Jam kedatangan** — Simpan waktu kejadian dalam UTC dan gunakan zona sekolah untuk tanggal serta tampilan. Server menghitung keterlambatan dari jadwal dan toleransi yang disepakati. Jangan menerima jumlah menit terlambat dari pemindai. Bila aturan belum ditetapkan, tampilkan waktu kedatangan untuk verifikasi manual dan jangan menetapkan keterlambatan otomatis. Waktu kedatangan tidak diketahui harus tetap kosong.

## 3. Layar dan kewenangan

| Pengguna | Tampilan dan tindakan |
|---|---|
| Guru mata pelajaran | Daftar siswa pada sesi tugasnya. Lihat petunjuk gerbang, periksa fisik, tandai status dan simpan. |
| Petugas piket | Mode pindai dan manual khusus sekolahnya. Lihat hasil terakhir seperlunya, tanpa nomor wali, NISN, atau rincian izin. |
| Wali kelas | Tinjau siswa belum dicatat, konflik dan izin di kelas perwaliannya. Koreksi sesuai kewenangan dengan alasan wajib. |
| Operator berwenang | Terbitkan, cabut dan ganti kartu di sekolahnya. Ekspor rekap sesuai izin, kelas dan periode, dengan audit. |
| Siswa dan orang tua | Siswa melihat datanya sendiri. Wali melihat anak tertaut. Tampilkan jam masuk, status harian, rincian sesi dan rekap bulanan/semester. |

**Antarmuka** — Sediakan keadaan memuat, kosong, gagal, coba lagi, menyimpan, dan sudah tersimpan. Tampilkan hasil dengan teks serta warna kontras. Pemindai aktif hanya saat kolom khusus berfokus. Cegah pemindaian masuk ke kolom pencarian atau catatan. Saat sesi petugas berakhir, kunci layar dan hapus tampilan terakhir.

## 4. Temuan pada kode yang menjadi dasar rancangan

Tinjauan statis pada revisi `c4d3184`. Jalur berikut berada di bawah `/api/v1`. Status ini menggambarkan sumber yang diperiksa, belum membuktikan perilaku perangkat di sekolah.

| Bagian | Yang terlihat di repositori | Tindak lanjut |
|---|---|---|
| [Portal guru](../apps/web/src/app/%28portal%29/portal/guru/presensi/page.tsx) dan [controller guru](../apps/api/app/Http/Controllers/Api/V1/Teacher/TeacherAttendanceController.php) | Layar menawarkan empat status. Controller mengenali `terlambat`. Layar memilih jadwal pertama yang sesuai kelas dan mapel. | Tambah pilihan terlambat dan pemilih sesi yang tepat. Tolak status asing dan siswa di luar rombel. |
| [Rute akademik](../apps/api/routes/api/academic.php) dan [layanan akademik](../apps/api/app/Services/AcademicAttendanceService.php) | `POST /attendances` untuk sesi, `POST /attendances/daily` untuk gerbang dan `GET /attendances/recap` untuk hitungan baris. Rute guru ada di [portal](../apps/api/routes/api/portal.php) melalui `POST /me/teacher/attendance/sessions`. | Pertahankan klien lama. Cocokkan perbedaan dengan nama `/bulk` dan `/summary` dalam PRD sebelum menyepakati kontrak. Pisahkan hitungan sesi dari jumlah hari. |
| [Rute QR](../apps/api/routes/api/absensi_workspace.php) dan [layanan absensi](../apps/api/app/Services/Academic/AbsensiWorkspaceService.php) | `POST /absensi/qr-check-in` mencari **sesi** berdasarkan kode/ID. Identitas orang dikirim terpisah. Jika ada siswa, sinkronisasi dapat memperbarui status gerbang yang sudah ada. | Beri alur khusus untuk QR **kartu**. Pakai satu aturan penulisan gerbang untuk manual, pemindaian kartu dan jalur lama yang menyinkronkan siswa. |
| [Cetak kartu](../apps/api/app/Services/Academic/ReportPdfRenderer.php), [API kartu digital](../apps/api/app/Http/Controllers/Api/V1/Student/MeStudentPortalController.php), [portal siswa](../apps/web/src/app/%28portal%29/portal/siswa/dokumen/page.tsx) | QR PDF memuat ID siswa, NIS dan NISN. Kode digital memakai format berbeda. Modal web menampilkan ikon dan teks. | Uji kartu cetak dengan format baru. Bila kartu digital disetujui, gunakan QR yang benar-benar dapat dibaca dan mengikuti aturan pencabutan yang sama. |
| [Portal orang tua](../apps/web/src/app/%28portal%29/portal/ortu/presensi/page.tsx) dan [API anak](../apps/api/app/Http/Controllers/Api/V1/MeChildController.php) | Ada label RFID. Metode `attendance` menghitung baris, membaca jam dari `created_at` dan memetakan status terlambat ke jalur bawaan `unexcused`. | Gunakan label “Kehadiran anak”, waktu kejadian terverifikasi dan rekap harian. Pastikan terlambat tidak muncul sebagai alpa. |
| [Sinkronisasi izin](../apps/api/app/Services/AcademicAttendanceService.php) | `synchronizeApprovedLeaveToKbm` memperbarui sesi yang sudah ada ke `izin`, termasuk ketika jenis permohonan perlu dibedakan. | Uji izin dan sakit sebelum/sesudah sesi, termasuk pembatalan. Jangan membuat jam masuk dari surat izin. Sepakati pemetaan dengan pemilik BE-ACD-04. |

## 5. Rencana teknis setelah persetujuan

### Kartu, pemindai, dan privasi

- Gunakan pengenal kartu acak, berversi, dapat dicabut dan tidak mengandung nama, nomor induk, atau ID siswa. Simpan hanya nilai hash kode untuk pencarian. Untuk cetak ulang, terbitkan kode baru dan cabut kode lama. Jangan mencantumkan kode dalam URL, log, analitik, audit, atau contoh data.
- Kartu cetak menjadi prioritas. Inventarisasi kartu lama dan layanan lain yang membacanya. Uji penggantian kartu atau stiker QR sekolah yang menutup kode lama sebelum perluasan. Selama transisi, layani kartu lama melalui verifikasi manual. Jangan menerima nomor induk mentah sebagai bukti masuk.
- QR statis dapat difoto. Tempatkan petugas pada jalur pindai dan cocokkan pemegang dengan identitas kartu. Batasi rincian hasil ke layar petugas, lalu bersihkan. Perubahan kebijakan privasi, masa simpan dan penggunaan data tambahan menunggu keputusan sekolah.

### Data dan kontrak usulan

| Komponen | Rencana |
|---|---|
| `attendances` | Pertahankan [keunikan siswa per jurnal](../apps/api/database/migrations/2026_10_07_000005_create_academic_schedule_attendance_lms_tables.php) dan [indeks unik PostgreSQL untuk gerbang](../apps/api/database/migrations/2026_10_29_000031_add_native_db_constraints.php) pada siswa + tanggal saat `source = 'gerbang'`. Usulkan kolom opsional `arrived_at` dan `entry_method` untuk waktu kejadian dan metode. Jangan mengisi jam historis dengan waktu pembuatan baris. |
| `student_attendance_cards` (usulan baru) | Relasi sekolah, siswa, hash kode unik, versi, waktu terbit dan pencabutan. Validasi bahwa siswa aktif dan sesuai sekolah saat menerbitkan maupun menerima kartu. |
| [`attendance_scan_logs`](../apps/api/database/migrations/2026_12_05_000006_create_absensi_operational_tables.php) | Evaluasi penambahan referensi siswa, catatan gerbang, hasil dan ID permintaan. Kolom nama saat ini wajib. Rencanakan penanda generik untuk alur baru agar tidak menyalin identitas. Pisahkan log operasional dari rekap resmi. |
| `POST /attendances/card-check-in` (usulan baru) | Kirim kode kartu melalui HTTPS dalam badan permintaan dan `Idempotency-Key` pada header. Server menentukan siswa, sekolah, waktu, metode dan status. Usulan respons mencakup hasil, jam pertama, status dan identitas minimum sesuai akses. |
| Koreksi dan laporan | Pisahkan koreksi dari input biasa. Periksa versi data agar pembaruan lama tidak menimpa koreksi. Audit aktor, waktu, alasan, dan nilai sebelum/sesudah secara terbatas. Sepakati keluaran rekap harian secara terpisah dari statistik sesi. |

**Urutan simpan** — Autentikasi dan pemeriksaan hak akses → validasi kartu atau siswa → penentuan tanggal lokal → transaksi yang memeriksa ulang status siswa, kartu, izin dan kedatangan → simpan atau baca hasil pertama → audit → konfirmasi setelah transaksi berhasil. Gunakan kunci idempotensi yang sama saat mengulang permintaan, tolak perubahan isi dengan kunci yang sama. Untuk dua kunci berbeda, tangani benturan indeks unik secara atomik. Jangan mengandalkan pemeriksaan di layar saja.

**Batas akses** — Pertahankan pemeriksaan `academic.attendance.read` dan `academic.attendance.write` sesuai operasi. Tambahkan pemeriksaan tugas gerbang, kelas, sekolah dan relasi anak di server. Tolak jika cakupan tidak dapat ditentukan. Daftar pencarian petugas hanya mengembalikan data identifikasi minimum. Terapkan pembatasan laju, lindungi sesi petugas dan catat koreksi serta ekspor. Bila notifikasi diaktifkan, kirim pesan umum sekali setelah penyimpanan berhasil.

**Kontrak belum disetujui** — Semua nama baru di atas adalah usulan. Sebelum pengembangan, selaraskan PRD, OpenAPI dan klien web/Android dengan persetujuan pemilik kontrak. Gunakan migrasi Laravel baru yang kompatibel mundur. Jangan mengedit migrasi lama.

## 6. Urutan pelaksanaan

Kerjakan tiap ID dalam perubahan terpisah. Sebelum memulai, periksa akun dan hak akses, siswa aktif, relasi anak, keanggotaan rombel, penugasan, jadwal serta jurnal. Acuan dependensi ada di [PRD backend](../04_PRD_BACKEND.md) untuk BE-MST-02/04/05/06 dan BE-ACD-01/02/04.

| Tahap | Pekerjaan | Syarat melanjutkan |
|---|---|---|
| 1. Manual | BE-ACD-03 menyatukan pemeriksaan penulisan dan rekap. ADM-ACD-03 menyempurnakan pilihan sesi, lima status, daftar cetak dan koreksi. | Satu kelas dapat beroperasi seharian tanpa pemindai. Jumlah siswa dan rekap cocok. |
| 2. Kartu | Koordinasikan penerbitan, pencabutan dan cetak dengan ADM-MST-02. Uji pada perangkat sungguhan memakai kartu uji. | Kode baru terbaca. Kartu lama dan kartu yang dicabut ditolak. Cara penggantian disepakati. |
| 3. Gerbang | BE-ACD-03 memproses kartu dan mencegah duplikasi. ADM-ACD-03 menyediakan layar pindai dan tombol manual. | Uji satu jalur dengan petugas. Cocokkan daftar manual, jumlah kedatangan dan siswa bermasalah. |
| 4. Rekap dan perluasan | ORT-ACD-01 menyajikan hasil untuk anak tertaut. Verifikasi klien mobile terkait. Latih piket, guru, wali kelas dan operator. | Sekolah menyetujui hasil uji, selisih telah ditinjau dan prosedur saat alat gagal sudah dicoba. |

**Menentukan jumlah jalur** — Hitung laju siswa pada jam tersibuk dan ukur waktu layanan satu siswa dari antrean hingga hasil tampil, termasuk verifikasi petugas. Contoh simulasi, 300 siswa dalam 15 menit berarti 20 siswa/menit. Jika hasil uji rata-rata 4 detik per siswa, kapasitas teoretis satu jalur 15 siswa/menit. Mulai simulasi dengan dua jalur dan pisahkan penanganan kartu bermasalah. Sesuaikan dengan pengukuran sekolah sebelum belanja.

**Bila uji gerbang gagal** — Hentikan mode pindai, lanjutkan metode manual, pertahankan catatan yang sudah berhasil dan cocokkan setiap selisih sebelum mengaktifkan kembali pemindai. Jangan menghapus atau mengimpor ulang semua presensi.

## 7. Kriteria penerimaan yang harus diuji

Seluruh skenario berikut masih berupa rencana uji. Gunakan data fiktif dan awali nama uji dengan ID fitur terkait.

| AC | Skenario | Hasil yang diharapkan |
|---|---|---|
| AC1 | Guru mengisi 36 siswa termasuk 4 pengecualian, lalu membuka ulang sesi | Jumlah dan lima status tepat. Sesi lain tidak berubah. Target mobile MOB-GRU-03 di bawah 60 detik. |
| AC2 | Kartu sah, tepat sebelum, tepat pada dan sesudah batas terlambat, serta pergantian tanggal lokal | Jam server dan aturan sekolah menentukan hasil. Tidak ada penggeseran tanggal. |
| AC3 | Dua pemindai bersamaan, Enter ganda, respons hilang, manual lalu QR dan QR lalu manual | Satu baris gerbang, satu jam pertama, tanpa efek samping ganda. Uji konkurensi pada PostgreSQL. |
| AC4 | Kartu rusak, dicabut, sekolah lain, siswa nonaktif, format salah, QR sesi dipakai sebagai kartu | Tidak ada catatan hadir. Pesan penolakan tidak membocorkan identitas. |
| AC5 | Tanpa login, izin baca saja, guru di luar kelas, wali membuka anak lain, petugas lintas sekolah | 401 untuk sesi tidak sah. 403 atau 404 sesuai kebijakan cakupan. Tidak ada data bocor atau berubah. |
| AC6 | Izin/sakit disetujui sebelum dan setelah input guru, lalu kartu dipindai | Jenis izin tetap dapat dibedakan. Konflik diperiksa. Koreksi mensyaratkan alasan dan jejak audit. |
| AC7 | Satu siswa punya satu kedatangan dan dua sesi. Siswa kedua hanya punya catatan kelas. | Rekap menghitung satu hari untuk masing-masing siswa. Riwayat, rekap bulanan/semester dan ekspor selaras. Jam kosong tetap kosong. |
| AC8 | Tidak ada data, atau ada kedatangan terlambat | Tidak ada alpa otomatis. Portal orang tua menampilkan keterlambatan dengan benar dan hanya untuk anak tertaut. |
| AC9 | Koneksi putus saat menyimpan, pindah ke daftar cetak, lalu input susulan | Status belum pasti terlihat. Hasil server diperiksa. Riwayat membedakan jam kejadian dan waktu input tanpa duplikasi. |
| AC10 | Pemindai nyata, kartu cetak, pergantian petugas dan antrean pagi | Identitas siswa sebelumnya bersih, fokus kembali, kegagalan terbaca jelas, kapasitas jalur terukur. |

Perluas [AttendanceTest](../apps/api/tests/Feature/Academic/AttendanceTest.php), [AbsensiWorkspaceTest](../apps/api/tests/Feature/Academic/AbsensiWorkspaceTest.php) dan [uji antarmuka](../apps/web/src/test/absensi-workspace.test.tsx). Tambahkan uji integrasi portal guru dan orang tua, E2E-04 dan E2E-09. Jalankan lint, pemeriksaan tipe, uji kontrak, build dan uji pengguna sebelum rilis.

## 8. Keputusan sekolah sebelum penerapan

1. **Jam masuk** — Tentukan jadwal per hari atau rombel, toleransi, aturan tepat di batas dan hari khusus.
2. **Kewenangan** — Tentukan siapa yang bertugas di gerbang, memutuskan konflik, mengesahkan alpa, mengoreksi jam dan menutup hari.
3. **Kartu** — Pastikan apakah kartu sudah beredar, layanan apa saja yang membacanya, dan apakah penggantian cetak atau stiker memungkinkan. Gunakan kartu uji tanpa data siswa nyata.
4. **Operasional** — Ukur arus siswa, periksa komputer, listrik, koneksi dan model pemindai. Sepakati apakah kedatangan saja cukup untuk tahap pertama.

### Acuan proyek

[PRD admin dan portal](../06_PRD_SYSTEM_ADMIN.md) · [PRD mobile](../07_PRD_MOBILE.md) · [Skema data](../08_DATABASE_SCHEMA.md) · [Keamanan dan privasi](../09_SECURITY_PRIVACY.md) · [Pengujian dan QA](../10_TESTING_QA.md) · [Standar teknologi](../02_TECH_STACK.md)

### Riwayat dokumen

Versi 1.0 — Usulan alur manual dan pemindai QR kartu pelajar untuk BE-ACD-03.
