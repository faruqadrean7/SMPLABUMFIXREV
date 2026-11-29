# SISTLABUM BATCH 3 — INDEPENDENT FINAL REVIEW 2 (READ-ONLY)

**Tanggal Review:** 2026-11-30  
**Repository:** `faruqadrean7/SMPLABUMFIXREV`  
**Branch:** `develop`  
**HEAD (Batch 2, tidak diubah):** `289da4f324f4f1373bd9ede2584a0bf17d166fdb` (`289da4f`)  
**Parent & Remote (`origin/develop`):** `78249acbeeaa0ca9e7188f9336d8a6562e19e804` (`78249ac`)  
**Laporan yang Diaudit:** [`BATCH-3-REMEDIATION-F01-F03-REPORT.md`](file:///home/j1nkisaragi/projects/SMPLABUMFIXREV/docs/security/BATCH-3-REMEDIATION-F01-F03-REPORT.md)  
**Review Sebelumnya:** [`BATCH-3-INDEPENDENT-FINAL-REVIEW.md`](file:///home/j1nkisaragi/projects/SMPLABUMFIXREV/docs/security/BATCH-3-INDEPENDENT-FINAL-REVIEW.md)  
**Mode Review:** Strictly Read-Only (`0` perubahan source code, test, laporan lama, Git index, migration, maupun database production).

---

## Final Verdict

**`1. READY TO STAGE AND COMMIT`**

Seluruh remediasi **F-01**, **F-02**, dan **F-03** terverifikasi langsung pada source code, query, serialisasi Eloquent, urutan lock PostgreSQL, dan eksekusi test regresi maupun konkurensi OS multi-proses. Kegagalan terisolasi pada `MeStudentGuardianStaffPortalApiTest::test_be_fe_portal_student_counseling_request_flow` dan `ApiRouteAuthorizationAuditTest` terbukti **PRE-EXISTING (PROVEN)** identik pada baseline `289da4f` di worktree dan database terisolasi.

---

## 1. Phase 1 — Git Integrity

| Pemeriksaan | Status | Bukti Teramati |
|---|---|---|
| Branch & `HEAD` | **PASS** | `develop`, `HEAD = 289da4f324f4f1373bd9ede2584a0bf17d166fdb`, `HEAD^ = 78249acbeeaa0ca9e7188f9336d8a6562e19e804` = `origin/develop`. Commit Batch 2 utuh. |
| Staged files | **PASS** | `0` (`git diff --cached --name-only` kosong). |
| Tracked Modified (`11` file) | **PASS** | `10` file API/test (`DownloadController.php`, `MeStudentController.php`, `ExtracurricularController.php`, `DownloadService.php`, `ProgramKhususService.php`, `ExtracurricularService.php`, `FileStorageService.php`, `Tier2PostgreSqlConcurrencyTest.php`, `worker.php`, `ExtracurricularTest.php`) dan `1` doc gate Batch 2 (`BATCH-2-FINAL-RELEASE-GATE.md`). |
| Untracked (`9` file + laporan ini) | **PASS** | `Batch3SecurityHardeningTest.php` dan dokumen keamanan Batch 2/Batch 3 di `docs/security/`. Tidak ada file yang dibersihkan. |
| File sensitif / di luar cakupan | **PASS** | `git diff --name-only -- apps/api/routes/ apps/api/database/migrations/ apps/web/ .github/ docker-compose* apps/api/.env*` kosong (`0` perubahan). |

---

## 2. Phase 2 — F-01 Security Review (Extracurricular Detail & Journal Sanitization)

Verifikasi langsung terhadap [`ExtracurricularService.php`](file:///home/j1nkisaragi/projects/SMPLABUMFIXREV/apps/api/app/Services/Std/ExtracurricularService.php#L73-L134) (`getExtracurricular`, `listJournals`, `getJournal`, `isStaffOrAdmin`, `resolveActiveMemberStudentIdsForViewer`, `sanitizeJournalForStudentIds`, `assertEkskulAccessConsistency`):

1. **Cakupan `isStaffOrAdmin()` (`L781-792`):** Mengizinkan `admin` (alias `admin_tu`), `super_admin`, `kesiswaan`, `student_affairs`, dan pemegang permission eksplisit `extracurricular.manage` — serta tetap tunduk pada `assertEkskulAccessConsistency()` untuk non-`super_admin`. Staf di luar kesiswaan/admin (`bendahara`, `librarian`, `facility_staff`, `public_relations`, `counselor`) tidak termasuk dan juga ditolak middleware `student_affairs.php:62`. -> **PASS**
2. **Akses Jurnal, Attendance, Notes, Members, `final_grade`, Documents & File Attachment:**
   - Unauthenticated (`!$user`): `401` (`L75-77`).
   - Manager/Coach (`super_admin`, `isStaffOrAdmin`, `coach->user_id`): mendapat `members.student`, `journals` penuh, serta `documents.file` yang disaring via `matchesUserSchool()`. -> **PASS**
   - Siswa anggota `aktif` (`resolveActiveMemberStudentIdsForViewer`, `L801-819`): hanya mendapat baris `members` miliknya (`whereIn('student_id', [$student->id])->where('status', 'aktif')`) dengan kolom minimal `student:id,school_id,user_id,nis,nisn,full_name,gender,status,program_type`; `journals` disanitasi (`notes = null`, `attendance` difilter hanya `$student->id`); `documents` difilter `matchesUserSchool()`. Siswa non-anggota / `keluar` / lintas sekolah -> **`403`**. -> **PASS**
   - Wali murid (`guardian`/`parent`, `L821-846`): wajib punya profil `Guardian` valid & konsisten `school_id`, setiap anak lolos `assertEkskulAccessConsistency()`, dan minimal 1 anak merupakan anggota `aktif`; bila tidak -> **`403`**. Saat lolos, hanya menerima membership & attendance anak asuhnya, tanpa `notes`, tanpa anak lain. -> **PASS**
   - Guru bukan pembina: ditolak **`403`** (`L848`). -> **PASS**
3. **Relasi `student` pindah sekolah / inactive:** Perpindahan sekolah (`student->school_id != ekskul->school_id`) ditolak **`403`** oleh `assertEkskulAccessConsistency()`. Keanggotaan non-aktif (`status != 'aktif'`) ditolak **`403`** oleh filter `where('status', 'aktif')`. *(Catatan operasional minor non-blocking: bila siswa dinonaktifkan di tabel `students` tanpa memperbarui `extracurricular_members.status` menjadi `'keluar'`, keanggotaan ekskul tetap dianggap aktif sampai status member diubah).* -> **PASS**
4. **Dokumen privat via eager load & endpoint alternatif:** `File::$appends['url']` mengembalikan `null` untuk file non-publik ([File.php:58-61](file:///home/j1nkisaragi/projects/SMPLABUMFIXREV/apps/api/app/Models/File.php#L58-L61)); pengunduhan file privat wajib lewat `GET /api/v1/files/{id}/url` yang memanggil `FileStorageService::authorizeFileAccess()` Rule `9b` (`canAccessExtracurricularResource()`, yang memblokir non-anggota, guru lain, dan sekolah lain — serta menolak `guardian` pada Rule `9b` secara fail-closed). -> **PASS**
5. **Serialisasi Response:** `sanitizeJournalForStudentIds()` menimpa atribut `attendance` dan `notes = null` sebelum serialisasi, dan `setRelation()` mengganti koleksi relasi pada instance model sehingga data privat siswa lain tidak pernah dimuat/diserialisasi. -> **PASS**
6. **Validasi `school_id` & Parent-Child:** `assertEkskulAccessConsistency()` memeriksa `ekskul->school_id`, `coach->school_id`, `student->school_id`, `student->user->school_id`, serta `matchesUserSchool()`. -> **PASS**

### Matriks Akses F-01 (`getExtracurricular`, `getJournal`, `listJournals`, `/files/{id}/url`)

| Role | Master Ekskul (`GET /extracurriculars/{id}`) | `members` & `final_grade` | `journals` (`attendance` & `notes`) | `documents` Metadata | File Privat (`/files/{id}/url`) |
|---|---|---|---|---|---|
| `super_admin` | **PASS** (lintas sekolah) | Penuh lintas sekolah | Penuh | Penuh | Penuh |
| `admin`/`kesiswaan`/`student_affairs` (1 sekolah) | **PASS** (`403` lintas sekolah/scopeless) | Penuh 1 sekolah | Penuh | Tersaring `school_id` | Penuh 1 sekolah |
| Guru pembina (`coach->user_id`) | **PASS** (`403` jika ekskul/pembina beda sekolah) | Penuh ekskul binaan | Penuh ekskul binaan | Tersaring `school_id` | Penuh ekskul binaan |
| Guru bukan pembina | **PASS (Ditolak `403`)** | Ditolak `403` | Ditolak `403` | Ditolak `403` | Ditolak `403` |
| Siswa anggota `aktif` | **PASS** | Hanya miliknya (`status = 'aktif'`) | `attendance` hanya miliknya, `notes = null` | Tersaring `school_id` | Diizinkan (`200` signed URL) |
| Siswa non-anggota / `keluar` / lintas sekolah | **PASS (Ditolak `403`)** | Ditolak `403` | Ditolak `403` | Ditolak `403` | Ditolak `403` |
| Wali murid anak `aktif` (1 sekolah) | **PASS** | Hanya anak asuh aktif | `attendance` hanya anak asuh, `notes = null` | Tersaring `school_id` | Ditolak `403` pada `/files/{id}/url` (Rule 9b fail-closed) |
| Wali murid anak non-anggota / lintas sekolah | **PASS (Ditolak `403`)** | Ditolak `403` | Ditolak `403` | Ditolak `403` | Ditolak `403` |

---

## 3. Phase 3 — F-02 Security Review (`ExtracurricularService::listMembers()`)

Verifikasi langsung seluruh percabangan [`listMembers()`](file:///home/j1nkisaragi/projects/SMPLABUMFIXREV/apps/api/app/Services/Std/ExtracurricularService.php#L220-L419), route [`student_affairs.php:69-70`](file:///home/j1nkisaragi/projects/SMPLABUMFIXREV/apps/api/routes/api/student_affairs.php#L69-L70), [`MeStudentController.php`](file:///home/j1nkisaragi/projects/SMPLABUMFIXREV/apps/api/app/Http/Controllers/Api/V1/MeStudentController.php#L1030-L1055), [`ReportCardService.php`](file:///home/j1nkisaragi/projects/SMPLABUMFIXREV/apps/api/app/Services/ReportCardService.php#L199-L489), dan model `ExtracurricularMember`:

| Skenario Kombinasi | Perilaku Aktual di Kode & Test | Status |
|---|---|---|
| Siswa tanpa parameter (call service langsung) | `$scopedStudentIds = [$student->id]`; query memaksa `whereIn('student_id', [$student->id])`. (Di HTTP controller memicu `422` jika `extracurricular_id` dan `student_id` keduanya kosong). | **PASS** |
| Siswa dengan `student_id` sendiri | Lolos `L260`, hanya mengembalikan keanggotaan miliknya sendiri (termasuk `final_grade` sendiri per `ExtracurricularTest:475`). | **PASS** |
| Siswa dengan `student_id` orang lain | Ditolak **`403`** pada `L260-262` sebelum mengecek eksistensi target (mencegah enumerasi UUID). | **PASS** |
| Siswa anggota vs non-anggota dengan `extracurricular_id` | Anggota `aktif` lulus `L268`, query dikunci ke `$student->id` (`meta.total = 1`, tidak pernah membocorkan anggota/`final_grade` teman lain); non-anggota / `keluar` ditolak **`403`** (`L269-271`). | **PASS** |
| Siswa dengan `extracurricular_id` berbeda / bertentangan (`ekskul_diikuti` + `student_id_lain`, atau `ekskul_lain` + `student_id_sendiri`) | Kedua kombinasi ditolak **`403`** (pada `L260` atau `L269`), terverifikasi di `Batch3SecurityHardeningTest`. | **PASS** |
| Guru pembina vs bukan pembina | Pembina sah lulus `L326`/`L342` dengan `$scopedCoachId = $teacher->id` (`L372`); non-pembina ditolak **`403`** baik via `?extracurricular_id` maupun `?student_id`. Query `?student_id` milik siswa binaan tetap tersaring hanya ekskul yang dibina guru tersebut. | **PASS** |
| Guru dengan `student_id` sekolah lain | Ditolak **`403`** pada `L335-338` dan filter query `L355-370`. | **PASS** |
| Wali murid anak valid vs tidak valid | HTTP route middleware menolak `guardian` (`403`, tidak bertentangan dengan service); pada level service langsung, `L275-317` memverifikasi konsistensi sekolah wali & semua anak, menolak `student_id` bukan anak (`403`), menolak `extracurricular_id` tanpa anak aktif (`403`), dan membatasi `$scopedStudentIds` ke anak asuhnya. | **PASS** |
| `super_admin` | Mempertahankan akses penuh lintas sekolah (`200`). | **PASS** |
| Proteksi kebocoran `final_grade` | `ExtracurricularMember` tidak punya `$appends`; `listMembers()` memanggil `$member->makeHidden(['final_grade'])` bagi non-manager & non-owner (`L410-412`); pencarian seluruh repo memastikan hanya `ExtracurricularService::listMembers()`, `getExtracurricular()`, `MeStudentController::extracurriculars()` (milik sendiri), dan `ReportCardService` (rapor resmi) yang membaca `final_grade`. | **PASS** |

---

## 4. Phase 4 — F-03 Concurrency Review (All `StudentProgramProfile` Writers)

Pencarian `git grep -n -E "StudentProgramProfile|student_program_profiles|programProfile" apps/api/app/` mengonfirmasi seluruh writer aktif `StudentProgramProfile` di aplikasi hanyalah 5 method berikut:

| Writer | Lokasi | Urutan Transaksi & Lock | Validasi Setelah Lock | Penanganan Error & Rollback | Status |
|---|---|---|---|---|---|
| `ProgramKhususService::upsertStudentProgramReport()` | [`ProgramKhususService.php:1097-1220`](file:///home/j1nkisaragi/projects/SMPLABUMFIXREV/apps/api/app/Services/ProgramKhususService.php#L1097-L1220) | `DB::transaction` -> `Student::lockForUpdate()` -> `load()` -> `StudentProgramProfile::lockForUpdate()` | `assertRecordSchoolAccess`, `resolveAndValidateStudentProgramForReport`, `program_type`, `reportKind`, `ensureUserCanManageProgram` semuanya di dalam tx pasca-lock | `HttpException(404)` bila siswa tak ada; exception rollback penuh sebelum `AuditLogService::record` | **PASS** |
| `ProgramKhususService::upsertTahfidzProfile()` | [`ProgramKhususService.php:1515-1582`](file:///home/j1nkisaragi/projects/SMPLABUMFIXREV/apps/api/app/Services/ProgramKhususService.php#L1515-L1582) | `DB::transaction` -> `Student::lockForUpdate()` -> `load('activeClasses')` -> `StudentProgramProfile::lockForUpdate()` | `assertCanManageTahfidzAssessments`, `resolveEffectiveProgram === 'tahfidz'`, cek konflik `program_type` profil | `HttpException(404/403/422)`; `AuditLogService::record` pasca-commit | **PASS** |
| `ProgramKhususService::syncStudentTahfidzProfileMeta()` | [`ProgramKhususService.php:1587-1640`](file:///home/j1nkisaragi/projects/SMPLABUMFIXREV/apps/api/app/Services/ProgramKhususService.php#L1587-L1640) | Dipanggil di dalam `DB::transaction` (`create`/`update`/`deleteTahfidzRecord`) -> `Student::lockForUpdate()` -> `StudentProgramProfile::lockForUpdate()` | Caller sudah memvalidasi program & scope | Rollback atomik bersama transaksi `TahfidzRecord` | **PASS** |
| `MeStudentController::submitDailyMood()` | [`MeStudentController.php:177-214`](file:///home/j1nkisaragi/projects/SMPLABUMFIXREV/apps/api/app/Http/Controllers/Api/V1/MeStudentController.php#L177-L214) | `DB::transaction` -> `Student::lockForUpdate()` -> `StudentProgramProfile::lockForUpdate()` | Re-cek `resolveProgramType($lockedStudent) === 'inklusi'` pasca-lock | Mengembalikan `null` -> `403` bersih tanpa write | **PASS** |
| `MeStudentController::submitMutabaah()` | [`MeStudentController.php:254-293`](file:///home/j1nkisaragi/projects/SMPLABUMFIXREV/apps/api/app/Http/Controllers/Api/V1/MeStudentController.php#L254-L293) | `DB::transaction` -> `Student::lockForUpdate()` -> `StudentProgramProfile::lockForUpdate()` | Re-cek `resolveProgramType($lockedStudent) === 'tahfidz'` pasca-lock | Mengembalikan `null` -> `403` bersih tanpa write | **PASS** |

**Verifikasi Mekanisme Worker & `pg_backend_pid()` ([`Tier2PostgreSqlConcurrencyTest.php:377-445,1085-1314`](file:///home/j1nkisaragi/projects/SMPLABUMFIXREV/apps/api/tests/Concurrency/Tier2PostgreSqlConcurrencyTest.php#L1085-L1314), [`worker.php:225-268`](file:///home/j1nkisaragi/projects/SMPLABUMFIXREV/apps/api/tests/Concurrency/worker.php#L225-L268)):**
- `runParallelWorkers()` meluncurkan child OS process terpisah via `proc_open(PHP_BINARY, ...)`, membuka koneksi `pgsql` baru dan menanyakan `SELECT pg_backend_pid()` sebelum `barrier_at`, lalu `assertDistinctPgPids()` mewajibkan `2` PID berbeda pada Fase A dan `3` PID berbeda pada Fase B.
- Unique constraint `student_program_profiles_student_id_unique` tetap utuh ([migrasi `000042`:14](file:///home/j1nkisaragi/projects/SMPLABUMFIXREV/apps/api/database/migrations/2026_10_31_000042_create_student_program_profiles_table.php#L14)), tidak ada nested transaction terbalik, tidak ada `SQLSTATE[23505]` atau HTTP `500`, dan rollback `422`/`403` di Fase B meninggalkan `0` data parsial.

---

## 5. Phase 5 — Isolated Baseline Verification (`MeStudentGuardianStaffPortalApiTest`)

Pengujian dilakukan pada worktree terisolasi commit `289da4f324f4f1373bd9ede2584a0bf17d166fdb` (`/tmp/smplabum-baseline-289da4f-r2`, `composer install --no-interaction --prefer-dist` tanpa symlink ke `app`/`vendor`/`tests` utama, serta konfigurasi PHPUnit sementara menunjuk database PostgreSQL terpisah `sistlabum_testing_baseline_r2` di port `5433`; seluruh artifak sementara dibersihkan setelah uji):

| Aspek Perbandingan | Isolated Baseline (`289da4f`) | Working Tree (Batch 3) | Klasifikasi |
|---|---|---|---|
| **Hasil File `MeStudentGuardianStaffPortalApiTest`** | `12 tests`, **`11 passed`**, **`1 failed`**, `98 assertions` (`2734ms`) | `12 tests`, **`11 passed`**, **`1 failed`**, `98 assertions` (`3776ms`) | **PRE-EXISTING (PROVEN)** |
| **Test Case Gagal & Baris** | `test_be_fe_portal_student_counseling_request_flow` (`line 431`) | `test_be_fe_portal_student_counseling_request_flow` (`line 431`) | Identik |
| **HTTP Response Body (`POST`/`GET`)** | Lulus (`assertCreated` & `assertOk`: `'topic' => 'Konsultasi Penjurusan IPA/IPS'` pada baris `418-429`) karena model mendekripsi lewat `SafeEncryptedCast::get()`. | Lulus identik (`lines 418-429`). | Identik |
| **Assertion DB Gagal (`L431-437`)** | `assertDatabaseHas('counseling_requests', ['topic' => 'Konsultasi Penjurusan IPA/IPS', ...])` gagal karena kolom `topic` tersimpan terenkripsi `eyJpdiI6...` (`Crypt::encryptString` via [`SafeEncryptedCast.php:30,65`](file:///home/j1nkisaragi/projects/SMPLABUMFIXREV/apps/api/app/Casts/SafeEncryptedCast.php#L65) & [`CounselingRequest.php:30`](file:///home/j1nkisaragi/projects/SMPLABUMFIXREV/apps/api/app/Models/CounselingRequest.php#L30) dari commit `9d9dcd3`). | Gagal identik (`assertDatabaseHas` mendapat `topic = eyJpdiI6...`). | Identik |

---

## 6. Phase 6 — Regression Suite & Audit Verification

Seluruh pengujian di bawah dijalankan pada PostgreSQL `127.0.0.1:5433` (`sistlabum_testing`) pada state working tree terbaru:

| Suite / Audit | Hasil | Detail Teramati | Status |
|---|---|---|---|
| **17 File Regresi & Keamanan Batch 2/3** (`Batch3SecurityHardeningTest`, `ExtracurricularTest`, `DownloadTest`, `TeacherProgramKhususTest`, `ProgramKhususHardeningTest`, `ProgramKhususStudentTest`, `StudentProgramProfileTest`, `MeStudentDashboardMultiProgramTest`, `TahfidzPerSurahAndEraporTest`, `Batch2MultiSchoolIsolationTest`, `FileStorageIdorTest`, `FileStorageTest`, `FileUploadSecurityTest`, `LmsTest`, `TeacherMaterialSecurityFeatureTest`, `TeacherLmsAndHomeroomTier2BTest`, `GuestSignatureTest`) | `147/147` passed, `858` assertions (`16.81s`) | `0` fail, `0` err, `0` skipped | **PASS** |
| **PostgreSQL Multi-Process Concurrency (`--testsuite=Concurrency`)** | `12/12` passed, `156` assertions (`13.22s`) | Seluruh `12` test termasuk `test_batch3_conc_upsert_student_program_report_is_atomic_under_parallel_pg_lock` lulus penuh | **PASS** |
| **Laravel Pint (`--test` pada `11` file PHP diubah/dibuat)** | Exit `0` | `0` pelanggaran formatting | **PASS** |
| **`MeStudentGuardianStaffPortalApiTest`** | `11/12` passed, `1` failed (`98` assertions) | `1` gagal identik di baseline `289da4f` pada `test_be_fe_portal_student_counseling_request_flow` | **PRE-EXISTING (PROVEN)** |
| **`ApiRouteAuthorizationAuditTest`** | `1/3` passed, `2` failed (`3` assertions) | `activate-guardian`, `public/complaints/attachments/*`, dan `auth/2fa/*` identik di baseline `289da4f` | **PRE-EXISTING (PROVEN)** |
| **Full Backend Suite lainnya & Frontend `apps/web`** | Tidak dijalankan dalam sesi review ini | `0` file di `apps/web/` berubah di Batch 3 | **NOT RUN** |

---

## 7. Residual Findings (Di Luar Scope Remediasi Ini — Tidak Berubah)

- **F-04 (`LOW`) – F-07 (`LOW`):** Sesuai keputusan operator pada instruksi remediasi, temuan rendah non-blocking pada [`BATCH-3-INDEPENDENT-FINAL-REVIEW.md`](file:///home/j1nkisaragi/projects/SMPLABUMFIXREV/docs/security/BATCH-3-INDEPENDENT-FINAL-REVIEW.md) tetap tercatat sebagai residual findings dan tidak dimodifikasi pada batch ini.
- Catatan pre-existing non-Batch-3 yang sudah terverifikasi baseline: `ApiRouteAuthorizationAuditTest` (2 whitelist/throttle) dan `MeStudentGuardianStaffPortalApiTest::test_be_fe_portal_student_counseling_request_flow` (1 assertion plaintext pasca `9d9dcd3`).

---

**Siap ditindaklanjuti ke tahap staging dan commit gabungan Batch 2 + Batch 3 setelah persetujuan operator.**
