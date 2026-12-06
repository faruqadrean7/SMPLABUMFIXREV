# Dokumentasi Alur SPMB & Daftar Akun Tiap Modul — SISTLABUM

Dokumen ini merangkum alur lengkap **Sistem Penerimaan Murid Baru (SPMB)** untuk **Calon Siswa** dan **Admin/Panitia**, serta daftar akun resmi hasil *seeder* untuk setiap modul di SISTLABUM.

---

## 1. Gambaran Umum Alur SPMB (End-to-End)

```mermaid
flowchart TD
  A["1. Calon Siswa Daftar Awal (/ppdb/daftar)<br/>Isi biodata + pilih program + upload bukti bayar formulir"] --> B["2. Admin Verifikasi Pembayaran (/admin/ppdb/pembayaran)<br/>Setujui pembayaran -> terbit akun login & catat kas Keuangan"]
  B --> C["3. Admin Atur & Nilai Seleksi (/admin/ppdb/seleksi)<br/>Jadwal tes/wawancara + input skor + status passed/failed/waiting_list"]
  C --> D{"Lulus Seleksi?"}
  D -- Tidak --> D1["Selesai / Waiting List"]
  D -- Ya --> E["4. Calon Siswa Daftar Ulang (/ppdb/dashboard)<br/>Lengkapi biodata, data ortu/wali, dokumen, & bukti bayar daftar ulang"]
  E --> F["5. Admin Verifikasi Daftar Ulang (/admin/ppdb/daftar-ulang)<br/>Verifikasi berkas & pembayaran -> catat kas Keuangan"]
  F --> G["6. Admin Aktivasi & Master Data (/admin/ppdb/aktivasi)<br/>Enroll ke tabel Siswa/Ortu + aktivasi akun Portal Siswa & Orang Tua"]
```

---

## 2. Alur Calon Siswa (Portal Publik & Dashboard SPMB)

1. **Halaman Informasi & Jadwal (`/ppdb`)**
   - Melihat informasi gelombang aktif, pilihan program (`reguler`, `icp`, `tahfidz`, `inklusi`), kuota, jadwal pendaftaran, serta nomor Virtual Account (VA) / rekening pembayaran formulir.
   - Sumber API publik: `GET /api/v1/public/ppdb/programs`, `GET /api/v1/public/ppdb/schedule`, `GET /api/v1/public/ppdb/waves/active`.

2. **Pendaftaran Awal & Upload Bukti Bayar Formulir (`/ppdb/daftar`)**
   - Calon siswa mengisi biodata singkat (nama lengkap, jenis kelamin, NISN, asal sekolah, pilihan program, nomor WhatsApp, nama ibu kandung) dan mengunggah bukti transfer biaya formulir.
   - API: `POST /api/v1/public/ppdb/initial-register`.
   - Status awal pendaftar: `payment_status = pending`, `selection_status = pending`.

3. **Login Portal Calon Siswa (`/ppdb/masuk`)**
   - Setelah pembayaran formulir diverifikasi oleh admin, calon siswa login menggunakan nomor pendaftaran/username dan password yang diterbitkan panitia (`POST /api/v1/ppdb/login`).

4. **Pantau Seleksi & Pengajuan Daftar Ulang (`/ppdb/dashboard`)**
   - Melihat status verifikasi pembayaran formulir, jadwal ujian/wawancara, serta hasil seleksi (`GET /api/v1/ppdb/student/selection-dashboard`).
   - Jika `selection_status = passed`, calon siswa membuka form **Daftar Ulang** untuk melengkapi:
     - Data lengkap siswa (NIK, KK, alamat KTP/domisili + koordinat peta, riwayat kesehatan & sekolah asal),
     - Data orang tua/wali (`ayah`, `ibu`, `wali`),
     - Dokumen persyaratan (`POST /api/v1/ppdb/applications/{id}/documents`),
     - Bukti pembayaran daftar ulang.
   - API submit daftar ulang: `POST /api/v1/ppdb/applications/{id}/re-registration-data`.

---

## 3. Alur Admin / Panitia SPMB (`/admin/ppdb`)

Menu Admin SPMB terdiri dari 4 tahap utama (ditambah pengaturan jadwal di `/admin/ppdb/jadwal`):

1. **Tahap 01 — Verifikasi Pembayaran (`/admin/ppdb/pembayaran`)**
   - Admin memeriksa bukti bayar formulir pendaftar (`GET /api/v1/ppdb/applications`).
   - Jika valid, admin menyetujui pembayaran dan menerbitkan akun login calon siswa (`POST /api/v1/ppdb/applications/{id}/issue-account`).
   - **Otomatisasi:**
     - `payment_status` berubah menjadi `verified` (atau `rejected` jika ditolak).
     - Pemasukan biaya formulir otomatis dicatat ke modul **Keuangan Sekolah** (`FinanceCashTransaction`).

2. **Tahap 02 — Seleksi Ujian & Wawancara (`/admin/ppdb/seleksi`)**
   - Admin menetapkan jadwal ujian/wawancara, menginput nilai seleksi, dan menentukan hasil seleksi (`passed`, `failed`, atau `waiting_list`).
   - API: `PATCH /api/v1/ppdb/applications/{id}/selection-stage` (serta dukungan ranking gelombang di `/ppdb/waves/{id}/rank` & `/ppdb/waves/{id}/publish-results`).
   - Jika `passed`, sistem membuka akses daftar ulang bagi calon siswa di `/ppdb/dashboard`.

3. **Tahap 03 — Verifikasi Daftar Ulang (`/admin/ppdb/daftar-ulang`)**
   - Admin meninjau kelengkapan biodata, dokumen persyaratan, dan bukti pembayaran daftar ulang.
   - API: `PATCH /api/v1/ppdb/applications/{id}/re-registration/verify`.
   - **Otomatisasi:**
     - Jika disetujui (`payment_status = verified`), pemasukan biaya daftar ulang otomatis dicatat ke **Keuangan Sekolah** (`FinanceCashTransaction`).

4. **Tahap 04 — Aktivasi & Master Data (`/admin/ppdb/aktivasi`)**
   - Admin melakukan finalisasi penerimaan peserta didik ke Master Data (`students`, `guardians`, `student_guardians`), mengaktifkan akun Portal Siswa & Orang Tua, serta mengirim kredensial portal.
   - API: `POST /api/v1/ppdb/applications/{id}/enroll` dan `POST /api/v1/ppdb/applications/{id}/send-portal-accounts`.

---

## 4. Daftar Akun Semua Modul

> **Catatan Login:** Sistem tidak menggunakan 2FA. Login admin dilakukan melalui `/admin-gateway-internal` (atau halaman login sesuai portal).

### A. Super Administrator (`DatabaseSeeder`)
| Role | Username | Email | Password | Akses |
|---|---|---|---|---|
| `super_admin` | `superadmin` | `admin@labschool.sch.id` | `Admin123!@#` | Seluruh 15 modul admin & pengaturan sistem |

### B. 15 Akun Admin Khusus per Modul (`SmpModuleAdminSeeder`)
| No | Modul | Username | Email | Password | Role Code |
|---|---|---|---|---|---|
| 1 | 01. Tata Usaha | `tatausahasmplab` | `tatausahasmplab@labschool.sch.id` | `tatausaha123` | `admin_tu` |
| 2 | 02. Kepegawaian (HRM) | `kepegawaiansmplab` | `kepegawaiansmplab@labschool.sch.id` | `kepegawaian123` | `kepegawaian` |
| 3 | 03. Kesiswaan | `kesiswaansmplab` | `kesiswaansmplab@labschool.sch.id` | `kesiswaan123` | `student_affairs` |
| 4 | 04. Akademik & Kurikulum | `akademiksmplab` | `akademiksmplab@labschool.sch.id` | `akademik123` | `admin_kurikulum` |
| 5 | 05. Keuangan | `keuangansmplab` | `keuangansmplab@labschool.sch.id` | `keuangan123` | `bendahara` |
| 6 | 06. Absensi & Presensi | `absensismplab` | `absensismplab@labschool.sch.id` | `absensi123` | `absensi_staff` |
| 7 | 07. Sarpras & Aset | `sarprassmplab` | `sarprassmplab@labschool.sch.id` | `sarpras123` | `facility_staff` |
| 8 | 08. Perpustakaan | `perpustakaansmplab` | `perpustakaansmplab@labschool.sch.id` | `perpustakaan123` | `librarian` |
| 9 | 09. Bimbingan Konseling (BK) | `bksmplab` | `bksmplab@labschool.sch.id` | `bk123` | `counselor` |
| 10 | 10. SPMB / PPDB | `ppdbsmplab` | `ppdbsmplab@labschool.sch.id` | `ppdb123` | `ppdb_committee` |
| 11 | 11. Humas & CMS | `humassmplab` | `humassmplab@labschool.sch.id` | `humas123` | `public_relations` |
| 12 | 12. UKS & Kesehatan | `ukssmplab` | `ukssmplab@labschool.sch.id` | `uks123` | `uks_staff` |
| 13 | 13. Ekstrakurikuler | `ekskulsmplab` | `ekskulsmplab@labschool.sch.id` | `ekskul123` | `ekstrakurikuler_staff` |
| 14 | 14. Digital Learning & CBT | `digilearningsmplab` | `digilearningsmplab@labschool.sch.id` | `digilearning123` | `digital_learning_staff` |
| 15 | 15. Pelaporan & Manajemen | `pelaporansmplab` | `pelaporansmplab@labschool.sch.id` | `pelaporan123` | `principal` |

### C. Akun Staf Operasional Alternatif (`SmpStaffAccountSeeder`)
Password default seluruh akun di bawah: `Password123!` (email: `<username>@labschool.sch.id`).

| Username | Nama Profil | Role Code | Jabatan |
|---|---|---|---|
| `admin.tu` | Rina Kusumawati, S.A.P. | `admin_tu` | Admin Tata Usaha |
| `bendahara` | Dwi Handayani, S.E. | `bendahara` | Bendahara |
| `kepsek` | Dr. Bambang Suryanto, M.Pd. | `principal` | Kepala Sekolah |
| `wakakurikulum` | Siti Nurhaliza, M.Pd. | `admin_tu` | Wakasek Kurikulum |
| `bk` | Ayu Prameswari, S.Psi. | `counselor` | Guru BK |
| `pustakawan` | Yusuf Maulana, S.IP. | `librarian` | Pustakawan |
| `kesiswaan` | Hendra Gunawan, S.Pd. | `student_affairs` | Wakasek Kesiswaan |
| `humas` | Maya Anggraini, S.I.Kom. | `public_relations` | Staf Humas |
| `sarpras` | Agus Setiawan, S.T. | `facility_staff` | Staf Sarpras |
| `ppdb` | Nadia Rahmawati, S.Pd. | `ppdb_committee` | Panitia SPMB |

### D. Akun Civitas (`SmpAccountSeeder`)
Password default seluruh akun hasil `SmpAccountSeeder`: `Password123!`.

| Kategori | Format Username | Role Code | Keterangan |
|---|---|---|---|
| **Siswa** | `<NIS>` (contoh: `20240001`) | `student` | Akses Portal Siswa |
| **Guru** | `<NIP>` atau `guru_<urut>` (honorer) | `teacher` (+ `homeroom` jika wali kelas) | Akses Portal Guru |
| **Orang Tua / Wali** | `ortu_<NIS>_<ayah\|ibu>` | `guardian` | Akses Portal Orang Tua |
