# SISTLABUM BATCH 3 — INDEPENDENT FINAL SECURITY REVIEW

**Tanggal Review:** 2026-11-30  
**Repository:** `faruqadrean7/SMPLABUMFIXREV`  
**Branch:** `develop`  
**HEAD (Batch 2):** `289da4f324f4f1373bd9ede2584a0bf17d166fdb` (`289da4f`)  
**Parent & Remote (`origin/develop`):** `78249acbeeaa0ca9e7188f9336d8a6562e19e804` (`78249ac`)  
**Mode Review:** Strictly Read-Only (`0` perubahan kode aplikasi, test, route, migration, konfigurasi, maupun Git history).

---

## Final Verdict

**`2. READY AFTER REQUIRED FIXES`**

Implementasi Batch 3 secara umum menutup jalur kebocoran utama pada jurnal/dokumen ekstrakurikuler (`getJournal`, `listJournals`, `getDocument`, `listDocuments`), penautan berkas (`authorizeFileAttachment`, `DownloadService`), serta manipulasi `program_type` pada `upsertStudentProgramReport`. Seluruh regresi dan concurrency PostgreSQL yang dijalankan lulus, serta kegagalan `ApiRouteAuthorizationAuditTest` terbukti **PRE-EXISTING** pada baseline `289da4f`.

Namun, tinjauan kode keamanan independen menemukan **3 temuan wajib diperbaiki (1 HIGH, 2 MEDIUM)** dan **4 catatan LOW** yang belum tertutup sebelum Batch 3 dapat memperoleh status `READY TO STAGE AND COMMIT` — khususnya karena `GET /api/v1/extracurriculars/{id}` (`getExtracurricular`) masih membocorkan `journals`, `documents.file`, dan `members.student` dalam satu sekolah kepada non-anggota/non-pembina/wali murid, sehingga memotong proteksi Phase 3A.

---

## 1. Phase 1 — Working Tree & Git Integrity

| Pemeriksaan | Klasifikasi | Bukti |
|---|---|---|
| Branch & `HEAD` | **PASS** | `develop`, `HEAD = 289da4f324f4f1373bd9ede2584a0bf17d166fdb` (commit Batch 2 utuh, tidak diubah). |
| Parent & `origin/develop` | **PASS** | `HEAD^ = 78249acbeeaa0ca9e7188f9336d8a6562e19e804` = `origin/develop`. |
| Staged files | **PASS** | `0` file (`git diff --cached --name-only` kosong). |
| Modified tracked files (`8` file) | **PASS** | 6 file backend (`DownloadController.php`, `ExtracurricularController.php`, `DownloadService.php`, `ProgramKhususService.php`, `ExtracurricularService.php`, `FileStorageService.php`), 1 fixture test (`ExtracurricularTest.php`), 1 doc Batch 2 (`BATCH-2-FINAL-RELEASE-GATE.md` dari gate pasca-rebase sebelumnya). |
| Untracked files (`7` file) | **PASS** | `Batch3SecurityHardeningTest.php`, 3 doc Batch 3 (`BATCH-3-IMPLEMENTATION-PLAN.md`, `BATCH-3-REMEDIATION-REPORT.md`, `BATCH-3-FINAL-RELEASE-READINESS.md`), dan 3 doc Batch 2 (`BATCH-2-POST-REBASE-VALIDATION.md`, `BATCH-2-PUSH-IMPACT-ASSESSMENT.md`, `BATCH-2-UPSTREAM-VITEST-BASELINE-VERIFICATION.md`). |
| Secret, credential, PII, `.env`, whitespace | **PASS** | Scan diff `apps/api/` menemukan `0` secret/credential/PII nyata/debug call (`dd`/`dump`/`var_dump`); `apps/api/.env` tidak masuk diff; trailing whitespace hanya pada line-break Markdown di `BATCH-2-FINAL-RELEASE-GATE.md`. |

---

## 2. Phase 2 & Phase 3 — `ApiRouteAuthorizationAuditTest` & Isolated Baseline Verification

Verifikasi dilakukan terhadap working tree Batch 3 dan worktree terisolasi pada commit `289da4f324f4f1373bd9ede2584a0bf17d166fdb` (`/tmp/smplabum-baseline-289da4f`, `composer install --no-interaction --prefer-dist` independen tanpa symlink ke `app`/`vendor`/`routes` utama, dan database PostgreSQL terpisah `sistlabum_testing_baseline` di port `5433`; dibersihkan setelah uji).

| Test Case (`ApiRouteAuthorizationAuditTest`) | Working Tree (Batch 3) | Isolated Baseline (`289da4f`) | Klasifikasi | Bukti Commit & Route |
|---|---|---|---|---|
| `test_batch5b_all_api_routes_strictly_require_auth_unless_whitelisted` | **FAIL** | **FAIL** (identik) | **PRE-EXISTING** | `GET\|HEAD` & `POST api/v1/auth/activate-guardian` (`AuthController`), `POST api/v1/public/complaints/attachments/{presign,{token}/confirm,confirm}` (`ComplaintAttachmentController`) — berasal dari commit `d840638` & `e1ccd40`. |
| `test_batch5c_all_public_post_routes_strictly_enforce_rate_limiting_and_anti_spam` | **FAIL** | **FAIL** (identik) | **PRE-EXISTING** | `POST api/v1/auth/2fa/{setup,verify,challenge}` (`TwoFactorAuthController@disabled`) tanpa middleware `throttle:` — berasal dari commit `ff462cc`. |
| `test_batch5b_admin_session_cookie_is_never_used_for_backend_authorization` | **PASS** | **PASS** | **PASS** | `3` assertions lulus di kedua environment (`0` penggunaan cookie admin session di `app/`). |

**Kesimpulan Phase 2 & 3:** Batch 3 **tidak mengubah** `apps/api/routes/` dan memperkenalkan **0 kegagalan route audit baru**. Kedua kegagalan `ApiRouteAuthorizationAuditTest` terbukti **PRE-EXISTING** terhadap baseline `289da4f`.

---

## 3. Phase 4 — Independent Security Code Review

### 4A. Extracurricular (`ExtracurricularService`, `ExtracurricularController`, FormRequests)

| Area / Method | Status | Catatan |
|---|---|---|
| `getJournal`, `listJournals`, `getDocument`, `listDocuments` | **PASS** | Terproteksi `authorizeReadEkskul()` + `assertEkskulAccessConsistency()` (`super_admin`, kesiswaan/admin sekolah sama, `coach->user_id`, siswa anggota aktif `status = 'aktif'`), plus `getDocument` cek `file->school_id`. Controller meneruskan `$request->user()` dan memetakan `HttpException` lewat `resolveHttpErrorCode()`. |
| `listExtracurriculars`, CRUD Extracurricular, `registerMember`, `updateMember` | **PASS** *(catatan `school_id` Request)* | Isolasi sekolah diterapkan (`matchesUserSchool`, `assertCoachMatchesSchool`, `assertEkskulAccessConsistency`, `lockForUpdate()` saat `registerMember`). Catatan HTTP status `HTTP_ERROR` pada `store`/`update`/`destroy`/`registerMember` sengaja dipertahankan untuk kompatibilitas assertion pada `ExtracurricularTest.php` (`L214`, `L269`, `L285`). |
| **`getExtracurricular` (`GET /api/v1/extracurriculars/{id}`)** | **FAIL (HIGH)** | Lihat Temuan **F-01**. |
| **`listMembers` (`GET /api/v1/extracurricular-members`)** | **FAIL (MEDIUM)** | Lihat Temuan **F-02**. |
| `removeMember`, `deleteDocument` | **FAIL (LOW)** | Lihat Temuan **F-04**, **F-05**. |

### 4B. File Ownership & Download (`FileStorageService`, `DownloadService`, `DownloadController`)

| Area / Method | Status | Catatan |
|---|---|---|
| `FileStorageService::authorizeFileAttachment` & `isSensitiveDomainFile` | **PASS** *(catatan LOW)* | Menolak file hilang/tanpa `object_key` (`404`), modul sensitif (`complaint`, `Applicant`, `TeacherSalarySlip`, `ApplicantDocument`, `Payment`, `StaffAttendance`, `LeaveRequest`, `AssignmentSubmission`, `ProgramTaskSubmission`, `ReportCard`, `ProgressReport`, `StudentPoint`, `Ticket`, `TicketEvent`), cross-school, non-`super_admin` tanpa `owner_id === user->id`, dan file `privat` untuk download `publik` (`422`). Lihat catatan **F-06**. |
| `FileStorageService::authorizeFileAccess`, `linkedEntitiesMatchUserSchool`, `downloadSigned` | **PASS** | Rules `9b` (`ActivityDocument`) & `9c` (`Download` `internal` hanya civitas satu sekolah, `guest` diblokir `403`, download `publik` ber-file privat diblokir `403`), disk `publik`/`public` konsisten, `P0-04` pada `confirmUpload` mengunci `owner_id`/`owner_type` server-side dari sesi presign. |
| `DownloadService` CRUD & `DownloadController` | **PASS** | Anti-spoofing `school_id`, `lockForUpdate()` saat `updateDownload()`, filter `/public/downloads*` ketat hanya `Download` `publik` dengan `File` `publik`/`public`, `?visibility=internal` pada route publik diabaikan oleh cabang `elseif`, `show()` meneruskan `$request->user()` dan menangani `HttpException`. |

### 4C. Program Khusus (`ProgramKhususService`, `UpsertProgramReportRequest`)

| Area / Method | Status | Catatan |
|---|---|---|
| `resolveAndValidateStudentProgramForReport`, `resolveEffectiveProgram`, `assertRecordSchoolAccess`, `ensureUserCanManageProgram` | **PASS** | Menolak manipulasi `program_type != effectiveProgram` (`422`), menolak siswa `reguler`/`icp`/non-aktif/konflik kelas/konflik profil lama (`422`), serta fail-closed terhadap non-`super_admin` tanpa `school_id` pada record bertenant (gaya M2 Batch 2). |
| **`upsertStudentProgramReport` (Concurrency / Row Locking)** | **FAIL (MEDIUM)** | Lihat Temuan **F-03**. |

---

## 4. Daftar Temuan Keamanan & Reliabilitas

| ID | Severity | File & Method | Deskripsi, Bukti, dan Rekomendasi Perbaikan |
|---|---|---|---|
| **F-01** | **HIGH** | [`ExtracurricularService::getExtracurricular`](file:///home/j1nkisaragi/projects/SMPLABUMFIXREV/apps/api/app/Services/Std/ExtracurricularService.php#L72-L80)<br>[`routes/api/student_affairs.php`](file:///home/j1nkisaragi/projects/SMPLABUMFIXREV/apps/api/routes/api/student_affairs.php#L61-L62) | **IDOR / Bypass Proteksi Jurnal & Dokumen dalam Satu Sekolah:** Rute `GET /api/v1/extracurriculars/{id}` mengizinkan role `student,siswa,guardian,parent,teacher,kesiswaan,student_affairs,admin,super_admin`. Namun `getExtracurricular()` langsung memuat `with(['coach', 'members.student', 'journals', 'documents.file'])` dan hanya memeriksa `assertEkskulAccessConsistency()` (hanya cek konsistensi sekolah). Akibatnya, siswa non-anggota, guru non-pembina, atau wali murid di **sekolah yang sama** dapat membaca seluruh `journals` (termasuk `attendance` & `notes`), `documents.file`, dan `members.student` (termasuk `final_grade` & `nisn`/`birth_date` siswa lain), memotong proteksi Phase 3A pada `getJournal`/`getDocument`.<br>**Perbaikan wajib:** Pada `getExtracurricular()`, hanya sertakan relasi sensitif (`members.student`, `journals`, `documents.file`) jika pemanggil lolos pemeriksaan otorisasi baca (`authorizeReadEkskul($user, $ekskul)` atau `canManageEkskul`), atau batasi endpoint detail untuk role/aktor yang tidak berhak membaca jurnal/anggota. |
| **F-02** | **MEDIUM** | [`ExtracurricularService::listMembers`](file:///home/j1nkisaragi/projects/SMPLABUMFIXREV/apps/api/app/Services/Std/ExtracurricularService.php#L166-L211)<br>[`routes/api/student_affairs.php`](file:///home/j1nkisaragi/projects/SMPLABUMFIXREV/apps/api/routes/api/student_affairs.php#L69-L70) | **IDOR Daftar Anggota & Nilai Akhir Ekskul Antar-Siswa / Non-Pembina:** `GET /api/v1/extracurricular-members` mengizinkan `student,siswa,teacher,...`. Bila dipanggil dengan `?extracurricular_id=X`, `listMembers()` hanya memanggil `assertEkskulAccessConsistency()`, sehingga siswa non-anggota/guru non-pembina satu sekolah dapat melihat semua anggota & `final_grade`. Lebih lanjut, bila dipanggil dengan `?student_id=<id_siswa_lain>` tanpa `extracurricular_id`, blok `L168-171` dilewati sepenuhnya sehingga siswa dapat membaca riwayat & nilai ekskul siswa lain dalam sekolah yang sama.<br>**Perbaikan wajib:** Untuk `student`/`siswa`, paksa filter ke `$student->id` miliknya sendiri (atau izinkan `?extracurricular_id` hanya bila merupakan anggota aktif tanpa mengekspos `final_grade` anggota lain); untuk `teacher` non-staff, batasi ke ekskul binaan (`coach->user_id === user->id`). |
| **F-03** | **MEDIUM** | [`ProgramKhususService::upsertStudentProgramReport`](file:///home/j1nkisaragi/projects/SMPLABUMFIXREV/apps/api/app/Services/ProgramKhususService.php#L1097-L1195) | **Race Condition saat Insert Pertama `StudentProgramProfile` & Revalidasi Status Siswa:** Di dalam `DB::transaction()` (`L1130`), hanya `StudentProgramProfile::where('student_id', $student->id)->lockForUpdate()->first()` yang dikunci. Saat profil siswa belum ada (`$profile === null`), `lockForUpdate()` tidak mengunci baris apa pun; dua request konkuren untuk siswa yang sama dapat sama-sama melihat `null` dan gagal dengan *unique constraint violation* `500` pada `student_program_profiles_student_id_unique` ([migrasi 000042](file:///home/j1nkisaragi/projects/SMPLABUMFIXREV/apps/api/database/migrations/2026_10_31_000042_create_student_program_profiles_table.php#L14)). Selain itu, status & program siswa dibaca di luar transaksi (`L1099-1102`) sebelum dikunci.<br>**Perbaikan wajib:** Kunci baris induk `Student::where('id', $student->id)->lockForUpdate()->with(['activeClasses', 'programProfile'])->firstOrFail()` di dalam `DB::transaction()` dan panggil `assertRecordSchoolAccess`, `resolveAndValidateStudentProgramForReport`, serta `ensureUserCanManageProgram` di dalam transaksi setelah lock diperoleh. |
| **F-04** | **LOW** | [`ExtracurricularService::removeMember`](file:///home/j1nkisaragi/projects/SMPLABUMFIXREV/apps/api/app/Services/Std/ExtracurricularService.php#L315-L332)<br>[`ExtracurricularService::deleteDocument`](file:///home/j1nkisaragi/projects/SMPLABUMFIXREV/apps/api/app/Services/Std/ExtracurricularService.php#L515-L540) | **Null-Relation Guard:** Di `removeMember()`, bila `$member->extracurricular === null`, pemanggilan `canManageEkskul($user, $member->extracurricular)` akan melempar `TypeError` (`500`), dan cabang `$isSelf` tidak memanggil `matchesUserSchool($user, $member->student?->school_id)`. Di `deleteDocument()`, bila `$doc->extracurricular === null`, `assertEkskulAccessConsistency()` terlewati sehingga `isStaffOrAdmin` lintas sekolah dapat menghapus record yatim. |
| **F-05** | **LOW** | [`StoreExtracurricularRequest`](file:///home/j1nkisaragi/projects/SMPLABUMFIXREV/apps/api/app/Http/Requests/Std/StoreExtracurricularRequest.php)<br>[`UpdateExtracurricularRequest`](file:///home/j1nkisaragi/projects/SMPLABUMFIXREV/apps/api/app/Http/Requests/Std/UpdateExtracurricularRequest.php) | **Field `school_id` Hilang dari FormRequest Rules:** Service (`createExtracurricular`, `updateExtracurricular`) memeriksa `$data['school_id']`, namun kedua `FormRequest` tidak mendeklarasikan `'school_id' => ['nullable', 'uuid']`. Akibatnya, input `school_id` selalu terhapus oleh `$request->validated()` (aman dari spoofing lewat HTTP, tetapi `super_admin` tidak dapat menyetel `school_id` via endpoint HTTP dan spoofing via HTTP mengembalikan `201`/`200` alih-alih `403`). |
| **F-06** | **LOW** | [`FileStorageService::authorizeFileAttachment`](file:///home/j1nkisaragi/projects/SMPLABUMFIXREV/apps/api/app/Services/Storage/FileStorageService.php#L751-L812) | **Transaksi Lock & Marker `Student` pada `isSensitiveDomainFile`:** `createDocument()` dan `createDownload()` memanggil `authorizeFileAttachment()` di luar `DB::transaction()` tanpa `lockForUpdate()` pada `File` (saat ini belum ada endpoint mutasi `files.owner_id`/`visibility`, namun penguncian di dalam transaksi lebih tahan race). Selain itu, `isSensitiveDomainFile()` belum mengecek `$file->owner_type === 'Student'` atau `$file->bucket === 'leave-attachments'` secara eksplisit untuk skenario `super_admin` menautkan file yatim bertipe siswa. |
| **F-07** | **LOW** | [`ProgramKhususService::listTahfidzStudentsForTeacher`](file:///home/j1nkisaragi/projects/SMPLABUMFIXREV/apps/api/app/Services/ProgramKhususService.php#L1292-L1341) | **Di Luar Diff Batch 3 (Pre-existing Konsistensi Query List):** `listTahfidzStudentsForTeacher()` dan `listTahfidzRecordsForTeacher()` (serta `listMaterialsForTeacher`/`listTasksForTeacher`) masih memakai `if (! $user->hasRole('super_admin') && ! empty($user->school_id))`, sehingga jika non-`super_admin` tidak punya `school_id`, query list tidak menyaring `whereNull('school_id')` (walau endpoint aksi individual dilindungi `assertRecordSchoolAccess`). |

---

## 5. Phase 5 — Hasil Pengujian Regresi & Verifikasi Lokal

Seluruh test PHPUnit dijalankan langsung di PostgreSQL `127.0.0.1:5433` (`DB_PORT=5433`, DB `sistlabum_testing`) pada working tree terbaru:

| Kelompok Uji | Perintah / Scope | Hasil | Detail Teramati | Klasifikasi |
|---|---|---|---|---|
| **Core Security, Ekskul, Download, Program Khusus, Storage, LMS, Teacher, Guest (`15` file)** | `Batch3SecurityHardeningTest`, `ExtracurricularTest`, `DownloadTest`, `TeacherProgramKhususTest`, `ProgramKhususHardeningTest`, `ProgramKhususStudentTest`, `StudentProgramProfileTest`, `MeStudentDashboardMultiProgramTest`, `Batch2MultiSchoolIsolationTest`, `FileStorageIdorTest`, `FileStorageTest`, `FileUploadSecurityTest`, `LmsTest`, `TeacherMaterialSecurityFeatureTest`, `GuestSignatureTest` | **PASS** | `139/139` passed, `724` assertions (`14.26s`) | **PASS** |
| **Integrasi Tahfidz & E-Rapor (`1` file)** | `tests/Feature/Integration/TahfidzPerSurahAndEraporTest.php` | **PASS** | `2/2` passed, `36` assertions (`2.89s`) | **PASS** |
| **PostgreSQL Multi-Process Concurrency** | `php artisan test --testsuite=Concurrency` | **PASS** | `11/11` passed, `136` assertions (`11.64s`) | **PASS** |
| **Laravel Pint (`--test`)** | `8` file PHP Batch 3 (6 app + 2 test) | **PASS** | Exit `0` | **PASS** |
| **API Route Audit (Working Tree vs Baseline `289da4f`)** | `tests/Feature/Audit/ApiRouteAuthorizationAuditTest.php` | **FAIL (2/3)** | `1` passed, `2` failed (`activate-guardian`, `public/complaints/attachments/*`, `auth/2fa/*`); identik di worktree baseline `289da4f` | **PRE-EXISTING** |
| **Full Backend Suite & Frontend `apps/web`** | Seluruh file `tests/Feature/*` selain subset di atas, dan suite `apps/web` (`vitest`, `tsc`, `build`) | **NOT RUN** | Tidak dijalankan pada sesi review ini; `0` file di `apps/web/` berubah pada Batch 3 | **NOT RUN** |

---

## 6. Phase 6 — Migration & Compatibility Assessment

| Kriteria | Status | Bukti |
|---|---|---|
| Tidak ada migration baru pada Batch 3 | **PASS** | `git diff --name-only -- apps/api/database/migrations/` kosong; file migration terbaru tetap `2026_11_29_000058_add_signature_token_to_guests_table.php`. |
| Migration Batch 2 (`000058`) tetap utuh | **PASS** | Identik pada commit `289da4f` (`32` baris), tidak tersentuh Batch 3. |
| Tidak ada perubahan route atau kontrak API tak terencana | **PASS** | `git diff --name-only -- apps/api/routes/` kosong; backward compatibility format `error.code = HTTP_ERROR` pada write endpoint `ExtracurricularController` terjaga. |
| Tidak ada perubahan frontend (`apps/web/`) | **PASS** | `git diff --name-only -- apps/web/` kosong. |
| Penyesuaian `owner_id` fixture `ExtracurricularTest.php` | **PASS** | Hanya menambah `'owner_id' => $this->coachUser->id` dan `'owner_type' => 'User'` pada `L389-390` agar sesuai kepemilikan pemilik sah `coachUser`, tanpa melemahkan rule keamanan atau memengaruhi fixture lain. |
| Kompatibilitas rilis gabungan Batch 2 + Batch 3 | **PASS** *(setelah fix F-01..F-03)* | Batch 3 berjalan bersih di atas fondasi `FileStorageService::matchesUserSchool` & fail-closed M2 Batch 2 tanpa konflik skema atau histori Git. |

---

## 7. Ringkasan Tindak Lanjut yang Diperlukan

Sebelum melakukan staging dan commit Batch 3 untuk rilis gabungan Batch 2 + Batch 3:
1. Perbaiki **F-01** (`ExtracurricularService::getExtracurricular`) agar non-anggota/non-pembina/wali murid tidak menerima `journals`, `documents.file`, dan `members.student` dalam respons detail ekstrakurikuler.
2. Perbaiki **F-02** (`ExtracurricularService::listMembers`) agar `student`/`siswa` tidak dapat membaca keanggotaan & `final_grade` siswa lain melalui `?student_id=` maupun `?extracurricular_id=`, dan `teacher` non-staff dibatasi ke ekskul binaan.
3. Perbaiki **F-03** (`ProgramKhususService::upsertStudentProgramReport`) dengan mengunci parent `Student` (`lockForUpdate()`) dan menjalankan re-validasi program/status di dalam `DB::transaction()`.
4. Tambahkan uji negatif di `Batch3SecurityHardeningTest.php` untuk `F-01` dan `F-02`, jalankan ulang test suite terkait, lalu lanjutkan ke persetujuan staging & commit.
