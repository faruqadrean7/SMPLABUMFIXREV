# SISTLABUM BATCH 3 — SECURITY REMEDIATION REPORT

**Tanggal:** 2026-11-30  
**Repository:** `faruqadrean7/SMPLABUMFIXREV`  
**Branch:** `develop`  
**Base HEAD (Batch 2, tidak diubah):** `289da4f324f4f1373bd9ede2584a0bf17d166fdb` (`289da4f`)  
**Remote (`origin/develop`):** `78249acbeeaa0ca9e7188f9336d8a6562e19e804` (`78249ac`)  

---

## 1. Ringkasan Eksekutif

Batch 3 menyelesaikan penguatan keamanan (*Security Hardening & Data Integrity*) di atas fondasi Batch 2 (`289da4f`) tanpa migrasi DB tambahan, tanpa perubahan histori Git Batch 2, dan tanpa perubahan kontrak API valid untuk klien Web/Mobile:

- **Phase 3A (`ExtracurricularService` & `ExtracurricularController`):** Menutup IDOR baca jurnal (`GET /api/v1/extracurricular-journals/{id}` & `GET /api/v1/extracurricular-journals`) serta dokumen kegiatan (`activity-documents`), menegakkan validasi keanggotaan aktif siswa (`status = 'aktif'`), penugasan pembina (`coach->user_id`), isolasi `school_id`, serta fail-closed terhadap inkonsistensi `school_id` parent-child.
- **Phase 3B (`FileStorageService`, `ExtracurricularService`, `DownloadService`, `DownloadController`):** Memusatkan validasi penautan berkas (`FileStorageService::authorizeFileAttachment()`), menutup penyematan `file_id` milik user/sekolah lain, berkas tanpa kepemilikan valid (`owner_id = null`), berkas modul sensitif (`complaint`, slip gaji, PPDB, bukti bayar, dsb.), mencegah berkas privat diekspos melalui `Download` (`publik` maupun jalur fallback `/public/downloads*` dan `GET /files/{id}/url`), serta menutup spoofing `school_id` pada `DownloadService`.
- **Phase 3C (`ProgramKhususService::upsertStudentProgramReport`):** Menghilangkan kepercayaan terhadap `program_type` input pada request dengan memvalidasi `resolveEffectiveProgram($student)` sebagai sumber kebenaran, menolak manipulasi program / siswa `reguler`/`icp` / siswa tidak aktif / konflik program kelas / profil lama berbeda program (`422`), membungkus upsert `StudentProgramProfile` dalam `DB::transaction()` + `lockForUpdate()`, dan menyelaraskan aturan `school_id` M2 fail-closed untuk aktor non-`super_admin` tanpa `school_id`.

---

## 2. Temuan Awal & Aturan Otorisasi (Sebelum vs Sesudah)

| Phase | Target | Sebelum Batch 3 | Sesudah Batch 3 |
|---|---|---|---|
| **3A** | `ExtracurricularService::getJournal`, `listJournals`, `getDocument`, `listDocuments`, CRUD `Extracurricular` & Controller | `getJournal($id)` / `listJournals($id)` langsung mengembalikan jurnal tanpa user/keanggotaan/pembina/`school_id`; controller tidak menangkap `HttpException` (jatuh ke `500`). | Wajib melewati `authorizeReadEkskul()` + `assertEkskulAccessConsistency()` (hanya `super_admin`, staf kesiswaan/admin sekolah sama, pembina `coach->user_id`, atau siswa anggota aktif `status = 'aktif'`). Inkonsistensi `school_id` parent-child & user non-`super_admin` tanpa `school_id` ditolak `403`. |
| **3B** | `ExtracurricularService::createDocument`, `DownloadService::createDownload`/`updateDownload`/`list`/`show`/`delete`, `FileStorageService` | `createDocument` & `createDownload` hanya mengandalkan `exists:files,id`; `DownloadService` percaya `$data['school_id']` & membolehkan `File` privat pada `Download` `publik`; `FileStorageService` belum memiliki guard `ActivityDocument`/`Download`. | Validasi terpusat di `FileStorageService::authorizeFileAttachment()`: wajib ada & punya `object_key`, bukan berkas modul sensitif, `school_id` konsisten dengan resource & aktor, non-`super_admin` wajib pemilik (`owner_id === user->id`), dan `Download` `publik` wajib memakai `File` `publik`/`public`. `/public/downloads*` mengecualikan berkas privat; `FileStorageService::authorizeFileAccess()` menegakkan aturan `ActivityDocument` & `Download` `internal`. |
| **3C** | `ProgramKhususService::upsertStudentProgramReport` & school checks | Mempercayai `$data['program_type']` langsung, menimpa `StudentProgramProfile.program_type` tanpa cek `resolveEffectiveProgram($student)`, tanpa `lockForUpdate()`, serta meloloskan user `program.manage`/`admin_tu` dengan `school_id = null`. | `resolveAndValidateStudentProgramForReport()` memverifikasi status aktif & konsistensi program kelas/siswa, menolak jika `program_type` input != program efektif (`422`) atau profil lama berbeda program (`422`), mengotorisasi berdasarkan program efektif, mengeksekusi upsert dalam `DB::transaction()` + `lockForUpdate()`, serta fail-closed terhadap aktor non-`super_admin` tanpa `school_id`. |

---

## 3. Perubahan File

### Diubah (Backend Application — 6 Files)
1. `apps/api/app/Services/Storage/FileStorageService.php` — tambah `authorizeFileAttachment()`, `isSensitiveDomainFile()`, `canAccessExtracurricularResource()`, ubah visibilitas `matchesUserSchool()` ke `public`, perluas `linkedEntitiesMatchUserSchool()` & `authorizeFileAccess()` untuk `ActivityDocument` & `Download`, selaraskan disk `'publik'|'public'` pada `downloadSigned()`.
2. `apps/api/app/Services/Std/ExtracurricularService.php` — tambah injeksi `FileStorageService`, `authorizeReadEkskul()`, `assertEkskulAccessConsistency()`, `assertCoachMatchesSchool()`, pengamanan `getJournal()`, `listJournals()`, `getDocument()`, `listDocuments()`, `createDocument()`, `deleteDocument()`, `listExtracurriculars()`, `getExtracurricular()`, `createExtracurricular()`, `updateExtracurricular()`, `deleteExtracurricular()`, `listMembers()`, `registerMember()`, serta dukung role `'siswa'` pada `isStudent()`.
3. `apps/api/app/Http/Controllers/Api/V1/Std/ExtracurricularController.php` — teruskan `$request->user()` ke `index`, `show`, `indexMembers`, `indexJournals`, `showJournal`, `indexDocuments`, `showDocument` serta tambahkan `resolveHttpErrorCode()` & `catch (HttpException)`.
4. `apps/api/app/Services/DownloadService.php` — integrasikan `FileStorageService::authorizeFileAttachment()` dan `matchesUserSchool()`, tutup spoofing `school_id` pada `createDownload()`, `updateDownload()`, `listDownloads()`, `getDownload()`, `deleteDownload()`, tambahkan `lockForUpdate()` saat `updateDownload()`, dan filter ketat file `publik`/`public` pada jalur publik.
5. `apps/api/app/Http/Controllers/Api/V1/DownloadController.php` — teruskan `$request->user()` pada `show()` serta tambahkan penanganan `HttpException` & `ModelNotFoundException` dengan `resolveHttpErrorCode()`.
6. `apps/api/app/Services/ProgramKhususService.php` — tambah `resolveAndValidateStudentProgramForReport()`, refactor `upsertStudentProgramReport()` agar memakai program efektif + `DB::transaction()`/`lockForUpdate()`, dan selaraskan `assertRecordSchoolAccess()` & `ensureUserCanManageProgram()` dengan aturan M2 fail-closed Batch 2.

### Dibuat (Tests & Docs Batch 3 — Untracked)
- `apps/api/tests/Feature/Security/Batch3SecurityHardeningTest.php` — 8 suite test menyeluruh (`test_batch3_3a_*`, `test_batch3_3b_*`, `test_batch3_3c_*`) mencakup skenario positif, negatif, cross-school, parent-child inconsistency, scopeless user, file privatization, deleted file service check, dan `program_type` manipulation.
- `docs/security/BATCH-3-IMPLEMENTATION-PLAN.md`
- `docs/security/BATCH-3-REMEDIATION-REPORT.md` *(dokumen ini)*
- `docs/security/BATCH-3-FINAL-RELEASE-READINESS.md`

### Test Lama yang Disesuaikan (`1` Baris Fixture)
- `apps/api/tests/Feature/Std/ExtracurricularTest.php` (`L389`): Test `test_be_std_02_user_can_upload_activity_document_proposal_and_laporan` lulus pada baseline `289da4f` (`37/37`), lalu menerima `403` setelah pengetatan kepemilikan berkas karena fixture `File::create([...])` memakai `owner_id = null`. Fixture milik `coachUser` tersebut dilengkapi `'owner_id' => $this->coachUser->id, 'owner_type' => 'User'` tanpa melemahkan rule keamanan apa pun.

---

## 4. Hasil Pengujian Terverifikasi (Setelah Edit Terakhir)

Semua PHPUnit dijalankan pada PostgreSQL `127.0.0.1:5433` (`DB_PORT=5433`, DB `sistlabum_testing`):

| Check / Suite | Hasil | Detail | Status |
|---|---|---|---|
| **Batch 3 Security & Regression Suite** (`23` file PHPUnit: `Batch3SecurityHardeningTest`, `ExtracurricularTest`, `DownloadTest`, `TeacherProgramKhususTest`, `ProgramKhusus*`, `MeStudentDashboardMultiProgramTest`, `Batch2MultiSchoolIsolationTest`, `Phase1SecurityP0Test`, `MultiTenantAndCbtSyncSecurityTest`, `Storage/*`, `LmsTest`, `JournalTest`, `TeachingMaterialAuthorizationTest`, `Teacher*`, `GuestSignatureTest`, `Tier2b5BatchTest`) | **PASS** | `187/187` passed, `1,038` assertions (`18.61s`) | Lulus penuh pasca edit terakhir |
| **PostgreSQL Multi-Process Concurrency** (`--testsuite=Concurrency`) | **PASS** | `11/11` passed, `136` assertions (`11.70s`) | Lulus penuh pasca edit terakhir |
| **Laravel Pint (`--test`) pada 8 file PHP Batch 3** | **PASS** | Exit `0` | Lulus penuh pasca edit terakhir |
| **ApiRouteAuthorizationAuditTest** *(dijalankan sebelum refactor kecil `updateExtracurricular`)* | **FAIL (PRE-EXISTING)** | `2` fail pada route `auth/activate-guardian`, `public/complaints/attachments/*`, `auth/2fa/*` | Terbukti berasal dari commit pra-Batch-2 (`ff462cc`, `d840638`, `cca1467`), `0` route diubah Batch 3 |
| **Frontend `apps/web` (`tsc`, `eslint`, `build`, `vitest`)** | **NOT RUN (Batch 3)** | `0` file frontend berubah pada Batch 3 (`git diff -- apps/web/` kosong); hasil baseline `289da4f` tetap berlaku (`tsc`/`lint`/`build` PASS; `4` file Vitest pre-existing gagal pada `78249ac`) | Tidak terdampak |

---

## 5. Kompatibilitas Batch 2 & Migration Impact

- **Migration impact:** **TIDAK ADA** migrasi database baru di Batch 3.
- **Kompatibilitas Batch 2 (`289da4f`):** Memakai ulang `FileStorageService::matchesUserSchool()` dan pola fail-closed M2 tanpa mengubah commit `289da4f`; seluruh test keamanan Batch 2 dan Portal tetap 100% lulus (`187/187`).
- **Temuan belum terselesaikan / di luar scope:**
  - `ApiRouteAuthorizationAuditTest` memiliki 2 kegagalan pre-existing whitelist route (`auth/activate-guardian`, `public/complaints/attachments/*`, `auth/2fa/*`) yang sudah ada sejak Tier 1B/2B.
  - 4 file Vitest pre-existing pada `apps/web` dari `78249ac` (`0036397`) belum diperbaiki dalam scope backend keamanan ini.
  - Catatan operasional tetap sama dengan Batch 2: pastikan akun staf/guru/admin non-`super_admin` di DB production memiliki `school_id` terisi valid.
