# BATCH 9 — TEST REPORT

Semua angka di bawah berasal dari eksekusi nyata pada sesi ini (1 Desember 2026, WIB).
Tidak ada hasil yang diperkirakan atau disalin dari laporan sebelumnya.

Environment:
- PHP 8.4.28 (NTS), Node v22.23.5, npm 10.9.9
- PostgreSQL 17.12 pada `127.0.0.1:5433`, database `sistlabum_testing` (bukan `sistlabum_db`)
- `phpunit.xml` mengunci `DB_DATABASE=sistlabum_testing` (`force="true"`)

---

## 1. Backend

| # | Command | Exit | Hasil |
|---|---|---|---|
| B1 | `php -l app/Services/Rpt/DashboardService.php` (+3 file lain) | 0 | No syntax errors |
| B2 | `DB_PORT=5433 php artisan test --filter=Batch8ADashboardFoundationTest` | **0** | 10 test, 53 assertion, 3.3 s |
| B3 | `DB_PORT=5433 php artisan test --filter=Batch9DashboardCompletionTest` | **0** | 8 test (bagian dari 72 di B4) |
| B4 | `DB_PORT=5433 php artisan test tests/Feature/Rpt/` | **0** | **73 test, 346 assertion**, 10,2 s (dijalankan 4× — 73/73 setiap kali) |
| B5 | `DB_PORT=5433 php artisan test <daftar lengkap regression CI>` | **0** | **154 test, 1188 assertion**, 28.0 s |
| B6 | `pint --test` (scope: DashboardService, ApprovalService, `Api/V1/Rpt`, `tests/Feature/Rpt`) | **0** | passed |
| B7 | `php artisan route:list --path=dashboard/executive` | 0 | 10 route terdaftar (termasuk `drilldown`) |

Daftar B5 (sama dengan gate CI): `HealthCheckTest`, `Auth/LoginTest`, `Auth/RoleEnsureSystemRoleTest`,
`Academic/GradeRecorderTransactionTest`, `Sys/QueueAfterCommitTest`, `Audit/ApiRouteAuthorizationAuditTest`,
`Security/Batch3SecurityHardeningTest`, `Security/Batch4SecurityHardeningTest`,
`Security/Batch6aP1RemediationTest`, `Security/Batch2MultiSchoolIsolationTest`,
`Teacher/TeacherFacilityBookingFeatureTest`, `Teacher/TeacherGapRemediationFeatureTest`,
`Backend/Phase4RouteHarmonizationTest`, `Sar/FacilityAndBookingTest`,
`Sar/FacilityBookingConcurrencyTest`, `Cbt/QuestionBankTest`, `Integration`.

### Test baru pada sesi ini — `Batch9DashboardCompletionTest` (8 test)

| Test | Mengunci perilaku |
|---|---|
| `test_approval_counts_are_consistent_with_queue_items` | `counts` (izin 1, fasilitas 1, e-rapor 1) = isi antrean (3 item, 3 kategori) |
| `test_super_admin_school_filter_scopes_approval_queue` | filter `school_id` berlaku pada item, bukan hanya angka |
| `test_trends_expose_grades_and_journal_series` | `grades_daily`/`journals_daily` = `days` titik; nilai 88.5 & 1 jurnal hari ini |
| `test_drilldown_students_respects_tenant_scope_and_pagination` | total 3, 2 baris/hal, siswa tenant B tidak muncul, `school_id` URL diabaikan |
| `test_drilldown_attendance_unrecorded_lists_only_missing_students` | hanya siswa tanpa presensi hari ini (P2) |
| `test_drilldown_rejects_unknown_metric_and_non_executive_users` | metric tak dikenal → 422; role `teacher` → 403 |
| `test_activity_feed_supports_entity_filter` | `?entity=grades` → total 1 |
| `test_dashboard_overview_query_budget` | overview cold cache ≤ 15 query (terukur **14**) |

---

## 2. Frontend

| # | Command | Exit | Hasil |
|---|---|---|---|
| F1 | `npx tsc --noEmit` | **0** | tanpa error |
| F2 | `npx next lint --file <6 file tersentuh>` | **0** | "No ESLint warnings or errors" |
| F3 | `npx next lint` (seluruh app) | 0 | hanya warning pre-existing (exhaustive-deps, `no-img-element`) di file lain |
| F4 | `npx vitest run` | **0** | **124 file, 1080 test lulus**, 96 s |
| F5 | `npx next build` | **0** | `/admin` 16.9 kB route / 160 kB first load; shared JS 87.3 kB |

### Test komponen — `batch9-admin-command-center.test.tsx` (11 test)

| Test | Cakupan |
|---|---|
| menampilkan KPI dari API | 742 / 48 / 27 / 94,3 % / 3 |
| filter tahun ajaran → API | `academic_year_id` terkirim |
| alert + activity dari data nyata | teks alert & aktor audit |
| aksi Setujui → endpoint review | `reviewApproval('appr-1', {action:'approve'})` |
| pagination aktivitas | memanggil `page: 2` |
| grafik analitik | `role="img"` + tabel fallback |
| error total | "Dashboard gagal dimuat" + tombol retry |
| **KPI → drill-down** | dialog terbuka, baris "Siswa 1001", "12 baris", `per_page: 10` |
| **drill-down paginasi + Escape** | `page: 2` terkirim; Escape menutup dialog |
| **grafik akademik & jurnal** | dua `role="img"` baru |
| **tab persetujuan** | "Pengesahan e-rapor" tampil |

---

## 3. Governance & deployment

| # | Command | Exit | Hasil |
|---|---|---|---|
| G1 | `bash deploy/tests/test_deployment_safety.sh` | 0 | 24 lulus, 0 gagal |
| G2 | `bash deploy/tests/test_workflow_governance.sh` | 0 | 26 lulus, 0 gagal |
| G3 | `python3 -c "yaml.safe_load(open('.github/workflows/ci.yml'))"` | 0 | struktur valid |

---

## 4. Yang TIDAK dijalankan (dan alasannya)

| Item | Status | Alasan |
|---|---|---|
| GitHub Actions run | **PENDING PUSH** | Commit/push dilarang; konfigurasi hanya tervalidasi statis |
| `php artisan test` seluruh `tests/` (bukan hanya daftar CI) | Tidak dijalankan penuh | Suite penuh mencakup test yang memerlukan layanan eksternal dan memakan waktu jauh melebihi batas sesi; daftar gate CI + seluruh `tests/Feature/Rpt/` sudah mencakup semua area yang disentuh |
| Playwright E2E | Tidak dijalankan | Butuh server web + API + sesi login |
| Screenshot UI | NOT CAPTURED | Tidak ada staging aman |
| Profiling p50/p95/p99 | NOT MEASURED | Tidak ada dataset representatif |

---

## 5. Kesimpulan

- Tidak ada test yang gagal pada seluruh suite yang dijalankan.
- Tidak ada assertion yang dihapus/dilonggarkan; 8 test baru ditambahkan untuk defect yang diperbaiki.
- Klaim "CI lulus" **tidak** dibuat — runtime CI masih menunggu push.

## 6. Flaky test yang diperbaiki

`DashboardTest::test_be_rpt_02_cbt_live_metrics_are_not_cached_while_executive_aggregates_are_cached`
sempat gagal 1× saat suite dijalankan berulang: dua request yang melewati batas detik menghasilkan
`cached_at` berbeda. Ini flake pada test, bukan bug cache.

Perbaikan: `Carbon::setTestNow(Carbon::create(2026, 12, 1, 8, 0, 0, 'Asia/Jakarta'))` + `finally` reset.
Verifikasi: 5/5 run tunggal lulus, suite penuh 72/72 lulus dua kali berturut-turut.
