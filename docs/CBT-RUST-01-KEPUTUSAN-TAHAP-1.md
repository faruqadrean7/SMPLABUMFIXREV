# CBT-RUST-01 · Keputusan baseline Tahap 1

Status: baseline rekomendasi untuk ditinjau dan direvisi sekolah.

Dokumen ini mengunci pilihan awal agar desain dan implementasi dapat berjalan. Nilai yang berkaitan dengan kebijakan akademik tetap menjadi konfigurasi per ujian. Perubahan setelah persetujuan sekolah dicatat sebagai revisi dokumen dan tidak mengubah ujian yang sudah terbit.

## Keputusan operasional

| Area | Baseline yang dipakai | Alasan dan batas revisi |
|---|---|---|
| Peserta bersamaan | Target produksi 500 peserta mulai dalam dua menit. Uji kapasitas 1.000 peserta. | Cukup untuk ujian sekolah dan memberi ruang pertumbuhan. Kapasitas final ditentukan setelah uji jaringan dan mesin. |
| Perangkat utama | Komputer lab, laptop atau Chromebook dengan Chrome/Edge/Firefox versi dua rilis terakhir. | Layar lebar mengurangi kesalahan saat ujian berisiko tinggi. Tablet dan ponsel tetap responsif untuk ujian yang diizinkan sekolah. |
| Jaringan | CBT online sebagai jalur utama. Sesi yang sudah aktif tetap berjalan ketika portal sekolah berhenti. | Server lokal sekolah disiapkan sebagai P2 setelah mode online lulus. Tidak ada dua server penulis aktif untuk satu sesi. |
| Identitas | SSO akun sekolah melalui OIDC Authorization Code + PKCE. | Satu identitas untuk portal dan CBT. Login lokal CBT hanya untuk recovery yang disetujui dan tidak menyimpan kata sandi portal. |
| Token | Token enam angka per ruang dan sesi. Berlaku 15 menit sejak diterbitkan atau sampai jendela masuk berakhir. | Mudah dibacakan di lab dan terbatas pada ruang. Rotasi tidak mengeluarkan siswa yang sudah aktif. |
| Satu sesi | Satu sesi aktif dan satu perangkat penulis per siswa. | Mencegah jawaban bertabrakan. Perpindahan perangkat harus melalui pengawas dan meninggalkan audit trail. |
| Waktu | Timer server. Siswa boleh masuk sampai 15 menit setelah mulai jika jendela ujian masih terbuka. | Keterlambatan tidak mengubah durasi standar. Akomodasi resmi menjadi `extra_minutes` sebelum ujian dimulai. |
| Putus koneksi | Jawaban yang sudah diterima tetap aman. Siswa boleh menyambung kembali ke sesi yang sama. Timer tetap berjalan. | Tidak memberi tambahan waktu otomatis. Pengawas mencatat keputusan kompensasi sesuai kebijakan sekolah. |
| Ambang koneksi | Status terputus setelah tiga heartbeat gagal atau 30 detik. | Pengawas mendapat sinyal lebih awal tanpa langsung mengunci siswa. |
| Perpindahan tab | Sinyal pertama memberi peringatan. Tiga sinyal dalam 30 detik mengunci sementara untuk tinjauan pengawas. | Sinyal browser bukan bukti tunggal kecurangan. Pergantian IP hanya menjadi insiden yang ditinjau. |
| Tambah waktu | Hanya peserta dengan akomodasi yang disetujui sebelum ujian. Tambahan darurat memerlukan alasan, peran berwenang dan audit. | Mencegah ketidakadilan dan perubahan waktu tanpa jejak. |
| Kunci sesi | Pengawas dapat membuka kunci dengan alasan. Jawaban yang telah diterima tidak dihapus. | Siswa tetap melihat instruksi singkat dan tidak melihat data peserta lain. |
| Kunci jawaban | Tidak pernah dikirim ke browser siswa. | Koreksi dan validasi berlangsung di server CBT. |
| Data sensitif | CBT hanya menerima ID sekolah, siswa, kelas, mapel dan penugasan yang diperlukan. NIK, alamat, kontak wali dan catatan BK tidak disinkronkan. | Memenuhi minimisasi data dan mengurangi dampak kebocoran. |

## Keputusan akademik baseline

Semua nilai berikut adalah default yang bisa diubah pada wizard ujian sebelum paket dibekukan.

| Area | Baseline | Titik konfigurasi |
|---|---|---|
| Skor maksimum | 100 | Per ujian |
| PG dan benar/salah | Skor butir dibagi rata, jawaban salah mendapat 0 | Per ujian jika sekolah memilih penalti |
| PG kompleks | All-or-nothing sebagai default | Partial scoring harus dipilih eksplisit dan ditampilkan di instruksi siswa |
| Menjodohkan | Skor per pasangan benar, batas skor 0 sampai bobot butir | Per butir jika sekolah memilih all-or-nothing |
| Isian singkat | Pemeriksaan normalisasi spasi dan huruf, alternatif jawaban dikonfigurasi guru | Per butir. Jangan memakai fuzzy matching tanpa daftar alternatif yang disetujui |
| Uraian | Tidak otomatis dianggap nol. Masuk antrean rubrik | Guru pemeriksa dan rubrik per butir |
| Pembulatan | Nilai disimpan dengan dua desimal, tampilan mengikuti aturan buku nilai sekolah | Mapping ke SISTLABUM |
| KKTP | Wajib diisi sebelum ujian remedial dibuat | Per mapel, periode dan ujian |
| Remedial | Hasil awal dan hasil remedial disimpan terpisah. Nilai rapor mengikuti kebijakan komponen sekolah | Tidak mengubah hasil awal secara diam-diam |
| Rilis nilai | Pengiriman ke buku nilai dan rilis ke siswa adalah dua langkah terpisah | Penyetuju akademik dan jadwal rilis |
| Koreksi kunci | Membuat revisi hasil dan daftar peserta terdampak | Alasan dan persetujuan setelah ujian ditutup |

## Peran dan persetujuan

| Aksi | Pelaksana awal | Persetujuan tambahan |
|---|---|---|
| Membuat bank soal | Guru penyusun | Tidak perlu sebelum draf |
| Membekukan paket | Guru penyusun | Panitia dapat memeriksa |
| Menerbitkan ujian | Panitia | Koordinator akademik untuk SAS/ASAT |
| Membuka ruang | Pengawas | Berdasarkan ujian yang sudah terbit |
| Membuka kunci atau tambah waktu darurat | Pengawas | Alasan wajib. Koordinator meninjau setelahnya |
| Mengubah kunci setelah ujian | Guru penyusun | Koordinator atau kepala sekolah sesuai mandat |
| Menyetujui pengiriman nilai | Guru pemeriksa | Koordinator akademik |
| Merilis nilai siswa | Koordinator akademik | Jadwal sekolah |
| Membuat remedial | Guru pemeriksa | Koordinator menyetujui aturan nilai |

## Kebijakan recovery dan insiden

1. Siswa dapat melanjutkan sesi setelah refresh atau browser dibuka kembali jika sesi belum final dan identitas masih sah.
2. Jawaban yang belum dikonfirmasi diberi label tertunda. UI tidak menampilkan status tersimpan sebelum server mengembalikan revisi yang diterima.
3. Jika server CBT berhenti, pembukaan sesi baru ditahan. Sesi aktif dipulihkan dari database dan antrean jawaban setelah kesehatan layanan normal.
4. Jika portal sekolah berhenti setelah sesi dimulai, CBT tetap menerima autosave dan submit. Login baru menunggu identitas sekolah pulih atau prosedur recovery disetujui.
5. Jika siswa berganti perangkat, pengawas memverifikasi kartu siswa atau identitas sekolah, mencabut perangkat lama, lalu mengaktifkan perangkat baru untuk sesi yang sama.
6. Jika waktu habis saat offline, server hanya menerima jawaban yang sudah diterima sebelum deadline. Pengawas dapat membuat catatan kompensasi tanpa mengubah timestamp server.
7. Setiap reset, buka kunci, tambah waktu, paksa selesai, perubahan kunci dan kirim ulang nilai membutuhkan alasan, ID operasi dan audit log.

## Persetujuan dan revisi

Baseline ini siap menjadi dasar desain guru, panitia, API, database dan uji. Sekolah dapat mengubah nilai sebelum implementasi dengan tabel revisi berikut.

| Revisi | Bagian | Nilai baru | Disetujui oleh | Tanggal |
|---|---|---|---|---|
| — | — | — | — | — |

Sebelum ujian nyata, lakukan satu gladi bersih dengan satu kelas dan uji penerimaan UAT-01 sampai UAT-09. Semua aturan yang diubah setelah ujian diterbitkan berlaku pada ujian berikutnya.
