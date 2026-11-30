# SISTLABUM BATCH 4 — INDEPENDENT FINAL REVIEW

**Tanggal:** 2026-11-30  
**Reviewer Mode:** Independent Code, Query, Authorization, Concurrency & Governance Audit  
**Baseline:** `f30b9773850c317f440bd120a4e0599da51fd5e8` (`develop` == `origin/develop`)

---

## 1. Integritas Git & Ruang Lingkup Diff

| Pemeriksaan | Hasil | Bukti |
|---|---|---|
| Branch & HEAD | **PASS** | Branch `develop`, `HEAD` & `origin/develop` tetap `f30b9773850c317f440bd120a4e0599da51fd5e8` (belum ada commit baru/push). |
| Diff Hygiene (`apps/api`, `apps/web`) | **PASS** | `git diff --check -- apps/api/ apps/web/` keluar `0` (tanpa trailing whitespace/conflict markers). |
| Daftar File Terubah | **PASS** | 20 file tracked terubah (12 app backend, 4 test backend, 4 test frontend) + 1 file test baru `Batch4SecurityHardeningTest.php`. Tidak ada perubahan UI produksi (`apps/web/src/app/**`), migrasi, `.env`, atau script deployment. |
| Dokumen Historis Batch 1–3 | **PASS** | Dokumen Batch 2–3 yang sudah ada (`BATCH-2-*`, `CONSOLIDATED-SECURITY-BATCH-1-3-STATUS.md`) tidak dihapus/ditimpa. |

---

## 2. Verifikasi Keamanan per Temuan (Direct Diff Inspection)

1. **F-04 (`ExtracurricularService.php`):**
   - **Verdict:** **RESOLVED**
   - `updateMember()`, `removeMember()`, `deleteJournal()`, dan `deleteDocument()` langsung memeriksa `! $user` (`401`) dan relasi non-null (`extracurricular`, `student`), mengembalikan `403` alih-alih `TypeError` `500`.
   - `deleteDocument()` mewajibkan `assertEkskulAccessConsistency()` + verifikasi `file->school_id` untuk non-`super_admin`.
   - `removeMember()` cabang `$isSelf` mewajibkan `student !== null`, `student->user_id === $user->id`, dan kecocokan sekolah.
   - *Bypass check:* Tidak ditemukan cabang tersembunyi yang melewati `assertEkskulAccessConsistency` atau mengizinkan deletion yatim lintas sekolah.

2. **F-05 (`StoreExtracurricularRequest.php`, `UpdateExtracurricularRequest.php`, `ExtracurricularService.php`):**
   - **Verdict:** **RESOLVED**
   - Validator mengizinkan `'school_id' => ['nullable', 'uuid']` agar upaya spoofing `school_id` oleh pengelola sekolah A mencapai otorisasi service dan ditolak `403` (bukan diabaikan `201`/`200`).
   - Non-`super_admin` scopeless (`empty($user->school_id)`) ditolak `403` whenever `School::query()->exists()`, menjaga kompatibilitas test single-tenant historis tanpa meniadakan fail-closed di multi-tenant/produksi.
   - `super_admin` wajib memasok `school_id` yang benar-benar ada (`422` bila invalid), dan `updateExtracurricular()` memakai explicit `array_intersect_key` allowlist.

3. **F-06 (`FileStorageService.php`, `ExtracurricularService.php`, `DownloadService.php`, `LmsService.php`, `TeachingMaterialService.php`, `ProgramKhususService.php`):**
   - **Verdict:** **RESOLVED**
   - `authorizeFileAccess()` aturan ke-7 (`Student`) kini fail-closed `403` bila `$student === null`.
   - `authorizeFileAttachment()` memakai `File::where('id', $fileId)->lockForUpdate()->first()`, memeriksa konsistensi `$file->school_id` vs `$resourceSchoolId` bahkan untuk `super_admin`, serta memeriksa pemilik `User::withTrashed()->find($file->owner_id)` (menolak pemilik soft-deleted atau beda sekolah).
   - `isSensitiveDomainFile()` diperluas dan menjadi otoritas publik tunggal untuk memblokir `complaint`, `complaint_pending`, `Applicant`, `Student`, `Teacher`, `Guest`, `question_import`, serta bucket sensitif (`leave-attachments`, `payment-proofs`, `private-complaints`, `salary-slips`).
   - `ExtracurricularService::createDocument()` (`Extracurricular::lockForUpdate()`) dan `DownloadService::createDownload()` kini menjalankan `authorizeFileAttachment()` sepenuhnya di dalam `DB::transaction()`.
   - `LmsService`, `TeachingMaterialService`, dan `ProgramKhususService` juga memblokir file tanpa `object_key`, `isSensitiveDomainFile()`, dan file tanpa `owner_id`. *(Catatan khusus LmsService saat `$student !== null`: `Student` submission tetap diizinkan melampirkan miliknya sendiri sesuai pemilik `owner_id`, namun `complaint`, `Applicant`, `Teacher`, `Guest`, `question_import` tetap diblokir.)*

4. **F-07 (`ProgramKhususService.php`, `GuardianChildPolicy.php`):**
   - **Verdict:** **RESOLVED**
   - `assertCanManageTahfidzAssessments()` menutup celah `! empty($user->school_id)` pada pengecekan siswa, mewajibkan `assertRecordSchoolAccess` bagi user, `student`, `student.user`, seluruh `activeClasses`, serta memfilter `TeachingAssignment` dengan sekolah penugasan.
   - `listTahfidzStudentsForTeacher()`, `listTahfidzRecordsForTeacher()`, `listMaterialsForTeacher()`, `listTargetsForTeacher()`, dan `listTasksForTeacher()` menghapus pola `orWhereNull('school_id')` bagi user bertenant; user tanpa `school_id` hanya melihat `whereNull('school_id')` dan ditolak `403` saat mengakses assessment bila `School` eksis.
   - `updateTahfidzRecord()`/`deleteTahfidzRecord()` fail-closed `403` jika relasi `student` terhapus untuk non-`super_admin`.
   - `GuardianChildPolicy::viewChild()` memverifikasi kesamaan `school_id` pada `guardian`, `student`, dan `student.user`.

5. **L1 & L2 (`LmsService.php`, `TeacherLmsController.php`, `ComplaintService.php`):**
   - **L1 Verdict:** **ALREADY RESOLVED (`289da4f`) + VERIFIED** — pembatasan `(teacher_id, class_id, subject_id)` konsisten bagi guru mapel dan wali kelas.
   - **L2 Verdict:** **COMPLETED** — `TeacherLmsController::submissions()` tidak lagi membentuk URL mentah `/api/v1/files/{id}/download` melainkan lewat `resolveFileDownloadUrl()`, dan `ComplaintService::getComplaintDetail()` mendelegasikan signed URL ke `FileStorageService::getFileUrl($file->id, $currentUser, 300)`.

6. **Perbaikan Test Debt (Phase 2 & 3):**
   - Tidak ada pelonggaran keamanan produksi maupun pelemahan assertion keamanan:
     - `MeStudentGuardianStaffPortalApiTest` justru memperketat pengujian dengan memverifikasi nilai mentah terenkripsi pada `counseling_requests` + penolakan `403` aktor luar.
     - `routes/api/auth.php` menambah rate limit `throttle:10,5` pada 3 route 2FA nonaktif (`410 Gone`).
     - Whitelist `ApiRouteAuthorizationAuditTest` terdokumentasi dan dibatasi secara eksplisit pada endpoint publik yang memang disengaja (`activate-guardian` dan `public/complaints/attachments/*`).
     - Penyesuaian `4` file Vitest semata-mata menyelaraskan ekspektasi teks empty-state UI dan mock `auth-context` yang ditambahkan upstream.

---

## 3. Audit Governance Rilis & CI/CD (Phase 5 — Read-Only)

| Aspek Governance | Status Aktual | Temuan Risiko |
|---|---|---|
| GitHub Environment `production` (`GET /repos/faruqadrean7/SMPLABUMFIXREV/environments/production`) | `protection_rules: []`, `can_admins_bypass: true`, `deployment_branch_policy: null` | **TEMUAN GOVERNANCE (Operasional):** Tidak ada Required Reviewers pada environment `production`. |
| Trigger Deployment (`.github/workflows/deploy.yml`) | `on.push.branches: [develop, main]` + `workflow_dispatch` | Setiap `git push origin develop` **otomatis men-deploy ke production** tanpa gate approval manual GitHub Environment, meski CI (`ci.yml`) tetap berjalan paralel/mandiri. |
| Release & Rollback Script (`deploy/kit/bin/release.sh`, `rollback.sh`, `deploy/hooks/pre-activate.sh`, `post-activate.sh`) | Terkonfigurasi dengan baik | Menggunakan `flock` (`lock_app`), shared `.env`/`storage` symlinks, build & `php artisan migrate --force` di `pre-activate.sh` sebelum swap symlink `swap_current`, health check `:3100/` + `:8000/api/v1/health` di `post-activate.sh`, serta auto `rollback.sh` saat `if: failure()`. |

---

## 4. Kesimpulan Tinjauan Independen

- **Critical Findings pada diff Batch 4:** **0**
- **High Findings pada diff Batch 4:** **0**
- **Medium Findings pada diff Batch 4:** **0**
- **Low / Governance Observations:** 1 temuan governance operasional non-kode (tidak adanya Required Reviewers di GitHub Environment `production` sementara `.github/workflows/deploy.yml` langsung terpicu pada push `develop`).

**Verdict Tinjauan Independen:** Perubahan kode, pengujian keamanan, dan test debt Batch 4 **BERSIH, KONSISTEN, DAN LAYAK UNTUK STAGE & LOCAL COMMIT**.
