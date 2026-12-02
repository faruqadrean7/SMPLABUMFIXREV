# CONSOLIDATED SECURITY BATCH STATUS REPORT (BATCH 1–3)

**Tanggal Laporan:** 2026-11-30  
**Repository:** `faruqadrean7/SMPLABUMFIXREV`  
**Branch Aktif:** `develop` (`origin/develop` sinkron: `0` ahead, `0` behind)  
**HEAD Saat Ini:** `f30b9773850c317f440bd120a4e0599da51fd5e8` (`f30b977`)  
**Production URL:** `https://smplab.fadrean.web.id`  
**Mode Audit Laporan:** Strictly Read-Only (`0` perubahan source code, test, konfigurasi, Git history, maupun database production)

---

## Verdict Utama

**`ALL THREE BATCHES DEPLOYED — RESIDUAL WORK REMAINS`**

Ketiga gelombang penguatan keamanan backend/frontend prioritas (**Batch 1 `c31a2d8`**, **Batch 2 `289da4f`**, dan **Batch 3 `f30b977`**) telah selesai diimplementasikan, diaudit secara independen, di-push ke `origin/develop`, lulus GitHub Actions **CI** (`46292497306`) & **Deploy** (`46292497325`), mengaktifkan release `/var/www/sistlabum/releases/20261129181206-f30b977`, menerapkan migrasi `2026_11_29_000058_add_signature_token_to_guests_table` (`batch: 8`), dan terverifikasi live pada `https://smplab.fadrean.web.id` (`HTTP 200`, `database: ok`, `redis: ok`, serta 5 layanan + 3 timer `systemd --user` aktif penuh).

Status **`RESIDUAL WORK REMAINS`** diberikan karena secara faktual masih terdapat pekerjaan non-blocking yang belum ditutup:
1. **Residual findings Batch 3 (`F-04` – `F-07`, severity `LOW`)** serta minor Batch 2 (`L1` – `L2`, severity `LOW`) masih terbuka sesuai pembatasan scope remediasi.
2. **GitHub Environment `production`** masih memiliki `protection_rules: []` (belum ada **Required Reviewers**), sehingga push ke `develop`/`main` tetap otomatis men-deploy ke production tanpa jeda persetujuan manual.
3. **Utang uji & lint pra-ada (di luar perubahan Batch 1–3)**: `4` file / `5` test Vitest gagal akibat perubahan upstream `0036397` / `78249ac`, `2` kegagalan pra-ada pada `ApiRouteAuthorizationAuditTest`, `1` kegagalan pra-ada pada `MeStudentGuardianStaffPortalApiTest::test_be_fe_portal_student_counseling_request_flow`, `26` file PHP di luar Batch 2+3 gagal Laravel Pint, dan full backend PHPUnit suite pada `deploy.yml` masih berstatus `continue-on-error: true`.
4. **Kebersihan working tree dokumentasi**: terdapat `1` dokumen modified (`docs/security/BATCH-2-FINAL-RELEASE-GATE.md`) dan `6` dokumen untracked di `docs/security/` (termasuk laporan konsolidasi ini) di host lokal.

---

## 1. Inventarisasi Dokumen Keamanan (`Found` vs `Not Found`)

### Dokumen Ditemukan di `docs/security/` (17 File Eksisting Sebelum Laporan Ini)
1. [BATCH-2-AUTHORIZATION-AUDIT.md](file:///home/j1nkisaragi/projects/SMPLABUMFIXREV/docs/security/BATCH-2-AUTHORIZATION-AUDIT.md) — Audit awal Batch 2 (`B2-01` s/d `B2-09`).
2. [BATCH-2-IMPLEMENTATION-PLAN.md](file:///home/j1nkisaragi/projects/SMPLABUMFIXREV/docs/security/BATCH-2-IMPLEMENTATION-PLAN.md) — Rencana 5 fase Batch 2 (`2A`–`2E`).
3. [BATCH-2-REMEDIATION-REPORT.md](file:///home/j1nkisaragi/projects/SMPLABUMFIXREV/docs/security/BATCH-2-REMEDIATION-REPORT.md) — Laporan implementasi awal Batch 2 di atas `c31a2d8`.
4. [BATCH-2-FINAL-CODE-REVIEW.md](file:///home/j1nkisaragi/projects/SMPLABUMFIXREV/docs/security/BATCH-2-FINAL-CODE-REVIEW.md) — Review kode Batch 2 (menemukan `M1`, `M2`, `L1`, `L2`, gap uji multi-sekolah & konkurensi PG).
5. [BATCH-2-FINAL-RELEASE-READINESS.md](file:///home/j1nkisaragi/projects/SMPLABUMFIXREV/docs/security/BATCH-2-FINAL-RELEASE-READINESS.md) — Penilaian kesiapan rilis Batch 2 sebelum rebase.
6. [BATCH-2-PUSH-IMPACT-ASSESSMENT.md](file:///home/j1nkisaragi/projects/SMPLABUMFIXREV/docs/security/BATCH-2-PUSH-IMPACT-ASSESSMENT.md) — Penilaian dampak push ke `develop` (mencatat release Batch 1 `20261129072802-c31a2d8`). *(untracked)*
7. [BATCH-2-POST-REBASE-VALIDATION.md](file:///home/j1nkisaragi/projects/SMPLABUMFIXREV/docs/security/BATCH-2-POST-REBASE-VALIDATION.md) — Validasi pasca-rebase `dd7fbe4` → `289da4f` di atas `78249ac`. *(untracked)*
8. [BATCH-2-UPSTREAM-VITEST-BASELINE-VERIFICATION.md](file:///home/j1nkisaragi/projects/SMPLABUMFIXREV/docs/security/BATCH-2-UPSTREAM-VITEST-BASELINE-VERIFICATION.md) — Pembuktian 4 file / 5 test Vitest gagal berasal dari `78249ac`. *(untracked)*
9. [BATCH-2-FINAL-RELEASE-GATE.md](file:///home/j1nkisaragi/projects/SMPLABUMFIXREV/docs/security/BATCH-2-FINAL-RELEASE-GATE.md) — Gate rilis final Batch 2 pasca-rebase `289da4f`. *(modified lokal `M`)*
10. [BATCH-3-IMPLEMENTATION-PLAN.md](file:///home/j1nkisaragi/projects/SMPLABUMFIXREV/docs/security/BATCH-3-IMPLEMENTATION-PLAN.md) — Rencana 3 fase Batch 3 (`3A`, `3B`, `3C`).
11. [BATCH-3-REMEDIATION-REPORT.md](file:///home/j1nkisaragi/projects/SMPLABUMFIXREV/docs/security/BATCH-3-REMEDIATION-REPORT.md) — Laporan implementasi awal Batch 3.
12. [BATCH-3-FINAL-RELEASE-READINESS.md](file:///home/j1nkisaragi/projects/SMPLABUMFIXREV/docs/security/BATCH-3-FINAL-RELEASE-READINESS.md) — Penilaian kesiapan lokal Batch 3 sebelum review independen.
13. [BATCH-3-INDEPENDENT-FINAL-REVIEW.md](file:///home/j1nkisaragi/projects/SMPLABUMFIXREV/docs/security/BATCH-3-INDEPENDENT-FINAL-REVIEW.md) — Review independen #1 (`READY AFTER REQUIRED FIXES`: menemukan `F-01`–`F-03` + `F-04`–`F-07`).
14. [BATCH-3-REMEDIATION-F01-F03-REPORT.md](file:///home/j1nkisaragi/projects/SMPLABUMFIXREV/docs/security/BATCH-3-REMEDIATION-F01-F03-REPORT.md) — Laporan perbaikan `F-01`, `F-02`, `F-03` dan bukti PG concurrency.
15. [BATCH-3-INDEPENDENT-FINAL-REVIEW-2.md](file:///home/j1nkisaragi/projects/SMPLABUMFIXREV/docs/security/BATCH-3-INDEPENDENT-FINAL-REVIEW-2.md) — Review independen #2 (`READY TO STAGE AND COMMIT`).
16. [COMBINED-BATCH-2-3-PRE-PUSH-RELEASE-GATE.md](file:///home/j1nkisaragi/projects/SMPLABUMFIXREV/docs/security/COMBINED-BATCH-2-3-PRE-PUSH-RELEASE-GATE.md) — Pre-push gate gabungan `289da4f` + `f30b977` termasuk audit DB `sistlabum_db`. *(untracked)*
17. [BATCH-2-3-PUSH-AND-PRODUCTION-DEPLOYMENT-REPORT.md](file:///home/j1nkisaragi/projects/SMPLABUMFIXREV/docs/security/BATCH-2-3-PUSH-AND-PRODUCTION-DEPLOYMENT-REPORT.md) — Laporan eksekusi `git push origin develop`, Actions CI/Deploy, migrasi `000058`, dan verifikasi live production. *(untracked)*

### Dokumen Konteks Audit Sebelumnya (`docs/audit/`)
- [CONFIRMED_FINDINGS.md](file:///home/j1nkisaragi/projects/SMPLABUMFIXREV/docs/audit/CONFIRMED_FINDINGS.md) — Baseline `75` temuan audit menyeluruh (`30 P0` + `45 P1`) pada commit `be6a875`.
- [SECURITY_FIX_PLAN.md](file:///home/j1nkisaragi/projects/SMPLABUMFIXREV/docs/audit/SECURITY_FIX_PLAN.md) — Matriks riwayat gelombang terdahulu (`Tier 0` → `Tier 2A` → `Batch 2B-S/2B-1/2B-2/2B-3`) sebelum Batch 1–3.

### Dokumen yang Dicari Namun TIDAK Ditemukan (`NOT FOUND`)
- **`docs/security/BATCH-1-*.md`:** Tidak ada dokumen laporan terpisah untuk Batch 1 di `docs/security/`. Bukti Batch 1 berasal langsung dari commit [`c31a2d8`](file:///home/j1nkisaragi/projects/SMPLABUMFIXREV) di Git history, catatan release `20261129072802-c31a2d8` di `BATCH-2-PUSH-IMPACT-ASSESSMENT.md`, serta `COMBINED-BATCH-2-3-PRE-PUSH-RELEASE-GATE.md`.
- **`docs/security/BATCH-2-INDEPENDENT-FINAL-REVIEW.md`:** Tidak ada file dengan nama persis tersebut; dokumen review independen Batch 2 tersimpan dengan nama [`BATCH-2-FINAL-CODE-REVIEW.md`](file:///home/j1nkisaragi/projects/SMPLABUMFIXREV/docs/security/BATCH-2-FINAL-CODE-REVIEW.md) (dan dilengkapi [`BATCH-2-FINAL-RELEASE-READINESS.md`](file:///home/j1nkisaragi/projects/SMPLABUMFIXREV/docs/security/BATCH-2-FINAL-RELEASE-READINESS.md) serta [`BATCH-2-FINAL-RELEASE-GATE.md`](file:///home/j1nkisaragi/projects/SMPLABUMFIXREV/docs/security/BATCH-2-FINAL-RELEASE-GATE.md)).

---

## 2. Riwayat & Topologi Git (`develop`)

Rantai ancestry terverifikasi penuh (`c31a2d8` → `78249ac` → `289da4f` → `f30b977`):

```text
* f30b977 (HEAD -> develop, origin/develop, origin/HEAD) security(api): harden extracurricular and student program access  [Batch 3]
* 289da4f security(api): harden batch 2 authorization and tenant isolation                                                  [Batch 2, rebased]
*   78249ac Merge remote-tracking branch 'origin/develop' into develop                                                      [Upstream + Batch 1]
|\
| * c31a2d8 fix(security,timezone): selesaikan Batch 1 production critical fix                                              [Batch 1]
| * f00cec0 fix(test): perbaiki FE-ANTIFAKE-02 agar lulus penuh (1051/1051)
| ...
* | 0036397 feat(portal): implementasi dashboard dan rapor khusus 4 tipe siswa
```

| Commit SHA | Gelombang | Tanggal / Keterangan | Manifest Perubahan | Status Deployment |
|---|---|---|---|---|
| `c31a2d895767b48e31a5f3cb2aecd5282b645466` | **Batch 1** | Production critical fix (timezone & auth gateway/redirect FE) | `17 files changed, 558 insertions(+), 58 deletions(-)` | Deployed (awal di `20261129072802-c31a2d8`, kini tercakup di `20261129181206-f30b977`) |
| `78249acbeeaa0ca9e7188f9336d8a6562e19e804` | **Upstream Merge** | Integrasi `c31a2d8` + `0036397` (dashboard/rapor 4 tipe siswa) | Merge parent untuk Batch 2 | Pernah aktif di `20261129130908-78249ac` (`.previous`) |
| `289da4f324f4f1373bd9ede2584a0bf17d166fdb` | **Batch 2** | Rebase bersih dari `dd7fbe4` ke atas `78249ac` (`git range-diff` identik `=`) | `51 files changed, 5236 insertions(+), 415 deletions(-)` | Deployed via `f30b977` |
| `f30b9773850c317f440bd120a4e0599da51fd5e8` | **Batch 3** | Remediasi Ekskul, File/Download & Program Khusus (`F-01`–`F-03` selesai) | `17 files changed, 3308 insertions(+), 215 deletions(-)` | **Live Active (`20261129181206-f30b977`)** |

---

## 3. Ringkasan Detail Batch 1 (`c31a2d8`)

**Fokus:** Perbaikan kritikal produksi terkait timezone layanan & scheduler, fail-closed Admin Session Gateway, sanitasi Open Redirect, serta penghapusan link hardcoded konseling siswa.

### Perubahan Kode Terverifikasi (`17` file)
1. **Timezone Backend (`Asia/Jakarta`):**
   - [app.php](file:///home/j1nkisaragi/projects/SMPLABUMFIXREV/apps/api/config/app.php): konfigurasi `APP_TIMEZONE` (`Asia/Jakarta`) & [apps/api/.env.example](file:///home/j1nkisaragi/projects/SMPLABUMFIXREV/apps/api/.env.example).
   - [StaffAttendanceService.php](file:///home/j1nkisaragi/projects/SMPLABUMFIXREV/apps/api/app/Services/StaffAttendanceService.php): menggunakan timezone sekolah (`schoolTimezone` / `schoolNow`).
   - [console.php](file:///home/j1nkisaragi/projects/SMPLABUMFIXREV/apps/api/routes/console.php): seluruh scheduled command (`ppdb:close-wave`, `exam:auto-submit`, `attendance:daily-summary`, `academic:progress-report-reminder`, `partnership:mou-expiry-reminder`, `sarpras:ticket-sla-reminder`, `complaints:escalate-overdue`, `system:backup-verify`, `bk:evaluate-early-warnings`, `reminder:dispatch`, `finance:send-due-reminders`, `finance:reconcile`, `auth:prune-tokens`) eksplisit memakai `->timezone('Asia/Jakarta')`.
2. **Admin Session Gateway Fail-Closed (`apps/web`):**
   - [admin-session-cookie.ts](file:///home/j1nkisaragi/projects/SMPLABUMFIXREV/apps/web/src/lib/auth/admin-session-cookie.ts): menetapkan `MIN_PRODUCTION_GATEWAY_SECRET_LENGTH = 32`, menghapus fallback secret deterministik di non-prod (diganti secret ephemeral per proses), dan penanganan try/catch fail-closed.
   - [middleware.ts](file:///home/j1nkisaragi/projects/SMPLABUMFIXREV/apps/web/src/middleware.ts): fail-closed dengan HTTP `503 Service Unavailable` bila `ADMIN_GATEWAY_SECRET` tidak valid pada mode production.
   - [route.ts](file:///home/j1nkisaragi/projects/SMPLABUMFIXREV/apps/web/src/app/api/admin-session/route.ts): mengembalikan `500 CONFIGURATION_ERROR` bila secret gateway bermasalah + pembaruan [apps/web/.env.example](file:///home/j1nkisaragi/projects/SMPLABUMFIXREV/apps/web/.env.example).
3. **Open Redirect & Link Konseling Siswa:**
   - [safe-redirect.ts](file:///home/j1nkisaragi/projects/SMPLABUMFIXREV/apps/web/src/lib/auth/safe-redirect.ts): menambahkan `sanitizeInternalRedirect` dan diterapkan di [admin-login-form.tsx](file:///home/j1nkisaragi/projects/SMPLABUMFIXREV/apps/web/src/features/auth/admin-login-form.tsx) serta [login-form.tsx](file:///home/j1nkisaragi/projects/SMPLABUMFIXREV/apps/web/src/features/auth/login-form.tsx).
   - [page.tsx](file:///home/j1nkisaragi/projects/SMPLABUMFIXREV/apps/web/src/app/(portal)/portal/siswa/konseling/page.tsx): mengganti URL hardcoded `localhost:3000/aspirasi.html` menjadi rute internal `/lapor`.
4. **Test yang Ditambahkan/Diperbarui dalam `c31a2d8` (`5` file):**
   - [StaffAttendanceTimezoneTest.php](file:///home/j1nkisaragi/projects/SMPLABUMFIXREV/apps/api/tests/Feature/Academic/StaffAttendanceTimezoneTest.php) (`+154`)
   - [auth-security-tier1b.test.ts](file:///home/j1nkisaragi/projects/SMPLABUMFIXREV/apps/web/src/test/auth-security-tier1b.test.ts) (`+50`)
   - [fe-siswa-konseling-lapor.test.tsx](file:///home/j1nkisaragi/projects/SMPLABUMFIXREV/apps/web/src/test/fe-siswa-konseling-lapor.test.tsx) (`+34`)
   - [login-form.test.tsx](file:///home/j1nkisaragi/projects/SMPLABUMFIXREV/apps/web/src/test/login-form.test.tsx) (`+46`)
   - [safe-redirect.test.ts](file:///home/j1nkisaragi/projects/SMPLABUMFIXREV/apps/web/src/test/safe-redirect.test.ts) (`+57`)
- **Catatan Kejujuran Audit Batch 1:** Hasil run test lokal spesifik saat commit `c31a2d8` dibuat **tidak** terdokumentasi dalam file laporan Batch 1 terpisah (`UNVERIFIED` sebagai arsip berdiri sendiri), namun release production `20261129072802-c31a2d8` sempat aktif dan lulus gate CI/Deploy pada waktunya.

---

## 4. Ringkasan Detail Batch 2 (`289da4f`)

**Fokus:** Penutupan celah otorisasi, IDOR, isolasi multi-tenant, otorisasi file privat, keamanan tanda tangan tamu persisten, dan penguncian sesi/perangkat CBT berdasarkan audit `B2-01` s/d `B2-09` ([BATCH-2-AUTHORIZATION-AUDIT.md](file:///home/j1nkisaragi/projects/SMPLABUMFIXREV/docs/security/BATCH-2-AUTHORIZATION-AUDIT.md)).

### Implementasi 5 Fase (`2A`–`2E`) + Perbaikan Review (`M1`, `M2`)
- **Fase 2A — Journal & Teaching Material:** `AcademicJournalService` & `JournalController` memisahkan role admin akademik vs guru pemilik (`teacher_id`), mengisolasi `school_id`, membatasi kolom serialisasi `student` & menghapus PII user/nik/phone/birth_date, serta memetakan `403 FORBIDDEN`/`404` dengan tepat. `TeachingMaterialService` memblokir `guest`/non-civitas (`403`) dan memvalidasi kepemilikan + `school_id` pada `authorizeFileAttachmentOwnership`.
- **Fase 2B — File Storage Rule #8 & LMS:** `FileStorageService::canAccessAcademicOrProgramFile()` mengganti fallback role wildcard dengan pengecekan eksplisit per entitas (`LearningMaterial`, `Assignment`, `ProgramMaterial`, `ProgramTask`, `TeachingMaterial`, `Announcement`, `Trip`) berbasis `school_id` + keaktifan kelas (`ClassStudent::whereNull('left_at')`). `LmsService` menegakkan `authorizeFileAttachmentOwnership()`, `authorizeTeacherClassAccess()`, dan filter role/kelas aktif siswa & anak wali.
- **Fase 2C — Question Bank & Grading Links:** `QuestionBankService` membatasi akses baca bank/soal non-admin ke `owner_id === user->id` atau mapel `TeachingAssignment` pada sekolah yang sama, serta mengunci `createQuestion`/`updateQuestion` ke `owner_id` bank (`$requireWriteOwnership = true`). `AssignmentController::withoutGradeComponent()` mengunci akses khusus guru pemilik / admin sekolah sama (`403` untuk siswa/wali/tamu).
- **Fase 2D — Guest Signature Token Persisten & Migrasi `000058`:** Migrasi aditif [2026_11_29_000058_add_signature_token_to_guests_table.php](file:///home/j1nkisaragi/projects/SMPLABUMFIXREV/apps/api/database/migrations/2026_11_29_000058_add_signature_token_to_guests_table.php) menambah kolom nullable `signature_token_hash` (`varchar(64)`, tersembunyi via `$hidden` di `Guest.php`) dan `signature_token_expires_at` (`timestamp`), guarded `Schema::hasColumn()`. `GuestService::attachSignature()` dijalankan dalam `DB::transaction()` + `Guest::lockForUpdate()`, memverifikasi SHA-256 via `hash_equals()` secara fail-closed (tak lolos walau cache server di-flush/expired), dan menghanguskan token secara atomik.
- **Fase 2E — CBT Device Fingerprint & `X-Exam-Session-Token`:** `ExamSessionService::verifySessionDeviceLock()` mewajibkan `session_lock_token` non-empty dan header `X-Exam-Session-Token` valid via `hash_equals()` untuk seluruh endpoint sesi siswa (`/session-questions`, `/save-answer`, `/finish-session`, `/log-violation`, `/heartbeat`) serta resume `start-session`; menutup jendela `null` pasca `unlock`/`reset`, spoofing `X-Device-Fingerprint`, dan pencatatan `device_fingerprint` diam-diam di heartbeat. Di frontend, [ujian/[id]/page.tsx](file:///home/j1nkisaragi/projects/SMPLABUMFIXREV/apps/web/src/app/(portal)/portal/siswa/ujian/[id]/page.tsx) menangani `403` untuk menampilkan layar terkunci atau meminta token ruang baru.
- **Penutupan Temuan Code Review (`M1` & `M2`) Sebelum Commit:**
  - **`M1` (Medium — Ditutup):** [TeacherExamController.php](file:///home/j1nkisaragi/projects/SMPLABUMFIXREV/apps/api/app/Http/Controllers/Api/V1/Teacher/TeacherExamController.php) diperketat dan diverifikasi melalui [TeacherExamAuthorizationHardeningTest.php](file:///home/j1nkisaragi/projects/SMPLABUMFIXREV/apps/api/tests/Feature/Teacher/TeacherExamAuthorizationHardeningTest.php) (`482` baris baru dalam `289da4f`).
  - **`M2` (Medium — Ditutup):** Isolasi multi-sekolah konsisten untuk admin non-`super_admin` dan rule terkait diuji langsung via [Batch2MultiSchoolIsolationTest.php](file:///home/j1nkisaragi/projects/SMPLABUMFIXREV/apps/api/tests/Feature/Security/Batch2MultiSchoolIsolationTest.php) (`726` baris baru dalam `289da4f`), ditambah uji konkurensi PostgreSQL multi-proses di [Tier2PostgreSqlConcurrencyTest.php](file:///home/j1nkisaragi/projects/SMPLABUMFIXREV/apps/api/tests/Concurrency/Tier2PostgreSqlConcurrencyTest.php).
  - **Sisa Non-Blocking Batch 2 (`L1` & `L2`, `LOW`):** `L1` (`LmsService::authorizeTeacherClassAccess` tidak mengecek `subject_id` spesifik untuk guru mapel non-walas pada kelas yang sudah diajarnya) dan `L2` (`TeacherLmsController::resolveFileDownloadUrl` belum mendelegasikan langsung ke `FileStorageService::getFileUrl()`, walau caller saat ini sudah tervalidasi milik guru bersangkutan).
- **Rebase Tanpa Konflik (`dd7fbe4` → `289da4f`):** Ketika `origin/develop` bergerak ke `78249ac` (menggabungkan `c31a2d8` & `0036397`), `dd7fbe4` di-rebase secara terkontrol menjadi `289da4f` tanpa konflik dengan `git range-diff` identik (`=`).

---

## 5. Ringkasan Detail Batch 3 (`f30b977`)

**Fokus:** Hardening akses ekstrakurikuler, pengamanan penautan berkas (`authorizeFileAttachment`) & unduhan publik/internal, serta integritas data + row locking transaksi `StudentProgramProfile` pada Program Khusus — **tanpa** migrasi DB baru, **tanpa** perubahan route, dan **tanpa** perubahan frontend (`apps/web`).

### Implementasi Inti (`3A`, `3B`, `3C`)
- **Phase 3A (`ExtracurricularService` & `ExtracurricularController`):** Mengamankan `getJournal`, `listJournals`, `getDocument`, `listDocuments`, dan CRUD/registrasi anggota ekstrakurikuler via `authorizeReadEkskul()`, `assertEkskulAccessConsistency()`, dan `assertCoachMatchesSchool()`; meneruskan `$request->user()` dan memetakan `HttpException` lewat `resolveHttpErrorCode()`.
- **Phase 3B (`FileStorageService`, `DownloadService`, `DownloadController`):** Menambahkan helper terpusat `FileStorageService::authorizeFileAttachment()` & `isSensitiveDomainFile()` (menolak berkas hilang, lintas sekolah, non-`super_admin` tanpa `owner_id === user->id`, berkas sensitif seperti `complaint`, slip gaji, dokumen PPDB, bukti bayar, pengumpulan tugas, tiket, rapor); mencegah berkas privat ditautkan ke `Download` `publik` (`422`); mengecualikan berkas privat di `/public/downloads*`; menambahkan Rules `9b` (`ActivityDocument`) & `9c` (`Download` `internal`) di `authorizeFileAccess()`; serta menutup spoofing `$data['school_id']` di `DownloadService`.
- **Phase 3C (`ProgramKhususService` & `MeStudentController`):** Mengganti kepercayaan terhadap input `$data['program_type']` dengan `resolveAndValidateStudentProgramForReport()` berbasis `resolveEffectiveProgram($student)`, menolak siswa nonaktif / konflik kelas / `reguler` / `icp` / profil lama berbeda program (`422`), dan menyelaraskan `assertRecordSchoolAccess()` & `ensureUserCanManageProgram()` fail-closed untuk akun non-`super_admin` tanpa `school_id`.

### Siklus Review Independen & Remediasi `F-01` – `F-03`
1. **Independent Final Review #1 ([BATCH-3-INDEPENDENT-FINAL-REVIEW.md](file:///home/j1nkisaragi/projects/SMPLABUMFIXREV/docs/security/BATCH-3-INDEPENDENT-FINAL-REVIEW.md)) — Verdict `2. READY AFTER REQUIRED FIXES`:**
   - Menemukan **F-01 (`HIGH`)**: `ExtracurricularService::getExtracurricular()` (`GET /api/v1/extracurriculars/{id}`) masih eager-load `['coach', 'members.student', 'journals', 'documents.file']` untuk siapa pun dalam sekolah yang sama.
   - Menemukan **F-02 (`MEDIUM`)**: `ExtracurricularService::listMembers()` (`GET /api/v1/extracurricular-members`) tidak memvalidasi keanggotaan/pembina ketika `?extracurricular_id=` dikirim dan melewati guard ketika `?student_id=` dikirim tanpa `extracurricular_id`.
   - Menemukan **F-03 (`MEDIUM`)**: `ProgramKhususService::upsertStudentProgramReport()` hanya mengunci `StudentProgramProfile` setelah transaksi dimulai sehingga tidak mengunci baris apa pun saat profil belum ada (`null`), berisiko *unique constraint violation* `500`, serta membaca status siswa di luar transaksi.
   - Menemukan 4 item rendah non-blocking **`F-04` – `F-07` (`LOW`)**.
2. **Remediasi `F-01`, `F-02`, `F-03` ([BATCH-3-REMEDIATION-F01-F03-REPORT.md](file:///home/j1nkisaragi/projects/SMPLABUMFIXREV/docs/security/BATCH-3-REMEDIATION-F01-F03-REPORT.md)):**
   - **F-01 Fixed:** `getExtracurricular()` fail-closed per role (hanya manager/pembina melihat penuh; siswa anggota `aktif` dan wali anak `aktif` hanya melihat keanggotaan + attendance siswa/anaknya dengan `journals[].notes = null`; non-anggota, `keluar`, guru non-pembina, dan lintas sekolah → `403`), disertai `sanitizeJournalForStudentIds()` pada `listJournals()` dan `getJournal()`.
   - **F-02 Fixed:** `listMembers()` mengunci `?student_id` dan `?extracurricular_id` untuk `student`, `guardian`, dan `teacher` (hanya ekskul binaan) serta menyembunyikan `final_grade` via `makeHidden(['final_grade'])` untuk non-manager/non-owner.
   - **F-03 Fixed:** Seluruh 5 writer `StudentProgramProfile` (`upsertStudentProgramReport()`, `upsertTahfidzProfile()`, `syncStudentTahfidzProfileMeta()`, `MeStudentController::submitDailyMood()`, `submitMutabaah()`) kini menjalankan `DB::transaction()` → `Student::lockForUpdate()` → validasi pasca-lock → `StudentProgramProfile::lockForUpdate()`. Terbukti aman pada uji barrier multi-proses PostgreSQL nyata (`2` dan `3` `pg_backend_pid()` berbeda di Fase A & B).
3. **Independent Final Review #2 ([BATCH-3-INDEPENDENT-FINAL-REVIEW-2.md](file:///home/j1nkisaragi/projects/SMPLABUMFIXREV/docs/security/BATCH-3-INDEPENDENT-FINAL-REVIEW-2.md)) — Verdict `1. READY TO STAGE AND COMMIT`:**
   - Memverifikasi langsung seluruh perbaikan `F-01`–`F-03`, membuktikan secara terisolasi terhadap baseline `289da4f` bahwa kegagalan `MeStudentGuardianStaffPortalApiTest` (`1/12`) dan `ApiRouteAuthorizationAuditTest` (`2/3`) adalah **`PRE-EXISTING (PROVEN)`**, dan mempertahankan `F-04`–`F-07` sebagai residual findings sesuai instruksi operator.

---

## 6. Matriks Pengujian & Bukti Terikat ke Commit SHA

> **Prinsip Pelaporan:** Seluruh angka uji dipisahkan ketat berdasarkan commit tempat pengujian dijalankan dan dibedakan antara **`PASS`**, **`FAIL`**, **`PRE-EXISTING (PROVEN)`**, **`NOT RUN`**, dan **`UNVERIFIED`**.

| Commit SHA / Target | Lingkup / Suite | Hasil & Angka Terukur | Klasifikasi | Sumber Laporan |
|---|---|---|---|---|
| `c31a2d8` (Batch 1 + pre-commit Batch 2 awal) | Laporan terpisah khusus Batch 1 saat rilis `c31a2d8` tidak ditemukan di `docs/security/`; pre-commit review Batch 2 awal di atas `c31a2d8` mencatat targeted PHPUnit `326/326`, targeted Vitest `35/35`, `tsc`, `eslint` | Batch 1 sendiri ter-deploy ke prod `20261129072802-c31a2d8`; bukti lokal per-run khusus Batch 1 tidak diarsipkan terpisah | `UNVERIFIED` *(arsip khusus Batch 1)* / `PASS` *(di `BATCH-2-FINAL-CODE-REVIEW.md`)* | `BATCH-2-FINAL-CODE-REVIEW.md`, `BATCH-2-PUSH-IMPACT-ASSESSMENT.md` |
| `78249ac` (Upstream isolated baseline) | Vitest full suite (`apps/web`) di worktree terisolasi `78249ac` | `118/122` files passed, `1,055/1,060` tests passed; **`4` files / `5` tests gagal** (`fe-antifake-02.test.tsx`, `fe-student-multiprogram-dashboard.test.tsx`, `fe-siswa-ui-01-academic-pages.test.tsx`, `tier33-erapor-ui.test.tsx`) akibat perubahan UI/hook `0036397` / `78249ac` | **`PRE-EXISTING (PROVEN)`** | `BATCH-2-UPSTREAM-VITEST-BASELINE-VERIFICATION.md` |
| `289da4f` (Batch 2 post-rebase) | Targeted Batch 2 Auth & Portal (15 file PG `5433`), PG Concurrency (`--testsuite=Concurrency`), CBT Execution/Import (11 file), Integration/Simulation (6 file), Pint (44 file PHP Batch 2), `tsc`, `eslint`, `next build` (`129/129`) | PHPUnit total di 4 suite fokus: `150/150` + `11/11` + `86/86` + `28/28` (**`275/275` PASS**; termasuk `Batch2MultiSchoolIsolationTest` `6/6` terisolasi yang juga bagian dari 15 file), Pint 44 file `PASS`, `tsc` `0` err, `eslint` `0` err, `next build` `129/129` | **`PASS`** | `BATCH-2-POST-REBASE-VALIDATION.md`, `BATCH-2-FINAL-RELEASE-GATE.md` |
| `289da4f` (Batch 2 post-rebase) | Laravel Pint full repo (`app/`, `tests/`, `database/`) & Vitest full suite (`apps/web`) | Pint full: `26` file di luar Batch 2 gagal style; Vitest: `118/122` files (`1,055/1,060`), `4` files / `5` tests identik dengan baseline `78249ac` | **`PRE-EXISTING (PROVEN)`** *(Vitest)* / **`FAIL` (pre-existing non-Batch 2)** *(Pint full)* | `BATCH-2-POST-REBASE-VALIDATION.md`, `BATCH-2-FINAL-RELEASE-GATE.md` |
| `289da4f` (Isolated baseline for Batch 3 review) | `ApiRouteAuthorizationAuditTest` & `MeStudentGuardianStaffPortalApiTest` pada worktree terisolasi `289da4f` | `ApiRouteAuthorizationAuditTest`: `1/3` (`2` fail); `MeStudentGuardianStaffPortalApiTest`: `11/12` (`1` fail `test_be_fe_portal_student_counseling_request_flow` `L431`) | **`PRE-EXISTING (PROVEN)`** | `BATCH-3-INDEPENDENT-FINAL-REVIEW.md`, `BATCH-3-INDEPENDENT-FINAL-REVIEW-2.md` |
| `f30b977` (Combined Batch 2 + Batch 3 final) | Batch 3 & Regression Suite (`17` file PG `5433`) + Deploy-Gate & Batch 2 CBT/Journal/TeachingMaterial/Integration (`11` targets PG `5433`) + PG Concurrency (`--testsuite=Concurrency`) | `147/147` (`858` assertions) + `102/102` (`1,744` assertions) + `12/12` (`156` assertions) (**`261/261` tests teruji penuh PASS** setelah commit final `f30b977`) | **`PASS`** | `COMBINED-BATCH-2-3-PRE-PUSH-RELEASE-GATE.md`, `BATCH-3-INDEPENDENT-FINAL-REVIEW-2.md` |
| `f30b977` (Combined Batch 2 + Batch 3 final) | Laravel Pint (`52` file PHP Batch 2+3), `npm run typecheck`, `npm run lint`, `npm run build` | Pint 52 file `PASS` (`0` issues), `tsc` `0` err, `eslint` `0` err, `next build` `129/129` | **`PASS`** | `COMBINED-BATCH-2-3-PRE-PUSH-RELEASE-GATE.md` |
| `f30b977` (Combined Batch 2 + Batch 3 final) | Vitest (`apps/web`), `MeStudentGuardianStaffPortalApiTest`, `ApiRouteAuthorizationAuditTest` | Vitest `1,055/1,060` (`4` files / `5` tests gagal identik `78249ac`); `MeStudentGuardianStaffPortalApiTest` `11/12` (`1` gagal identik `289da4f`); `ApiRouteAuthorizationAuditTest` `1/3` (`2` gagal identik `289da4f`) | **`PRE-EXISTING (PROVEN)`** | `COMBINED-BATCH-2-3-PRE-PUSH-RELEASE-GATE.md` |
| `f30b977` (Combined Batch 2 + Batch 3 final) | Full Backend PHPUnit Suite menyeluruh (di luar subset wajib di atas) & Pint full repo (`26` file lama) | Full suite bersifat informasional (`continue-on-error: true` di `deploy.yml:112`); di pre-push gate lokal full suite tidak dijalankan ulang menyeluruh | **`NOT RUN`** *(full local suite)* / **`FAIL` (pre-existing non-Batch 2+3)** *(Pint 26 file)* | `COMBINED-BATCH-2-3-PRE-PUSH-RELEASE-GATE.md` |

### Rincian Kegagalan Pre-Existing yang Sudah Terbukti
1. **Frontend Vitest (`4` files / `5` tests pada `78249ac` & `f30b977`):**
   - `src/test/fe-antifake-02.test.tsx` (`1` test): ekspektasi teks lama `"Belum Ada Data Kesiapan Checkpoint"` vs teks baru `"Belum Ada Data Mapel Khusus & Kesiapan Checkpoint"` (`0036397` / `78249ac`).
   - `src/test/fe-student-multiprogram-dashboard.test.tsx` (`1` test): mismatch teks ICP widget yang sama.
   - `src/test/fe-siswa-ui-01-academic-pages.test.tsx` (`2` tests) & `src/test/tier33-erapor-ui.test.tsx` (`1` test): melempar `Error: useAuth harus digunakan di dalam AuthProvider` karena `nilai/page.tsx` di `0036397` / `78249ac` memanggil `useStudentDashboard()` (`useAuth()`) tanpa mock provider di test lama.
2. **Backend `ApiRouteAuthorizationAuditTest` (`2/3` fail pada `289da4f` & `f30b977`):**
   - Route `auth/activate-guardian` & `public/complaints/attachments/*` belum terdaftar di whitelist audit route (`d840638`, `e1ccd40`).
   - Route `POST api/v1/auth/2fa/{setup,verify,challenge}` (`TwoFactorAuthController@disabled`) tanpa middleware `throttle:` (`ff462cc`).
3. **Backend `MeStudentGuardianStaffPortalApiTest` (`1/12` fail pada `289da4f` & `f30b977`):**
   - `test_be_fe_portal_student_counseling_request_flow` (`line 431`) menguji `assertDatabaseHas` plaintext `topic`, padahal commit pra-Batch-2 `9d9dcd3` mengenkripsi kolom `topic` via `SafeEncryptedCast`.
4. **Laravel Pint Full Repo:** `26` file PHP lama di luar 52 file cakupan Batch 2+3 memiliki temuan style pra-ada.

---

## 7. Verifikasi Push, CI/CD, Migrasi `000058` & Kesehatan Production Live

### A. Readiness DB Production & Integritas Skrip Deploy (`COMBINED-BATCH-2-3-PRE-PUSH-RELEASE-GATE.md`)
- **Audit DB Production Read-Only (`sistlabum_db`):** `schools_count = 1`; `0` akun `active` non-`super_admin` dengan `school_id IS NULL`; `0` mismatch tenant pada `students`, `teachers`, `guardians`, `student_guardians`, `extracurriculars`, `downloads`, `activity_documents`, maupun konflik `program_type`.
- **Integritas Skrip Host vs Repo (SHA-256 identik):** `release.sh`, `rollback.sh`, `common.sh`, `pre-activate.sh`, dan `post-activate.sh` terverifikasi identik byte-per-byte; `pre-activate.sh` mengeksekusi `php artisan migrate --force` sebelum `swap_current` atomik, diikuti `post-activate.sh` restart `sistlabum-web.service` + reload `sistlabum-fpm.service` + health check.

### B. Eksekusi Push & GitHub Actions (`BATCH-2-3-PUSH-AND-PRODUCTION-DEPLOYMENT-REPORT.md`)
- **Git Push Normal:** `78249ac..f30b977 develop -> develop` berhasil tanpa `--force`, mem-publish `289da4f` (Batch 2) dan `f30b977` (Batch 3).
- **GitHub Actions CI (`ci.yml`):** Run ID `46292497306` (`f30b977`) -> **`completed / success`** (`1m 19s`: Backend PG & Concurrency `1m 1s` `success`, Frontend Typecheck/Lint/Build `1m 15s` `success`).
- **GitHub Actions Deploy (`deploy.yml`):** Run ID `46292497325` (`f30b977`) -> **`completed / success`** (`15m 41s`: `Test` `14m 1s` `success`, `Deploy` `1m 32s` `success`, `Rollback bila gagal` `skipped`).
- **Migrasi Database Production:** `2026_11_29_000058_add_signature_token_to_guests_table` tercatat terpasang di tabel `migrations` (`id: 74`, **`batch: 8`**).

### C. Verifikasi Live Production Terbaru (Dieksekusi Langsung pada Sesi Audit `2026-11-30T01:19:21+07:00`)
- **Homepage HTTPS:** `GET https://smplab.fadrean.web.id/` → **`HTTP 200`** (`PASS`).
- **API Health HTTPS:** `GET https://smplab.fadrean.web.id/api/v1/health` → **`HTTP 200`** (`PASS`):
  ```json
  {"status":"ok","timestamp":"2026-11-30T01:19:21+07:00","services":{"database":"ok","redis":"ok"},"version":"1.1.0"}
  ```
- **Symlink Release Aktif:**
  - `/var/www/sistlabum/current` → `/var/www/sistlabum/releases/20261129181206-f30b977` (`PASS`).
  - `/var/www/sistlabum/.previous` → `/var/www/sistlabum/releases/20261129130908-78249ac` (`PASS`).
- **Status Layanan & Timers (`systemctl --user`):**
  - 5 layanan utama **`loaded / active (running)`**: `sistlabum-caddy.service`, `sistlabum-fpm.service`, `sistlabum-web.service`, `sistlabum-pg.service`, `sistlabum-queue.service`.
  - 3 timer **`loaded / active (waiting)`**: `sistlabum-backup.timer`, `sistlabum-scheduler.timer`, `sistlabum-watchdog.timer`.
  - *(Catatan lingkungan: `docker compose ps` mendapat `permission denied` pada `/var/run/docker.sock`; stack production host memang berjalan via `systemd --user` sesuai `deploy/OPERATIONS.md`).*

---

## 8. Pekerjaan yang Masih Tertunda (Residual & Backlog Terukur)

| Kategori | Item Tertunda | Prioritas / Severity | Keterangan / Sumber |
|---|---|---|---|
| **CI/CD Governance** | GitHub Environment `production` (`id: 27884126712`) masih memiliki `protection_rules: []` | **Operasional Tinggi** | Perlu konfigurasi **Required Reviewers** di GitHub UI bila deployment production tidak diinginkan berjalan otomatis saat push `develop`. |
| **Batch 3 Residual** | `F-04` (null-relation guard `removeMember`/`deleteDocument`), `F-05` (`school_id` pada `Store/UpdateExtracurricularRequest`), `F-06` (`authorizeFileAttachment` lock + marker `Student`/`leave-attachments`), `F-07` (`listTahfidz*` `whereNull('school_id')`) | **LOW** | Sengaja ditahan di luar scope remediasi `F-01`–`F-03` (`BATCH-3-INDEPENDENT-FINAL-REVIEW.md`, `BATCH-3-INDEPENDENT-FINAL-REVIEW-2.md`). |
| **Batch 2 Residual** | `L1` (`LmsService::authorizeTeacherClassAccess` cek `subject_id` non-walas) & `L2` (`TeacherLmsController::resolveFileDownloadUrl` delegasi ke `FileStorageService::getFileUrl()`) | **LOW** | Dicatat di `BATCH-2-FINAL-CODE-REVIEW.md`. |
| **Pre-Existing Tests & Lint** | `4` file / `5` test Vitest (`78249ac`), `2` route audit `ApiRouteAuthorizationAuditTest`, `1` test plaintext `MeStudentGuardianStaffPortalApiTest`, `26` file Pint lama, & full PHPUnit gate | **Debt Teknis / QA** | Seluruhnya terbukti pra-ada sebelum Batch 2/3 (`BATCH-2-UPSTREAM-VITEST-BASELINE-VERIFICATION.md`, `BATCH-3-INDEPENDENT-FINAL-REVIEW-2.md`). |
| **Working Tree Docs** | Commit / arsipkan `BATCH-2-FINAL-RELEASE-GATE.md` (`M`) + 6 file laporan untracked di `docs/security/` (termasuk laporan ini) | **Kebersihan Repo** | Status working tree tidak memengaruhi release production `f30b977`, namun perlu dirapikan lewat keputusan operator. |
| **Roadmap Backlog Lain** | Item fungsional/performa/infra di luar Batch 1–3 dari [CONFIRMED_FINDINGS.md](file:///home/j1nkisaragi/projects/SMPLABUMFIXREV/docs/audit/CONFIRMED_FINDINGS.md) & [SECURITY_FIX_PLAN.md](file:///home/j1nkisaragi/projects/SMPLABUMFIXREV/docs/audit/SECURITY_FIX_PLAN.md) (`Batch 2B-4` s/d `2B-7` / domain UX & performa seperti mobile Kotlin, queue refactor lanjutan, dsb.) | **Roadmap Lanjutan** | Audit mendalam item mana di luar Batch 1–3 yang sudah tertutup oleh commit-commit historis (`tier3-1`..`tier3-3`, `tahfidz`) vs masih tersisa berada di luar cakupan audit Batch 1–3 ini. |
