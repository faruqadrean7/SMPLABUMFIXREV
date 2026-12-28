# BE-MST-03 · Rencana penyelarasan kepegawaian

Draf untuk ditinjau sebelum implementasi. [Spreadsheet sumber](https://docs.google.com/spreadsheets/d/10XhhzI2FCx4pnUQQhWAWrSYS2_QjkEQUCGOZYHKs-Yk/edit) versi yang dibaca 18 Desember 2026 (tanggal modifikasi). Tidak memuat nilai pribadi. Seluruh target di bawah masih perlu diuji.

## 1. Bekukan acuan dan cegah kehilangan data

- Gunakan salinan sumber hanya baca dengan versi, checksum, formula, nilai asli, tampilan, tautan dan koordinat. Gunakan penyimpanan terenkripsi dengan hak akses dan retensi yang berlaku. Jangan masukkan data ke Git, log atau fixture. Cadangkan database tujuan dan uji pemulihan di lingkungan terisolasi sebelum penulisan.
- Inventaris awal mencakup 461 posisi berjudul di 10 tab, termasuk pengulangan. Pindai juga kolom tanpa judul, sel di luar tabel, baris tersembunyi dan bagian setelah TOTAL. Bila struktur berubah, hentikan proses dan buat selisih pemetaan. Cocokkan judul, kelompok dan posisi, karena judul berulang.
- Tiga tab lainnya punya fungsi khusus. Buku Induk & Riwayat Pegawai menjadi pembanding detail, Statistik menjadi pembanding agregat. NVScriptsProperties tetap di sumber sebagai konfigurasi privat, jangan salin ke profil. Tandai nilai bisnis unik yang hanya ada di laporan untuk ditelusuri sebelum impor.

## 2. Tetapkan identitas dan prioritas sumber

- Wajib tentukan sekolah dan periksa cakupan akses. Gunakan Master untuk daftar 48 aktif. Pisahkan bagian keluar/nonaktif dan pertahankan riwayatnya. Jangan mengaktifkan ulang otomatis. Jangan menonaktifkan pegawai sistem hanya karena tidak muncul di sumber.
- Hubungkan Master dengan Form2 melalui NIK yang sudah diverifikasi (48/48). Cocokkan NIY Form3 dengan daftar Yayasan, lalu verifikasi penghubung ke Master lewat identitas yang tersedia. Form3 tidak memiliki kolom NIK tersendiri. Jangan menganggap kolom gabungan Master selalu NIY. Jika hanya ada nama, tampilkan kandidat untuk verifikasi dan simpan keputusan penghubung. Satu variasi gelar tetap dipertahankan di sumber. Nama KTP dan nama bergelar tetap terpisah.
- Gunakan Form2 untuk keluarga dan alamat, Form1 untuk pendidikan, Form3 untuk kepegawaian dan SK, Form4 untuk setiap sertifikat. Sheet3 dan Sheet4 melengkapi keluarga dan bank setelah identitas dikonfirmasi. Konflik antar-sumber atau dengan perubahan manual masuk daftar tinjauan, tanpa menimpa nilai lama.
- Perlakukan Full Data sebagai pembanding. Lacak empat NIK yang belum muncul dari 48 aktif dan uji keluaran sistem untuk seluruh 48. Cocokkan Rekap SK dengan Form3, telusuri enam dari 37 GT/PT yang belum memiliki SK di rekap. Periksa perbedaan definisi kategori statistik sebelum menyamakan total.

## 3. Lengkapi penyimpanan dan tampilan

- Verifikasi setiap baris matriks terhadap migrasi database, model, validasi, layanan, API, tampilan admin, Buku Induk dan ekspor sesuai izin. Petakan balik seluruh kolom sistem. Pertahankan ID internal, relasi guru/staf, provinsi, data manual dan atribut tanpa sumber. Jangan menebak data yang kosong.
- Pastikan golongan pegawai berbeda dari pangkat terakhir, nama pemilik rekening berbeda dari nama wajib pajak. Verifikasi lokasi kerja, hubungan pasangan, dua kolom nama dan dua kolom pendidikan anak kedua pada Sheet3. Tambahkan kolom secara aditif hanya jika tujuan belum tersedia dan makna sudah dikonfirmasi.
- Pertahankan kedua blok tugas tambahan beserta periode dan SK, empat blok SK pengangkatan, SK pangkat, seluruh jenjang pendidikan, akta, KK, KTP, foto dan NPWP. Simpan referensi tiap dokumen beserta pemilik, jenis dan status akses. Uji akses terotorisasi tanpa membuka tautan ke publik. Laporkan berkas yang tidak dapat diakses secara terpisah.
- Verifikasi RT dan RW bisa dipisahkan kembali termasuk nol awal. Uji tanggal Indonesia dan nomor panjang sebagai teks. Jangan potong nilai, mengisi jenis kelamin atau hubungan keluarga otomatis, maupun mengubah nilai kosong menjadi nol. Pisahkan kosong, tidak berlaku, penanda dan tidak valid. Validasi NIP sesuai status, NUPTK dan NRG sesuai ketersediaan. Tanggal habis kosong tidak otomatis berarti berlaku selamanya.

## 4. Perbaiki impor yang sudah ada

- Di apps/api/app/Console/Commands/ImportEmployeesSheetCommand.php, ganti indeks satu baris per nama dengan daftar seluruh baris dan penghubung identitas terverifikasi. Larang pemilihan sekolah pertama secara otomatis, pengosongan NIK saat konflik dan penghapusan massal riwayat saat impor ulang.
- Bandingkan 31 baris sertifikasi untuk 29 nama unik, satu nomor peserta berulang dan satu nomor sertifikat kosong. Periksa penerbit, bidang, tanggal, nomor dan pemilik. Simpan sertifikat berbeda secara terpisah. Jika duplikat terbukti, tautkan kedua sumber ke satu catatan tanpa kehilangan asalnya.
- Gunakan satu alur validasi hingga seluruh relasi bagi simulasi dan eksekusi. Simulasi saat ini berhenti sebelum pemrosesan lengkap. Tampilkan jumlah tambah, ubah, tetap, konflik dan alasan per koordinat tanpa identitas terbuka. Terapkan hanya perubahan terverifikasi dalam transaksi, dengan audit dan pengenal impor berulang. Cegah perubahan bila sumber atau tujuan berubah setelah simulasi.
- Perbarui EmployeeBukuIndukService, validasi, izin, tampilan admin dan uji integrasi sesuai hasil pemetaan. Bila kontrak API berubah, ikuti persetujuan lintas klien, perbarui PRD, OpenAPI dan klien terkait.

## 5. Syarat lulus dan pemulihan

1. Seluruh 461 posisi berjudul mendapat keputusan final. Setiap sel bisnis terisi, termasuk yang tidak berjudul, dapat dilacak ke nilai tujuan atau hasil turunan yang terverifikasi. Arsip saja tidak dihitung sebagai pemetaan bisnis. Semua atribut sistem juga punya keputusan. Tidak ada konflik terbuka atau nilai terpotong.
2. Rekonsiliasi dua arah per pegawai, relasi dan dokumen. Pastikan 48 aktif unik, bagian nonaktif tetap terpisah, seluruh 31 baris sertifikasi terlacak dan empat selisih Full Data dijelaskan. Cocokkan nilai sebelum dan sesudah normalisasi, lalu baca balik dari database dan ekspor berizin. Hitung usia dan masa kerja pada tanggal acuan yang sama.
3. Uji otomatis BE-MST-03 memakai data sintetis untuk nama sama, perubahan gelar, berkas hilang, data parsial, kolom bergeser, SK tidak lengkap, riwayat manual, nomor panjang, format tanggal, akses 401/403, lintas sekolah, penyamaran dan audit. Jalankan lint, typecheck, tes backend, tes web dan build.
4. Uji simulasi tanpa perubahan database, impor dua kali dengan perubahan kedua nol, kegagalan di tengah transaksi dan pemulihan cadangan. Bandingkan ulang isi lama setelah pemulihan. Hentikan rilis jika masih ada selisih tanpa penjelasan. Impor produksi merupakan langkah terpisah setelah persetujuan.

## Matriks pemetaan awal

Nama atribut tanpa awalan mengacu pada employee_profiles. Pendidikan, Karier, Anak dan Sertifikasi mengacu pada employee_educations, employee_career_histories, employee_family_members dan employee_certifications. Notasi bertingkat pada additional_duties dan document_links adalah usulan struktur. Tanda + berarti kandidat tambahan, ? memerlukan verifikasi makna atau identitas, @ metadata dan = hasil hitung. TTL dipecah menjadi tempat dan tanggal lahir. Full Data dan Rekap SK hanya untuk pembandingan. Tanda lain yang tidak muncul tidak berarti implementasi sudah lulus.

### Master Database Pegawai (20)

| Sel | Judul sumber | Tujuan usulan |
|---|---|---|
| B8 | No | `@no` |
| C8 | Nama Lengkap & Gelar | `full_name` |
| D8 | NIK | `nik_enc` |
| E8 | Jenis Kelamin | `gender` |
| F8 | Tempat Lahir | `birth_place` |
| G8 | Tanggal Lahir | `birth_date` |
| H8 | Usia | `=usia` |
| I8 | Status Nikah | `marital_status` |
| J8 | Pendidikan Terakhir | `latest_education` |
| K8 | Status Dapodik | `status_dapodik` |
| L8 | Status UPT | `status_upt` |
| M8 | NIP / NIY / NUPTK | `?nip/niy_nigk/nuptk` |
| N8 | Jabatan / Tugas | `job_title` |
| O8 | TMT Masuk | `tmt_entry` |
| P8 | Sertifikasi | `is_certified` |
| Q8 | No. HP / WhatsApp | `phone` |
| R8 | Email | `email` |
| S8 | Alamat Domisili | `=domisili` |
| T8 | Status Keaktifan | `is_active` |
| U8 | Masa Kerja (Tahun) | `=masa_kerja` |

### Form 1 RIWAYAT PENDIDIKAN (32)

| Sel | Judul sumber | Tujuan usulan |
|---|---|---|
| A1 | Cap waktu | `@waktu` |
| B1 | Column 32 | `@kolom_form` |
| C1 | Nama | `?full_name` |
| D1 | NAMA SD/MI | `Pendidikan/SD.institution_name` |
| E1 | Tahun Masuk SD/MI | `Pendidikan/SD.entry_year` |
| F1 | Tahun Keluar SD/MI | `Pendidikan/SD.graduation_year` |
| G1 | Upload Ijazah SD/MI | `Pendidikan/SD.document_url` |
| H1 | NAMA SMP/MTs | `Pendidikan/SMP.institution_name` |
| I1 | Tahun Masuk SMP/MTs | `Pendidikan/SMP.entry_year` |
| J1 | Tahun Keluar SMP/MTs | `Pendidikan/SMP.graduation_year` |
| K1 | Upload Ijazah SMP/MTs | `Pendidikan/SMP.document_url` |
| L1 | NAMA SMA/MA | `Pendidikan/SMA.institution_name` |
| M1 | Tahun Masuk SMA/MA | `Pendidikan/SMA.entry_year` |
| N1 | Tahun Keluar SMA/MA | `Pendidikan/SMA.graduation_year` |
| O1 | Upload Ijazah SMA/MA | `Pendidikan/SMA.document_url` |
| P1 | NAMA Universitas S1 | `Pendidikan/S1.institution_name` |
| Q1 | Tahun Masuk S1 | `Pendidikan/S1.entry_year` |
| R1 | Tahun Keluar S1 | `Pendidikan/S1.graduation_year` |
| S1 | Gelar Depan | `Pendidikan/S1.front_title` |
| T1 | Gelar Belakang | `Pendidikan/S1.back_title` |
| U1 | Upload Ijazah S1 | `Pendidikan/S1.document_url` |
| V1 | NAMA Universitas S2 | `Pendidikan/S2.institution_name` |
| W1 | Tahun Masuk S2 | `Pendidikan/S2.entry_year` |
| X1 | Tahun Keluar S2 | `Pendidikan/S2.graduation_year` |
| Y1 | Gelar Depan | `Pendidikan/S2.front_title` |
| Z1 | Gelar Belakang | `Pendidikan/S2.back_title` |
| AA1 | Upload Ijazah S2 | `Pendidikan/S2.document_url` |
| AB1 | Nama Universitas PPG | `Pendidikan/PPG.institution_name` |
| AC1 | Tahun Lulus PPG | `Pendidikan/PPG.graduation_year` |
| AD1 | Gelar Depan | `Pendidikan/PPG.front_title` |
| AE1 | Gelar Belakang | `Pendidikan/PPG.back_title` |
| AF1 | Upload Sertifikat PPG | `Pendidikan/PPG.document_url` |

### Form2 DATA KEPENDUDUKAN DAN KELUARGA (81)

| Sel | Judul sumber | Tujuan usulan |
|---|---|---|
| A2 | Cap waktu | `@waktu` |
| B2 | Column 72 | `@kolom_form` |
| C2 | Nama | `?full_name` |
| D2 | Jenis Kelamin | `gender` |
| E2 | Tempat Lahir | `birth_place` |
| F2 | Tanggal Lahir | `birth_date` |
| G2 | Nama Ibu Kandung | `mother_name` |
| H2 | NIK | `nik_enc` |
| I2 | NO KK | `kk_number_enc` |
| J2 | Agama | `religion` |
| K2 | Alamat Jalan | `ktp_address` |
| L2 | RT | `ktp_rt_rw` |
| M2 | RW | `ktp_rt_rw` |
| N2 | Nama Dusun | `ktp_dusun` |
| O2 | Desa/Kelurahan | `ktp_village` |
| P2 | Kecamatan | `ktp_district` |
| Q2 | Kabupaten/Kota | `ktp_city` |
| R2 | Kode Pos | `ktp_postal_code` |
| S2 | Alamat Jalan | `domicile_address` |
| T2 | RT | `domicile_rt_rw` |
| U2 | RW | `domicile_rt_rw` |
| V2 | Nama Dusun | `domicile_dusun` |
| W2 | Desa/Kelurahan | `domicile_village` |
| X2 | Kecamatan | `domicile_district` |
| Y2 | Kabupaten/Kota | `domicile_city` |
| Z2 | Kode Pos | `domicile_postal_code` |
| AA2 | Status perkawinan | `marital_status` |
| AB2 | Nama Suami/Istri | `spouse_name` |
| AC2 | NIP Suami/Istri | `spouse_nip` |
| AD2 | Pekerjaan Suami/Istri | `spouse_occupation` |
| AE2 | Jumlah Anak | `children_count` |
| AF2 | Nama Anak 1 | `Anak/1.full_name` |
| AG2 | Status Anak 1 | `Anak/1.relationship` |
| AH2 | Jenjang Anak 1 | `Anak/1.education_level` |
| AI2 | NIK Anak 1 | `Anak/1.nik_enc` |
| AJ2 | NISN Anak 1 | `Anak/1.nisn` |
| AK2 | Jenis Kelamin Anak 1 | `Anak/1.gender` |
| AL2 | Tempat Lahir Anak 1 | `Anak/1.birth_place` |
| AM2 | Taggal Lahir Anak 1 | `Anak/1.birth_date` |
| AN2 | Nama Anak 2 | `Anak/2.full_name` |
| AO2 | Status Anak 2 | `Anak/2.relationship` |
| AP2 | Jenjang Anak 2 | `Anak/2.education_level` |
| AQ2 | NIK Anak 2 | `Anak/2.nik_enc` |
| AR2 | NISN Anak 2 | `Anak/2.nisn` |
| AS2 | Jenis Kelamin Anak 2 | `Anak/2.gender` |
| AT2 | Tempat Lahir Anak 2 | `Anak/2.birth_place` |
| AU2 | Taggal Lahir Anak 2 | `Anak/2.birth_date` |
| AV2 | Nama Anak 3 | `Anak/3.full_name` |
| AW2 | Status Anak 3 | `Anak/3.relationship` |
| AX2 | Jenjang Anak 3 | `Anak/3.education_level` |
| AY2 | NIK Anak 3 | `Anak/3.nik_enc` |
| AZ2 | NISN Anak 3 | `Anak/3.nisn` |
| BA2 | Jenis Kelamin Anak 3 | `Anak/3.gender` |
| BB2 | Tempat Lahir Anak 3 | `Anak/3.birth_place` |
| BC2 | Taggal Lahir Anak 3 | `Anak/3.birth_date` |
| BD2 | Nama Anak 4 | `Anak/4.full_name` |
| BE2 | Status Anak 4 | `Anak/4.relationship` |
| BF2 | Jenjang Anak 4 | `Anak/4.education_level` |
| BG2 | NIK Anak 4 | `Anak/4.nik_enc` |
| BH2 | NISN Anak 4 | `Anak/4.nisn` |
| BI2 | Jenis Kelamin Anak 4 | `Anak/4.gender` |
| BJ2 | Tempat Lahir Anak 4 | `Anak/4.birth_place` |
| BK2 | Taggal Lahir Anak 4 | `Anak/4.birth_date` |
| BL2 | Nama Anak Anak 5 | `Anak/5.full_name` |
| BM2 | Status Anak 5 | `Anak/5.relationship` |
| BN2 | Jenjang Anak 5 | `Anak/5.education_level` |
| BO2 | NIK Anak 5 | `Anak/5.nik_enc` |
| BP2 | NISN Anak 5 | `Anak/5.nisn` |
| BQ2 | Jenis Kelamin Anak 5 | `Anak/5.gender` |
| BR2 | Tempat Lahir Anak 5 | `Anak/5.birth_place` |
| BS2 | Taggal Lahir Anak 5 | `Anak/5.birth_date` |
| BT2 | Upload KK Terbaru | `document_links.kk` |
| BU2 | Upload Akta Anak 1 | `Anak/1.document_url` |
| BV2 | Upload Akta Anak 2 | `Anak/2.document_url` |
| BW2 | Upload Akta Anak 3 | `Anak/3.document_url` |
| BX2 | Upload Akta Anak 4 | `Anak/4.document_url` |
| BY2 | Upload Akta Anak 5 | `Anak/5.document_url` |
| BZ2 | KTP | `document_links.ktp` |
| CA2 | Alamat Domisili | `=domisili` |
| CB2 | Alamat KTP | `=ktp` |
| CC2 | Tempat Tanggal Lahir | `=ttl` |

### Form3 RIWAYAT KEPEGAWAIAN (75)

| Sel | Judul sumber | Tujuan usulan |
|---|---|---|
| A2 | Cap waktu | `@waktu` |
| B2 | Column 73 | `@kolom_form` |
| C2 | Nama | `?full_name` |
| D2 | NAMA LENGKAP SESUAI KTP TANPA GELAR | `ktp_name` |
| E2 | Status Kepegawaian (Dapodik) | `status_dapodik` |
| F2 | Status Kepegawaian (UPT) | `status_upt` |
| G2 | NIP (Untuk PNS) | `nip` |
| H2 | NIY/NIGK | `niy_nigk` |
| I2 | NUPTK | `nuptk` |
| J2 | Nomor Regristasi Guru (NRG) | `nrg` |
| K2 | Pendidikan Terakhir | `latest_education` |
| L2 | Punya Lisensi Kepala Sekolah | `has_principal_license` |
| M2 | No Regristasi (STTPP)/NUKKS Bagi yang sudah Punya Lisensi Kepala Sekolah | `nukks_number` |
| N2 | Keahlian Laboratorium | `lab_skill` |
| O2 | Mampu menangani kebutuhan khusus | `abk_skill` |
| P2 | Keahlian braile | `braille_skill` |
| Q2 | Keahlian Bahasa Isyarat | `sign_language_skill` |
| R2 | Nomor telepon rumah | `home_phone` |
| S2 | Nomor HP (Whatsapp) | `phone` |
| T2 | Email | `email` |
| U2 | NPWP | `npwp_enc` |
| V2 | Nama Wajib Pajak | `tax_name` |
| W2 | Bank Penerimaan Gaji | `bank_name` |
| X2 | Nomor Rekening | `bank_account_no_enc` |
| Y2 | No BPJS Kesehatan | `bpjs_kesehatan_enc` |
| Z2 | NO BPJS Ketenagakerjaan | `bpjs_ketenagakerjaan_enc` |
| AA2 | Sudah Sertifikasi | `is_certified` |
| AB2 | TMT Pengangkatan (Tanggal Mulai Tugas) | `tmt_entry` |
| AC2 | Nomor SK Pengangkatan | `Karier/2.sk_number` |
| AD2 | Lembaga Pengangkat | `Karier/2.issuing_institution` |
| AE2 | Yang Mengesahkan | `Karier/2.approving_official` |
| AF2 | Tanggal disahkan SK | `Karier/2.sk_date` |
| AG2 | UP Load SK | `Karier/2.document_url` |
| AH2 | Nomor SK Pengangkatan | `Karier/3.sk_number` |
| AI2 | Lembaga Pengangkat | `Karier/3.issuing_institution` |
| AJ2 | Yang Mengesahkan | `Karier/3.approving_official` |
| AK2 | Tanggal disahkan SK | `Karier/3.sk_date` |
| AL2 | UP Load SK | `Karier/3.document_url` |
| AM2 | Nomor SK Pengangkatan | `Karier/4.sk_number` |
| AN2 | Lembaga Pengangkat | `Karier/4.issuing_institution` |
| AO2 | Yang Mengesahkan | `Karier/4.approving_official` |
| AP2 | Tanggal disahkan SK | `Karier/4.sk_date` |
| AQ2 | UP Load SK | `Karier/4.document_url` |
| AR2 | Nomor SK Pengangkatan | `Karier/5.sk_number` |
| AS2 | Lembaga Pengangkat | `Karier/5.issuing_institution` |
| AT2 | Yang Mengesahkan | `Karier/5.approving_official` |
| AU2 | Tanggal disahkan SK | `Karier/5.sk_date` |
| AV2 | UP Load SK | `Karier/5.document_url` |
| AW2 | Tinggi badan | `height_cm` |
| AX2 | Berat Badan | `weight_kg` |
| AY2 | Golongan Pangkat Terakhir | `rank_grade` |
| AZ2 | Nomor SK | `rank_sk_number` |
| BA2 | Tanggal SK | `rank_sk_date` |
| BB2 | Lembaga Pengangkat | `rank_issuer` |
| BC2 | Yang Mengesahkan | `rank_signer` |
| BD2 | Upload SK Kenaikan Pangkat | `document_links.sk_pangkat` |
| BE2 | Golongan Pegawai | `+golongan_pegawai` |
| BF2 | Jabatan Stuktural/Guru Mapel utama? | `job_title` |
| BG2 | Tugas Tambahan | `additional_duties/1.tugas` |
| BH2 | Tanggal Mulai Tugas Tambahan | `additional_duties/1.mulai` |
| BI2 | Tanggal Selesai Tugas Tambahan | `additional_duties/1.selesai` |
| BJ2 | Nomor SK | `additional_duties/1.nomor_sk` |
| BK2 | Taggal SK | `additional_duties/1.tanggal_sk` |
| BL2 | Yang Mengesahkan | `additional_duties/1.pengesah` |
| BM2 | UP load SK Tugas Tambahan | `additional_duties/1.dokumen` |
| BN2 | Tugas Tambahan | `additional_duties/2.tugas` |
| BO2 | Tanggal Mulai Tugas Tambahan | `additional_duties/2.mulai` |
| BP2 | Tanggal Selesai Tugas Tambahan | `additional_duties/2.selesai` |
| BQ2 | Nomor SK | `additional_duties/2.nomor_sk` |
| BR2 | Taggal SK | `additional_duties/2.tanggal_sk` |
| BS2 | Yang Mengesahkan | `additional_duties/2.pengesah` |
| BT2 | UP load SK Tugas Tambahan | `additional_duties/2.dokumen` |
| BU2 | Up Load Pas Foto Untuk berbagai Keperluan | `document_links.foto` |
| BV2 | Upload NPWP | `document_links.npwp` |
| BW2 | TMT | `?tmt_entry` |

### Form 4 Sertifikasi (13)

| Sel | Judul sumber | Tujuan usulan |
|---|---|---|
| A1 | Timestamp | `@waktu` |
| B1 | Column 13 | `@kolom_form` |
| C1 | Nama | `?full_name` |
| D1 | Lembaga Sertifikasi | `Sertifikasi.issuing_institution` |
| E1 | Bidang Studi | `Sertifikasi.study_field` |
| F1 | Jenis Sertifikasi | `Sertifikasi.certification_type` |
| G1 | Tanggal Mulai Berlaku | `Sertifikasi.valid_from` |
| H1 | Tanggal Habis Berlaku | `Sertifikasi.valid_until` |
| I1 | Nomor Sertifikat | `Sertifikasi.certificate_number` |
| J1 | Nomor Regristasi | `Sertifikasi.nrg` |
| K1 | Nomor Peserta | `Sertifikasi.participant_number` |
| L1 | Kualifikasi | `Sertifikasi.qualification` |
| M1 | Upload Sertifikat | `Sertifikasi.document_url` |

### Sheet3 (45)

| Sel | Judul sumber | Tujuan usulan |
|---|---|---|
| A1 | No | `@no` |
| B1 | Nama Lengkap | `?full_name` |
| C1 | Nama Lengkap | `?full_name` |
| D1 | NIK KTP Suami/Istri | `spouse_nik_enc` |
| E1 | Nama Suami/Istri | `spouse_name` |
| F1 | Hubungan Keluarga | `+hubungan_pasangan` |
| G1 | Pekerjaan Suami/Istri | `spouse_occupation` |
| H1 | Tempat, Tanggal Lahir Suami/Istri | `spouse_birth_info` |
| I1 | No HP Suami/Istri | `spouse_phone` |
| J1 | NIK Anak Ke-1 | `Anak/1.nik_enc` |
| K1 | Nama Lengkap Anak Ke-1 | `Anak/1.full_name` |
| L1 | Hubungan Keluarga | `Anak/1.relationship` |
| M1 | JenKel Anak Ke-1 | `Anak/1.gender` |
| N1 | Tempat, Tgl Lahir Anak ke-1 | `Anak/1.?ttl` |
| O1 | Pendidikan Anak ke-1 | `Anak/1.education_level` |
| P1 | Pekerjaan Anak Ke-1 | `Anak/1.occupation` |
| Q1 | NIK Anak Ke-2 | `Anak/2.nik_enc` |
| R1 | Nama Lengkap Anak Ke-2 | `Anak/2.full_name` |
| S1 | Hubungan Keluarga | `Anak/2.relationship` |
| T1 | JenKel Anak Ke-2 | `Anak/2.gender` |
| U1 | Tempat, Tgl Lahir Anak ke-2 | `Anak/2.?ttl` |
| V1 | Pendidikan Anak ke-2 | `Anak/2.education_level` |
| W1 | Pendidikan Anak ke-2 | `Anak/2.?education_level` |
| X1 | Pekerjaan Anak Ke-2 | `Anak/2.occupation` |
| Y1 | NIK Anak Ke-3 | `Anak/3.nik_enc` |
| Z1 | Nama Lengkap Anak Ke-3 | `Anak/3.full_name` |
| AA1 | Hubungan Keluarga | `Anak/3.relationship` |
| AB1 | JenKel Anak Ke-3 | `Anak/3.gender` |
| AC1 | Tempat, Tgl Lahir Anak ke-3 | `Anak/3.?ttl` |
| AD1 | Pendidikan Anak Ke-3 | `Anak/3.education_level` |
| AE1 | Pekerjaan Anak Ke-3 | `Anak/3.occupation` |
| AF1 | NIK Anak Ke-4 | `Anak/4.nik_enc` |
| AG1 | Nama Lengkap Anak Ke-4 | `Anak/4.full_name` |
| AH1 | Hubungan Keluarga | `Anak/4.relationship` |
| AI1 | JenKel Anak Ke-4 | `Anak/4.gender` |
| AJ1 | Tempat, Tgl Lahir Anak ke-4 | `Anak/4.?ttl` |
| AK1 | Pendidikan Anak Ke-4 | `Anak/4.education_level` |
| AL1 | Pekerjaan Anak Ke-4 | `Anak/4.occupation` |
| AM1 | NIK Anak Ke-5 | `Anak/5.nik_enc` |
| AN1 | Nama Lengkap Anak Ke-5 | `Anak/5.full_name` |
| AO1 | Hubungan Keluarga | `Anak/5.relationship` |
| AP1 | JenKel Anak Ke-5 | `Anak/5.gender` |
| AQ1 | Tempat, Tgl Lahir Anak ke-5 | `Anak/5.?ttl` |
| AR1 | Pendidikan Anak Ke-5 | `Anak/5.education_level` |
| AS1 | Pekerjaan Anak Ke-5 | `Anak/5.occupation` |

### Sheet4 (7)

| Sel | Judul sumber | Tujuan usulan |
|---|---|---|
| A1 | NAMA_TENAGA_KERJA | `?full_name` |
| B1 | LOKASI_PEKERJAAN | `+lokasi_kerja` |
| C1 | NAMA_BANK | `bank_name` |
| D1 | NOMOR_REKENING | `bank_account_no_enc` |
| E1 | NAMA_REKENING | `+nama_rekening` |
| F1 | HANDPHONE | `phone` |
| G1 | URUTAN_NAMA | `@urutan` |

### Full Data (172)

| Sel | Judul sumber | Tujuan usulan |
|---|---|---|
| A3 | NO | `@no` |
| C3 | Nama | `?full_name` |
| D3 | Jenis Kelamin | `gender` |
| E3 | Tempat Lahir | `birth_place` |
| F3 | Tanggal Lahir | `birth_date` |
| G3 | Nama Ibu Kandung | `mother_name` |
| H3 | NIK | `nik_enc` |
| I3 | NO KK | `kk_number_enc` |
| J3 | Agama | `religion` |
| K3 | Alamat Jalan | `ktp_address` |
| L3 | RT | `ktp_rt_rw` |
| M3 | RW | `ktp_rt_rw` |
| N3 | Nama Dusun | `ktp_dusun` |
| O3 | Desa/Kelurahan | `ktp_village` |
| P3 | Kecamatan | `ktp_district` |
| Q3 | Kabupaten/Kota | `ktp_city` |
| R3 | Kode Pos | `ktp_postal_code` |
| S3 | Alamat Jalan | `domicile_address` |
| T3 | RT | `domicile_rt_rw` |
| U3 | RW | `domicile_rt_rw` |
| V3 | Nama Dusun | `domicile_dusun` |
| W3 | Desa/Kelurahan | `domicile_village` |
| X3 | Kecamatan | `domicile_district` |
| Y3 | Kabupaten/Kota | `domicile_city` |
| Z3 | Kode Pos | `domicile_postal_code` |
| AA3 | Status perkawinan | `marital_status` |
| AB3 | Nama Suami/Istri | `spouse_name` |
| AC3 | NIP Suami/Istri | `spouse_nip` |
| AD3 | Pekerjaan Suami/Istri | `spouse_occupation` |
| AE3 | Jumlah Anak | `children_count` |
| AF3 | Nama Anak | `Anak/1.full_name` |
| AG3 | Status Anak | `Anak/1.relationship` |
| AH3 | Jenjang | `Anak/1.education_level` |
| AI3 | NIK | `Anak/1.nik_enc` |
| AJ3 | NISN | `Anak/1.nisn` |
| AK3 | Jenis Kelamin | `Anak/1.gender` |
| AL3 | Tempat Lahir | `Anak/1.birth_place` |
| AM3 | Taggal Lahir | `Anak/1.birth_date` |
| AN3 | Nama Anak | `Anak/2.full_name` |
| AO3 | Status Anak | `Anak/2.relationship` |
| AP3 | Jenjang | `Anak/2.education_level` |
| AQ3 | NIK | `Anak/2.nik_enc` |
| AR3 | NISN | `Anak/2.nisn` |
| AS3 | Jenis Kelamin | `Anak/2.gender` |
| AT3 | Tempat Lahir | `Anak/2.birth_place` |
| AU3 | Taggal Lahir | `Anak/2.birth_date` |
| AV3 | Nama Anak | `Anak/3.full_name` |
| AW3 | Status Anak | `Anak/3.relationship` |
| AX3 | Jenjang | `Anak/3.education_level` |
| AY3 | NIK | `Anak/3.nik_enc` |
| AZ3 | NISN | `Anak/3.nisn` |
| BA3 | Jenis Kelamin | `Anak/3.gender` |
| BB3 | Tempat Lahir | `Anak/3.birth_place` |
| BC3 | Taggal Lahir | `Anak/3.birth_date` |
| BD3 | Nama Anak | `Anak/4.full_name` |
| BE3 | Status Anak | `Anak/4.relationship` |
| BF3 | Jenjang | `Anak/4.education_level` |
| BG3 | NIK | `Anak/4.nik_enc` |
| BH3 | NISN | `Anak/4.nisn` |
| BI3 | Jenis Kelamin | `Anak/4.gender` |
| BJ3 | Tempat Lahir | `Anak/4.birth_place` |
| BK3 | Taggal Lahir | `Anak/4.birth_date` |
| BL3 | Nama Anak | `Anak/5.full_name` |
| BM3 | Status Anak | `Anak/5.relationship` |
| BN3 | Jenjang | `Anak/5.education_level` |
| BO3 | NIK | `Anak/5.nik_enc` |
| BP3 | NISN | `Anak/5.nisn` |
| BQ3 | Jenis Kelamin | `Anak/5.gender` |
| BR3 | Tempat Lahir | `Anak/5.birth_place` |
| BS3 | Taggal Lahir | `Anak/5.birth_date` |
| BT3 | Upload KK Terbaru | `document_links.kk` |
| BU3 | Nama | `?full_name` |
| BV3 | NAMA SD/MI | `Pendidikan/SD.institution_name` |
| BW3 | Tahun Masuk SD/MI | `Pendidikan/SD.entry_year` |
| BX3 | Tahun Keluar SD/MI | `Pendidikan/SD.graduation_year` |
| BY3 | Upload Ijazah SD/MI | `Pendidikan/SD.document_url` |
| BZ3 | NAMA SMP/MTs | `Pendidikan/SMP.institution_name` |
| CA3 | Tahun Masuk SMP/MTs | `Pendidikan/SMP.entry_year` |
| CB3 | Tahun Keluar SMP/MTs | `Pendidikan/SMP.graduation_year` |
| CC3 | Upload Ijazah SMP/MTs | `Pendidikan/SMP.document_url` |
| CD3 | NAMA SMA/MA | `Pendidikan/SMA.institution_name` |
| CE3 | Tahun Masuk SMA/MA | `Pendidikan/SMA.entry_year` |
| CF3 | Tahun Keluar SMA/MA | `Pendidikan/SMA.graduation_year` |
| CG3 | Upload Ijazah SMA/MA | `Pendidikan/SMA.document_url` |
| CH3 | NAMA Universitas S1 | `Pendidikan/S1.institution_name` |
| CI3 | Tahun Masuk S1 | `Pendidikan/S1.entry_year` |
| CJ3 | Tahun Keluar S1 | `Pendidikan/S1.graduation_year` |
| CK3 | Gelar Depan | `Pendidikan/S1.front_title` |
| CL3 | Gelar Belakang | `Pendidikan/S1.back_title` |
| CM3 | Upload Ijazah S1 | `Pendidikan/S1.document_url` |
| CN3 | NAMA Universitas S2 | `Pendidikan/S2.institution_name` |
| CO3 | Tahun Masuk S2 | `Pendidikan/S2.entry_year` |
| CP3 | Tahun Keluar S2 | `Pendidikan/S2.graduation_year` |
| CQ3 | Gelar Depan | `Pendidikan/S2.front_title` |
| CR3 | Gelar Belakang | `Pendidikan/S2.back_title` |
| CS3 | Upload Ijazah S2 | `Pendidikan/S2.document_url` |
| CT3 | Nama Universitas PPG | `Pendidikan/PPG.institution_name` |
| CU3 | Tahun Lulus PPG | `Pendidikan/PPG.graduation_year` |
| CV3 | Gelar Depan | `Pendidikan/PPG.front_title` |
| CW3 | Gelar Belakang | `Pendidikan/PPG.back_title` |
| CX3 | Upload Sertifikat PPG | `Pendidikan/PPG.document_url` |
| CY3 | Nama | `?full_name` |
| CZ3 | NAMA LENGKAP SESUAI KTP TANPA GELAR | `ktp_name` |
| DA3 | Status Kepegawaian (Dapodik) | `status_dapodik` |
| DB3 | Status Kepegawaian (UPT) | `status_upt` |
| DC3 | NIP (Untuk PNS) | `nip` |
| DD3 | NIY/NIGK | `niy_nigk` |
| DE3 | NUPTK | `nuptk` |
| DF3 | Nomor Regristasi Guru (NRG) | `nrg` |
| DG3 | Pendidikan Terakhir | `latest_education` |
| DH3 | Punya Lisensi Kepala Sekolah | `has_principal_license` |
| DI3 | No Regristasi (STTPP)/NUKKS Bagi yang sudah Punya Lisensi Kepala Sekolah | `nukks_number` |
| DJ3 | Keahlian Laboratorium | `lab_skill` |
| DK3 | Mampu menangani kebutuhan khusus | `abk_skill` |
| DL3 | Keahlian braile | `braille_skill` |
| DM3 | Keahlian Bahasa Isyarat | `sign_language_skill` |
| DN3 | Nomor telepon rumah | `home_phone` |
| DO3 | Nomor HP (Whatsapp) | `phone` |
| DP3 | Email | `email` |
| DQ3 | NPWP | `npwp_enc` |
| DR3 | Nama Wajib Pajak | `tax_name` |
| DS3 | Bank Penerimaan Gaji | `bank_name` |
| DT3 | Nomor Rekening | `bank_account_no_enc` |
| DU3 | No BPJS Kesehatan | `bpjs_kesehatan_enc` |
| DV3 | NO BPJS Ketenagakerjaan | `bpjs_ketenagakerjaan_enc` |
| DW3 | Sudah Sertifikasi | `is_certified` |
| DX3 | TMT Pengangkatan (Tanggal Mulai Tugas) | `tmt_entry` |
| DY3 | Nomor SK Pengangkatan | `Karier/2.sk_number` |
| DZ3 | Lembaga Pengangkat | `Karier/2.issuing_institution` |
| EA3 | Yang Mengesahkan | `Karier/2.approving_official` |
| EB3 | Tanggal disahkan SK | `Karier/2.sk_date` |
| EC3 | UP Load SK | `Karier/2.document_url` |
| ED3 | Nomor SK Pengangkatan | `Karier/3.sk_number` |
| EE3 | Lembaga Pengangkat | `Karier/3.issuing_institution` |
| EF3 | Yang Mengesahkan | `Karier/3.approving_official` |
| EG3 | Tanggal disahkan SK | `Karier/3.sk_date` |
| EH3 | UP Load SK | `Karier/3.document_url` |
| EI3 | Nomor SK Pengangkatan | `Karier/4.sk_number` |
| EJ3 | Lembaga Pengangkat | `Karier/4.issuing_institution` |
| EK3 | Yang Mengesahkan | `Karier/4.approving_official` |
| EL3 | Tanggal disahkan SK | `Karier/4.sk_date` |
| EM3 | UP Load SK | `Karier/4.document_url` |
| EN3 | Nomor SK Pengangkatan | `Karier/5.sk_number` |
| EO3 | Lembaga Pengangkat | `Karier/5.issuing_institution` |
| EP3 | Yang Mengesahkan | `Karier/5.approving_official` |
| EQ3 | Tanggal disahkan SK | `Karier/5.sk_date` |
| ER3 | UP Load SK | `Karier/5.document_url` |
| ES3 | Tinggi badan | `height_cm` |
| ET3 | Berat Badan | `weight_kg` |
| EU3 | Golongan Pangkat Terakhir | `rank_grade` |
| EV3 | Nomor SK | `rank_sk_number` |
| EW3 | Tanggal SK | `rank_sk_date` |
| EX3 | Lembaga Pengangkat | `rank_issuer` |
| EY3 | Yang Mengesahkan | `rank_signer` |
| EZ3 | Upload SK Kenaikan Pangkat | `document_links.sk_pangkat` |
| FA3 | Golongan Pegawai | `+golongan_pegawai` |
| FB3 | Jabatan Stuktural/Guru Mapel utama? | `job_title` |
| FC3 | Tugas Tambahan | `additional_duties/1.tugas` |
| FD3 | Tanggal Mulai Tugas Tambahan | `additional_duties/1.mulai` |
| FE3 | Tanggal Selesai Tugas Tambahan | `additional_duties/1.selesai` |
| FF3 | Nomor SK | `additional_duties/1.nomor_sk` |
| FG3 | Taggal SK | `additional_duties/1.tanggal_sk` |
| FH3 | Yang Mengesahkan | `additional_duties/1.pengesah` |
| FI3 | UP load SK Tugas Tambahan | `additional_duties/1.dokumen` |
| FJ3 | Tugas Tambahan | `additional_duties/2.tugas` |
| FK3 | Tanggal Mulai Tugas Tambahan | `additional_duties/2.mulai` |
| FL3 | Tanggal Selesai Tugas Tambahan | `additional_duties/2.selesai` |
| FM3 | Nomor SK | `additional_duties/2.nomor_sk` |
| FN3 | Taggal SK | `additional_duties/2.tanggal_sk` |
| FO3 | Yang Mengesahkan | `additional_duties/2.pengesah` |
| FP3 | UP load SK Tugas Tambahan | `additional_duties/2.dokumen` |
| FQ3 | Up Load Pas Foto Untuk berbagai Keperluan | `document_links.foto` |

### Rekap SK GT-PT (7)

| Sel | Judul sumber | Tujuan usulan |
|---|---|---|
| A4 | No | `@no` |
| B4 | Nama Lengkap & Gelar | `?full_name` |
| C4 | Status Kepegawaian (UPT) | `status_upt` |
| D4 | Nomor SK GT/PT | `Karier/5.sk_number` |
| E4 | Tanggal SK GT/PT | `Karier/5.sk_date` |
| F4 | Masa Kerja (Tahun) | `=masa_kerja` |
| G4 | Durasi Menjadi GT/PT (Tahun & Bulan) | `=durasi_tetap` |

### NIY Yayasan Rev Nov 2026 (9)

| Sel | Judul sumber | Tujuan usulan |
|---|---|---|
| A1 | No | `@no` |
| B1 | Unit Kerja | `?school_id` |
| C1 | NIY | `niy_nigk` |
| D1 | Nama Lengkap | `?full_name` |
| E1 | TMT | `?tmt_entry` |
| F1 | Tanggal Lahir | `birth_date` |
| G1 | Status | `?status` |
| H1 | Guru/Pegawai | `employee_category` |
| I1 | Jenis Kelamin | `gender` |
