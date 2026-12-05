# Arsitektur Teknis & Rancangan Sistem — SIM Sekolah SMP LAB Malang

> **Arsitektur:** Modular Monolith (Laravel API + Next.js App Router + PostgreSQL)  
> **Model Bisnis:** Single School (`SMP Laboratorium UM Malang`) dengan `school_id` tetap dipertahankan agar kompatibel untuk perluasan masa depan.  
> **Lokalisasi:** Bahasa Indonesia · Zona Waktu `Asia/Jakarta` · Tanggal `DD-MM-YYYY` · Mata Uang `IDR (Rp)`

---

## 1. Diagram Arsitektur Sistem

```mermaid
flowchart TB
    subgraph Clients["Lapisan Klien"]
        WEB_ADMIN["Web Admin & Staf\n(Next.js 14 /admin/*)"]
        WEB_PORTAL["Portal Guru, Siswa, Ortu\n(Next.js 14 /portal/*)"]
        WEB_PPDB["Portal Publik & SPMB\n(Next.js 14 /ppdb/*)"]
        MOBILE["Aplikasi Mobile\n(Android Kotlin)"]
    end

    subgraph Gateway["Keamanan & Middleware API (Laravel Sanctum)"]
        AUTH["Central Auth & Session\n(Sanctum + Rate Limit)"]
        RBAC["Centralized RBAC Guard\n(Role & Permission Middleware)"]
        AUDIT["Audit Trail Middleware\n(audit_logs)"]
    end

    subgraph Core["Modular Monolith — apps/api/app/Services"]
        M01["01. Tata Usaha"]
        M02["02. Kepegawaian"]
        M03["03. Kesiswaan"]
        M04["04. Akademik"]
        M05["05. Keuangan"]
        M06["06. Absensi"]
        M07["07. Sarpras"]
        M08["08. Perpustakaan"]
        M09["09. BK (Terenkripsi)"]
        M10["10. PPDB / SPMB"]
        M11["11. Humas & CMS"]
        M12["12. UKS (Akses Terbatas)"]
        M13["13. Ekstrakurikuler"]
        M14["14. Digital Learning (LMS/CBT)"]
        M15["15. Pelaporan & Eksekutif"]
    end

    subgraph Shared["Shared Kernel"]
        NOTIF["Notification Center"]
        FILES["Document & File Storage"]
        SETTINGS["School Settings"]
    end

    DB[("PostgreSQL Utama\n(Normalized Relational DB)")]
    QUEUE["Redis + Queue Worker\n(Job Berat, Ekspor, Notifikasi)"]

    Clients --> Gateway
    Gateway --> Core
    Core --> Shared
    Core --> DB
    Shared --> DB
    Core --> QUEUE
```

---

## 2. Struktur Folder Modular (Disesuaikan dengan Repo Eksisting)

### Backend (`apps/api/app/`)
```text
app/
├── Http/
│   ├── Controllers/Api/V1/     # Controller tipis per domain (TU, HRM, Kesiswaan, dll.)
│   ├── Middleware/             # Auth, Permission, SchoolScope, Audit
│   └── Requests/               # FormRequest validasi input per modul
├── Models/                     # Eloquent Model ter-normalisasi + casts enkripsi PII
├── Services/                   # Domain Service Layer (komunikasi antar-modul via Service)
│   ├── Master/                 # BukuIndukService, EmployeeBukuIndukService, Dapodik
│   ├── TataUsaha/              # (Baru) Surat, Disposisi, Arsip, Legalisir
│   ├── Hrm/                    # (Baru) Kontrak, SK, Beban Kerja, Kinerja
│   ├── StudentAffairs/         # Mutasi, Kenaikan Kelas, Beasiswa, Alumni
│   ├── Academic/               # Kurikulum, Jadwal, Nilai, Rapor
│   ├── Finance/                # Tagihan, Kas, RAPBS/RKAS, Payroll, Rekonsiliasi
│   ├── Uks/                    # (Baru) Rekam Kesehatan, Kunjungan, Stok Obat
│   ├── Library/                # Sirkulasi, Denda, E-Book
│   └── Rpt/                    # Agregasi Pelaporan & Ekspor PDF/Excel
└── Jobs/                       # Antrean ekspor laporan, notifikasi WA/Email
```

### Frontend (`apps/web/src/`)
```text
src/
├── app/
│   ├── (admin)/admin/          # 15 Modul Admin + /admin/modul/[module]/[submodule]
│   ├── (portal)/portal/        # Portal Guru, Siswa, Orang Tua, Staf, Kepsek
│   ├── (ppdb)/ppdb/            # Portal SPMB 4 Tahap (Dipertahankan)
│   └── (public)/               # Website Publik Sekolah & CMS
├── components/
│   ├── shell/admin/            # AdminSidebar (15 modul), Topbar, Guard
│   ├── shared/                 # DataTable, ConfirmDialog, EcosystemSubmoduleView
│   └── ui/                     # Design system (Button, Card, Input, Badge, Dialog)
├── features/<modul>/           # API client + dialog/komponen spesifik per modul
├── lib/
│   ├── api/api-client.ts       # Axios terpusat (Bearer + refresh token + X-Request-Id)
│   ├── ecosystem/modules.ts    # Katalog 15 modul & submodul
│   └── rbac/                   # navigation.ts & evaluator.ts
└── types/                      # Kontrak TypeScript per domain
```

---

## 3. Peta Dependensi & Integrasi Antar-Modul

```mermaid
flowchart LR
    PPDB["10. PPDB / SPMB"] -->|Konversi Siswa & Ortu| KESISWAAN["03. Kesiswaan"]
    KESISWAAN -->|Penempatan Rombel| AKADEMIK["04. Akademik"]
    KESISWAAN -->|Tagihan SPP/Biaya| KEUANGAN["05. Keuangan"]
    KESISWAAN -->|Keanggotaan| PERPUS["08. Perpustakaan"]
    KESISWAAN -->|Catatan Konseling| BK["09. BK"]
    KESISWAAN -->|Rekam Kesehatan| UKS["12. UKS"]
    KESISWAAN -->|Pendaftaran Ekskul| EKSKUL["13. Ekstrakurikuler"]

    HRM["02. Kepegawaian"] -->|Guru Pengampu & Wali| AKADEMIK
    HRM -->|Data Pegawai| ABSENSI["06. Absensi"]
    HRM -->|Dasar Payroll| KEUANGAN

    AKADEMIK -->|Jadwal & Kelas| ABSENSI
    AKADEMIK -->|Mapel & Kelas| LMS["14. Digital Learning"]
    SARPRAS["07. Sarpras"] -->|Pengadaan & Anggaran| KEUANGAN
    SARPRAS -->|Administrasi & BAST| TU["01. Tata Usaha"]
    HUMAS["11. Humas"] -->|Broadcast| NOTIF["Notification Center"]

    TU & HRM & KESISWAAN & AKADEMIK & KEUANGAN & ABSENSI & SARPRAS & PERPUS & BK & PPDB & HUMAS & UKS & EKSKUL & LMS --> PELAPORAN["15. Pelaporan & Manajemen"]
```

---

## 4. Rancangan ERD Inti (Normalized Relational Schema)

```mermaid
erDiagram
    USERS ||--o{ USER_ROLES : has
    ROLES ||--o{ USER_ROLES : assigned
    ROLES ||--o{ ROLE_PERMISSIONS : grants
    PERMISSIONS ||--o{ ROLE_PERMISSIONS : granted

    USERS ||--o| STUDENTS : "akun siswa"
    USERS ||--o| GUARDIANS : "akun ortu"
    USERS ||--o| TEACHERS : "akun guru"
    USERS ||--o| STAFF : "akun pegawai"

    APPLICANTS ||--o| STUDENTS : "konversi PPDB"
    STUDENTS }o--o{ GUARDIANS : "student_guardians"
    STUDENTS ||--o{ CLASS_STUDENTS : "riwayat kelas"
    SCHOOL_CLASSES ||--o{ CLASS_STUDENTS : "isi rombel"
    ACADEMIC_YEARS ||--o{ SCHOOL_CLASSES : "tahun ajaran"
    TEACHERS ||--o{ SCHOOL_CLASSES : "wali kelas"

    SCHOOL_CLASSES ||--o{ SCHEDULES : "jadwal"
    SUBJECTS ||--o{ SCHEDULES : "mapel"
    TEACHERS ||--o{ SCHEDULES : "pengampu"

    STUDENTS ||--o{ ATTENDANCES : "presensi"
    STUDENTS ||--o{ GRADES : "nilai"
    STUDENTS ||--o{ INVOICES : "tagihan"
    INVOICES ||--o{ PAYMENTS : "pembayaran"
    STUDENTS ||--o{ COUNSELING_CASES : "catatan BK"
    STUDENTS ||--o{ UKS_VISITS : "rekam UKS"
    STUDENTS ||--o{ LIBRARY_LOANS : "pinjam buku"
    STUDENTS ||--o{ EXTRACURRICULAR_MEMBERS : "ekskul"
```

---

## 5. Ringkasan Matriks RBAC (15 Akun Modul + Peran Utama)

Setiap modul memiliki role dan akun pengelola khusus yang hanya melihat dan mengakses modul tanggung jawabnya, sementara `super_admin` memiliki akses penuh ke seluruh sistem.

| Kode Role | Email Akun Modul | Modul & Cakupan Izin |
|---|---|---|
| `super_admin` | `superadmin@labschool.sch.id` | Seluruh 15 modul + Pengaturan Sistem & Audit Log |
| `admin_tu` | `tatausahasmplab@labschool.sch.id` | 01. Tata Usaha (`tata_usaha.manage`, Buku Induk, Master Siswa/Pegawai) |
| `kepegawaian` | `kepegawaiansmplab@labschool.sch.id` | 02. Kepegawaian (`kepegawaian.manage`, `master.teacher.manage`) |
| `student_affairs` | `kesiswaansmplab@labschool.sch.id` | 03. Kesiswaan (`master.student.*`, `student.point.*`) |
| `admin_kurikulum` | `akademiksmplab@labschool.sch.id` | 04. Akademik (`master.*`, `academic.*`) |
| `bendahara` | `keuangansmplab@labschool.sch.id` | 05. Keuangan (`finance.*`) |
| `absensi_staff` | `absensismplab@labschool.sch.id` | 06. Absensi (`academic.attendance.*`) |
| `facility_staff` | `sarprassmplab@labschool.sch.id` | 07. Sarpras (`facility.*`) |
| `librarian` | `perpustakaansmplab@labschool.sch.id` | 08. Perpustakaan (`library.book.manage`) |
| `counselor` | `bksmplab@labschool.sch.id` | 09. BK (`counseling.case.*` — data rahasia terbatas) |
| `ppdb_committee` | `ppdbsmplab@labschool.sch.id` | 10. PPDB / SPMB (`ppdb.*`) |
| `public_relations` | `humassmplab@labschool.sch.id` | 11. Humas (`guest.book.*`, `complaint.*`, `cms.*`) |
| `uks_staff` | `ukssmplab@labschool.sch.id` | 12. UKS (`uks.manage` — data kesehatan terbatas) |
| `ekstrakurikuler_staff` | `ekskulsmplab@labschool.sch.id` | 13. Ekstrakurikuler (`ekstrakurikuler.manage`, `student.point.write`) |
| `digital_learning_staff` | `digilearningsmplab@labschool.sch.id` | 14. Digital Learning (`cbt.*`, `academic.schedule.read`) |
| `principal` | `pelaporansmplab@labschool.sch.id` | 15. Pelaporan (`reports.view`, `executive.*`) |
