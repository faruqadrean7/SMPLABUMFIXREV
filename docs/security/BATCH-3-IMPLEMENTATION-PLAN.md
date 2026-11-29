# SISTLABUM BATCH 3 — IMPLEMENTATION PLAN

**Tanggal:** 2026-11-30  
**Repository:** `faruqadrean7/SMPLABUMFIXREV`  
**Branch:** `develop`  
**Base HEAD (Batch 2):** `289da4f324f4f1373bd9ede2584a0bf17d166fdb` (`289da4f`)  
**Parent Batch 2 (`origin/develop`):** `78249acbeeaa0ca9e7188f9336d8a6562e19e804` (`78249ac`)  

---

## 1. Baseline Git & Scope Audit (Phase 0)

- **Branch aktif:** `develop` (`[origin/develop: di depan 1]`)
- **HEAD:** `289da4f324f4f1373bd9ede2584a0bf17d166fdb` (utuh, tidak diubah/di-reset/di-rebase)
- **Staged files:** `0`
- **Modified lokal sebelum Batch 3:** `docs/security/BATCH-2-FINAL-RELEASE-GATE.md` *(laporan gate Batch 2 pasca-rebase; dipertahankan utuh)*
- **Untracked lokal sebelum Batch 3:** `BATCH-2-POST-REBASE-VALIDATION.md`, `BATCH-2-PUSH-IMPACT-ASSESSMENT.md`, `BATCH-2-UPSTREAM-VITEST-BASELINE-VERIFICATION.md` *(dipertahankan utuh)*

---

## 2. Daftar Temuan Terbukti, Severity & Attack Surface

### Temuan 3A — Extracurricular Journal & School Authorization (`HIGH`)
- **Bukti Kode:**
  - [ExtracurricularService.php](file:///home/j1nkisaragi/projects/SMPLABUMFIXREV/apps/api/app/Services/Std/ExtracurricularService.php#L271-L281): `getJournal(string $id)` langsung `ExtracurricularJournal::with('extracurricular')->findOrFail($id)` tanpa parameter `$user` maupun pemeriksaan peran, kepemilikan pembina (`coach`), keanggotaan siswa (`extracurricular_members`), maupun `school_id`. `listJournals(string $extracurricularId)` juga tidak memvalidasi akses pemanggil atau `school_id` ekskul.
  - [ExtracurricularController.php](file:///home/j1nkisaragi/projects/SMPLABUMFIXREV/apps/api/app/Http/Controllers/Api/V1/Std/ExtracurricularController.php#L189-L220): `showJournal` dan `indexJournals` tidak meneruskan `$request->user()` dan tidak menangkap `HttpException`, sehingga penolakan otorisasi dari service berisiko menjadi HTTP `500`.
  - `listDocuments`, `getDocument`, `deleteDocument`, `createExtracurricular`, `updateExtracurricular`, `deleteExtracurricular`, `listExtracurriculars`, `getExtracurricular`, `listMembers`, `registerMember`, `updateMember`, `removeMember`, `createJournal`, `deleteJournal` belum menegakkan isolasi `school_id` secara konsisten (termasuk konsistensi `school_id` antara `extracurricular`, `coach`, dan `student`).
- **Attack Surface:**
  - `GET /api/v1/extracurricular-journals/{id}` & `GET /api/v1/extracurricular-journals?extracurricular_id=...` (terbuka bagi `student`, `teacher`, `kesiswaan`, `admin` tanpa filter keanggotaan/pembina/sekolah; isi `attendance` JSON & `notes` bocor lintas ekskul dan lintas sekolah).
  - `GET /api/v1/activity-documents` & `GET /api/v1/activity-documents/{id}`.
- **Authorization Rule Baru:**
  - `super_admin`: akses penuh sesuai kebijakan sistem.
  - Relasi `school_id` parent-child (`extracurricular.school_id`, `coach.school_id`, `student.school_id`, `user.school_id`): bila ada ketidakcocokan antar relasi bertenant atau pengguna non-`super_admin` tanpa `school_id` mencoba mengakses record bertenant -> fail-closed `403`.
  - Read Journal / ActivityDocument (`getJournal`, `listJournals`, `getDocument`): hanya `admin` / `kesiswaan` / `student_affairs` (sekolah sama), `coach` ekskul (`coach->user_id === user->id`, sekolah sama), atau `student` yang berstatus **`aktif`** pada `extracurricular_members` untuk ekskul tersebut (sekolah sama). Siswa non-anggota, siswa keluar, guru non-pembina, dan pengguna lintas sekolah -> `403`.

---

### Temuan 3B — File Ownership & Alternative Download Paths (`HIGH`)
- **Bukti Kode:**
  - [ExtracurricularService.php](file:///home/j1nkisaragi/projects/SMPLABUMFIXREV/apps/api/app/Services/Std/ExtracurricularService.php#L366-L384): `createDocument()` hanya mengandalkan validasi `exists:files,id` di `StoreActivityDocumentRequest` dan otorisasi ekskul, tanpa memeriksa apakah `file_id` dimiliki oleh pengunggah, apakah `file->school_id` cocok dengan pengguna/ekskul, atau apakah berkas berasal dari entitas privat sensitif (`complaint`, slip gaji, dokumen PPDB, bukti bayar).
  - [DownloadService.php](file:///home/j1nkisaragi/projects/SMPLABUMFIXREV/apps/api/app/Services/DownloadService.php#L68-L159): `createDownload()` dan `updateDownload()` mempercayai `$data['school_id']` dari input request dan menyematkan `$data['file_id']` tanpa verifikasi keberadaan valid/kepemilikan/`school_id`/visibilitas file (memungkinkan file `privat` milik user lain ditautkan ke `Download` `visibility = 'publik'` atau `internal`!). `listDownloads`, `getDownload`, dan `deleteDownload` juga belum menerapkan isolasi `school_id`, sementara `/public/downloads*` tidak memverifikasi `$file->visibility` publik.
  - [DownloadController.php](file:///home/j1nkisaragi/projects/SMPLABUMFIXREV/apps/api/app/Http/Controllers/Api/V1/DownloadController.php#L108-L157): `store()`, `update()`, `destroy()`, `show()`, `index()` belum menangkap `HttpException` / `ModelNotFoundException` secara konsisten.
  - [FileStorageService.php](file:///home/j1nkisaragi/projects/SMPLABUMFIXREV/apps/api/app/Services/Storage/FileStorageService.php#L340-L607): belum memiliki guard `ActivityDocument` dan `Download` pada `authorizeFileAccess()` serta `linkedEntitiesMatchUserSchool()`, `downloadSigned()` hanya memeriksa `$file->visibility === 'publik'` (belum menyertakan `'public'`), dan belum tersedia helper terpusat untuk validasi attachment `file_id`.
- **Attack Surface:**
  - `POST /api/v1/activity-documents` + `GET /api/v1/files/{id}/url`
  - `POST /api/v1/downloads`, `PUT /api/v1/downloads/{id}`, `GET /api/v1/downloads*`, `GET /api/v1/public/downloads*`
  - Akses langsung ke `ExtracurricularService::createDocument()` / `DownloadService::createDownload()`.
- **Authorization Rule Baru:**
  - Tambah helper terpusat `FileStorageService::authorizeFileAttachment(string $fileId, User $user, ?string $resourceSchoolId = null, bool $requirePublicVisibility = false): File` (dan cegah penautan berkas modul sensitif: `complaint`, `complaint_pending`, `Applicant`, `ApplicantDocument`, `TeacherSalarySlip`, `Payment`, `StaffAttendance`, `LeaveRequest`, `AssignmentSubmission`, `ProgramTaskSubmission`, `ReportCard`, `ProgressReport`, `StudentPoint`, `Ticket`, `TicketEvent`).
  - Wajib `matchesUserSchool($user, $file->school_id)` dan kecocokan `$file->school_id` vs `$resourceSchoolId` (fail-closed bila tidak konsisten).
  - Non-`super_admin` wajib memiliki `$file->owner_id` yang sah dan sama dengan `$user->id` (menolak berkas `owner_id = null` / tanpa kepemilikan valid atau milik pengguna lain).
  - Untuk `Download` bertipe `'publik'`, `$file->visibility` wajib `'publik'` atau `'public'` (menolak file privat pada jalur unduhan publik).
  - Pada `/public/downloads*`, query wajib mengecualikan berkas privat; pada `FileStorageService::authorizeFileAccess()` + `linkedEntitiesMatchUserSchool()`, tegakkan aturan akses `ActivityDocument` (anggota aktif / pembina / staf kesiswaan satu sekolah) dan `Download` (`internal` hanya civitas non-guest satu sekolah; tolak jika `Download` `publik` menunjuk file privat).

---

### Temuan 3C — Program Khusus Data Integrity (`MEDIUM-HIGH`)
- **Bukti Kode:**
  - [ProgramKhususService.php](file:///home/j1nkisaragi/projects/SMPLABUMFIXREV/apps/api/app/Services/ProgramKhususService.php#L1044-L1131): `upsertStudentProgramReport()` menggunakan `$programType = $data['program_type']` langsung dari request untuk otorisasi `ensureUserCanManageProgram()` dan menyimpan `$profile->program_type = $programType` **tanpa memverifikasi terhadap `resolveEffectiveProgram($student)`**.
  - `assertRecordSchoolAccess()` (L488-496) & `ensureUserCanManageProgram()` (L342, L352) memakai kondisi `! empty($user->school_id) && ! empty($recordSchoolId)`, sehingga pengguna non-`super_admin` dengan `school_id = null` bisa melewati isolasi sekolah.
  - Tidak ada `DB::transaction()` + `lockForUpdate()` saat upsert `StudentProgramProfile`, dan tidak ada penjagaan agar update laporan tidak memindahkan `program_type` profil yang sudah ada maupun memvalidasi ketidakkonsistenan antara `student.program_type`, `activeClasses.program_type`, dan `student.status`.
- **Attack Surface:**
  - `PUT /api/v1/program/students/{studentId}/report` dengan manipulasi field `program_type` (`tahfidz` vs `inklusi`) atau target siswa program `reguler`/`icp`/nonaktif/lintas sekolah.
- **Integrity & Authorization Rule Baru:**
  - Selaraskan `assertRecordSchoolAccess()` dan `ensureUserCanManageProgram()` dengan standar Batch 2 M2 (tolak pengguna non-`super_admin` tanpa `school_id` terhadap record bertenant dan tolak inkonsistensi `school_id` parent-child).
  - Sumber kebenaran program siswa berasal dari relasi siswa (`resolveAndValidateStudentProgramForReport()`):
    - Deteksi konflik antara `student.program_type` khusus vs `activeClasses.program_type` -> `422`.
    - Tolak siswa tidak aktif (`lulus`, `keluar`, `pindah`, `nonaktif`, `inactive`, `alumni`) -> `422`.
    - Tolak jika program efektif siswa bukan `tahfidz` atau `inklusi` (mis. `reguler`, `icp`, atau kosong) -> `422`.
    - Tolak jika `$data['program_type'] !== $effectiveProgram` -> `422`.
    - Tolak jika profil tersimpan sudah memiliki `program_type` berbeda dari `$effectiveProgram` -> `422`.
    - Otorisasi aktor menggunakan `$effectiveProgram` (bukan input request), dan jalankan read-modify-write `StudentProgramProfile` di dalam `DB::transaction()` + `lockForUpdate()`.

---

## 3. Daftar File Target & Urutan Implementasi

### File Kode yang Akan Diubah
1. `apps/api/app/Services/Storage/FileStorageService.php` (Phase 3B centralized attachment guard + `ActivityDocument`/`Download` rules + `downloadSigned` disk parity)
2. `apps/api/app/Services/Std/ExtracurricularService.php` (Phase 3A & 3B)
3. `apps/api/app/Http/Controllers/Api/V1/Std/ExtracurricularController.php` (Phase 3A controller propagation + error handling)
4. `apps/api/app/Services/DownloadService.php` (Phase 3B)
5. `apps/api/app/Http/Controllers/Api/V1/DownloadController.php` (Phase 3B controller error handling)
6. `apps/api/app/Services/ProgramKhususService.php` (Phase 3C)

*(Tidak ada perubahan migration DB maupun frontend web.)*

### Test yang Akan Ditambahkan / Diperbarui
1. `apps/api/tests/Feature/Security/Batch3SecurityHardeningTest.php` *(baru)*: mencakup seluruh skenario positif, negatif, multi-sekolah, parent-child inconsistency, IDOR, manipulasi `program_type`, file privatization/leakage via `DownloadService` & `ExtracurricularService`, dan concurrency/transaction check.
2. `apps/api/tests/Feature/Std/ExtracurricularTest.php`: bila kegagalan terverifikasi murni akibat fixture `L388` memakai `File::create` dengan `owner_id = null` pada upload oleh `coachUser`, perbarui hanya `owner_id` pada fixture sah tersebut setelah memverifikasi kondisi baseline.
3. Penambahan skenario lintas sekolah & program mismatch pada `TeacherProgramKhususTest.php` / `Batch3SecurityHardeningTest.php`.

---

## 4. Risiko Kompatibilitas

1. **`ExtracurricularTest.php:388`:** Fixture `File::create([...])` tidak mengisi `owner_id`. Setelah `createDocument` mewajibkan kepemilikan file bagi non-`super_admin`, fixture sah milik `coachUser` perlu dilengkapi `'owner_id' => $this->coachUser->id`.
2. **`DownloadTest.php`:** Memakai `adminUser` dengan role `super_admin` dan `dummyPdfFile` (`visibility: 'publik'`). Pertahankan perilaku `super_admin` pada `authorizeFileAttachment` (kecuali tetap melarang berkas privat dipublikasikan sebagai unduhan publik), sehingga seluruh `DownloadTest` tetap lulus tanpa melonggarkan guard non-`super_admin`.
3. **Pengguna tanpa `school_id` pada resource bertenant:** Konsisten dengan Batch 2 M2, akun non-`super_admin` tanpa `school_id` akan ditolak `403` pada resource ekskul/unduhan/program bertenant.
