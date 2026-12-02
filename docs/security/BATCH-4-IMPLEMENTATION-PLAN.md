# SISTLABUM BATCH 4 — IMPLEMENTATION PLAN
## Security Residual Remediation, Test Debt & Release Hardening

**Tanggal:** 2026-11-30  
**Repository:** `faruqadrean7/SMPLABUMFIXREV`  
**Branch:** `develop`  
**Baseline Git:**
- Batch 1: `c31a2d895767b48e31a5f3cb2aecd5282b645466`
- Batch 2: `289da4f324f4f1373bd9ede2584a0bf17d166fdb`
- Batch 3: `f30b9773850c317f440bd120a4e0599da51fd5e8` (`HEAD` == `origin/develop`)
- Production Active Release: `20261129181206-f30b977`

---

## 1. Hasil Audit Phase 1 (Validasi Source Code F-04..F-07 & L1..L2)

| ID | Status Hasil Audit Code | Temuan Aktual pada `f30b977` |
|---|---|---|
| **F-04** | **CONFIRMED (Valid Bug)** | Di [ExtracurricularService.php](file:///home/j1nkisaragi/projects/SMPLABUMFIXREV/apps/api/app/Services/Std/ExtracurricularService.php):<br>1. `removeMember()` (`L523-540`) tidak cek `! $user` (`401`), tidak memvalidasi `$member->extracurricular === null` (memicu `TypeError` HTTP `500` saat memanggil `canManageEkskul($user, $member->extracurricular)`), dan cabang `$isSelf` tidak memeriksa `matchesUserSchool` / konsistensi sekolah relasi `student`/`extracurricular`.<br>2. `updateMember()` (`L497-521`) & `deleteJournal()` (`L620-633`) memanggil `authorizeManageEkskul($user, $rel)` dengan parameter non-nullable `Extracurricular`, sehingga memicu `TypeError` `500` bila `extracurricular` terhapus/`null`; `updateMember()` juga belum memeriksa relasi `$member->student === null` atau beda sekolah.<br>3. `deleteDocument()` (`L740-765`) melewati `assertEkskulAccessConsistency()` saat `$doc->extracurricular === null` (berpotensi membuat non-`super_admin` menghapus dokumen yatim lintas sekolah) dan tidak memeriksa `file->school_id`.<br>4. `getExtracurricular()` / `listMembers()` berisiko memiliki member dengan `student === null` (soft-deleted) atau relasi terhapus. |
| **F-05** | **CONFIRMED (Valid Gap)** | 1. [StoreExtracurricularRequest.php](file:///home/j1nkisaragi/projects/SMPLABUMFIXREV/apps/api/app/Http/Requests/Std/StoreExtracurricularRequest.php) & [UpdateExtracurricularRequest.php](file:///home/j1nkisaragi/projects/SMPLABUMFIXREV/apps/api/app/Http/Requests/Std/UpdateExtracurricularRequest.php) belum menyertakan `'school_id' => ['nullable', 'uuid']`, sehingga `super_admin` tidak dapat menyetel `school_id` via HTTP dan percobaan spoofing `school_id` oleh admin sekolah A diam-diam dibuang oleh validator (`201`/`200`) alih-alih ditolak `403`.<br>2. Di `ExtracurricularService::createExtracurricular()` (`L141-154`), non-`super_admin` tanpa `school_id` (`null`) lolos membuat ekstrakurikuler `school_id = null` (melanggar prinsip fail-closed).<br>3. `ExtracurricularService::updateExtracurricular()` (`L189`) memanggil `$ekskul->update($data)` langsung dan non-`super_admin` tanpa `school_id` atau `school_id` yang berbeda belum selalu dicegah mengubah kepemilikan via whitelist eksplisit. |
| **F-06** | **CONFIRMED (Valid Gap)** | 1. [FileStorageService.php](file:///home/j1nkisaragi/projects/SMPLABUMFIXREV/apps/api/app/Services/Storage/FileStorageService.php) `authorizeFileAttachment()` (`L751-792`): berjalan di luar `DB::transaction()` tanpa `lockForUpdate()`, tidak memvalidasi pemilik `User` yang telah di-soft-delete atau pindah sekolah (`$file->owner_type === 'User'`), dan `super_admin` tidak dicek apakah `$file->school_id` bertentangan dengan `$resourceSchoolId`.<br>2. `isSensitiveDomainFile()` (`L794-812`) belum mencakup `$file->owner_type` sensitif lain (`'Student'`, `Student::class`, `'Teacher'`, `'Guest'`, `'question_import'`) maupun bucket privat (`'leave-attachments'`, `'payment-proofs'`, `'private'`).<br>3. Jalur penyematan paralel di [LmsService.php](file:///home/j1nkisaragi/projects/SMPLABUMFIXREV/apps/api/app/Services/LmsService.php) (`L1087-1104`), [TeachingMaterialService.php](file:///home/j1nkisaragi/projects/SMPLABUMFIXREV/apps/api/app/Services/TeachingMaterialService.php) (`L409-424`), dan [ProgramKhususService.php](file:///home/j1nkisaragi/projects/SMPLABUMFIXREV/apps/api/app/Services/ProgramKhususService.php) (`L516-535`) belum menolak file tanpa `object_key` / berkas modul sensitif (`complaint`, slip gaji, dokumen PPDB, bukti bayar, dll.) saat `admin` melampirkan file secara manual via `file_id`. |
| **F-07** | **CONFIRMED (Valid Gap)** | Di [ProgramKhususService.php](file:///home/j1nkisaragi/projects/SMPLABUMFIXREV/apps/api/app/Services/ProgramKhususService.php):<br>1. `assertCanManageTahfidzAssessments()` (`L1247`) memakai `! empty($user->school_id) && ! empty($targetStudent->school_id)`, meloloskan akun non-`super_admin` tanpa `school_id` (`null`) mengakses siswa bertenant dan tidak memeriksa konsistensi `school_id` pada `activeClasses` siswa.<br>2. `listTahfidzStudentsForTeacher()` (`L1308-1312`) & `listTahfidzRecordsForTeacher()` (`L1353-1357`) serta `listMaterialsForTeacher`/`listTargetsForTeacher`/`listTasksForTeacher` melewatkan filter sekolah sama sekali bila `$user->school_id === null` (kebocoran lintas sekolah bagi akun scopeless), dan `listTahfidzRecordsForTeacher` menerima filter `student_id` tanpa memverifikasi cakupan sekolah/kelas.<br>3. `createTahfidzRecord()`/`updateTahfidzRecord()`/`deleteTahfidzRecord()` perlu penguncian `Student` / verifikasi relasi `student` non-null dan sekolah konsisten.<br>4. [GuardianChildPolicy.php](file:///home/j1nkisaragi/projects/SMPLABUMFIXREV/apps/api/app/Policies/GuardianChildPolicy.php) (`L13-29`) belum memverifikasi konsistensi `school_id` antara `user`, `guardian`, dan `student` (dan keaktifan siswa untuk aksi terkait). |
| **L1** | **ALREADY RESOLVED (di `289da4f`) — Verifikasi & Tambah Regression Guard** | [LmsService.php](file:///home/j1nkisaragi/projects/SMPLABUMFIXREV/apps/api/app/Services/LmsService.php) (`L122`, `L429`, `L1051-1085`, `applyTeacherSubjectClassScope`, `teacherCanAccessClassAndSubject`) sudah memeriksa `(teacher_id, class_id, subject_id)` pada `TeachingAssignment` & `Schedule` sambil mempertahankan hak penuh wali kelas (`homeroom_teacher_id`), dan [TeacherLmsController.php](file:///home/j1nkisaragi/projects/SMPLABUMFIXREV/apps/api/app/Http/Controllers/Api/V1/Teacher/TeacherLmsController.php) (`L228-234`) sudah memanggil `verifyClassAccess` & `verifySubjectAccess($teacher, $subjectId, $classId)`. Akan diverifikasi ulang dan ditambah test eksplisit bila ada celah update/subject manipulation. |
| **L2** | **PARTIALLY RESOLVED IN `289da4f` + 2 Sisa Kecil** | `TeacherLmsController::resolveFileDownloadUrl()` (`L538-547`) **sudah** mendelegasikan ke `$this->fileStorageService->getFileUrl($file->id, $user, 300)` di commit `289da4f`. Namun inspeksi penuh codebase menemukan:<br>1. `TeacherLmsController.php:348` masih membentuk URL mentah `url("/api/v1/files/{$sub->student->photo_file_id}/download")` tanpa signed URL / `getFileUrl()`.<br>2. `ComplaintService.php:342` memanggil `URL::temporarySignedRoute('files.download.signed', ...)` langsung; akan didelegasikan melalui `FileStorageService::getFileUrl()` agar seluruh pembuatan signed download URL terpusat di satu otoritas. |

---

## 2. Hasil Audit Phase 2 & Phase 3 (Test Debt)

### Phase 2 — Backend Test Debt
1. **`MeStudentGuardianStaffPortalApiTest::test_be_fe_portal_student_counseling_request_flow` (`L431`):**
   - **Root Cause:** `CounselingRequest::$casts['topic']` memakai `SafeEncryptedCast` sejak `9d9dcd3`. Endpoint `POST /me/counseling-requests` & `GET /me/counseling-requests` sudah lulus mengembalikan plaintext terdekripsi untuk siswa berhak, tetapi assertion DB (`L431`) masih mencari plaintext `'topic' => 'Konsultasi Penjurusan IPA/IPS'`.
   - **Rencana Perbaikan:** Pertahankan `SafeEncryptedCast`; ubah assertion test untuk membuktikan kolom DB `topic` terenkripsi (bukan plaintext `'Konsultasi Penjurusan IPA/IPS'`), Model Eloquent terdekripsi benar saat diakses internal, dan aktor tidak berhak (siswa lain / wali murid) tidak dapat membaca permintaan konseling siswa (`403` / tidak muncul).
2. **`ApiRouteAuthorizationAuditTest`:**
   - `POST api/v1/auth/2fa/{setup,verify,challenge}` ([routes/api/auth.php:67-69](file:///home/j1nkisaragi/projects/SMPLABUMFIXREV/apps/api/routes/api/auth.php#L67-L69)): Endpoint sengaja dimatikan (`410 Gone`) sesuai `AGENTS.md §6.11`, tetapi belum memiliki middleware `throttle:`. **Solusi:** Pasang `->middleware('throttle:10,5')` pada ketiga rute tersebut di `routes/api/auth.php`.
   - `GET|HEAD` & `POST api/v1/auth/activate-guardian` ([routes/api/auth.php:63-64](file:///home/j1nkisaragi/projects/SMPLABUMFIXREV/apps/api/routes/api/auth.php#L63-L64)): Sengaja publik untuk aktivasi akun wali/siswa pasca-PPDB sebelum memiliki kata sandi, terlindungi `throttle:30,5` (GET) & `throttle:10,5` (POST), token cache sekali pakai (`Cache::pull`), masked email, pencabutan token lama, dan audit log.
   - `POST api/v1/public/complaints/attachments/{presign,{token}/confirm,confirm}` ([routes/api/guest.php:17-22](file:///home/j1nkisaragi/projects/SMPLABUMFIXREV/apps/api/routes/api/guest.php#L17-L22)): Sengaja publik untuk unggah bukti pengaduan anti-bullying sebelum submit tiket, terlindungi `throttle:30,1`, strict MIME allowlist + `finfo` + magic bytes, re-encode GD pembersih EXIF/GPS/XMP, bucket privat UUID tanpa identitas pelapor.
   - **Solusi:** Dokumentasikan threat model & kontrol keamanan di `PUBLIC_ROUTE_WHITELIST` [ApiRouteAuthorizationAuditTest.php](file:///home/j1nkisaragi/projects/SMPLABUMFIXREV/apps/api/tests/Feature/Audit/ApiRouteAuthorizationAuditTest.php) dan tambahkan rute activation + complaint attachment ke whitelist kanonis (tanpa melemahkan middleware apa pun).

### Phase 3 — Frontend Vitest Debt (`4` Files / `5` Tests)
1. **`src/test/fe-antifake-02.test.tsx` (`L78`):** UI `cambridge/page.tsx:87` diperbarui upstream `0036397` menjadi `"Belum Ada Data Mapel Khusus & Kesiapan Checkpoint"`. Perbarui ekspektasi assertion ke teks UI aktual + pertahankan anti-fabrikasi (`ID-MAL-2026-042` tak muncul, `Candidate: -`).
2. **`src/test/fe-student-multiprogram-dashboard.test.tsx` (`L178`):** UI `icp-widget.tsx:168` diperbarui upstream menjadi `"Belum Ada Data Nilai Mapel Khusus ICP (English, Mathematics, Science)"`. Perbarui ekspektasi assertion ke teks UI aktual + pertahankan anti-fabrikasi.
3. **`src/test/fe-siswa-ui-01-academic-pages.test.tsx` (`2` tests) & `src/test/tier33-erapor-ui.test.tsx` (`P1-17-siswa`):** `SiswaNilaiPage` (`nilai/page.tsx:13`) memanggil `useStudentDashboard()` yang mengonsumsi `useAuth()`. Perbaiki setup test dengan menyediakan mock `@/lib/auth-context` (konteks siswa terautentikasi) serta `vi.spyOn(StudentDataHooks, 'useStudentDashboard')` + tambahkan test coverage loading, empty state, error state, dan konteks siswa terautentikasi tanpa mengubah kode UI produksi.

---

## 3. Daftar Target File Perubahan Batch 4

### Backend Application (`apps/api`)
1. `apps/api/app/Services/Std/ExtracurricularService.php` (F-04 & F-05 & F-06 transaksi `lockForUpdate`)
2. `apps/api/app/Http/Requests/Std/StoreExtracurricularRequest.php` (F-05 `school_id` rules)
3. `apps/api/app/Http/Requests/Std/UpdateExtracurricularRequest.php` (F-05 `school_id` rules)
4. `apps/api/app/Services/Storage/FileStorageService.php` (F-06 lock + `isSensitiveDomainFile` + owner soft-delete/cross-school checks + `super_admin` school resource check)
5. `apps/api/app/Services/DownloadService.php` (F-06 memindahkan `authorizeFileAttachment` ke dalam `DB::transaction()`)
6. `apps/api/app/Services/LmsService.php` & `apps/api/app/Services/TeachingMaterialService.php` (F-06 konsistensi sensitive domain file & object_key check pada `authorizeFileAttachmentOwnership`)
7. `apps/api/app/Services/ProgramKhususService.php` (F-06 & F-07 scoping Tahfidz + school filter saat `school_id` null + `lockForUpdate` konsistensi)
8. `apps/api/app/Policies/GuardianChildPolicy.php` (F-07 school consistency pada otorisasi wali-anak)
9. `apps/api/app/Http/Controllers/Api/V1/Teacher/TeacherLmsController.php` & `apps/api/app/Services/ComplaintService.php` (L2 sisa URL resolution terpusat via `FileStorageService::getFileUrl()`)
10. `apps/api/routes/api/auth.php` (2B throttle pada rute `/auth/2fa/{setup,verify,challenge}`)

### Backend & Concurrency Tests (`apps/api/tests`)
1. `apps/api/tests/Feature/Security/Batch4SecurityHardeningTest.php` *(baru)*: regresi lengkap F-04, F-05, F-06, F-07, L1, L2, dan skenario Batch 1–4.
2. `apps/api/tests/Concurrency/Tier2PostgreSqlConcurrencyTest.php` & `worker.php`: uji konkurensi file attachment authorization & `upsertTahfidzProfile` multi-proses PostgreSQL nyata (`distinct pg_backend_pid()`).
3. `apps/api/tests/Feature/Portal/MeStudentGuardianStaffPortalApiTest.php` (2A perbaikan assertion enkripsi `CounselingRequest`).
4. `apps/api/tests/Feature/Audit/ApiRouteAuthorizationAuditTest.php` (2B whitelist terdokumentasi).

### Frontend Tests (`apps/web/src/test`)
1. `apps/web/src/test/fe-antifake-02.test.tsx`
2. `apps/web/src/test/fe-student-multiprogram-dashboard.test.tsx`
3. `apps/web/src/test/fe-siswa-ui-01-academic-pages.test.tsx`
4. `apps/web/src/test/tier33-erapor-ui.test.tsx`

### Security & Release Governance Docs (`docs/security`)
- `docs/security/BATCH-4-IMPLEMENTATION-PLAN.md` *(dokumen ini)*
- `docs/security/BATCH-4-REMEDIATION-REPORT.md`
- `docs/security/BATCH-4-TEST-RESULTS.md`
- `docs/security/BATCH-4-INDEPENDENT-FINAL-REVIEW.md`
- `docs/security/BATCH-4-FINAL-RELEASE-READINESS.md`
