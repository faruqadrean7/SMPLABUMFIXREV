# SISTLABUM BATCH 2 — POST-REBASE VALIDATION REPORT

**Tanggal Validasi:** 2026-11-29  
**Repository:** `faruqadrean7/SMPLABUMFIXREV`  
**Branch:** `develop`  
**Commit Batch 2 Sebelum Rebase:** `dd7fbe41aba9325e5a0c21248b6584e45ca8b23b` (`dd7fbe4`)  
**Commit Batch 2 Sesudah Rebase:** `289da4f324f4f1373bd9ede2584a0bf17d166fdb` (`289da4f`)  
**Parent Commit Baru (`origin/develop`):** `78249acbeeaa0ca9e7188f9336d8a6562e19e804` (`78249ac`)  
**Baseline Awal Sebelum Rebase:** `c31a2d895767b48e31a5f3cb2aecd5282b645466` (`c31a2d8`)  

---

## Final Verdict

**`REBASE SUCCESS — REGRESSION FOUND`**

> **Penjelasan Verdict:**  
> Rebase terkontrol `dd7fbe4` ke atas `origin/develop` (`78249ac`) menghasilkan commit `289da4f` **tanpa konflik** dan **`git range-diff` identik (`=`)**. Seluruh uji backend Batch 2, isolasi multi-sekolah, CBT execution/security, konkurensi PostgreSQL multi-proses (**275/275 PHPUnit PASS**), Pint pada 44 file PHP Batch 2, `tsc --noEmit`, ESLint (`0 errors`), dan Next.js production build (`129/129` halaman) **lulus penuh**.  
> Namun pada suite penuh **Vitest** pasca-rebase, ditemukan **4 file / 5 test gagal** (`118/122` files, `1055/1060` tests). Kelima kegagalan tersebut berasal **langsung dari perubahan upstream `0036397` / `78249ac`** di `origin/develop` (bukan dari perubahan Batch 2): pembaruan UI pada `cambridge/page.tsx`, `icp-widget.tsx`, dan penambahan hook `useStudentDashboard()` (yang memanggil `useAuth()`) pada `nilai/page.tsx` tidak disertai pembaruan test/mock pada 4 file Vitest terkait.

---

## 1. Ringkasan Rebase & Git Integrity

| Item | Nilai Terverifikasi | Status |
|---|---|---|
| Preflight | Branch `develop`, `HEAD=dd7fbe4...`, `origin/develop=78249ac...`, `0` staged, `0` modified tracked | Lulus |
| Eksekusi rebase | `git -c user.name="Antigravity Agent" -c user.email="agent@local" rebase origin/develop` | Sukses tanpa konflik |
| Hash sebelum rebase | `dd7fbe41aba9325e5a0c21248b6584e45ca8b23b` | — |
| Hash sesudah rebase | `289da4f324f4f1373bd9ede2584a0bf17d166fdb` | Terverifikasi |
| Parent commit baru (`HEAD^`) | `78249acbeeaa0ca9e7188f9336d8a6562e19e804` (`origin/develop`) | Sesuai |
| `git range-diff c31a2d8..dd7fbe4 78249ac..HEAD` | `1:  dd7fbe4 = 1:  289da4f security(api): harden batch 2 authorization and tenant isolation` | Patch 100% identik |
| `git diff 78249ac..HEAD --stat` | `51 files changed, 5236 insertions(+), 415 deletions(-)` | Utuh, nol perubahan hilang/tambahan |
| Perubahan tracked / staged saat ini | `git diff --name-only` kosong, `git diff --cached --name-only` kosong | Bersih |
| Untracked files | `docs/security/BATCH-2-PUSH-IMPACT-ASSESSMENT.md`, `docs/security/BATCH-2-POST-REBASE-VALIDATION.md` | Dipertahankan di luar commit |
| Push / deploy / migrasi | Tidak dijalankan | Terkonfirmasi |

---

## 2. Hasil Compatibility Audit (`0036397` & `78249ac`, Read-Only)

Pemeriksaan dilakukan pada file portal yang masuk melalui `0036397` dan `78249ac`:

1. **`apps/api/routes/api/portal.php`:**
   - Menambahkan `GET /api/v1/program/students/{studentId}/report` dan `PUT /api/v1/program/students/{studentId}/report` di dalam grup `auth:sanctum` -> `prefix('program')`. Tidak bentrok dengan route atau middleware Batch 2.
2. **`apps/api/app/Http/Controllers/Api/V1/TeacherProgramController.php` & `UpsertProgramReportRequest.php`:**
   - `showStudentReport()` dan `upsertStudentReport()` mendelegasikan otorisasi dan eksekusi sepenuhnya ke `ProgramKhususService`.
   - `UpsertProgramReportRequest` memvalidasi enum `program_type` (`tahfidz|inklusi`), `report_kind` (`monthly|semester|special`), serta batas numerik/string.
3. **`apps/api/app/Services/ProgramKhususService.php` (`getStudentProgramReport()`, `upsertStudentProgramReport()`):**
   - Memanggil `assertRecordSchoolAccess($user, $student->school_id)` dan `ensureUserCanManageProgram($user, ..., null, $student->id)`.
   - `ensureUserCanManageProgram()` menegakkan isolasi `school_id` untuk non-`super_admin`, membatasi akses penuh sekolah hanya ke `super_admin` / `admin_tu` / permission `program.manage`, dan bagi guru biasa mewajibkan irisan `student->activeClasses` (`left_at IS NULL`) dengan `SchoolClass` (`homeroom_teacher_id`) atau `TeachingAssignment` (`teacher_id`).
   - *Catatan non-blocking (informasional):* `upsertStudentProgramReport()` menetapkan `$profile->program_type = $data['program_type']` tanpa mengecek apakah `resolveEffectiveProgram($student)` sesuai dengan `program_type` request; meski demikian, batas sekolah dan `TeachingAssignment`/wali kelas tetap ditegakkan. `assertRecordSchoolAccess()` juga mempertahankan perilaku pra-Batch-2 bila salah satu sisi `school_id` bernilai kosong/null.
4. **`apps/api/app/Http/Controllers/Api/V1/MeStudentController.php` (`dashboard()`, `grades()`, `enrichProgramProfile()`, `computeSubjectGradeSummaries()`):**
   - Ketat terikat ke `$this->getStudent($request)` (`$request->user()->student`). `computeSubjectGradeSummaries()` memfilter `Grade` dengan `where('student_id', $student->id)` dan `TeachingAssignment` dengan `class_id` kelas siswa sendiri — tidak membuka akses lintas siswa maupun lintas sekolah.
5. **Frontend Portal (`guru/program-khusus/page.tsx`, `siswa/*`, `student-programs/*`, `use-teacher-program-data.ts`, `use-student-data.ts`):**
   - Menggunakan `apiClient` (`PUT /program/students/${student_id}/report`), form tulis terbungkus `<PermissionGate permission="program.manage">`, tanpa `localStorage` token autentikasi maupun `dangerouslySetInnerHTML`, serta tidak menyentuh implementasi `X-Exam-Session-Token` Batch 2 pada `apps/web/src/app/(portal)/portal/siswa/ujian/[id]/page.tsx`.
   - **Temuan kompatibilitas uji UI:** Perubahan UI siswa di `0036397` / `78249ac` memicu kegagalan pada 4 file Vitest pra-ada (dirinci pada Bagian 3).

---

## 3. Hasil Regression Tests Pasca-Rebase (`289da4f`)

Seluruh pengujian backend dijalankan segar setelah rebase menggunakan PostgreSQL testing `127.0.0.1:5433` (`DB_PORT=5433`, database `sistlabum_testing`).

| Check / Suite | Scope | Hasil | Detail |
|---|---|---|---|
| **Batch2MultiSchoolIsolationTest** (isolated) | `apps/api/tests/Feature/Security/Batch2MultiSchoolIsolationTest.php` | **PASS** | `6/6` tests, `94` assertions (`5.91s`) |
| **Targeted Batch 2 Authorization & Portal Sweep** | `TeacherExamAuthorizationHardeningTest`, `Batch2MultiSchoolIsolationTest`, `GuestSignatureTest`, `JournalTest`, `TeachingMaterialAuthorizationTest`, `TeacherMaterialSecurityFeatureTest`, `LmsTest`, `TeacherLmsAndHomeroomTier2BTest`, `QuestionBankTest`, `CbtOwnershipAndScopeHardeningTest`, `CbtAuditHardeningTest`, `TeacherQuestionBankFeatureTest`, `TeacherSystematicIdorSweepTest`, `MeStudentDashboardMultiProgramTest`, `TeacherProgramKhususTest` | **PASS** | `150/150` tests, `777` assertions (`61.22s`) |
| **PostgreSQL Multi-Process Concurrency** | `--testsuite=Concurrency` (`Tier2PostgreSqlConcurrencyTest` termasuk `attach_guest_signature`) | **PASS** | `11/11` tests, `136` assertions (`12.80s`) |
| **CBT Execution, Security & Import Flow** | `ExamExecutionTest`, `ExamReviewTest`, `ExamTimingTest`, `ExamViolationTest`, `ExamAnomalyHeartbeatTest`, `ExamAutosaveValidationTest`, `ExamConcurrencyIntegrityTest`, `CbtHardeningAndAnswerLeakTest`, `CbtStudentE2EFlowTest`, `CbtOperationalAndSecurityAuditTest`, `CbtImportMtk01ExamFlowTest` | **PASS** | `86/86` tests, `1,675` assertions (`13.35s`) |
| **Batch 2 Integration, Simulation & Security Sweep** | `MultiTenantAndCbtSyncSecurityTest`, `Phase1SecurityP0Test`, `ApiIntegrationReadinessTest`, `Tier2b4CbtNplus1CronTest`, `Batch5EIntegratedSimulationTest`, `CbtLoadSimulationTest` | **PASS** | `28/28` tests, `595` assertions (`13.10s`) |
| **Laravel Pint (Batch 2 files)** | Seluruh 44 file PHP dalam commit `289da4f` | **PASS** | Exit `0` |
| **Laravel Pint (Full `app`, `tests`, `database`)** | Sapuan penuh seluruh codebase PHP | **FAIL (pre-existing / non-Batch 2)** | Exit `1`; 26 file di luar cakupan Batch 2 memiliki temuan style |
| **TypeScript (`tsc --noEmit`)** | `npm --prefix apps/web run typecheck` | **PASS** | Exit `0`, `0` errors |
| **ESLint (`next lint`)** | `npm --prefix apps/web run lint` | **PASS** | Exit `0`, `0` errors (hanya warning pra-ada) |
| **Next.js Production Build** | `npm --prefix apps/web run build` | **PASS** | Exit `0`, `129/129` static/dynamic routes terbuild |
| **Vitest (Full Suite)** | `npm --prefix apps/web run test -- --run` | **FAIL (4 files / 5 tests)** | `118` files passed, `4` files failed; `1,055` passed, `5` failed (`159.72s`) |

### Rincian 5 Kegagalan Vitest (Asal Upstream `0036397` / `78249ac`)

1. `src/test/fe-antifake-02.test.tsx` (`1. Cambridge Page`): mengharapkan teks `Belum Ada Data Kesiapan Checkpoint`, namun `0036397`/`78249ac` mengubah teks pada `apps/web/src/app/(portal)/portal/siswa/cambridge/page.tsx` menjadi `Belum Ada Data Mapel Khusus & Kesiapan Checkpoint`.
2. `src/test/fe-student-multiprogram-dashboard.test.tsx` (`ICP widget`): mengharapkan teks `Belum Ada Data Kesiapan Checkpoint`, yang juga diubah oleh `0036397`/`78249ac` pada `apps/web/src/features/portal/student-programs/icp-widget.tsx`.
3. `src/test/fe-siswa-ui-01-academic-pages.test.tsx` (2 test `SiswaNilaiPage`): melempar `Error: useAuth harus digunakan di dalam AuthProvider` karena `0036397`/`78249ac` menambahkan pemanggilan `useStudentDashboard()` (yang memanggil `useAuth()`) di `apps/web/src/app/(portal)/portal/siswa/nilai/page.tsx` tanpa pembaruan mock `@/providers/auth-provider` atau `useStudentDashboard` pada test.
4. `src/test/tier33-erapor-ui.test.tsx` (`P1-17-siswa`): melempar error yang sama (`Error: useAuth harus digunakan di dalam AuthProvider`) dari perubahan `nilai/page.tsx` oleh `0036397`/`78249ac`.

---

## 4. Langkah Lanjutan yang Disarankan

1. Tinjau apakah 4 file Vitest yang terputus akibat perubahan upstream `0036397`/`78249ac` akan diperbaiki (dalam commit/PR terpisah atau persetujuan khusus sebelum push), mengingat workflow `deploy.yml` hanya memblokir `jobs.test` dengan `typecheck`, `lint`, dan `build` (tidak menjalankan `vitest`), namun menjaga seluruh test suite `apps/web` hijau disarankan oleh `AGENTS.md`.
2. Jangan jalankan `git push origin develop` sebelum menerima persetujuan eksplisit operator (mengingat push ke `develop` juga memicu workflow [deploy.yml](file:///home/j1nkisaragi/projects/SMPLABUMFIXREV/.github/workflows/deploy.yml) beserta migrasi `000058`).
