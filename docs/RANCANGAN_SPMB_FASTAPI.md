# Rancangan Teknis Backend SPMB / PPDB (FastAPI)

> Dokumen ini berisi rancangan arsitektur, ERD, daftar endpoint API, dan strategi pengerjaan aman untuk memisahkan layanan **SPMB (PPDB) SMP LAB Malang** menggunakan **FastAPI** tanpa mengganggu sistem utama (Laravel) yang sudah live.

---

## 1. Alur Status Pendaftaran (State Machine)

Setiap calon siswa memiliki status yang bergerak secara bertahap:

1. `PENDING_VERIFICATION` — Calon siswa mengisi form awal & upload bukti bayar formulir.
2. `ACCOUNT_ISSUED` — Admin memvalidasi pembayaran awal; akun & password dikirim via WhatsApp.
3. `SELECTION_SCHEDULED` — Jadwal ujian & wawancara tersedia di Dashboard Calon Siswa.
4. `PASSED_SELECTION` / `FAILED_SELECTION` — Admin menetapkan hasil seleksi.
5. `RE_REGISTRATION_SUBMITTED` — Siswa lulus melakukan pembayaran daftar ulang, melengkapi data, & upload berkas.
6. `ACCEPTED` — Admin memverifikasi seluruh data, berkas, dan pembayaran daftar ulang; siswa resmi diterima.
7. `INTEGRATED` — Akun resmi siswa & orang tua diaktifkan, dikirim via WA, dan data disinkronkan ke database sekolah utama.

---

## 2. Rancangan ERD (Database Khusus SPMB)

```mermaid
erDiagram
    ppdb_applicants ||--o{ ppdb_payments : "memiliki"
    ppdb_applicants ||--o| ppdb_selection_results : "memiliki"
    ppdb_applicants ||--o| ppdb_student_profiles : "melengkapi"
    ppdb_applicants ||--o{ ppdb_documents : "mengunggah"
    ppdb_applicants ||--o{ ppdb_wa_logs : "menerima"
    ppdb_schedules ||--o{ ppdb_selection_results : "dijadwalkan_pada"

    ppdb_applicants {
        uuid id PK
        string registration_number UK
        string full_name
        string nis
        string origin_school
        string program_choice
        string whatsapp_number
        string username UK
        string password_hash
        string status
        timestamp created_at
    }

    ppdb_payments {
        uuid id PK
        uuid applicant_id FK
        string payment_type "FORM | RE_REGISTRATION"
        string proof_file_url
        string verification_status "PENDING | VALID | INVALID"
        uuid verified_by
        timestamp verified_at
    }

    ppdb_schedules {
        uuid id PK
        string schedule_type "EXAM | INTERVIEW"
        datetime start_time
        datetime end_time
        string location_or_link
    }

    ppdb_selection_results {
        uuid id PK
        uuid applicant_id FK
        uuid exam_schedule_id FK
        uuid interview_schedule_id FK
        float exam_score
        string interview_notes
        string result_status "PENDING | PASSED | FAILED"
        uuid verified_by
    }

    ppdb_student_profiles {
        uuid id PK
        uuid applicant_id FK
        json student_identity
        json parents_identity
        json previous_school_info
        json academic_scores
        timestamp updated_at
    }

    ppdb_documents {
        uuid id PK
        uuid applicant_id FK
        string document_type
        string file_url
        string verification_status "PENDING | VALID | INVALID"
    }

    ppdb_wa_logs {
        uuid id PK
        uuid applicant_id FK
        string message_type "INITIAL_ACCOUNT | FINAL_ACCOUNT"
        string status "SENT | FAILED"
        timestamp sent_at
    }
```

---

## 3. Daftar Endpoint FastAPI (`/api/spmb`)

### A. Public (Pendaftaran Awal)
* `POST /api/spmb/public/register` — Submit formulir pendaftaran awal + upload bukti pembayaran formulir.
* `GET /api/spmb/public/programs` — Daftar program yang tersedia.

### B. Auth (Calon Siswa & Admin)
* `POST /api/spmb/auth/login` — Login Dashboard Calon Siswa (mengembalikan JWT).
* `GET /api/spmb/auth/me` — Cek profil & status pendaftaran saat ini.

### C. Dashboard Calon Siswa (JWT Siswa)
* `GET /api/spmb/student/dashboard` — Ringkasan status seleksi, jadwal ujian, dan jadwal wawancara.
* `POST /api/spmb/student/re-registration/payment` — Upload bukti pembayaran daftar ulang.
* `PUT /api/spmb/student/re-registration/profile` — Simpan/update data diri, data orang tua, asal sekolah, dan nilai akademik.
* `POST /api/spmb/student/re-registration/documents` — Upload dokumen persyaratan.

### D. Dashboard Admin (JWT / Role Admin)
* `GET /api/spmb/admin/applicants` — Daftar calon siswa (filter by status, program, pencarian).
* `PATCH /api/spmb/admin/applicants/{id}/verify-initial` — Verifikasi pendaftaran & bukti bayar awal; generate akun & trigger kirim WA.
* `POST /api/spmb/admin/schedules` — Buat/atur jadwal ujian & wawancara.
* `PATCH /api/spmb/admin/applicants/{id}/selection` — Input hasil ujian/wawancara & tentukan status (`PASSED` / `FAILED`).
* `PATCH /api/spmb/admin/applicants/{id}/verify-final` — Verifikasi berkas, data lengkap, & pembayaran daftar ulang; ubah status menjadi `ACCEPTED`.
* `POST /api/spmb/admin/applicants/{id}/activate` — Aktivasi akun resmi siswa & ortu, kirim WA, dan trigger sinkronisasi ke database sekolah.

---

## 4. Kebutuhan Integrasi & Keamanan

* **Background Jobs (Celery / ARQ / FastAPI BackgroundTasks):** Pengiriman pesan WhatsApp dijalankan secara asynchronous agar request admin tidak lambat.
* **File Storage:** Validasi tipe file (PDF/JPG/PNG) dan ukuran maksimum pada setiap unggahan bukti bayar dan dokumen.
* **Keamanan (Anti-IDOR):** Calon siswa hanya dapat mengakses dan mengubah data miliknya sendiri (`applicant_id` diambil dari token JWT, bukan dari parameter bebas).

---

## 5. Strategi Pengerjaan Aman (Zero-Downtime)

1. **Isolasi Service & Database:** FastAPI dibuat di repository/folder terpisah dengan database terpisah (`smplab_ppdb`), tidak menyentuh tabel atau migrasi Laravel yang sedang live.
2. **Pengujian di Staging:** Seluruh alur (pendaftaran, upload, verifikasi, WA gateway) diuji di environment staging terlebih dahulu.
3. **Routing Bertahap via Reverse Proxy (Nginx / Traefik):** Web live tetap berjalan normal. Tambahkan rule agar hanya path `/api/spmb/*` yang diarahkan ke container FastAPI, sedangkan route lain tetap ke Laravel.
4. **Integrasi Satu Arah di Tahap Akhir:** Saat siswa berstatus `ACCEPTED`, FastAPI mengirim data ke Laravel melalui 1 endpoint internal khusus (diproteksi API Key/HMAC) untuk pembuatan akun resmi dan pencatatan ke database sekolah.
