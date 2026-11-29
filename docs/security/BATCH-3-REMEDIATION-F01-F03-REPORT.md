# SISTLABUM BATCH 3 — REQUIRED SECURITY REMEDIATION REPORT (F-01, F-02, F-03)

**Tanggal:** 2026-11-30  
**Repository:** `faruqadrean7/SMPLABUMFIXREV`  
**Branch:** `develop`  
**HEAD (Batch 2, tidak diubah):** `289da4f324f4f1373bd9ede2584a0bf17d166fdb` (`289da4f`)  
**Remote (`origin/develop`):** `78249acbeeaa0ca9e7188f9336d8a6562e19e804` (`78249ac`)  

---

## 10. Verdict

**`REMEDIATION COMPLETE — READY FOR INDEPENDENT FINAL REVIEW`**

Ketiga temuan wajib dari `BATCH-3-INDEPENDENT-FINAL-REVIEW.md` (**F-01 HIGH**, **F-02 MEDIUM**, dan **F-03 MEDIUM**) telah diperbaiki secara tuntas tanpa mengubah route, tanpa mengubah frontend, tanpa migrasi baru, tanpa mengubah histori Git `289da4f`, dan telah terverifikasi lewat uji fitur, uji regresi, serta uji konkurensi multi-proses PostgreSQL nyata.

---

## 1. Root Cause Tiap Finding

1. **F-01 (`HIGH`) — `ExtracurricularService::getExtracurricular()` (`GET /api/v1/extracurriculars/{id}`):**
   - Rute mengizinkan role `super_admin,admin,teacher,kesiswaan,student_affairs,student,siswa,guardian,parent`, tetapi `getExtracurricular()` langsung memuat `with(['coach', 'members.student', 'journals', 'documents.file'])` dengan hanya memeriksa `assertEkskulAccessConsistency()` (konsistensi `school_id`).
   - Akibatnya, siswa non-anggota, guru non-pembina, dan wali murid dalam satu sekolah yang sama memperoleh seluruh daftar anggota, `final_grade` siswa lain, `journals` (termasuk array `attendance` dan `notes` pembina), serta daftar `documents.file`.
2. **F-02 (`MEDIUM`) — `ExtracurricularService::listMembers()` (`GET /api/v1/extracurricular-members`):**
   - Saat `?extracurricular_id=` dikirim, method hanya memeriksa `assertEkskulAccessConsistency()` tanpa memvalidasi keanggotaan siswa atau penugasan pembina guru.
   - Saat dipanggil dengan `?student_id=<id_siswa_lain>` tanpa `extracurricular_id`, blok validasi `if (! empty($extracurricularId))` dilewati sepenuhnya sehingga siswa maupun guru bukan pembina di sekolah yang sama dapat membaca daftar keanggotaan & `final_grade` siswa lain.
3. **F-03 (`MEDIUM`) — `ProgramKhususService::upsertStudentProgramReport()` & jalur penulisan `StudentProgramProfile`:**
   - Pada `upsertStudentProgramReport()`, `StudentProgramProfile::where('student_id', $student->id)->lockForUpdate()->first()` tidak mengunci baris apa pun bila profil siswa belum ada (`$profile === null`), sehingga dua transaksi konkuren berpotensi bertabrakan pada constraint unik `student_program_profiles_student_id_unique` (HTTP `500`), dan status/program siswa dibaca di luar transaksi sebelum lock.
   - Jalur penulisan profil lain (`upsertTahfidzProfile()`, `syncStudentTahfidzProfileMeta()`, `MeStudentController::submitDailyMood()`, dan `MeStudentController::submitMutabaah()`) juga sebelumnya menggunakan `firstOrNew(['student_id' => ...])` tanpa mengunci baris induk `Student`.

---

## 2. File dan Method yang Berubah

### Kode Aplikasi (`3` file backend — `0` perubahan route / frontend / migrasi)
1. [`ExtracurricularService.php`](file:///home/j1nkisaragi/projects/SMPLABUMFIXREV/apps/api/app/Services/Std/ExtracurricularService.php)
   - `getExtracurricular()`, `listMembers()`, `listJournals()`, `getJournal()`, `isGuardian()`, `isStaffOrAdmin()`, `resolveActiveMemberStudentIdsForViewer()`, `sanitizeJournalForStudentIds()`.
2. [`ProgramKhususService.php`](file:///home/j1nkisaragi/projects/SMPLABUMFIXREV/apps/api/app/Services/ProgramKhususService.php)
   - `upsertStudentProgramReport()`, `upsertTahfidzProfile()`, `syncStudentTahfidzProfileMeta()` — seluruhnya mengunci baris induk `Student::where('id', ...)->lockForUpdate()` terlebih dahulu di dalam `DB::transaction()` dan memvalidasi program/status setelah lock diperoleh.
3. [`MeStudentController.php`](file:///home/j1nkisaragi/projects/SMPLABUMFIXREV/apps/api/app/Http/Controllers/Api/V1/MeStudentController.php)
   - `submitDailyMood()`, `submitMutabaah()` — dibungkus `DB::transaction()` dengan `Student::where('id', $student->id)->lockForUpdate()->firstOrFail()` + `StudentProgramProfile::where('student_id', ...)->lockForUpdate()->first()`.

### Test Baru (`3` file test)
4. [`Batch3SecurityHardeningTest.php`](file:///home/j1nkisaragi/projects/SMPLABUMFIXREV/apps/api/tests/Feature/Security/Batch3SecurityHardeningTest.php)
   - Ditambahkan `test_batch3_f01_extracurricular_detail_enforces_identity_guardian_and_relation_redaction` dan `test_batch3_f02_extracurricular_member_list_enforces_scope_and_rejects_parameter_tampering`.
5. [`worker.php`](file:///home/j1nkisaragi/projects/SMPLABUMFIXREV/apps/api/tests/Concurrency/worker.php)
   - Ditambahkan action `upsert_student_program_report` serta pelaporan `status_code` untuk `HttpException`.
6. [`Tier2PostgreSqlConcurrencyTest.php`](file:///home/j1nkisaragi/projects/SMPLABUMFIXREV/apps/api/tests/Concurrency/Tier2PostgreSqlConcurrencyTest.php)
   - Ditambahkan `test_batch3_conc_upsert_student_program_report_is_atomic_under_parallel_pg_lock`.

---

## 3. Desain Authorization Sebelum dan Sesudah

| Komponen | Sebelum | Sesudah |
|---|---|---|
| **`ExtracurricularService::getExtracurricular`** | Langsung eager-load `['coach', 'members.student', 'journals', 'documents.file']` untuk siapa pun di sekolah sama. | Fail-closed `401` bila `!$user`; cek `assertEkskulAccessConsistency()`. Eager-load penuh hanya untuk `super_admin`, `isStaffOrAdmin()`, atau pembina sah (`coach->user_id === user->id`), dengan dokumen lintas sekolah disaring. Siswa hanya mendapat akses bila anggota `aktif` (`403` jika non-anggota), dengan `members` terbatas ke miliknya sendiri, `notes = null`, dan `attendance` hanya miliknya. Wali hanya mendapat akses bila punya anak anggota `aktif` pada ekskul tersebut (`403` jika bukan), hanya melihat membership & attendance anaknya dengan `notes = null`. Guru non-pembina & lintas sekolah -> `403`. |
| **`ExtracurricularService::listJournals` & `getJournal`** | Mengembalikan objek jurnal penuh (termasuk semua attendance siswa lain dan `notes` pembina) ke siswa anggota aktif. | Saat pemanggil adalah siswa (non-staff/non-admin), `notes` diset `null` dan `attendance` disaring hanya untuk `student_id` miliknya sendiri; pembina/staf/`super_admin` tetap menerima data penuh. |
| **`ExtracurricularService::listMembers`** | Melewati cek saat `extracurricular_id` kosong (IDOR `?student_id=`); hanya cek sekolah saat `extracurricular_id` ada. | `super_admin`: penuh; `isStaffOrAdmin`: cek sekolah ekskul & `targetStudent`; `student`: `?student_id` selain miliknya ditolak `403`, `?extracurricular_id` bukan anggota aktif ditolak `403`, query dipaksa `whereIn('student_id', [$student->id])`; `guardian` (pada service): hanya boleh mengakses anak asuhnya yang konsisten sekolahnya (dan anggota aktif bila `extracurricular_id` dikirim); `teacher` non-staff: wajib pembina ekskul bersangkutan (`403` jika bukan, dan query `?student_id` hanya menyertakan ekskul binaan `coach_id = teacher->id`); plus defense-in-depth `makeHidden(['final_grade'])` bagi non-manager/non-owner. |
| **`ProgramKhususService::upsertStudentProgramReport` & Profil Siswa** | Validasi di luar transaksi; hanya `StudentProgramProfile::lockForUpdate()` setelah masuk transaksi (gagal mencegah race saat profil belum ada). | Memulai `DB::transaction()`, mengunci baris induk `Student::where('id', $studentId)->lockForUpdate()->first()` (melempar `HttpException(404)` bila tidak ditemukan), memuat relasi & menjalankan seluruh validasi (`school_id`, siswa aktif, konflik kelas, program efektif, `ensureUserCanManageProgram`), baru membaca/membuat `StudentProgramProfile` secara atomik. Konsistensi locking yang sama diterapkan pada `upsertTahfidzProfile()`, `syncStudentTahfidzProfileMeta()`, `submitDailyMood()`, dan `submitMutabaah()`. |

---

## 4. Matriks Akses Per Role (F-01 & F-02)

| Role / Aktor | `GET /extracurriculars/{id}` (`getExtracurricular`) | `GET /extracurricular-members` (`listMembers`) |
|---|---|---|
| **`super_admin`** | `200` penuh lintas sekolah (`members`, `final_grade`, `journals`, `documents`) | `200` penuh lintas sekolah |
| **`admin` / `kesiswaan` / `student_affairs` (satu sekolah)** | `200` penuh (dokumen lintas sekolah disaring); `403` lintas sekolah / scopeless / inkonsisten | `200` penuh dalam sekolah sama; `403` lintas sekolah / scopeless |
| **Guru pembina (`coach->user_id`)** | `200` penuh pada ekskul binaannya | `200` penuh pada ekskul binaannya (`?student_id` hanya menampilkan ekskul binaannya) |
| **Guru bukan pembina (satu sekolah / sekolah lain)** | **`403`** | **`403`** (untuk `?extracurricular_id` maupun `?student_id` siswa lain) |
| **Siswa anggota aktif (`status = 'aktif'`)** | `200` terseleksi: `members` hanya dirinya (+ `final_grade` sendiri), `journals` `notes = null` & `attendance` hanya dirinya, `documents` satu sekolah | `200` hanya row keanggotaan dirinya sendiri; `403` jika mengirim `student_id` siswa lain |
| **Siswa non-anggota / ex-anggota (`keluar`) satu sekolah** | **`403`** | **`403`** pada `?extracurricular_id=`; `200` hanya keanggotaan aktif/lama miliknya sendiri bila tanpa `extracurricular_id` |
| **Siswa sekolah lain** | **`403`** | **`403`** |
| **Wali murid (`guardian`/`parent`) anak anggota aktif** | `200` terseleksi: hanya keanggotaan & `attendance` anak asuhnya, `notes = null` | HTTP route memblokir `403` (middleware role); pada level service dibatasi ketat ke anak asuh aktif konsisten sekolahnya |
| **Wali murid anak non-anggota (satu sekolah / sekolah lain)** | **`403`** | **`403`** |
| **Non-`super_admin` tanpa `school_id` (`scopeless`) pada resource bertenant** | **`403`** | **`403`** |

---

## 5. Bukti PostgreSQL Concurrency (F-03)

Pengujian dijalankan langsung terhadap PostgreSQL `127.0.0.1:5433` (`DB_PORT=5433`, database `sistlabum_testing`) menggunakan OS child processes (`proc_open` + barrier timestamp) via [`Tier2PostgreSqlConcurrencyTest::test_batch3_conc_upsert_student_program_report_is_atomic_under_parallel_pg_lock`](file:///home/j1nkisaragi/projects/SMPLABUMFIXREV/apps/api/tests/Concurrency/Tier2PostgreSqlConcurrencyTest.php#L1085-L1314):

- **Fase A (`2` worker OS paralel, `pg_backend_pid()` berbeda):** Menulis dua periode berbeda (`Oktober 2026` dan `November 2026`) ke siswa Tahfidz yang **belum memiliki `StudentProgramProfile`**. Hasil: **kedua worker sukses (`2/2` `ok = true`)**, `0` error `23505` / HTTP `500`, terbentuk tepat **`1`** baris `StudentProgramProfile` (`program_type = 'tahfidz'`) berisi **kedua** laporan bulanan.
- **Fase B (`3` worker OS paralel, `pg_backend_pid()` berbeda):** Worker 1 valid (`tahfidz`, School A), Worker 2 manipulasi (`program_type = 'inklusi'`, School A), Worker 3 lintas sekolah (`tahfidz`, School B) terhadap siswa Tahfidz tanpa profil. Hasil: Worker 1 sukses (`200`), Worker 2 ditolak **`422`**, Worker 3 ditolak **`403`**, terbentuk tepat **`1`** `StudentProgramProfile` hanya berisi periode sah (`Desember 2026`) tanpa data parsial.
- **Full Concurrency Suite (`php artisan test --testsuite=Concurrency`):** **`12/12` passed, `156` assertions (`13.22s`, exit `0`)**.

---

## 6. Hasil Regression Test (Pasca Edit Terakhir)

Semua pengujian PHPUnit dijalankan pada PostgreSQL `127.0.0.1:5433` (`sistlabum_testing`):

| Suite / Check | Passed | Failed / Error | Detail | Klasifikasi |
|---|---|---|---|---|
| **17 File Security, Ekskul, Download, Program Khusus, Storage, LMS, Teacher, Guest** (`Batch3SecurityHardeningTest`, `ExtracurricularTest`, `DownloadTest`, `TeacherProgramKhususTest`, `ProgramKhususHardeningTest`, `ProgramKhususStudentTest`, `StudentProgramProfileTest`, `MeStudentDashboardMultiProgramTest`, `TahfidzPerSurahAndEraporTest`, `Batch2MultiSchoolIsolationTest`, `FileStorageIdorTest`, `FileStorageTest`, `FileUploadSecurityTest`, `LmsTest`, `TeacherMaterialSecurityFeatureTest`, `TeacherLmsAndHomeroomTier2BTest`, `GuestSignatureTest`) | **All** | `0` fail / `0` err | Termasuk dalam eksekusi 18 file di bawah (`158/159` total, `956` assertions, `18.29s`) | **PASS** |
| **PostgreSQL Multi-Process Concurrency (`--testsuite=Concurrency`)** | **12/12** | `0` fail / `0` err | `156` assertions (`13.22s`) | **PASS** |
| **Laravel Pint (`--test` pada 11 file PHP yang disentuh)** | **PASS** | `0` | Exit `0` | **PASS** |
| **`MeStudentGuardianStaffPortalApiTest`** *(dalam run 18 file di atas)* | `5/6` | `1` fail | `test_be_fe_portal_student_counseling_request_flow` (`L431`): DB menyimpan `topic` terenkripsi dari commit pra-Batch-2 `9d9dcd3`, sedangkan test lama masih membandingkan plaintext. Seluruh test portal ekskul & program khusus (`extracurriculars`, `mood`, `mutabaah`) lulus. | **PRE-EXISTING** |
| **`ApiRouteAuthorizationAuditTest`** | `1/3` | `2` fail | `api/v1/auth/activate-guardian`, `api/v1/public/complaints/attachments/*`, `api/v1/auth/2fa/*` — identik dengan baseline `289da4f`, `0` kegagalan baru. | **PRE-EXISTING** |

---

## 7. Perubahan API Contract

- **Tidak ada perubahan endpoint, method HTTP, route middleware, maupun payload request.**
- **Perubahan respons berbasis otorisasi (keamanan):**
  - `GET /api/v1/extracurriculars/{id}`: mengembalikan `403` untuk guru bukan pembina, siswa non-anggota, wali murid tanpa anak anggota aktif, serta aktor lintas sekolah/tanpa `school_id`. Bagi siswa anggota aktif dan wali murid dari anggota aktif, relasi `members` hanya memuat keanggotaan yang menjadi haknya, `journals[].notes` bernilai `null`, dan `journals[].attendance` hanya berisi siswa/anak asuh yang berhak dilihat.
  - `GET /api/v1/extracurricular-members`: mengembalikan `403` untuk siswa yang meminta `student_id` siswa lain atau `extracurricular_id` yang bukan anggota aktifnya, serta `403` untuk guru bukan pembina. Bagi siswa anggota aktif yang memanggil dengan `?extracurricular_id=`, daftar otomatis tersaring ke baris keanggotaannya sendiri.
  - `PUT /api/v1/program/students/{studentId}/report`: bila `studentId` tidak ditemukan, kini melempar `HttpException(404)` yang ditangani konsisten menjadi respons `404` (`NOT_FOUND`), bukan `500`.

---

## 8. Residual Findings (F-04 sampai F-07 — Tidak Diubah pada Batch Ini)

Sesuai instruksi scope, temuan `LOW` dari [`BATCH-3-INDEPENDENT-FINAL-REVIEW.md`](file:///home/j1nkisaragi/projects/SMPLABUMFIXREV/docs/security/BATCH-3-INDEPENDENT-FINAL-REVIEW.md) tetap dicatat sebagai **residual findings**:
- **F-04 (`LOW`):** Null-relation guard pada `ExtracurricularService::removeMember()` dan `deleteDocument()` untuk baris tanpa relasi `extracurricular`.
- **F-05 (`LOW`):** Penambahan rule `'school_id' => ['nullable', 'uuid']` pada `StoreExtracurricularRequest` dan `UpdateExtracurricularRequest`.
- **F-06 (`LOW`):** Penempatan `FileStorageService::authorizeFileAttachment()` di dalam transaksi (`lockForUpdate()`) dan pengecualian eksplisit `owner_type === 'Student'` / `bucket === 'leave-attachments'` di `isSensitiveDomainFile()`.
- **F-07 (`LOW`):** Penyaringan `whereNull('school_id')` pada query list Tahfidz pra-Batch-3 di `ProgramKhususService::listTahfidzStudentsForTeacher()` dan `listTahfidzRecordsForTeacher()` bagi akun tanpa `school_id`.
- *(Catatan pre-existing di luar Batch 3)*: `MeStudentGuardianStaffPortalApiTest::test_be_fe_portal_student_counseling_request_flow` (assertion plaintext `topic` pasca enkripsi `9d9dcd3`) dan `2` whitelist route `ApiRouteAuthorizationAuditTest` (`d840638`, `e1ccd40`, `ff462cc`).

---

## 9. Git Integrity & Daftar File yang Berubah

- **Branch / HEAD:** `develop` @ `289da4f324f4f1373bd9ede2584a0bf17d166fdb` (Batch 2 utuh, tidak diubah).
- **`origin/develop`:** `78249acbeeaa0ca9e7188f9336d8a6562e19e804`.
- **Staged files:** `0` (`git diff --cached --name-only` kosong; belum ada `commit` / `push` / `deploy` / `migration`).
- **Tracked Modified (`11` file — `10` API/test + `1` dokumen gate Batch 2):**
  - `apps/api/app/Http/Controllers/Api/V1/DownloadController.php`
  - `apps/api/app/Http/Controllers/Api/V1/MeStudentController.php` *(baru diubah pada remediasi F-03)*
  - `apps/api/app/Http/Controllers/Api/V1/Std/ExtracurricularController.php`
  - `apps/api/app/Services/DownloadService.php`
  - `apps/api/app/Services/ProgramKhususService.php` *(diperkuat F-03)*
  - `apps/api/app/Services/Std/ExtracurricularService.php` *(diperkuat F-01 & F-02)*
  - `apps/api/app/Services/Storage/FileStorageService.php`
  - `apps/api/tests/Concurrency/Tier2PostgreSqlConcurrencyTest.php` *(baru ditambah uji PG F-03)*
  - `apps/api/tests/Concurrency/worker.php` *(baru ditambah action `upsert_student_program_report`)*
  - `apps/api/tests/Feature/Std/ExtracurricularTest.php`
  - `docs/security/BATCH-2-FINAL-RELEASE-GATE.md` *(dari fase gate Batch 2 sebelumnya)*
- **Untracked (`9` file):**
  - `apps/api/tests/Feature/Security/Batch3SecurityHardeningTest.php` *(ditambah uji F-01 & F-02)*
  - `docs/security/BATCH-2-POST-REBASE-VALIDATION.md`
  - `docs/security/BATCH-2-PUSH-IMPACT-ASSESSMENT.md`
  - `docs/security/BATCH-2-UPSTREAM-VITEST-BASELINE-VERIFICATION.md`
  - `docs/security/BATCH-3-FINAL-RELEASE-READINESS.md`
  - `docs/security/BATCH-3-IMPLEMENTATION-PLAN.md`
  - `docs/security/BATCH-3-INDEPENDENT-FINAL-REVIEW.md`
  - `docs/security/BATCH-3-REMEDIATION-F01-F03-REPORT.md` *(dokumen ini)*
  - `docs/security/BATCH-3-REMEDIATION-REPORT.md`
