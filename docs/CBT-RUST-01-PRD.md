# CBT-RUST-01 · PRD LabUM Exam

Versi 1.0 · Draf tinjauan sekolah · Pemilik keputusan akademik adalah sekolah. Lingkup dokumen mencakup produk, pengalaman pengguna, data, batas layanan, operasi dan uji penerimaan.

[Peta halaman enam peran](CBT-RUST-01-HALAMAN.md) · [Arsitektur dan skenario gangguan](CBT-RUST-01-RENCANA.md) · [Simulasi siswa](../design/cbt-siswa/index.html) · [Galeri](../design/cbt-siswa/galeri.html)

## 1. Hasil yang diinginkan

Siswa yang telah login membuka Ujian CBT di portal dan langsung menuju konfirmasi, atau melanjutkan sesi yang masih berjalan. Guru menyiapkan soal sampai koreksi di CBT. Pengawas menangani masalah tanpa mengakses kunci. Sekolah menerima hasil final yang dapat dilacak dan tidak tercatat dua kali.

Batas produk mencakup web browser komputer lab, Chromebook, tablet dan ponsel. Android membuka browser. Aplikasi sekolah menguasai identitas, penugasan, komponen, buku nilai, penguncian dan rapor. CBT menguasai pelaksanaan, jawaban, koreksi dan bukti. Tidak ada dashboard siswa, pendaftaran akun mandiri, biometrik, pembayaran atau perubahan rumus rapor dalam lingkup ini.

## 2. Sasaran rilis dan urutan prioritas

- P0 merupakan syarat ujian sekolah pertama. Semua peserta mendapat versi paket yang sah. Tidak ada kunci pada respons siswa, jawaban yang sudah diakui hilang atau nilai ganda. Pengiriman dapat ditelusuri sampai bukti sekolah.
- P1 mencakup analisis lanjutan, remedial, pengayaan, berita acara PDF dan anomali perangkat. Pengiriman nilai dasar diprioritaskan P0 karena tujuan integrasi sekolah.
- P2 mencakup server lokal ketika WAN mati. Pada P0, koneksi ke server CBT masih diperlukan untuk konfirmasi penyimpanan. Gangguan portal setelah sesi aktif tidak menghentikan ujian.
- Ukur rasio mulai berhasil dari peserta valid, durasi siap mengerjakan, latensi simpan, jumlah percobaan pulih, hasil berselisih, dan waktu antrean tertua. Pisahkan gangguan sistem dari token salah dan ketidakhadiran.

## 3. Kebutuhan fungsional dan kriteria penerimaan

Setiap ID berikut adalah subpersyaratan CBT-RUST-01. Perincian layar dan tanggung jawab ada di peta halaman.

| ID | Kebutuhan | Bukti lulus |
|---|---|---|
| F01 P0 | Login langsung atau SSO portal, termasuk tautan lama. Tujuan internal diperiksa server. | Satu ujian membuka konfirmasi, sesi aktif dipulihkan, nol menampilkan instruksi, beberapa membuka pemilih. Tidak ada dashboard atau autofokus yang memulai timer. |
| F02 P0 | Sinkronisasi master menurut sekolah dan ID stabil. Impor bertahap dengan pratinjau perubahan dan waktu terakhir. | Impor ulang tidak menduplikasi. Konflik atau penugasan hilang ditandai. Perubahan kelas tidak mengubah snapshot ujian aktif. |
| F03 P0 | Bank soal berversi, filter, duplikasi, draf, pratinjau dan finalisasi. | Butir terpakai hanya dapat direvisi lewat versi baru. Media privat dan formula dapat dipreview. Kunci tidak muncul pada proyeksi siswa. |
| F04 P0 | Template Word/Excel, validasi struktur, opsi, kunci dan lampiran. | Berkas salah ditolak dengan alasan per baris. Tampilkan ringkasan sebelum commit. Impor gagal tidak meninggalkan paket setengah jadi. |
| F05 P0 | Wizard ujian, kisi-kisi, mode manual atau acak, paket A/B, bobot, aturan hasil, jadwal WIB, akomodasi peserta. | Cegah terbit bila butir kurang, duplikat, media gagal, durasi salah atau jadwal bentrok. Simulasi tidak mencatat nilai asli. |
| F06 P0 | Ruang, sesi, kartu ujian, pengawas, token berumur terbatas dan rotasi. | Kapasitas diperiksa. Peserta ruang lain ditolak. Token lama gagal untuk mulai baru, peserta aktif tetap bekerja. |
| F07 P0 | Verifikasi keanggotaan, ruang dibuka, waktu server, token, satu sesi aktif dan satu perangkat penulis. | Dua klik bersamaan menghasilkan satu percobaan. Timer berjalan sesudah server menyetujui mulai. Resume tidak menambah durasi. |
| F08 P0 | Enam tipe soal, stimulus bersama, media, navigasi, tanda ragu dan daftar nomor. | Urutan tetap saat muat ulang. Perubahan terlihat pada nomor dan ringkasan. Benar/salah dan pasangan parsial dihitung belum lengkap. |
| F09 P0 | Autosave dengan penundaan 500 ms setelah perubahan, kirim saat berpindah, antrean tertunda dan sambung ulang. | Respons lama tidak menimpa perubahan baru. Status tersimpan hanya setelah commit. Saat jaringan putus siswa mengetahui jumlah belum diterima. |
| F10 P0 | Hitung mundur berdasarkan tenggat server. Tinjau, konfirmasi, kirim manual, paksa selesai dan tutup otomatis. | Balapan penutupan menghasilkan satu bukti. Bila respons hilang, cek status dan ulangi dengan ID sama. Hasil tetap hanya-baca setelah selesai. |
| F11 P0 | Sinyal tab tersembunyi, blur, keluar layar penuh, peringatan dan kunci sesuai aturan. | Sinyal berdekatan dari satu kejadian tidak dihitung berulang. Tampilkan alasan umum. Pengawas berwenang dapat membuka kunci dengan alasan tanpa menghapus jawaban. |
| F12 P0 | Monitor langsung, kehadiran, detail insiden, alih perangkat, reset login, waktu tambahan, buka kunci, paksa selesai. | Uji ruang lain ditolak. Aksi terekam sebelum dan sesudah. Perangkat lama tak dapat menulis. Reconnect memulihkan status ruang. |
| F13 P0 | Koreksi otomatis sesuai aturan versi paket, alternatif isian, antrean uraian, rubrik, catatan dan progres. | Jawaban uraian tertunda tidak dinilai nol. Tolak skor di luar batas. Dua pemeriksa tidak dapat menimpa tanpa tinjauan konflik. |
| F14 P0 | Pratinjau, persetujuan, pengiriman hasil dan rekonsiliasi per peserta. | Nilai nol sah terkirim. Absen atau tertunda dikecualikan. Kiriman ulang, komponen salah, nilai manual dan periode terkunci diuji. |
| F15 P0 | Rilis hasil siswa terpisah dari pengiriman ke sekolah. | Sebelum jadwal rilis, URL langsung tidak membocorkan skor. Sesudahnya siswa hanya melihat hasil sendiri yang diizinkan. |
| F16 P1 | Analisis butir dan CP, ekspor terbatas. | Tampilkan populasi yang dihitung dan data tidak cukup. Nilai statistik diverifikasi terhadap contoh hitung yang disetujui sekolah. |
| F17 P1 | Remedial dan pengayaan memakai paket lain. | Guru memeriksa daftar, KKTP dan kebijakan nilai sebelum publikasi. Pertahankan hasil awal dan riwayat percobaan. |
| F18 P1 | Berita acara dan laporan ruang. | PDF cocok dengan presensi, catatan, intervensi dan jumlah akhir. Ekspor tercatat dalam audit. |
| F19 P1 | Sinyal pergantian jaringan dan perangkat yang disetujui sekolah. | Insiden ditinjau manusia. Ganti IP saja tidak mengunci siswa. |
| F20 P2 | Pelaksanaan melalui server sekolah dan rekonsiliasi pusat. | Satu otoritas penulis per sesi. Uji WAN terputus dan pengiriman berulang sebelum aktivasi. |

## 4. Kontrak pengalaman siswa

| Tipe | Input | Penilaian dan kelengkapan |
|---|---|---|
| PG | Radio dengan label dapat ditekan | Satu opsi sah. |
| PG kompleks | Checkbox, petunjuk jumlah jika ditetapkan | Periksa batas pilihan. Skor parsial mengikuti paket. |
| Benar/salah | Satu kelompok radio per baris | Semua baris perlu jawaban untuk status lengkap. |
| Menjodohkan | Select per pasangan, drag opsional | Aturan pemakaian ulang opsi mengikuti butir. Semua sisi kiri harus terisi. |
| Isian | Teks atau angka sesuai pengaturan | Validasi format. Normalisasi dan toleransi hanya sesuai aturan guru. |
| Uraian | Area teks dengan pemformatan yang diizinkan | Abaikan isian spasi saja. Tampilkan batas jika ada. Rubrik hanya untuk pemeriksa. |

Urutan prioritas setelah verifikasi adalah sesi aktif atau terkunci, bukti jika meminta sesi selesai, kemudian ujian yang layak dimulai. Kembali browser tidak boleh mengaktifkan sesi yang selesai. Tanda ragu berdiri sendiri sehingga jumlah ragu dapat tumpang tindih dengan jumlah terjawab. Sebelum submit, tampilkan nomor kosong, parsial, ragu dan tertunda. Beri kesempatan kembali. Penutupan karena tenggat memakai jawaban terakhir yang diakui. Jangan mengklaim sukses jika server belum mengonfirmasi.

Komputer lab memakai panel nomor di kanan. Ponsel memakai dialog daftar nomor. Header memuat peserta, mapel, koneksi, waktu dan penyimpanan. Gunakan navigasi keyboard, urutan fokus logis, dialog yang mengembalikan fokus, kontrol sentuh minimal 44 px, kontras teks normal 4,5:1 dan zoom 200%. Status selalu punya label. Pembaca layar menerima peringatan penting tanpa membacakan timer setiap detik. Media gagal dapat dicoba lagi dan dilaporkan ke pengawas tanpa kehilangan jawaban.

## 5. Model keadaan dan integritas

- Ujian melewati draf → tervalidasi → terbit → berlangsung → ditutup → diarsipkan. Pembatalan sebelum mulai perlu alasan. Setelah ada sesi aktif, penanganan insiden mempertahankan percobaan dan bukti.
- Ruang melewati persiapan → dibuka → ditutup. Penutupan menampilkan sesi belum selesai dan meminta keputusan petugas berwenang.
- Percobaan melewati belum mulai → aktif ⇄ terkunci → selesai. Gangguan koneksi menjadi atribut terpisah. Tenggat tetap berjalan saat terkunci kecuali ada kompensasi resmi. Sesi aktif maupun terkunci bisa difinalisasi server. Reset login tidak menghapus percobaan.
- Jawaban melewati berubah → menunggu → diterima atau konflik. Unik per percobaan dan versi butir. Gunakan ID operasi dan revisi monoton. Tolak butir di luar paket, opsi asing, sesi lama atau kiriman lewat tenggat. Periksa revisi akhir sebelum konfirmasi submit.
- Hasil melewati menunggu koreksi → siap ditinjau → disetujui → antre → diterima atau perlu tindakan. Perubahan kunci dan skor memerlukan versi baru, alasan dan persetujuan. Simpan skor awal.
- Simpan UTC dan tampilkan WIB. Server menetapkan deadline dengan kebijakan penutupan ruang, durasi dan akomodasi yang disetujui. Perubahan jam perangkat tidak mengubah hak menjawab.

## 6. Rancangan layanan dan data

Satu backend Rust modular dengan Axum, Tokio dan SQLx. PostgreSQL khusus CBT, storage media privat, web React/Vite terpisah dari bundel admin. Pekerja untuk finalisasi tenggat, koreksi, sinkronisasi dan ekspor. Pisahkan kapasitas tugas berat dari simpan jawaban. WebSocket untuk perubahan ruang, HTTP untuk perintah dan pemulihan snapshot. Redis dievaluasi setelah pengukuran.

| Kelompok data | Relasi dan batas |
|---|---|
| Referensi sekolah | ID institusi, akun, penugasan, kelas, peserta, mapel, semester, komponen dan periode. Snapshot minimal per penerbitan. |
| Konten | Bank → butir → versi → opsi atau media. Kunci dan rubrik dibaca melalui jalur terbatas. |
| Pelaksanaan | Ujian → paket versi → ruang/sesi → daftar peserta → percobaan → urutan tersimpan, jawaban dan bukti unik. |
| Kendali | Penugasan pengawas, perangkat penulis, insiden, intervensi, waktu tambahan dan audit. |
| Penilaian | Skor butir → hasil berversi → persetujuan → pekerjaan kirim → bukti penerimaan per tujuan. |

### Antarmuka usulan untuk dibahas dalam OpenAPI

| Operasi | Masukan minimum | Keluaran dan batas |
|---|---|---|
| Verifikasi identitas | Kode sekali pakai dari penyedia identitas, tujuan terdaftar | Sesi CBT lokal dan penugasan. Tidak menerima kata sandi portal di Rust. |
| Baca master sekolah | Lingkup sekolah, cursor, versi | Halaman perubahan, status nonaktif dan waktu sinkron. |
| Mulai atau lanjut | ID penugasan, token saat mulai, ID operasi | ID sesi, waktu server, deadline, revisi dan urutan aman. |
| Baca soal | Sesi aktif dan rentang nomor | Hanya butir peserta dan referensi media terbatas. |
| Simpan | Sesi, versi soal, revisi dasar, isi, tanda ragu dan ID operasi | Revisi diterima, waktu commit atau konflik. |
| Monitor | Penugasan ruang dan urutan peristiwa terakhir | Snapshot dan perubahan terurut tanpa isi jawaban. |
| Tindakan pengawas | Sesi, aksi, alasan, parameter, revisi dan ID operasi | Status baru dan ID audit. |
| Finalisasi | Sesi, revisi terakhir dan ID operasi | Bukti unik, waktu, jumlah diterima dan cara selesai. |
| Kirim nilai | ID sekolah, siswa, ujian, percobaan, mapel, kelas, periode, komponen, skor, versi, penyetuju dan ID operasi | Status per hasil dan ID penerimaan atau kode konflik. |

Kesalahan seragam dengan kode, pesan Indonesia dan ID permintaan. 401 saat sesi tidak sah, 403 saat hak tidak cukup, 404 untuk objek yang tidak boleh diungkap, 409 untuk konflik, 422 untuk validasi dan 429 untuk pembatasan. Coba ulang gangguan sementara dengan jeda meningkat dan variasi acak. Jangan ulangi kegagalan validasi tanpa perbaikan.

### Penerimaan nilai di Laravel

Jalur lama publishToGradebook membaca sesi lokal Laravel. Usulan adaptor memeriksa identitas layanan, penugasan penyetuju, cakupan sekolah, kelas, mapel, semester, periode dan kunci nilai. Jangan menulis langsung ke DB sekolah atau membuat sesi lokal fiktif. Tentukan pemetaan ID ujian eksternal setelah audit foreign key. Simpan persetujuan dan outbox CBT dalam satu transaksi. Di sekolah simpan bukti dan nilai dalam satu transaksi. ID sama dan muatan sama mengembalikan bukti lama. ID sama dengan muatan berbeda atau revisi mundur harus ditolak. Hanya kirim ulang baris gagal. Rekonsiliasi sampai setiap hasil mempunyai bukti atau alasan tertunda.

## 7. Privasi, pengawasan dan operasi

- Autentikasi sekolah melalui SSO yang disetujui, usulan OIDC dengan PKCE. Sesi lokal berbasis cookie aman khusus host, CSRF dan pembatasan percobaan. Tidak ada token sesi di URL atau localStorage. Uji masa sesi sepanjang ujian dan pencabutan hak.
- Server memeriksa izin dan cakupan setiap request serta langganan ruang. Batasi akses data setiap peran. Catat perubahan paket, token tanpa nilainya, intervensi, koreksi, ekspor dan publikasi. Log tidak memuat isi jawaban, kunci, kredensial atau identitas sensitif.
- Sanitasi konten kaya, validasi ukuran, jenis dan signature media. Antrean IndexedDB dibatasi per pengguna dan sesi, dibersihkan setelah konfirmasi atau kedaluwarsa. Jangan pulihkan data pengguna lama di komputer bersama.
- Browser mengirim sinyal pengawasan dengan konteks dan waktu. Kebijakan fullscreen dan clipboard mempertimbangkan aksesibilitas. Larangan inspect di PRD lama tidak dapat dijamin oleh web biasa. Keamanan kunci dijamin melalui pemisahan data di server. Catat batas ini untuk penyelarasan PRD.
- Ikuti retensi jawaban pada dokumen 08, selama masa ajaran ditambah satu tahun. Retensi kategori lain, izin ekspor dan akses arsip perlu kebijakan sekolah. Cadangan terenkripsi dan uji restore sebelum rilis.
- Pantau latensi, koneksi DB, keterlambatan penutupan, status simpan, WebSocket dan antrean nilai. Bila DB gagal, tahan mulai baru, beri tahu pengawas dan rekonsiliasi dari bukti commit. Bila identitas sekolah gagal, pertahankan sesi valid, beri instruksi untuk login baru. Bila penerima nilai gagal, tetap izinkan penyelesaian.

## 8. Rencana uji dan keputusan rilis

| Uji | Bukti wajib |
|---|---|
| UAT-01 | Login langsung, SSO, tanpa penugasan, jadwal ganda, token salah dan kedaluwarsa. Tidak ada dashboard siswa. |
| UAT-02 | Guru impor, revisi, terbitkan paket, pengawas buka ruang, siswa mengerjakan keenam tipe dan menyelesaikan. Bandingkan urutan setelah resume. |
| UAT-03 | Putus koneksi, refresh, balasan tidak urut, pindah perangkat dan waktu habis. Cocokkan bukti dengan transaksi jawaban. |
| UAT-04 | Periksa 401/403, lintas siswa, lintas sekolah, lintas ruang dan kebocoran kunci termasuk media dan payload jaringan. |
| UAT-05 | Intervensi beralasan, reconnect monitor, kirim dua kali, restart pekerja, penutupan otomatis dan satu bukti. |
| UAT-06 | Dari 32 peserta, 30 final, satu absen dan satu belum dikoreksi. Jika satu final terkunci, 29 diterima dan satu konflik. Coba ulang tidak menambah nilai. |
| UAT-07 | 500 siswa mulai dalam dua menit, autosave tiap 15 detik selama 90 menit, p95 simpan di bawah 300 ms. Tambahkan lonjakan serentak dan media. Catat kapasitas mesin dan bandingkan baseline lama. |
| UAT-08 | Keyboard, pembaca layar, zoom 200%, 360–1366 px, perangkat lab asli dan jaringan sekolah. Siswa dapat menyelesaikan tanpa bantuan navigasi. |
| UAT-09 | Matikan portal setelah mulai, pulihkan, sinkronkan hasil dan uji cadangan. Kegagalan layanan sekolah tidak menghilangkan sesi CBT aktif. |

Urutan pembangunan mengikuti [rencana awal](CBT-RUST-01-RENCANA.md). Mulai dengan satu kelas dan dua tipe soal sampai bukti nilai uji, lalu lengkapi seluruh P0. Rilis bertahap sesudah semua UAT P0, audit, latihan pemulihan dan persetujuan manusia. Tetapkan satu mesin ujian per pelaksanaan. Rollback hanya untuk ujian yang belum dimulai. Selesaikan dan rekonsiliasi sesi yang sedang berjalan di mesin asal.

## 9. Keputusan Tahap 1 dan sumber

Baseline operasional dan akademik untuk tahap berikutnya sudah ditetapkan di [CBT-RUST-01-KEPUTUSAN-TAHAP-1.md](CBT-RUST-01-KEPUTUSAN-TAHAP-1.md). Nilai tersebut adalah konfigurasi awal yang dapat direvisi sekolah sebelum implementasi. Perubahan setelah ujian diterbitkan berlaku pada ujian berikutnya.

Keputusan yang tetap memerlukan persetujuan manusia adalah ADR Rust dan web terpisah, penyedia identitas, kontrak OpenAPI, pemetaan role, kapasitas perangkat dan jaringan, kebutuhan server lokal, serta kebijakan akademik yang belum diuji melalui gladi bersih. Baseline tidak mengubah kontrak berjalan dan tidak memberi akses baru pada role.

Dasar proyek 02_TECH_STACK, 04_PRD_BACKEND BE-CBT-01–12 dan BE-GRD, 06_PRD_SYSTEM_ADMIN ADM-CBT-01–08 dan SIS-CBT-01, 07_PRD_MOBILE sebagai konteks, 08_DATABASE_SCHEMA bagian 3.8, 09_SECURITY_PRIVACY, 10_TESTING_QA dan 13_MASTER_MODULES. Nama rute dan struktur baru merupakan usulan. Dokumen ini tidak mengubah kontrak yang berjalan.

Rancangan teknis Tahap 3 tersedia di [paket rancangan teknis](CBT-RUST-01-TAHAP-3.md), [arsitektur](CBT-RUST-01-TAHAP-3-ARSITEKTUR.md), [struktur database](CBT-RUST-01-SCHEMA.md), dan [kontrak API](CBT-RUST-01-API.md). Dokumen tersebut belum mengubah kontrak berjalan dan menunggu persetujuan gate sebelum coding.

Riwayat v1.2 · Paket rancangan teknis Tahap 3 ditambahkan untuk arsitektur Rust, skema PostgreSQL CBT, kontrak API, integrasi nilai dan gate implementasi.
