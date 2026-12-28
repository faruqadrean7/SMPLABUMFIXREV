# SISTLABUM · Bukti Pelaksanaan Audit & Rencana Kerja ERP-18

**Dokumen:** `ERP-AUD-01-BUKTI` · **Acuan:** [SISTLABUM-ERP-18-ACUAN.md](./SISTLABUM-ERP-18-ACUAN.md)  
**Revisi dasar:** `HEAD 0b1daa3` (salinan kerja lokal, belum dikomit/push)  
**Status keseluruhan:** **Tahap 0–6 selesai pada aplikasi lokal & Tahap 7 suite otomatis lulus (1.925 tes lulus).**  
**Status rilis produksi:** **Ditahan (release hold)** sampai integrasi worker antar-layanan, E2E browser/uji beban di server terisolasi, unit test Android, dan UAT sekolah selesai.

---

## 1. Ringkasan Hasil Uji Otomatis

| Lingkup | Perintah Uji | Hasil |
|---|---|---|
| Laravel Unit (`apps/api`) | `cd apps/api && php vendor/bin/phpunit --testsuite Unit` | **6/6 lulus** (43 asersi, 207 ms) |
| Laravel Feature (`apps/api`) | baseline suite sebelumnya + `php artisan test --filter='CbtRustIntegrationTest|CbtAccessControlTest|ExamPublishGradebookTest'` | **baseline 1.893/1.893 lulus; regresi terkait 13/13 lulus** (termasuk 3 test integrasi baru) |
| Rust CBT (`apps/cbt-api`) | `cargo fmt --manifest-path apps/cbt-api/Cargo.toml -- --check && cargo clippy --manifest-path apps/cbt-api/Cargo.toml --all-targets -- -D warnings && cargo test --manifest-path apps/cbt-api/Cargo.toml` | **fmt lulus, clippy 0 warning, 27/27 tes lulus** |
| Web Typecheck (`apps/web`) | `cd apps/web && npm run typecheck -- --incremental false` | **0 error** |
| Web Test (`apps/web`) | `cd apps/web && npx vitest run src/test/document-templates-api.test.ts` | **2/2 lulus** |
| Gaya kode PHP (`pint`) | `cd apps/api && php vendor/bin/pint --test <seluruh file baru & modifikasi>` | **passed** |

> Catatan: tidak ada klaim untuk Playwright E2E live, uji beban 500 rapor < 10 menit, atau Android unit test (`NO-SOURCE`) karena belum dijalankan pada lingkungan server uji terisolasi.

---

## 2. Bukti Penyelesaian per Tahap

### Tahap 0 · `QA-00` (Baseline)
- Revisi lokal terverifikasi di `HEAD 0b1daa3` dengan perubahan CBT lokal yang belum dikomit.
- Titik kode untuk `ERP-01` s.d. `ERP-06` terverifikasi langsung pada sumber.

### Tahap 1 · Perbaikan Temuan P0/P1 (`ERP-01` s.d. `ERP-06`)

| ID | Status | Perubahan Utama | Bukti Uji |
|---|---|---|---|
| **ERP-01** | Selesai & teruji | Service terpadu [StudentGraduationService.php](../../apps/api/app/Services/StudentAffairs/StudentGraduationService.php) dipakai bersama oleh [PromotionService.php](../../apps/api/app/Services/PromotionService.php) dan [KesiswaanService.php](../../apps/api/app/Services/StudentAffairs/KesiswaanService.php). Default `lainnya`, enum status alumni SMP tidak lagi menerima `kuliah`, dan form hanya menyediakan status yang relevan untuk lulusan SMP. Rollback kelulusan massal tidak lagi menghapus record `Alumni`. Migrasi eksplisit [2026_12_27_000008_normalize_legacy_smp_alumni_status.php](../../apps/api/database/migrations/2026_12_27_000008_normalize_legacy_smp_alumni_status.php) memetakan status legacy `kuliah` ke `lainnya` tanpa mengarang tujuan studi. | `PromotionTest::test_erp_01_mass_graduation_uses_neutral_status_and_rollback_preserves_alumni`, `AlumniAndTracerTest::test_be_hum_02_smp_alumni_status_rejects_kuliah_and_defaults_to_lainnya` (lulus) |
| **ERP-02** | Selesai (producer + delivery Rust–Laravel) | [grading.rs](../../apps/cbt-api/src/grading.rs) membuat job/outbox atomik dan unik per job. Worker [integration.rs](../../apps/cbt-api/src/integration.rs) mengirim item ke endpoint private Laravel dengan bearer service token, retry eksponensial terbatas, dan receipt. Laravel memvalidasi sekolah/ujian/peserta, periode/komponen, lalu menulis melalui `GradeRecorder` dan menyimpan hash idempotensi. | `grading::tests::erp_02_sync_idempotency_key_uses_result_version`, `integration::tests::erp_02_retries_are_bounded`, `CbtRustIntegrationTest` (3/3 lulus) |
| **ERP-03** | Selesai (sync Laravel → Rust) | Migrasi [0008_cbt_school_access_locks.sql](../../apps/cbt-api/migrations/0008_cbt_school_access_locks.sql) + guard sesi tetap aktif. Worker Rust menarik perubahan dari endpoint private Laravel menggunakan cursor persisten [0009_cbt_integration_cursor.sql](../../apps/cbt-api/migrations/0009_cbt_integration_cursor.sql) dan melakukan upsert berbasis `updated_at`; sesi aktif/terkunci tidak diputus. | `db::tests::erp_03_migration_defines_school_access_locks_table`, `session::tests::erp_03_school_lock_blocks_new_sessions_but_preserves_active_sessions`, `integration::tests::erp_03_lock_cursor_name_is_stable`, `CbtRustIntegrationTest` (lulus) |
| **ERP-04** | Selesai (audit & scoping) | Sidebar di [admin-sidebar.tsx](../../apps/web/src/components/shell/admin/admin-sidebar.tsx#L209) tetap terfilter `isItemVisible(item)`. Batch generate di [ReportCardService.php](../../apps/api/app/Services/ReportCardService.php#L179) tidak lagi memuat `ReportDescriptionTemplate::all()`, melainkan dibatasi hanya ke `subject_id` pada batch terkait. | `ReportCardTest` & `CbtAccessControlTest` (22/22 lulus) |
| **ERP-05** | Selesai & teruji | Migrasi aditif [2026_12_27_000002_add_issued_snapshot_to_tu_service_requests_table.php](../../apps/api/database/migrations/2026_12_27_000002_add_issued_snapshot_to_tu_service_requests_table.php), kolom `issued_snapshot` di [TuServiceRequest.php](../../apps/api/app/Models/TuServiceRequest.php), pembekuan metadata saat terbit di [TataUsahaService.php](../../apps/api/app/Services/TataUsaha/TataUsahaService.php) dan [ReportPdfRenderer.php](../../apps/api/app/Services/Academic/ReportPdfRenderer.php). | `TataUsahaTest::test_erp_05_issued_tu_certificate_snapshot_is_frozen_after_profile_and_principal_change` (lulus) |
| **ERP-06** | Selesai & teruji | Filter rentang tanggal (`start_date` default hari ini, `end_date` opsional) diterapkan sebelum `orderBy()->limit(...)` di [MeStudentPortalController.php](../../apps/api/app/Http/Controllers/Api/V1/Student/MeStudentPortalController.php#L205). | `StudentLmsPortalIntegrationTest::test_erp_06_student_calendar_filters_date_range_before_limit` (lulus) |

**Hygiene tambahan:** Error `clippy::len-zero` di [proctor.rs](../../apps/cbt-api/src/proctor.rs#L392) sudah diperbaiki.

### Tahap 2 · Template Dokumen (`TPL-00`, `TPL-01`, `TPL-02`)
- **Skema & Model:** [2026_12_27_000003_create_document_templates_tables.php](../../apps/api/database/migrations/2026_12_27_000003_create_document_templates_tables.php), [DocumentTemplate.php](../../apps/api/app/Models/DocumentTemplate.php), [DocumentTemplateVersion.php](../../apps/api/app/Models/DocumentTemplateVersion.php), [DocumentTemplateApproval.php](../../apps/api/app/Models/DocumentTemplateApproval.php).
- **Backend API & Keamanan:** [DocumentTemplateService.php](../../apps/api/app/Services/DocumentTemplateService.php), [DocumentTemplateController.php](../../apps/api/app/Http/Controllers/Api/V1/DocumentTemplateController.php), [document_templates.php](../../apps/api/routes/api/document_templates.php).
  - Menolak variabel asing, HTML mentah, ekspresi kode (`{{ }}`, `@php`, `<?php`, `eval(`), dan URL eksternal.
  - Pratinjau memakai watermark `PRATINJAU CONTOH` tanpa menerbitkan nomor resmi.
  - Maksimal 1 versi aktif per `(school_id, doc_type)`; versi non-draft terkunci (wajib klon).
  - Izin terpisah per domain (`academic.report.manage` vs `tata_usaha.manage` vs `executive.approval.manage`).
- **UI Web Bersama & Rute Admin:**
  - [document-templates-api.ts](../../apps/web/src/features/document-templates/document-templates-api.ts)
  - [document-template-editor.tsx](../../apps/web/src/features/document-templates/document-template-editor.tsx)
  - [report-templates/page.tsx](../../apps/web/src/app/(admin)/admin/academic/report-templates/page.tsx)
  - [letter-templates/page.tsx](../../apps/web/src/app/(admin)/admin/tata-usaha/letter-templates/page.tsx)
  - Tautan sidebar ditambahkan di [navigation.ts](../../apps/web/src/lib/rbac/navigation.ts).
- **Bukti uji:** [DocumentTemplateTest.php](../../apps/api/tests/Feature/DocumentTemplateTest.php) (3/3 lulus, 40 asersi) & [document-templates-api.test.ts](../../apps/web/src/test/document-templates-api.test.ts) (2/2 lulus).

### Tahap 3 · Perluasan Existing (`EXT-01`, `EXT-02`, `EXT-03`)
- **`EXT-01`**: Kelulusan & alumni disatukan di `StudentGraduationService` (`ERP-01`).
- **`EXT-02`**: Penjagaan anti-duplikasi manfaat beasiswa aktif per `(student_id, program_name, academic_year_label)` di [KesiswaanService.php](../../apps/api/app/Services/StudentAffairs/KesiswaanService.php).
- **`EXT-03`**: Endpoint kalender gabungan read-only `GET /api/v1/calendar/unified` di [UnifiedCalendarController.php](../../apps/api/app/Http/Controllers/Api/V1/UnifiedCalendarController.php) (menggabungkan `academic_calendar`, `school_event`, dan `tu_agenda` dengan `source_type` + `source_id`).
- **Bukti uji:** [Stage3ExtensionsTest.php](../../apps/api/tests/Feature/Stage3ExtensionsTest.php) + `KesiswaanTest` + `MasterWorkspaceIntegrationTest` (lulus).

### Tahap 4 · Modul 18 Helpdesk (`INT-18`)
- **Skema & Model:** [2026_12_27_000004_create_helpdesk_tables.php](../../apps/api/database/migrations/2026_12_27_000004_create_helpdesk_tables.php), [HelpdeskTicket.php](../../apps/api/app/Models/HelpdeskTicket.php), [HelpdeskTicketEvent.php](../../apps/api/app/Models/HelpdeskTicketEvent.php).
- **API & Aturan:** [HelpdeskService.php](../../apps/api/app/Services/HelpdeskService.php), [HelpdeskController.php](../../apps/api/app/Http/Controllers/Api/V1/HelpdeskController.php), [helpdesk.php](../../apps/api/routes/api/helpdesk.php).
  - Unik `(school_id, unit_code, ticket_no)`, tolak aduan sensitif/BK dari antrean umum, isolasi pemohon & sekolah, siklus `assign → transfer → return → resolve`.
- **Bukti uji:** [HelpdeskTest.php](../../apps/api/tests/Feature/HelpdeskTest.php) (2/2 lulus, 21 asersi).

### Tahap 5 · Modul 17 Perencanaan & Program (`INT-17`)
- **Skema & Model:** [2026_12_27_000005_create_planning_tables.php](../../apps/api/database/migrations/2026_12_27_000005_create_planning_tables.php), [PlanningProgram.php](../../apps/api/app/Models/PlanningProgram.php), [PlanningActivity.php](../../apps/api/app/Models/PlanningActivity.php).
- **API & Aturan:** [PlanningService.php](../../apps/api/app/Services/PlanningService.php), [PlanningController.php](../../apps/api/app/Http/Controllers/Api/V1/PlanningController.php), [planning.php](../../apps/api/routes/api/planning.php).
  - Revisi program menaikkan `revision_no` tanpa mengubah jurnal keuangan; `GET /api/v1/planning/budget-summary` mendeduplikasi pos `rkas_code`.
- **Bukti uji:** [PlanningTest.php](../../apps/api/tests/Feature/PlanningTest.php) (1/1 lulus, 14 asersi).

### Tahap 6 · Modul 16 Mutu & Akreditasi (`INT-16`)
- **Skema & Model:** [2026_12_27_000006_create_quality_tables.php](../../apps/api/database/migrations/2026_12_27_000006_create_quality_tables.php), [QualityIndicator.php](../../apps/api/app/Models/QualityIndicator.php), [QualityEvidence.php](../../apps/api/app/Models/QualityEvidence.php), [QualityFinding.php](../../apps/api/app/Models/QualityFinding.php).
- **API & Aturan:** [QualityService.php](../../apps/api/app/Services/QualityService.php), [QualityController.php](../../apps/api/app/Http/Controllers/Api/V1/QualityController.php), [quality.php](../../apps/api/routes/api/quality.php).
  - Tolak sumber sensitif (`bk_case`, `counseling`, `complaint_sensitive`, `uks_medical`), tolak verifikasi bukti kedaluwarsa, alasan wajib saat menolak, temuan tertaut ke `planning_programs` (`INT-17`).
- **Bukti uji:** [QualityTest.php](../../apps/api/tests/Feature/QualityTest.php) (1/1 lulus, 100% lulus bersama regresi Feature).

### Tahap 7 · Verifikasi & Regresi (`QA-01`)
- Seluruh suite lokal lulus tanpa regresi (detail angka pada Bagian 1).
- Seluruh rute baru terdaftar di [api.php](../../apps/api/routes/api.php).

---

## 3. Daftar Item Terbuka Sebelum Rilis Produksi

| Item | Status | Pemilik / Tindakan |
|---|---|---|
| Worker konsumen `grade.sync.requested` (`ERP-02`) | Selesai di kode, perlu staging | Isi env service token, jalankan migration, dan buktikan E2E pada PostgreSQL staging |
| Sinkronisasi `cbt_access_controls` → `cbt_school_access_locks` (`ERP-03`) | Selesai di kode, perlu staging | Isi env service token, jalankan worker Rust, dan buktikan cursor/restart pada PostgreSQL staging |
| Kandidat koreksi historis alumni lama (`ERP-01`) | Menunggu persetujuan | Audit data `kuliah`/`lanjut_studi` lama bersama sekolah (tanpa ubah otomatis) |
| UI halaman admin modul 16, 17, 18 | Selesai untuk MVP | [AdminErpWorkspace](../../apps/web/src/features/admin-erp/admin-erp-workspace.tsx) dan rute `/admin/quality`, `/admin/planning`, `/admin/helpdesk` tersedia dengan state loading/kosong/error, form inti, aksi status, dan permission sidebar. |
| Playwright E2E (68 skenario / `E2E-01`–`10`) & uji beban | Terbuka | Jalankan di server uji terisolasi (2 sekolah, 2 keluarga, 2 semester) |
| Unit test Android (`apps/mobile`) | Terbuka | Tambah pengujian unit & uji perangkat/emulator |
| UAT & keputusan resmi sekolah | Terbuka | Sahkan format rapor, redaksi/nomor surat, kebijakan sesi CBT aktif, instrumen mutu, & aturan anggaran |
