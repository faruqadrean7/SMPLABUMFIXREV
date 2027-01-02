# Pusat Dokumen Sekolah · Rancangan implementasi SISTLABUM

**TPL-00 · Versi 1.0 · Usulan untuk ditinjau**

Lingkup bersama untuk TPL-02 (surat TU), TPL-01 (rapor), WEB-VER-01 (verifikasi) dan BE-FILE-01 (berkas). Dasar pemeriksaan kode adalah revisi `c4d3184`. Semua layar, aturan dan struktur yang diberi label usulan masih perlu persetujuan sebelum diterapkan.

[Panduan visual dan contoh layar](TPL-00-pusat-dokumen-sekolah.pdf) · [Hasil audit penerbitan](audit/SISTLABUM-AUDIT-SEKOLAH-DIGITAL.md) · [Lembar keputusan sekolah](audit/SISTLABUM-LEMBAR-KEPUTUSAN-DIGITAL.pdf)

## 1. Tujuan dan batas rilis

Seorang siswa mengajukan surat aktif tanpa mengetik ulang identitas. TU memeriksa permohonan, pejabat mengesahkan naskah, lalu siswa mengunduh surat dari portal. Ketika kepala sekolah atau logo berubah, surat lama tetap sama. Pada akhir semester, wali kelas dapat memeriksa satu rombel dan menerbitkan rapor melalui prosedur yang sama tanpa menyalin nilai ke Word.

**Rekomendasi** — Bangun satu layanan penerbitan di backend Laravel yang dipakai dari ruang kerja TU dan Akademik. Pertahankan halaman lama sebagai pintu masuk sesuai peran. Buktikan alur lengkap dengan **satu surat keterangan aktif** terlebih dahulu. Setelah lulus, uji bukti legalisir, laporan bulanan dan rapor semester satu rombel. Jalankan perbaikan privasi verifikasi lama sejak awal.

| Keputusan rancangan | Konsekuensi praktis |
|---|---|
| Satu sumber identitas penerbit per edisi | Nama di kop, status QR, PDF dan arsip selalu berasal dari salinan data yang sama. |
| Satu pembentuk PDF untuk pratinjau dan cetak | Jenis kertas, orientasi, kolom, posisi dan isi yang ditinjau harus sampai ke hasil cetak. |
| Pisahkan persetujuan desain, pengesahan isi dan penerbitan | Menyetujui templat tidak menerbitkan dokumen. Penerima baru memperoleh berkas setelah semua syarat terpenuhi. |
| Satu berkas final per edisi | Cetak ulang mengambil berkas asli. Perubahan sah menghasilkan edisi baru. |
| Satu penerbit resmi rapor semester | Jika sekolah menetapkan sistem lain sebagai penerbit, simpan keluaran resminya tanpa mengubah isi. Hindari dua rapor resmi untuk siswa dan periode yang sama. |

**Belum ditetapkan** — Kewenangan pejabat, redaksi, pola nomor, ukuran fisik kertas, format rapor, mekanisme tanda tangan dan retensi mengikuti keputusan sekolah. Rancangan tidak mengubah bobot nilai, KKTP, kelulusan atau aturan akses alumni. SKL menunggu keputusan kelulusan yang sah. Integrasi langsung Dapodik dan penyedia tanda tangan eksternal berada di luar rilis awal.

## 2. Alur kerja di portal

| Ruang kerja yang diusulkan | Pemakai dan tindakan utama |
|---|---|
| **Ringkasan** | Tampilkan pekerjaan sesuai kewenangan. Tautkan permohonan baru, dikembalikan, menunggu pengesahan, gagal terbit dan siap diunduh ke halaman asal. |
| **Kop dan pejabat** | TU mengatur identitas dan mengajukan versi. Pimpinan menyetujui berdasarkan contoh resmi. |
| **Templat surat** | Masuk dari `/admin/tata-usaha/letter-templates`. Pilih jenis, atur bagian, uji PDF, ajukan dan lihat riwayat. |
| **Templat rapor** | Masuk dari `/admin/academic/report-templates`. Pisahkan tata letak cetak dari templat kalimat deskripsi nilai. |
| **Penomoran** | TU mengatur seri, melihat nomor terpakai dan batal, serta mencoba pola tanpa mengambil nomor. |
| **Pengesahan** | Hubungkan dengan `/portal/kepsek/approvals`. Pisahkan tab format dan dokumen. Tampilkan jenis, penyusun, periode, perubahan, masalah dan PDF yang akan disahkan. |
| **Arsip** | Petugas berwenang mencari dokumen berdasarkan jenis, nomor, tanggal, status, pemilik, kelas dan periode. Tampilkan riwayat edisi, unduhan, koreksi dan pencabutan. |
| **Dokumen saya / anak** | Siswa, pegawai dan wali hanya melihat hasil sesuai kepemilikan. Tampilkan status, tindakan yang dibutuhkan dan unduhan versi terbit. |
| **Pemeriksaan publik** | Pertahankan `/verifikasi/{token}` dengan tampilan sesuai jenis dan status. Tidak menyediakan PDF privat. |

Setiap daftar berpaginasi dan mempunyai keadaan memuat, kosong, gagal, coba lagi dan akses ditolak. Formulir menampilkan kesalahan per kolom. Tindakan berisiko menjelaskan dampak dan meminta konfirmasi. Semua fungsi pengurutan dapat diakses dengan tombol dan keyboard. Gunakan teks berbahasa Indonesia serta penanda selain warna.

## 3. Pengaturan kop surat dan pejabat

1. **Buat draf dari profil sekolah.** Salin identitas yang tersedia satu kali untuk diperiksa TU. Jangan mengambil slogan web sebagai baris induk lembaga secara otomatis.
2. **Isi data resmi.** Nama induk bila berlaku, nama satuan pendidikan, alamat, kota, kode pos, kontak, situs dan kode identitas yang diwajibkan sekolah. Tandai data wajib per jenis. Tampilkan asal, tanggal berlaku dan pemeriksa.
3. **Atur tampilan.** Pilih satu atau dua logo sesuai contoh, posisi, ukuran proporsional, urutan baris, huruf, perataan, garis pemisah, jarak ke isi dan margin dalam mm. Tentukan apakah kop muncul hanya pada halaman pertama. Pilih A4, F4 atau Letter serta orientasi. Tampilkan ukuran fisik yang akan digunakan dan cocokkan dengan printer sebelum aktivasi.
4. **Kelola penandatangan secara terpisah.** Pilih pegawai dari penugasan yang sah, nama tampilan, gelar, jabatan, nomor pegawai jika relevan, rentang wewenang, jenis dokumen serta dasar pelimpahan. Blokir pengesahan jika pejabat kedaluwarsa, ambigu atau tidak berwenang. Jangan mengganti dengan nama akun masuk.
5. **Uji dan sahkan.** Pratinjau dua halaman dengan identitas fiktif, nama panjang dan variasi logo. Tahan aktivasi jika logo wajib hilang, ukuran tidak valid atau data penerbit belum lengkap. Setelah disetujui, kunci versi. Revisi dimulai dari salinan.

**Contoh susunan, seluruhnya variabel**

```text
[Logo kiri]           {induk_lembaga}             [Logo kanan opsional]
                      {nama_sekolah}
                 {alamat} · {kota} · {kode_pos}
                  {telepon} · {email} · {situs}
──────────────────────────────────────────────────────────────────────
                       {judul_dokumen}
                  {nomor_surat bila berlaku}
```

Variabel di atas adalah rancangan tampilan. Tambahkan ke katalog yang diizinkan hanya setelah sumbernya dipastikan. Logo harus berupa aset lokal tervalidasi. Simpan versi berkas yang digunakan agar perubahan aset situs tidak mengubah arsip. Cegah pengambilan URL eksternal dari isi templat.

## 4. Editor dan penerapan templat

**Urutan operator** — Pilih jenis → duplikasi format awal → pilih kop → susun bagian → pratinjau PDF contoh → periksa masalah → ajukan → setujui → aktifkan. Sisi kiri menampilkan bagian dan variabel beserta sumbernya. Tengah menampilkan halaman cetak. Sisi kanan mengatur bagian terpilih, ukuran kertas dan masa berlaku.

- Batasi pada blok yang dikenal, misalnya judul, paragraf, tabel, identitas, daftar, ruang tanda tangan dan QR. Bagian wajib terkunci. Larang HTML bebas, ekspresi kode, kueri dan variabel lintas domain.
- Simpan versi dengan status `draft → pending_review → approved → active → archived`. Penolakan menghasilkan `rejected` dengan alasan. Salin menjadi draf baru untuk revisi. Tinjau selisih dengan versi sebelumnya.
- Untuk rilis awal, satu versi efektif per sekolah dan jenis pada suatu tanggal. Jadwalkan pergantian tanpa menonaktifkan versi berjalan lebih awal. Tolak waktu berlaku tumpang tindih secara transaksional, termasuk dua aktivasi serentak. Bila sekolah memerlukan variasi rombel atau program, tetapkan cakupannya lewat keputusan terpisah.
- Pratinjau contoh memakai data fiktif, tanda air **CONTOH**, tempat nomor dan QR yang tidak aktif. Pratinjau persetujuan menggunakan data sesuai izin dengan tanda air **DRAF**. Sediakan ruang tetap bagi nomor, tanggal dan QR agar penyisipan akhir tidak memindahkan tanda tangan. Jika hasil akhir berubah tata letak, tahan terbit dan minta tinjauan ulang.
- Periksa ulang versi kop, templat, pejabat dan data sebelum menerbitkan. Perubahan setelah persetujuan harus terlihat sebagai perbedaan dan memerlukan pengesahan ulang. Jangan memilih versi baru secara diam-diam.

### 4.1 TPL-02 · Surat dan disposisi

| Jenis | Sumber dan bagian isi | Syarat sebelum terbit |
|---|---|---|
| Surat keterangan aktif | Buku induk dan rombel pada tanggal surat, tahun ajaran, keperluan terverifikasi, nomor, kota/tanggal, pejabat, QR. | Siswa aktif, relasi pemohon sah, redaksi dan keperluan terkonfirmasi. |
| Bukti legalisir | Permohonan, rujukan dokumen asal, jumlah lembar, hasil pemeriksaan, pejabat dan nomor sesuai seri. | Petugas memeriksa dokumen asal. Pisahkan bukti layanan dari berkas yang dilegalisir. |
| Surat masuk dan disposisi | Nomor pengirim, agenda internal, tanggal terima, pengirim, perihal, lampiran, tujuan, instruksi dan tenggat. | Pertahankan nomor asli. Disposisi internal memakai referensi agenda, akses terbatas dan tanpa QR publik secara bawaan. |
| Surat keluar lain | Klasifikasi, penerima, perihal, lampiran, isi, tembusan, pejabat dan seri. | Tambah per jenis setelah ada naskah disetujui. Jangan menerbitkan pengajuan umum sebagai surat aktif. |
| SKL | Identitas lulusan, referensi keputusan kelulusan, periode dan bagian resmi dari sekolah. | Aktifkan sesudah keputusan kelulusan sah, format dan pejabat dikonfirmasi. |

Pemetaan awal yang perlu disepakati adalah `surat_keterangan` dengan tujuan aktif yang telah diverifikasi ke `surat_keterangan_aktif`, `legalisir` ke `bukti_legalisir`, dan disposisi dari `tu_letters` ke `disposisi`. Pisahkan catatan internal pemeriksa dari teks yang boleh dicetak. Jangan menebak jenis berdasarkan kata pada kolom keperluan.

**Contoh perjalanan satu surat** — Siswa mengajukan tujuan. TU melihat data dari sumber, meminta revisi bila perlu, lalu menyerahkan naskah kepada pejabat. Setelah pejabat menyetujui, sistem menyiapkan nomor dan PDF. Jika proses gagal, TU melihat pekerjaan yang sama untuk dicoba lagi. Portal menandai layanan selesai setelah berkas final siap. Penerima mendapat pemberitahuan umum dan masuk ke portal untuk mengunduh.

### 4.2 TPL-01 · Laporan bulanan dan rapor semester

| Bagian | Laporan bulanan · BE-GRD-03 | Rapor semester · BE-GRD-04 |
|---|---|---|
| Identitas | Siswa, kelas, bulan dan tahun ajaran. | Siswa, kelas pada periode rapor, semester, tahun ajaran dan fase jika disahkan. |
| Akademik | Ringkasan nilai sementara tiap mata pelajaran. | Nilai akhir dari buku nilai terkunci, deskripsi capaian dari aturan akademik. KKTP dan predikat dicetak sesuai format sekolah. |
| Perkembangan | Kehadiran harian, ringkasan sikap sesuai pemetaan yang disetujui dan catatan wali kelas. | Ketidakhadiran, ekskul, karakter, catatan wali kelas, kokurikuler dan bagian khusus bila tersedia serta disetujui. |
| Pengesahan | Satu halaman dengan area pengesahan dan QR. | Halaman bernomor, judul tabel berulang, blok pengesahan utuh dan ruang wali sesuai format. |
| Pemeriksaan | Jika lebih dari satu halaman, tunjukkan bagian yang meluap. Tahan penerbitan sampai diperbaiki. | Tampilkan kesiapan per siswa. Nilai kosong tetap kosong, nilai nol tetap nol. Jangan mengisi angka, predikat atau catatan rekaan. |

Wali kelas memeriksa selisih data. Kurikulum mengunci sumber sesuai prosedur. Pimpinan meninjau per siswa atau satu kelompok yang jelas anggotanya. Setiap siswa memiliki persetujuan, berkas dan hasil proses sendiri. Tampilkan jumlah berhasil, tertahan dan gagal beserta alasannya. Ulangi hanya yang gagal. Arsip ZIP untuk petugas berizin dibuat lewat antrean dan tidak dibagikan ke keluarga.

Jika penerbit resmi adalah sistem eksternal, lakukan pemeriksaan kecocokan siswa, periode dan sumber berkas. Arsipkan PDF asli tanpa menempel kop atau QR baru. Tampilkan status sebagai salinan dari penerbit asal. QR SISTLABUM tidak boleh memberi kesan bahwa sekolah telah menerbitkan ulang dokumen itu.

## 5. Penomoran otomatis

**Tiga nomor yang berbeda** — Nomor permohonan untuk melacak layanan sejak pengajuan. Nomor agenda untuk pencatatan internal. Nomor surat resmi untuk naskah keluar yang sudah memenuhi syarat. Rapor memiliki identitas edisi sendiri dan tidak mengonsumsi seri surat TU, kecuali sekolah menentukan seri tersendiri.

**Pengaturan seri** — Sekolah, kode seri, klasifikasi yang memakai seri, kode lembaga, pola, panjang urutan, periode reset, tanggal mulai dan nomor awal hasil rekonsiliasi. Pakai variabel pola yang sudah ada di TU. Contoh simulasi `{seq}/{code}/{institution}/{roman_month}/{year}` menghasilkan `007/KET/UNIT-UJI/VIII/2026`. Contoh hanya untuk menguji tampilan. Tolak pola tanpa urutan atau pola yang menghasilkan nomor sama setelah reset.

| Kejadian | Perilaku usulan |
|---|---|
| Membuka formulir, mencoba pola, melihat PDF, menolak draf | Tidak menghabiskan nomor. |
| Dua pemohon disetujui pada saat yang sama | Kunci penghitung per sekolah, seri dan periode. Beri urutan berbeda. Pastikan nomor tercetak unik lintas surat keluar dan surat layanan di sekolah yang sama. |
| Klik dua kali atau respons terputus | Kembalikan pekerjaan dan nomor yang sudah ada untuk edisi yang sama. Tolak penggunaan kunci permintaan yang sama dengan isi berbeda. |
| PDF gagal, pekerja antrean dimulai ulang, atau tahun berganti saat dicoba ulang | Pertahankan reservasi, tanggal acuan dan versi yang sama. Jika tanggal penandatanganan harus berubah, lakukan tinjauan ulang dan ikuti ketentuan pembatalan seri. |
| Dibatalkan sesudah reservasi | Tandai nomor sebagai batal disertai alasan dan pelaku. Jangan pakai ulang nomor. |
| Cetak ulang atau koreksi | Cetak ulang tidak mengambil nomor. Untuk koreksi, sekolah menetapkan nomor baru atau edisi baru dari register lama. Tautkan riwayat dan hindari dua baris register dengan nomor yang sama. |

Tanggal acuan mengikuti zona sekolah dan disimpan bersama waktu UTC. Tentukan periode dari tanggal penerbitan yang disepakati, terpisah dari tanggal pengajuan. Saat migrasi, bandingkan semua nomor lama termasuk yang dibatalkan. TU menyetujui titik mulai per seri setelah menyelesaikan benturan. Hindari rumus jumlah baris ditambah satu.

## 6. Pengesahan dan penerbitan

### 6.1 Pemisahan tanggung jawab

| Peran | Dapat dilakukan | Pembatasan |
|---|---|---|
| TU | Menyiapkan kop, surat, seri dan arsip sesuai penugasan. | Tidak otomatis berwenang mengesahkan setiap dokumen atau mengubah nilai. |
| Guru / wali kelas | Memeriksa nilai dan catatan sesuai penugasan. Mengajukan laporan kelasnya. | Tidak dapat meninjau kelas lain atau mengubah sumber terkunci tanpa proses resmi. |
| Kurikulum | Menyiapkan format, memeriksa kelengkapan dan mengunci sumber akademik. | Perubahan nilai kembali ke modul akademik dan proses persetujuan yang berlaku. |
| Pimpinan / pejabat sah | Menyetujui atau mengembalikan naskah, memberi keputusan koreksi dan pencabutan sesuai mandat. | Periksa sekolah, jenis dokumen, masa tugas dan pelimpahan. Usulan awal memisahkan pembuat dan penyetuju. |
| Siswa / wali / pemohon | Melihat status serta mengunduh hasil yang diterbitkan untuk dirinya atau anak yang masih tertaut. | Periksa ulang kepemilikan pada setiap permintaan, termasuk tautan lama. |
| Petugas arsip / auditor | Menelusuri edisi, bukti keputusan dan peristiwa sesuai penugasan. | Hak melihat metadata terpisah dari hak membuka isi, mencetak massal dan mengekspor. |

Terapkan pemeriksaan pada server dan tampilan. Jika sekolah, pemilik, konteks kelas atau mandat tidak jelas, tolak permintaan. Jangan memberikan akses dari nama peran atau keberadaan tombol saja. Gunakan alasan wajib untuk penolakan, pengembalian, pembukaan kunci, pembatalan dan pencabutan.

### 6.2 Status edisi usulan

```mermaid
flowchart LR
    A[Draf] --> B[Menunggu pengesahan]
    B -->|Perbaiki| A
    B -->|Tolak dengan alasan| K[Ditolak]
    B -->|Setuju| C[Disetujui]
    C --> D[Menyiapkan berkas]
    D -->|Gagal| E[Perlu ditangani]
    E -->|Ulangi edisi yang sama| D
    E -->|Batal dengan alasan| H[Dibatalkan]
    D --> F[Siap diperiksa]
    F -->|Syarat lengkap| G[Terbit]
    F -->|Batal dengan alasan| H
    G -->|Pengganti sudah terbit| I[Diganti]
    G -->|Keputusan pencabutan| J[Dicabut]
```

Status di atas milik proses penerbitan. Pertahankan status sumber TU dan akademik. Contohnya, layanan TU tetap **Diproses** ketika berkas gagal. Setelah penerbitan berhasil, layanan menjadi **Selesai**. Rapor yang telah disetujui masih menunggu publikasi. Catat penolakan final atau pembatalan sebelum terbit tanpa membuat edisi dapat diunduh.

**Yang disahkan** — Pejabat melihat pemilik, tanggal, isi, versi kop, templat, nama dan jabatan penandatangan, sumber serta perubahan sejak revisi terakhir. Kunci data persetujuan pada revisi yang ditinjau. Jika versi berubah saat layar terbuka, minta muat ulang. Semua jalur, termasuk persetujuan massal dan portal pimpinan, memakai pemeriksaan yang sama.

**Tanda tangan** — QR menghubungkan pembaca dengan status dokumen. Sekolah menentukan apakah jenis tertentu memerlukan tanda tangan basah, persetujuan internal, atau tanda tangan elektronik melalui penyedia yang disetujui. Bila tanda tangan basah wajib, pisahkan naskah siap ditandatangani dari salinan final bertanda tangan yang telah diperiksa. Jangan memakai gambar tanda tangan sebagai bukti otorisasi. Lindungi data dan gambar penandatangan dari pengunduhan bebas.

**Pemeriksaan akhir** — Pada status **Siap diperiksa**, tampilkan naskah yang disetujui berdampingan dengan berkas calon final. Bedakan isian akhir yang diizinkan seperti nomor, tanggal, QR dan tanda tangan dari perubahan isi. Jika memakai tanda tangan basah, petugas berwenang mengunggah hasil pindai melalui kanal privat. Periksa tipe dan isi berkas, batas ukuran, jumlah halaman, kecocokan nomor, QR dan kelengkapan tanda tangan. Catat pemeriksa serta waktu pemeriksaan. Simpan checksum berkas yang benar-benar diterima sebagai final. Perubahan isi atau mandat mengharuskan pengesahan ulang. Rekonsiliasi reservasi lama sebelum membuat pengajuan pengganti.

### 6.3 Urutan teknis yang tahan gangguan

1. **Validasi.** Periksa hak akses, tanggal, kelengkapan, salinan sumber, mandat dan persetujuan. Cocokkan revisi yang dilihat pejabat. Pastikan hanya satu pekerjaan penerbitan untuk edisi tersebut.
2. **Transaksi awal.** Kunci edisi dan penghitung nomor bila perlu. Simpan reservasi, data cetak yang dibekukan, waktu, referensi versi, pengenal verifikasi dan pekerjaan yang dapat dipulihkan. Kirim pekerjaan ke antrean setelah transaksi berhasil. Sediakan pemeriksaan ulang untuk pekerjaan tersimpan yang belum masuk antrean.
3. **Bentuk PDF.** Pekerja antrean memakai data yang sudah dibekukan. Simpan berkas calon final secara privat, periksa ukuran halaman, jumlah halaman, font, QR dan kelengkapan tanda tangan yang diwajibkan. Kegagalan menampilkan alasan yang aman dan tindakan untuk petugas.
4. **Terbitkan.** Periksa kembali status, persetujuan, hak penerbit, berkas dan checksum. Dalam satu transaksi aktifkan edisi, selesaikan register, hubungkan berkas, perbarui status sumber, ganti edisi lama bila perlu dan tulis audit. Edisi calon tidak memiliki QR valid atau akses penerima sebelum transaksi ini berhasil.
5. **Distribusikan.** Kirim notifikasi umum satu kali setelah terbit. Jika pengiriman gagal, ulangi pengiriman saja. Unduhan memakai arsip asli. Catat hasil pengiriman terpisah dari keberhasilan dokumen.

Jika edisi pengganti gagal, edisi sebelumnya tetap berlaku kecuali sudah dicabut secara terpisah. Jika berkas sudah tersimpan tetapi transaksi gagal, cocokkan berkas privat dengan pekerjaan yang sama sebelum mencoba lagi. Hindari menghapus berkas yang belum direkonsiliasi.

## 7. Verifikasi QR dan privasi

Pertahankan alamat publik `/verifikasi/{token}` dan kontrak lama yang masih kompatibel. Setiap edisi publik mendapat pengenal acak unik tanpa identitas anak di dalam QR. Batasi laju, cegah penyimpanan respons sensitif oleh peramban dan hindari merekam token, URL lengkap atau isi dokumen di log serta analitik. Pisahkan token QR dari izin unduh.

| Hasil pemeriksaan | Yang ditampilkan |
|---|---|
| Surat sah | Status, jenis, nama penerbit, nomor yang diizinkan dan tanggal terbit. Tampilkan hanya identitas tersamar jika memang disetujui. |
| Laporan sah | Status, jenis, penerbit, periode dan nama siswa tersamar sesuai WEB-VER-01. |
| Diganti / dicabut | Status edisi lama dan arahan menghubungi sekolah. Jangan membuka alasan sensitif, kode edisi baru atau lokasi arsip. |
| Tidak dikenal, draf, batal atau belum terbit | Pesan umum bahwa dokumen belum dapat diverifikasi. Tanpa data pemilik. |
| Gangguan layanan | Tampilkan **Pemeriksaan belum berhasil** dan tombol coba lagi. Jangan menyatakan dokumen palsu akibat jaringan putus. |

Saring data di backend sebelum dikirim ke klien. Hilangkan nama lengkap, NIS, NISN, nilai, rincian absensi, informasi keluarga, tanda tangan dan tautan PDF dari respons publik. Jaga kompatibilitas verifikasi bukti SPMB yang melalui controller yang sama dan uji tiap jenis secara terpisah. Perbaiki juga QR lama yang masih aktif tanpa mewajibkan pencetakan ulang massal.

**Batas verifikasi** — QR biasa membuktikan bahwa catatan penerbitan ditemukan. Petugas mencocokkan jenis, penerbit, nomor atau periode dengan berkas yang dipegang. Kecocokan QR saja tidak membuktikan seluruh isi kertas identik dengan arsip atau adanya tanda tangan elektronik tersertifikasi.

## 8. Arsip digital dan perubahan sesudah terbit

- **Isi arsip per edisi** — PDF final, ID dan checksum berkas, penerbit, sumber asli, pemilik, nomor bila ada, periode, versi kop dan templat, waktu, penandatangan, persetujuan, status, riwayat penggantian serta rujukan ke bukti pendukung. Simpan aset cetak yang dipakai dan pisahkan lampiran privat dari dokumen penerima.
- **Cari dan buka** — Batasi hasil pencarian, jumlah, pratinjau, berkas, ekspor dan ZIP sesuai sekolah serta hak akses. Catat baca penting, unduh, cetak, ekspor dan perubahan status. Berikan akses unduh privat setelah otorisasi, melalui aplikasi atau tautan bertanda tangan maksimal lima menit. Untuk pencabutan segera gunakan pemeriksaan ulang saat berkas diminta.
- **Cetak ulang** — Gunakan berkas final yang sama. Jangan mengambil profil, jabatan atau data nilai terkini untuk membentuk ulang. Jika berkas hilang atau tidak cocok, hentikan unduhan, laporkan kepada petugas dan pulihkan salinan terverifikasi.
- **Koreksi** — Buat edisi lanjutan dengan alasan, tautan ke edisi sebelumnya dan pemeriksaan ulang. Perbaiki nilai di sumber akademik terlebih dahulu. Tampilkan perubahan kepada pemeriksa. Arsip lama tetap tersedia terbatas dan diberi penanda status di antarmuka.
- **Pencabutan** — Hanya pejabat yang diberi mandat. Cabut akses penerima dan status QR, hentikan pekerjaan distribusi, serta pertahankan bukti keputusan. Berkas yang sebelumnya sudah diunduh tidak dapat ditarik dari perangkat penerima.
- **Retensi dan pemulihan** — Catat klasifikasi dan pemilik kebijakan. Jangan menetapkan masa simpan atau penghapusan otomatis sampai sekolah memutuskan. Terapkan penyimpanan privat, enkripsi data sensitif, cadangan terenkripsi dan uji pemulihan berkas beserta metadata, versi dan hubungan QR.

## 9. Pemetaan implementasi

### 9.1 Komponen yang dipakai kembali

| Komponen yang diperiksa | Perubahan yang direncanakan |
|---|---|
| [Editor bersama](../apps/web/src/features/document-templates/document-template-editor.tsx) dan [klien templat](../apps/web/src/features/document-templates/document-templates-api.ts) | Tambah pemilih jenis sesuai domain, versi dan masa berlaku. Hubungkan kontrol kertas dan pratinjau PDF. Tampilkan alasan versi tertahan dan perbandingan dengan versi aktif. |
| [DocumentTemplateService](../apps/api/app/Services/DocumentTemplateService.php) dan [ReportPdfRenderer](../apps/api/app/Services/Academic/ReportPdfRenderer.php) | Pisahkan pemilihan versi, validasi, kompilasi blok dan pembuatan PDF. Gunakan jalur yang sama dengan Blade dan Dompdf yang sudah ada. Hilangkan ketergantungan pada A4 tetap serta pembacaan profil langsung untuk edisi final. |
| [TataUsahaService](../apps/api/app/Services/TataUsaha/TataUsahaService.php) dan [cetakan TU](../apps/api/resources/views/reports/tu-certificate.blade.php) | Pindahkan pengambilan nomor dari hitungan baris ke register terkunci. Bedakan agenda masuk, disposisi dan surat keluar. Tampilkan catatan yang diizinkan dari salinan final. |
| [ReportCardService](../apps/api/app/Services/ReportCardService.php), [ProgressReportService](../apps/api/app/Services/ProgressReportService.php) dan [ApprovalService](../apps/api/app/Services/Rpt/ApprovalService.php) | Gunakan data akademik terkunci, pemeriksaan kepemilikan dan aturan persetujuan yang sama dari seluruh portal. Simpan PDF final saat terbit agar setiap unduhan mengambil berkas yang sama. |
| [Verifikasi backend](../apps/api/app/Http/Controllers/Api/V1/PublicVerificationController.php) dan [halaman publik](../apps/web/src/app/%28public%29/verifikasi/%5Btoken%5D/page.tsx) | Bentuk respons minimum per jenis di server, termasuk data lama. Tambah status diganti, dicabut dan gangguan. |
| [Berkas privat](../apps/api/app/Http/Controllers/Api/V1/Storage/FileController.php) dan [layanan pemohon](../apps/web/src/features/tata-usaha/my-tu-requests-panel.tsx) | Terapkan pemeriksaan hak terhadap edisi di setiap jalur unduh, termasuk akses berkas langsung. Tampilkan status permohonan dan arsip terbit pada portal yang sesuai. |

### 9.2 Data

**Tabel yang ada.** Pertahankan [keluarga templat, versi dan persetujuan](../apps/api/database/migrations/2026_12_27_000003_create_document_templates_tables.php). Gunakan `document_template_versions` untuk isi, konfigurasi halaman dan tanggal berlaku. Pertahankan [data TU](../apps/api/database/migrations/2026_12_05_000001_create_tata_usaha_tables.php) serta [salinan penerbitan layanan](../apps/api/database/migrations/2026_12_27_000002_add_issued_snapshot_to_tu_service_requests_table.php). `tu_documents` tetap mencatat arsip umum dan surat masuk. [Rapor dan laporan bulanan](../apps/api/database/migrations/2026_10_07_000007_create_academic_grading_and_reports_tables.php) tetap unik per siswa dan periode. Edisi perbaikan tidak menggandakan baris rapor. Gunakan [files](../apps/api/database/migrations/2026_10_07_000001_create_storage_files_table.php) untuk berkas privat dan `audit_logs` untuk tindakan penting.

**Tambahan yang diusulkan, belum dimigrasikan.** Nama berikut merupakan kandidat untuk peninjauan desain.

| Entitas | Data inti dan batas integritas |
|---|---|
| `document_letterhead_versions` | Sekolah, versi, identitas, ID aset, tata letak, periode, status dan pengesah. Templat merujuk versi kop tertentu. |
| `document_signing_authorities` | Sekolah, penugasan pegawai, jenis, jabatan, dasar mandat dan rentang tanggal. Ambil sumber penugasan yang tersedia. |
| `document_template_assignments` | Sekolah, jenis, versi templat, versi kop dan rentang berlaku. Cegah irisan rentang aktif untuk kunci yang sama. |
| `document_number_counters` | Satu penghitung unik per sekolah, seri dan periode. Versi konfigurasi mengacu pada aturan TU yang disahkan. |
| `document_number_register` | Reservasi, angka urut, bentuk tercetak, status dan alasan batal. Unik per sekolah + nomor tercetak serta per sekolah + seri + periode + urutan. Satu jalur reservasi untuk semua penerbit. |
| `document_editions` | Sekolah, jenis dan ID sumber, pemilik, nomor edisi, edisi sebelumnya, versi terpilih, nomor register opsional, salinan data, status, waktu, pengenal verifikasi, berkas final, checksum dan kunci idempotensi. Unik per sumber dan edisi. Satu edisi berlaku per sumber. |
| `document_edition_events` | Riwayat tindakan per edisi, peran, waktu, revisi, alasan terlindungi dan rujukan audit. Pisahkan dari persetujuan desain di `document_template_approvals`. |

Pakai referensi sekolah yang wajib dan konsisten, validasi jenis sumber yang diizinkan, serta indeks pencarian per sekolah, pemilik, periode, nomor dan status. Simpan pengenal publik dalam bentuk yang terlindungi. Jangan menyalin isi snapshot, rahasia atau data anak ke log. Gunakan antrean Laravel dan pencatatan pekerjaan yang tahan percobaan ulang. Tidak ada kebutuhan teknologi utama baru dalam usulan awal.

### 9.3 Operasi API

Semua rute di kolom kedua sudah ditemukan di bawah `/api/v1`. Kolom terakhir adalah usulan kemampuan. Tetapkan skema permintaan, respons, kode kesalahan dan versi dalam PRD serta OpenAPI setelah persetujuan sebelum menambah atau mengubah kontrak.

| Kelompok | Jalur saat ini | Kebutuhan tambahan |
|---|---|---|
| [Templat](../apps/api/routes/api/document_templates.php) | `/document-templates`, `/document-templates/variables`, klon serta `/document-template-versions/{versionId}` dengan validasi, pratinjau, pengajuan, tinjauan dan aktivasi. | Pengelolaan kop, mandat, pemilihan versi efektif dan pratinjau PDF privat. Pertahankan pratinjau teks untuk klien lama. |
| [TU](../apps/api/routes/api/tata_usaha.php) dan [pemohon](../apps/api/routes/api/portal.php) | `/me/tu-requests`, `/tata-usaha/numbering-config`, `/tata-usaha/letters`, `/tata-usaha/documents`, `/tata-usaha/service-requests/{id}/process` serta `/tata-usaha/service-requests/{id}/pdf`. | Uji pola, daftar register, pengembalian, penerbitan, riwayat dan pengambilan berkas final. Pastikan permintaan lama tidak melewati pengesahan. |
| [Akademik](../apps/api/routes/api/academic.php) | `/report-cards`, `/progress-reports` beserta pembuatan, persetujuan dan PDF. Rapor semester mendukung penguncian. | Kesiapan per siswa, status antrean, publikasi per edisi, ekspor kelompok dan pemulihan kegagalan per siswa. |
| [Pimpinan dan berkas](../apps/api/routes/api/reports.php) | `/approvals/pending`, `/approvals/{id}/review`, `/files/{id}/url`. | Hubungkan tugas dengan revisi yang diputuskan. Tambah daftar arsip, detail, edisi pengganti, pencabutan dan otorisasi ekspor. |
| [Publik](../apps/api/routes/api/auth.php) | `GET /public/verify/{token}` | Cocokkan jenis, validitas dan identitas minimum. Jaga agar jalur lama tidak mengirim identitas lengkap. |

Semua tindakan tulis berulang memakai `Idempotency-Key` dengan cakupan sekolah, pelaku dan operasi. Gunakan `401` untuk sesi tidak sah, `403` atau `404` untuk pelanggaran cakupan, `409` untuk benturan versi, `422` untuk syarat bisnis dan `429` untuk pembatasan laju. Pertahankan `X-Request-Id`. Perbarui klien web dan Android yang terdampak, termasuk akses wali MOB-ORT-03/04 dan siswa MOB-SIS-03. Hak baru perlu didaftarkan dan diuji sebelum menu muncul.

## 10. Urutan kerja dan peralihan

Setiap baris dilaksanakan dalam tugas terpisah dengan ID acuan. ID berulang menunjukkan beberapa tahap pada fitur yang sama. Selesaikan uji tahap sebelumnya sebelum membuka penggunaan berikutnya.

| Urutan | ID acuan | Luaran dan syarat untuk lanjut |
|---|---|---|
| 0 | WEB-VER-01 | Lindungi verifikasi dokumen lama. Buktikan keluaran publik minimal untuk rapor dan TU serta regresi SPMB. |
| 1 | TPL-00 | Sahkan contoh kop dan mandat. Siapkan data versi, pemilih masa berlaku dan uji pergantian pejabat. |
| 2 | TPL-00 | Satukan editor, pratinjau dan pembentuk PDF. Reproduksi uji pembeda F4 mendatar dari audit. |
| 3 | TPL-02 | Uji seri TU, agenda masuk dan nomor bersamaan. Rekonsiliasi nomor historis secara baca saja sebelum persetujuan TU. |
| 4 | TPL-00 | Siapkan pengesahan per revisi, antrean, QR per edisi, berkas privat, arsip, koreksi, pencabutan dan pemulihan. |
| 5 | TPL-02 | Uji lengkap surat aktif dari portal siswa. Lanjutkan legalisir dan disposisi setelah contoh disetujui. |
| 6 | BE-GRD-03 | Uji laporan bulanan satu rombel, termasuk versi terpadat satu halaman dan distribusi kepada keluarga yang tepat. |
| 7 | BE-GRD-04 | Terapkan keputusan penerbit semester. Uji kunci nilai, pengesahan, pencetakan kelompok, ekspor, perpindahan kelas dan edisi koreksi. |
| 8 | QA-01 | Uji penerimaan pengguna, printer, peramban, Android, beban, pencadangan dan pemulihan. Catat keputusan rilis per jenis. |

**Peralihan data** — Inventarisasi hanya baca untuk nomor, PDF lama, status, token, penerima dan dokumen tanpa berkas. Kelompokkan data yang cocok, bermasalah dan belum dapat ditentukan. Tautkan arsip lama yang terverifikasi tanpa mengarang versi, waktu, identitas atau nomor. Arsip tanpa berkas asli memerlukan pemeriksaan petugas. Uji migrasi aditif pada basis data kosong dan salinan sintetis, dengan kompatibilitas satu versi ke belakang.

**Bila harus mundur** — Hentikan penerbitan baru per jenis, pertahankan akses privat yang sah ke arsip lama serta verifikasi yang sudah diperbaiki. Tahan pekerjaan berjalan untuk rekonsiliasi. Jangan mengembalikan penghitung, melepas nomor, membuka kembali data publik atau menimpa berkas. Aktifkan kembali setelah jumlah pekerjaan, register dan edisi cocok.

## 11. Kriteria penerimaan untuk implementasi

Daftar ini belum dijalankan. Gunakan data fiktif dua sekolah, dua keluarga, dua semester, kelas berbeda, pejabat lama dan pengganti. Awali nama uji dengan ID fitur.

| AC | Skenario | Hasil wajib |
|---|---|---|
| AC01 | Profil situs berubah, logo diganti, pejabat berganti sebelum unduhan pertama | PDF, QR dan arsip mempertahankan identitas yang sah saat terbit. Logo wajib hilang menahan penerbitan. |
| AC02 | Dua versi dijadwalkan bersamaan, lalu versi baru berlaku besok | Tidak ada periode tumpang tindih. Versi saat ini tetap digunakan hari ini. Versi aktif tidak dapat diedit langsung. |
| AC03 | Aktifkan templat F4 mendatar dengan teks pembeda untuk surat, laporan dan rapor | Teks, ukuran fisik dan orientasi hadir pada ketiga PDF. Pratinjau tidak menghabiskan nomor. |
| AC04 | Surat masuk, surat keluar dan dua permohonan diproses serentak | Nomor pengirim tetap. Nomor agenda terpisah. Semua nomor keluar unik lintas tabel pada PostgreSQL. |
| AC05 | Klik ganda, pekerja terhenti, kirim ulang setelah pergantian tahun | Satu edisi, satu reservasi, satu berkas aktif dan satu pemberitahuan keberhasilan. Nomor batal tidak dipakai ulang. |
| AC06 | Naskah diubah ketika sedang ditinjau, mandat berakhir atau pemeriksa tidak berwenang | Persetujuan lama tidak dapat digunakan. Riwayat dan alasan tersedia untuk petugas berwenang. |
| AC07 | Laporan bulanan dengan 13 mapel, enam dimensi karakter, nama panjang dan catatan panjang | Satu halaman lengkap atau penerbitan tertahan dengan penjelasan. Tidak ada isi terpotong. |
| AC08 | Nilai kosong dan nol, siswa pindah kelas, dua sesi dan satu kedatangan | Data yang kosong ditandai, nol tetap nol, kelas sesuai periode, kehadiran dihitung satu hari. Templat tidak mengubah nilai. |
| AC09 | Verifikasi QR sah, draf, diganti, dicabut, kode asing dan jaringan gagal | Tampilan sesuai kondisi. Respons publik bebas identitas lengkap, nomor induk, nilai dan jalur privat. |
| AC10 | Tanpa login, lintas sekolah, wali lain, hak wali dicabut, akses langsung lampiran dan ZIP | Tidak ada akses tanpa kewenangan, termasuk melalui daftar, hasil pencarian, ekspor dan berkas. |
| AC11 | Proses ulang layanan selesai dengan catatan baru, koreksi sah dan cetak ulang | Berkas awal identik. Koreksi menghasilkan edisi terkait. QR lama berubah status hanya setelah penggantian berhasil. |
| AC12 | PDF hilang atau checksum berbeda, lalu lakukan pemulihan dari cadangan | Unduh berhenti sampai salinan terverifikasi pulih. Hubungan sumber, versi, nomor dan QR tetap benar. |
| AC13 | Gagal sebagian saat cetak satu rombel, termasuk satu data tidak lengkap | Hasil per siswa terlihat. Ulangi hanya kegagalan. ZIP privat hanya berisi edisi sah dalam cakupan. |
| AC14 | Penerbit semester eksternal dipilih, berkas salah periode atau siswa | Tolak ketidakcocokan. PDF yang sah tetap identik dengan sumber. Tidak ada dua penerbit resmi. |
| AC15 | Siswa mengajukan, TU mengembalikan, siswa memperbaiki, pejabat mengesahkan dan siswa mengunduh | Satu riwayat lengkap. Siswa mengetahui tindakan berikutnya tanpa entri ulang identitas. |

**Bukti minimum sebelum rilis** — Perluas [uji versi](../apps/api/tests/Feature/DocumentTemplateTest.php), [TU](../apps/api/tests/Feature/TataUsaha/TataUsahaTest.php), [rapor](../apps/api/tests/Feature/Academic/ReportCardTest.php), [bulanan](../apps/api/tests/Feature/Academic/ProgressReportTest.php) dan [integrasi cetak](../apps/api/tests/Feature/Integration/Tier33EraporKurikulumTest.php). Ikuti pola [uji paralel PostgreSQL](../apps/api/tests/Concurrency/Tier2PostgreSqlConcurrencyTest.php). Tambahkan uji editor, perbandingan halaman dan isi PDF, Playwright E2E-05/09, uji kontrak, lint, pemeriksaan tipe, build dan uji perangkat. Target beban [QA proyek](../10_TESTING_QA.md) adalah 500 rapor dalam kurang dari 10 menit tanpa mengganggu API. Cetak contoh nyata menggunakan data uji dan minta persetujuan tertulis sekolah.

## 12. Keputusan yang dibutuhkan dari sekolah

Gunakan [lembar rapat](audit/SISTLABUM-LEMBAR-KEPUTUSAN-DIGITAL.pdf). Untuk setiap keputusan catat pihak yang menyetujui, referensi contoh, versi, tanggal efektif dan syarat peralihan.

| Pemilik | Bukti untuk membuka penerbitan terkait |
|---|---|
| Pimpinan dan operator | Penetapan penerbit resmi rapor semester dan cara menerima salinan final. |
| TU dan pimpinan | Contoh kop resmi kosong, aset logo sumber, ukuran kertas sebenarnya dan margin. |
| TU | Redaksi tiap jenis surat, pemetaan layanan, pola dan awal seri, aturan nomor batal serta koreksi. |
| Kurikulum dan wali kelas | Contoh tersamarkan rapor semester dan bulanan, termasuk kasus terpadat serta sumber setiap bagian. |
| Pimpinan | Daftar penandatangan, delegasi, masa tugas dan bentuk pengesahan per jenis. |
| Pimpinan dan pengelola data | Kewenangan pencabutan, aturan arsip, masa simpan, akses alumni dan prosedur pemulihan. |

**Batas pekerjaan saat ini** — Dokumen ini merupakan rancangan. Contoh visual memakai data fiktif. Tidak ada perubahan kontrak API, migrasi, konfigurasi keamanan atau penerbitan nyata.

**Acuan** — [Arah TPL-00/01/02](audit/SISTLABUM-ERP-18-ACUAN.md#L62) · [PRD backend](../04_PRD_BACKEND.md#L252) · [Portal publik](../05_PRD_WEB_PPDB.md#L94) · [Admin](../06_PRD_SYSTEM_ADMIN.md#L169) · [Android](../07_PRD_MOBILE.md#L93) · [Privasi](../09_SECURITY_PRIVACY.md) · [Teknologi](../02_TECH_STACK.md)
