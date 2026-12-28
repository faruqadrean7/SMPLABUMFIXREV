# CBT-RUST-01 · Rencana web ujian mandiri SISTLABUM

Status usulan untuk ditinjau sekolah. Belum mengubah aplikasi, database, autentikasi, atau kontrak API. Nama domain, rute, dan target teknis di bawah adalah rancangan.

## 1. Keputusan utama

Bangun satu aplikasi CBT dengan backend Rust, antarmuka web terpisah, dan database PostgreSQL khusus. Siswa langsung masuk ke ujian melalui browser. Guru, panitia, dan pengawas menyelesaikan seluruh pekerjaan ujian di CBT. SISTLABUM mengelola identitas, rombel, penugasan, periode, komponen nilai, buku nilai, dan rapor.

Kriteria kemandirian yang paling penting adalah ujian yang sudah dimulai tetap berjalan ketika portal sekolah berhenti sementara. CBT harus dapat menyimpan jawaban, menghitung waktu, memantau ruang, menyelesaikan sesi, dan mengantrekan hasil tanpa memanggil Laravel pada setiap operasi.

## 2. Pengalaman siswa

Semua pintu masuk, termasuk sidebar desktop, menu mobile, banner, dan tautan lama /portal/siswa/cbt, menggunakan satu pengarah. Klik Ujian CBT membuka aplikasi ujian di tab yang sama. Tidak ada dashboard perantara, kartu statistik, sidebar portal, atau tombol kedua untuk membuka browser. Akses langsung ke alamat CBT tetap tersedia.

| Kondisi | Layar dan tindakan |
|---|---|
| Belum masuk | Masuk Ujian menampilkan identitas sekolah dan tombol Masuk dengan akun sekolah. Form NIS/username dan kata sandi dilayani halaman login sekolah dengan tujuan kembali ke CBT. |
| Sudah masuk portal | SSO memverifikasi identitas. Lewati form login. Periksa penugasan siswa di server CBT. |
| Ada sesi berjalan | Lanjut ke nomor terakhir dengan urutan, jawaban tersimpan, tanda ragu, dan tenggat semula. |
| Satu ujian tersedia | Langsung ke konfirmasi peserta, mapel, kelas, ruang, durasi, aturan, token ruang dan tombol Mulai ujian. Waktu belum berjalan sampai server menyetujui mulai. |
| Beberapa ujian tersedia | Pemilih sederhana berisi mapel, jam, dan ruang. Panitia mendapat peringatan jadwal bentrok. Jangan memilih otomatis. |
| Belum waktunya | Tampilkan jadwal terdekat milik siswa, waktu server WIB, Periksa lagi dan Kembali ke portal. Jangan tampilkan soal. |
| Tidak terdaftar atau terkunci | Tampilkan petunjuk menghubungi pengawas dan kode bantuan tanpa data peserta lain. |
| Selesai | Tampilkan bukti penerimaan server, waktu, jumlah jawaban diterima, nomor bukti, dan Kembali ke portal. Nilai hanya tampil sesuai kebijakan rilis. |

### Rancangan ruang ujian

~~~text
Matematika                 Sisa 01:12:35
Soal 12 dari 40            Tersimpan 09.14
─────────────────────────────────────────
Stimulus, gambar yang dapat diperbesar,
rumus atau audio sesuai kebutuhan soal

○ A   ...                    ○ B   ...
○ C   ...                    ○ D   ...
─────────────────────────────────────────
Sebelumnya       □ Ragu-ragu       Lanjut
Daftar soal (40)                Akhiri ujian
~~~

Pada ponsel, pilihan satu kolom dan daftar nomor berupa panel dari bawah. Pada desktop, nomor di kanan. Bedakan kosong, terjawab, ragu, aktif dan belum terkirim dengan teks atau ikon selain warna. Dukung keyboard, pembaca layar, pembesaran teks, dan media dengan deskripsi. Pisahkan tombol selesai dari Lanjut. Konfirmasi akhir menunjukkan nomor kosong dan belum tersinkron, dengan pilihan kembali mengerjakan.

## 3. Halaman petugas dan alur operasional

| Pemakai | Halaman | Pekerjaan |
|---|---|---|
| Admin CBT | Sinkronisasi, akses, kesehatan layanan, audit | Impor data sekolah minimum, periksa konflik dan tetapkan petugas sesuai cakupan. |
| Guru penyusun | Bank soal, editor, impor, pratinjau siswa, paket | Buat soal, validasi, review, terbitkan versi, gandakan untuk revisi. |
| Panitia | Kalender, ujian, peserta, ruang, sesi, kartu, token | Susun jadwal, cek bentrok dan kapasitas, tetapkan pengawas, kunci paket dan daftar peserta. |
| Pengawas | Ruang saya, monitor langsung, detail insiden, berita acara | Cek hadir, buka ruang, rotasi token, pulihkan perangkat, tambah waktu, buka kunci, paksa selesai dan tutup ruang. |
| Guru pemeriksa | Antrean koreksi, rubrik, rekap, publikasi nilai | Koreksi uraian, periksa skor, petakan komponen dan setujui kiriman. |
| Koordinator | Hasil, rekonsiliasi, analisis butir, remedial, ekspor | Tinjau selisih, selesaikan pengecualian dan arsipkan hasil. |

Setelah login petugas, buka pekerjaan sesuai peran seperti ruang yang ditugaskan atau bank soal. Bila satu akun punya beberapa tugas, sediakan pemilih peran. Periksa izin sekolah, mapel, kelas, ruang, dan sesi pada server untuk setiap aksi. Pengawas hanya melihat progres dan insiden dalam ruang tugasnya. Jangan berikan akses kunci atau koreksi melalui hak pengawasan.

### Dari soal hingga nilai

1. Sinkronkan siswa aktif, guru, penugasan, kelas, mapel, semester, periode dan komponen dengan ID stabil. Tampilkan waktu sinkron terakhir dan daftar data yang gagal dipetakan. Jangan salin NIK, kontak keluarga, kata sandi, atau catatan BK.
2. Bank soal mendukung PG, PG kompleks, benar/salah, menjodohkan, isian singkat dan uraian. Simpan bab, CP, tingkat, tingkat kognitif, kesulitan, bobot, rubrik, alternatif jawaban, pembahasan, LaTeX, gambar dan audio. Impor melalui template dengan laporan kesalahan per baris dan pratinjau sebelum menyimpan.
3. Susun kuis, STS, SAS/ASAT, remedial atau pengayaan. Atur paket A/B, acak soal dan opsi yang boleh diacak, durasi, jendela masuk, peserta, aturan hasil, serta pemetaan nilai per kelas. Validasi bobot, media, kunci, duplikasi siswa, bentrok pengawas dan jadwal. Simulasikan sebagai siswa dengan data latihan terpisah.
4. Bekukan versi soal, rubrik, daftar peserta, dan aturan saat siap. Perubahan setelah itu memerlukan revisi tercatat. Simpan urutan per percobaan agar pemulihan konsisten. Penggantian perangkat melanjutkan percobaan yang sama.
5. Pengawas membuka ruang. Token memiliki masa berlaku dan cakupan ruang/sesi. Rotasi tidak mengeluarkan siswa aktif. Panel menampilkan belum masuk, aktif, koneksi terputus, terkunci, selesai, progres, dan waktu simpan terakhir. Setiap intervensi mencatat pelaku, alasan, sasaran, waktu, keadaan awal dan akhir. Reset yang memulai percobaan baru memerlukan konfirmasi dan arsip percobaan lama.
6. Setelah penutupan, nilai objektif dihitung di server. Uraian masuk antrean rubrik. Bedakan belum hadir, belum dikoreksi, nilai nol dan hasil final. Pembetulan kunci menghasilkan revisi dan daftar peserta terdampak untuk ditinjau.
7. Guru meninjau rekap dan menyetujui pengiriman. Publikasi ke buku nilai dan pengumuman hasil kepada siswa adalah dua keputusan terpisah. Tahap berikut mencakup analisis kesukaran, daya pembeda, distraktor, capaian CP, berita acara PDF, remedial dan pengayaan.

## 4. Arsitektur yang disarankan

~~~text
Portal siswa → pengarah CBT → login sekolah / SSO → web CBT
                                                     │
Web petugas ──────────────────────────────────→ Rust API + WebSocket
                                                     │
                                      PostgreSQL CBT + storage privat
                                                     │
SISTLABUM Laravel ← penerimaan nilai ← pekerja antrean hasil
                 → data akademik → snapshot peserta dan penugasan CBT
~~~

- Usulan struktur monorepo apps/cbt-api dan apps/cbt-web. Rust dengan Axum, Tokio, SQLx. React, TypeScript dan Vite menghasilkan aset statis. Pisahkan bundel siswa dari editor soal, grafik dan ekspor agar perangkat ujian tidak memuat modul petugas. Gunakan ulang komponen yang sesuai dari web sekolah.
- Satu basis kode Rust dengan modul identitas, soal, penjadwalan, sesi, pengawasan, koreksi, pelaporan dan integrasi. Jalankan API dan pekerja latar dari rilis yang sama. Batasi konkurensi ekspor dan analisis agar autosave tetap mendapat kapasitas. Mulai dengan PostgreSQL untuk transaksi dan antrean. Tambah Redis untuk distribusi peristiwa antarinstans bila hasil uji membutuhkannya.
- Data CBT inti meliputi versi soal dan kunci terpisah, paket, jadwal, ruang, peserta, percobaan, urutan soal, jawaban berversi, insiden, tindakan pengawas, rubrik, hasil berversi, antrean keluar dan bukti penerimaan. Role database CBT tidak diberi akses tulis ke database sekolah.
- Sajikan aset statis terkompresi. Muat soal dalam kelompok kecil dengan pramuat kelompok berikutnya. Media privat diakses melalui izin sesi berumur pendek. Validasi MIME, ukuran, isi dan sanitasi teks kaya. Jangan kirim kunci, rubrik rahasia atau pembahasan ke aplikasi peserta saat ujian.
- Gunakan HTTP untuk mulai, simpan dan submit. WebSocket untuk perubahan status ruang dan tindakan pengawas, dengan pemulihan melalui snapshot HTTP saat tersambung kembali. Jika WebSocket terganggu, pengawas bisa memperbarui berkala dan siswa tetap menyimpan jawaban.

### Login dan ketersediaan

Rekomendasi SSO memakai OpenID Connect Authorization Code + PKCE dengan penyedia identitas yang disetujui. Audit kemampuan autentikasi sekolah di fase awal. Jangan mengasumsikan portal sudah menyediakan OIDC. Gunakan callback terdaftar, state, nonce dan cookie sesi CBT khusus host, HttpOnly, Secure, SameSite yang sesuai serta proteksi CSRF. Jangan meneruskan token portal lewat URL, berbagi cookie seluruh subdomain, atau menyimpan token di localStorage.

CBT memelihara sesi lokal selama ujian sesuai kebijakan akses dan pencabutan. Jika layanan identitas mati, login baru yang memerlukan verifikasi akan tertunda. Sebelum ujian besar, uji login seluruh ruang dan pemulihan perangkat. Bila sekolah membutuhkan login baru saat WAN mati, rencanakan mode server lokal BE-CBT-11 dengan otorisasi terpisah dan satu server yang berwenang per sesi.

## 5. Keandalan dan pengawasan

| Kejadian | Tindakan sistem |
|---|---|
| Klik mulai dua kali atau dua perangkat | Transaksi dan batas unik satu sesi aktif per siswa. Pengawas dapat mengalihkan perangkat dan mencabut hak tulis perangkat lama. |
| Jawaban berubah | Simpan per perubahan, gabungkan ketikan uraian singkat, kirim saat pindah soal. Setiap operasi membawa ID unik dan revisi. Tampilkan Tersimpan hanya setelah transaksi server berhasil. Tolak revisi lama. |
| Koneksi putus | Tampilkan jumlah tertunda. Antrekan perubahan sementara di IndexedDB terikat percobaan dan pengguna, hapus sesudah konfirmasi atau kedaluwarsa. Jangan simpan kredensial atau paket lengkap. Pulihkan hanya sesudah verifikasi identitas. |
| Waktu habis saat terputus | Server menutup dengan jawaban yang sudah diterima. Tandai selisih untuk pengawas. Waktu perangkat tidak bisa mengesahkan jawaban terlambat. Kebijakan kompensasi ditetapkan sekolah. |
| Submit bersamaan dengan batas waktu | Satu transaksi finalisasi per percobaan, kunci baris, periksa tenggat server dan kembalikan bukti yang sama untuk percobaan ulang. Pekerja mengejar sesi lewat waktu setelah restart. |
| Pindah tab atau keluar layar penuh | Catat sinyal, durasi dan konteks. Terapkan ambang yang disetujui untuk kunci sementara dan tinjauan pengawas. Perubahan IP atau jaringan hanya ditandai untuk diperiksa. |
| Database CBT tidak tersedia | Jangan tampilkan sukses palsu. Beri peringatan operator, tahan pembukaan baru, jalankan prosedur pemulihan dan rekonsiliasi sebelum melanjutkan. |

Browser biasa tidak dapat membuktikan kecurangan atau mengendalikan perangkat kedua. Gunakan pengawas ruang dan perangkat terkelola untuk ujian berisiko tinggi. Rencana awal tidak mencakup kamera, mikrofon, atau pengenalan wajah. Hindari isi jawaban dan token pada log. Terapkan retensi sesuai dokumen 08 serta uji pemulihan cadangan sebelum digunakan.

## 6. Integrasi nilai dengan SISTLABUM

Rute saat ini POST /exams/{id}/publish-gradebook di apps/api/routes/api/cbt.php memanggil ExamGradingService::publishToGradebook. Layanan di apps/api/app/Services/Cbt/ExamGradingService.php membaca Exam dan ExamSession lokal. Hasil Rust akan memerlukan adaptor penerima di Laravel. Pertahankan jalur lama selama migrasi. Kontrak baru menunggu persetujuan dan pembaruan OpenAPI.

1. Sebelum terbit, petakan ujian per kelas ke sekolah, semester, mapel, komponen dan periode. Periksa kecocokan dengan penugasan guru. Latihan dapat dikecualikan dari pengiriman.
2. Saat hasil disetujui, tulis revisi hasil dan pekerjaan kirim dalam transaksi yang sama. Pekerja mengirim kumpulan kecil dengan autentikasi antarlayanan terbatas. Sertakan ID sekolah, ujian eksternal, percobaan, siswa, komponen, periode, skor final, versi dan penyetuju. Jawaban mentah tetap di CBT.
3. Laravel memvalidasi identitas layanan, kewenangan penyetuju, keanggotaan kelas, semester, mapel, rentang skor dan penguncian. Gunakan aturan buku nilai yang ada. Rancang pemetaan ID eksternal setelah memeriksa foreign key exam_id. Jangan membuat sesi siswa fiktif.
4. Dedup berdasarkan sekolah, hasil eksternal, tujuan dan versi. Simpan bukti penerimaan dan nilai secara atomik. Kiriman yang sama mengembalikan bukti sebelumnya. Tolak versi lama dan isi berbeda dengan ID sama. Konflik nilai manual, ujian lain pada komponen sama atau nilai terkunci masuk antrean tinjauan tanpa penimpaan.
5. Tampilkan per siswa status Menunggu, Diterima, Perlu tindakan atau Coba lagi. Ulangi gangguan sementara dengan jeda bertambah. Cocokkan jumlah, ID, versi dan skor dengan bukti Laravel. Sediakan kirim ulang hanya untuk entri bermasalah. Koreksi dan remedial mengikuti kebijakan sekolah.

Contoh uji penerimaan untuk 32 peserta dengan 30 hasil final, satu absen dan satu uraian tertunda. Hanya 30 hasil yang boleh dikirim setelah persetujuan. Bila satu terkunci, tampilkan 29 diterima dan satu perlu tindakan. Mengulangi kiriman tidak boleh menggandakan nilai, mengubah nilai terkunci atau mengisi dua siswa lainnya dengan nol.

## 7. Kapasitas, migrasi dan peluncuran

Gunakan baseline dokumen 10 dengan 500 siswa mulai dalam dua menit, autosave setiap 15 detik selama 90 menit dan p95 di bawah 300 ms. Itu sekitar 33 permintaan simpan per detik rata-rata bila satu permintaan per interval. Uji juga lonjakan 500 simpan berdekatan, mulai serentak, media audio, penyambungan ulang massal dan submit pada detik terakhir. Ukur p95/p99, CPU, RAM, antrean koneksi DB, keterlambatan monitor, ukuran unduhan siswa dan waktu pemulihan pada perangkat sekolah. Target integritas adalah nol jawaban yang sudah diakui hilang dan nol nilai ganda.

| Tahap | Hasil yang harus dibuktikan sebelum lanjut |
|---|---|
| 0 · Audit dan keputusan | Inventaris fitur lama, pemetaan ID dan izin, kemampuan SSO, jaringan per ruang, perangkat, beban puncak dan persetujuan arsitektur serta kontrak. Ukur baseline CBT lama untuk perbandingan. |
| 1 · Uji satu alur lengkap | Satu guru, satu ruang, satu paket PG dan uraian, siswa masuk langsung, putus dan lanjut, pengawas memantau, koreksi dan pengiriman ke buku nilai uji. Simulasikan portal mati setelah mulai. |
| 2 · Kelengkapan P0 | Semua jenis soal, editor, impor, versi, paket, kelas, ruang, token, monitor, tindakan pengawas, rubrik, audit, rekonsiliasi dan aksesibilitas. Uji 401, 403, lintas siswa, lintas sekolah dan kebocoran kunci. |
| 3 · Gladi bersih | Uji beban, restart, backup dan restore, simulasi satu kelas lalu beberapa ruang. Cocokkan hasil dengan perhitungan guru. Siapkan prosedur insiden dan persetujuan UAT. |
| 4 · Peralihan bertahap | Salin soal dan media yang disetujui, cek jumlah dan kecocokan kunci. Tetapkan satu mesin per ujian. Ujian aktif tetap di mesin asal. Arahkan menu sesuai penugasan dan simpan riwayat lama. |
| 5 · Pengembangan berikut | Analisis butir, berita acara lengkap, remedial, pengayaan, deteksi anomali dan mode lokal sesuai prioritas sekolah. |

Jika ada masalah saat peluncuran, hentikan pembukaan sesi baru di Rust. Kembalikan hanya ujian yang belum dimulai ke sistem lama setelah memastikan tidak ada percobaan aktif. Pertahankan data dan antrean hasil Rust sampai rekonsiliasi selesai. Hindari penulisan ganda.

## 8. Keputusan sekolah yang diperlukan sebelum implementasi

Baseline sementara untuk memulai pekerjaan sudah ditulis di [CBT-RUST-01-KEPUTUSAN-TAHAP-1.md](CBT-RUST-01-KEPUTUSAN-TAHAP-1.md). Bagian di bawah ini menjadi daftar validasi dan revisi sebelum ujian nyata.

- Berapa peserta bersamaan, jenis perangkat, kapasitas Wi-Fi dan apakah login baru wajib bisa dilakukan ketika internet mati?
- Apakah akun sekolah selalu dipakai, termasuk saat siswa membuka alamat CBT langsung? Rekomendasi awal satu identitas sekolah dan token ruang.
- Siapa yang menyetujui rilis nilai, pemetaan komponen, rumus skor parsial, pembulatan, KKTP, remedial dan perubahan setelah terkunci?
- Bagaimana aturan keterlambatan, kompensasi gangguan, ambang penguncian, penggantian perangkat dan aksesibilitas khusus?

Rujukan proyek mencakup 04_PRD_BACKEND.md bagian BE-CBT-01 sampai 12 dan BE-GRD, 06_PRD_SYSTEM_ADMIN.md, 08_DATABASE_SCHEMA.md, 09_SECURITY_PRIVACY.md, 10_TESTING_QA.md dan 02_TECH_STACK.md. Perubahan teknologi perlu ADR sebelum implementasi. Rujukan teknis [RFC 9700](https://www.rfc-editor.org/rfc/rfc9700.html) dan [MDN Page Visibility](https://developer.mozilla.org/en-US/docs/Web/API/Page_Visibility_API).
