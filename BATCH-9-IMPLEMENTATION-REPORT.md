# BATCH 9 — IMPLEMENTATION REPORT

Repo: `faruqadrean7/SMPLABUMFIXREV` · Branch: `develop`
Baseline HEAD: `6e5772410d409c215682c4f63a550c6e099d0661` (tidak berubah — tidak ada commit)
Mode: implementasi + validasi lokal (tanpa commit/push/merge/deploy)
Tanggal eksekusi: 1 Desember 2026 (WIB)

---

## 1. Ringkasan

Batch 9 tidak berhenti di audit. Working tree Batch 8A–8E diverifikasi ulang terhadap **PostgreSQL 17
yang benar-benar berjalan** di mesin ini, ditemukan **10 defect**, semuanya diperbaiki dan diberi
regression test.

Hasil terukur pada sesi ini:

| Area | Hasil |
|---|---|
| `php artisan test --filter=Batch8ADashboardFoundationTest` | 10 test, 53 assertion — exit **0** |
| `php artisan test tests/Feature/Rpt/` | 73 test, 346 assertion — exit **0** |
| Backend regression suite (daftar lengkap CI) | 154 test, 1188 assertion — exit **0** |
| `npx vitest run` (apps/web) | 124 file, **1080 test** — exit **0** |
| `npx tsc --noEmit` | exit **0** |
| `npx next build` | exit **0** — `/admin` 16.9 kB (160 kB first load) |
| `pint --test` (scope dashboard RPT) | **passed** |
| `test_deployment_safety.sh` / `test_workflow_governance.sh` | 24 / 26 test — lulus |
| Latency p95 API | **NOT MEASURED** (lihat laporan performa) |
| Runtime CI GitHub Actions | **PENDING** — perubahan belum di-push (dilarang) |

### Koreksi terhadap klaim Batch 9 sebelumnya

Audit menemukan tiga hal yang perlu dikoreksi dari percobaan Batch 9 sebelumnya:

1. **`phpunit.xml`**: `force="true"` dihapus dari **semua** `DB_*`. Itu memang meloloskan blocker lokal,
   tetapi sekaligus menghapus pagar yang mencegah test diarahkan ke database lain — di mesin ini `.env`
   berisi `DB_DATABASE=sistlabum_db` (produksi) dan `DB_PORT=5433`. Pagar sudah dikembalikan
   (lihat D7).
2. **Angka persetujuan** tidak konsisten dengan isi antrean (D1) dan filter sekolah tidak berlaku pada
   item antrean (D2).
3. **Drill-down belum ada** dalam bentuk apa pun — kartu KPI hanya menaut ke halaman modul tanpa konteks
   (D5). Itu sudah diimplementasikan penuh sekarang.

---

## 2. Matriks fitur (kondisi AKHIR)

| Fitur | Backend | API | Frontend | Test | Status |
|---|---|---|---|---|---|
| Executive overview | `computeExecutiveOverview()` — cache 120 s, tenant-scoped | `GET /dashboard/executive/overview` | 4 kartu KPI | Batch8A + FE | SELESAI |
| Attendance KPI | `computeAttendanceToday()` — denominator siswa aktif berkelas, `count(distinct student_id)` | `GET .../attendance` | KPI + rincian status | Batch8A (dedup, denominator) | SELESAI |
| Academic KPI | `computeAcademicProgress()` — jurnal & komponen nilai per periode | `GET .../academic` | KPI jurnal/penilaian + rerata per tingkat | Batch8A | SELESAI |
| Global period filter | `resolveExecutiveContext()` — validasi kepemilikan AY/semester | query `school_id`, `academic_year_id`, `semester_id` | `filter-bar.tsx`, persist `sessionStorage` | FE (filter→API) + BE (422 lintas tenant) | SELESAI |
| Analytics/chart | `getExecutiveTrends()` — 5 seri nyata | `GET .../trends?days=` | `charts.tsx` (SVG) + tabel fallback | Batch9 (seri nilai & jurnal) | SELESAI |
| Approval center | `getExecutiveApprovals()` + `ApprovalService` | `GET .../approvals`, `POST /approvals/{id}/review` | `approval-center.tsx` | Batch9 (konsistensi angka↔antrean) | SELESAI |
| Alert center | `getExecutiveAlerts()` — 6 jenis alert dari kondisi nyata | `GET .../alerts` | `alert-center.tsx` (severity teks + ikon) | FE | SELESAI |
| Activity feed | `getExecutiveActivity()` — kolom aman + filter | `GET .../activity` | `activity-feed.tsx` + pagination | Batch9 (filter entity) | SELESAI |
| Drill-down | `getExecutiveDrilldown()` — 5 metrik, paginasi server | `GET .../drilldown?metric=` | `drill-down.tsx` (dialog) | Batch9 (4 test) | SELESAI |
| Role-based workspace | `hasPermission()` + `ADMIN_NAV_SECTIONS` | — | `/admin` adaptive workspace | `tier32-web-shell-rbac.test.tsx` | SELESAI |
| Tenant isolation | `resolveExecutiveContext()` + scoping per query | — | — | Batch8A + Batch9 | SELESAI |
| Cache isolation | `cache_suffix` = school+AY+semester+tanggal | — | — | Batch8A (`Cache::flush()` antar tenant) | SELESAI |

---

## 3. Defect yang ditemukan dan diperbaiki

### D1 — Angka "Persetujuan menunggu" tidak sama dengan isi antrean
`getExecutiveApprovals()` menghitung izin hanya berstatus `menunggu`, sedangkan
`ApprovalService::getPendingApprovals()` memakai `menunggu|diajukan|pending` → KPI bisa lebih kecil
dari jumlah baris yang tampil. `achievements` ikut dijumlahkan ke `total` padahal tidak pernah ada di
antrean (tidak ada aksi), dan `report_cards` ada di antrean tetapi tidak dihitung sama sekali.

**Perbaikan** (`DashboardService.php`): status kanonik disamakan; `counts.report_cards` ditambahkan;
`total` = izin + fasilitas + e-rapor (item yang benar-benar dapat diputuskan); `achievements` tetap
dilaporkan sebagai metrik informasi dengan tautan ke modul Kesiswaan (bukan tombol palsu).
**Test**: `test_approval_counts_are_consistent_with_queue_items`.

### D2 — Filter sekolah global tidak berlaku pada item antrean
Untuk `super_admin`, `counts` mengikuti `school_id` filter tetapi `items` selalu memakai `school_id`
akun (biasanya `null` → seluruh tenant), sehingga panel menampilkan pengajuan sekolah lain.

**Perbaikan**: `ApprovalService::getPendingApprovals(Request, ?string $schoolIdOverride = null)` dengan
override **hanya untuk `super_admin`**; non-super-admin tetap terkunci ke sekolah akunnya.
**Test**: `test_super_admin_school_filter_scopes_approval_queue`.

### D3 — Tautan KPI mati (`href="#persetujuan"`)
Kartu "Persetujuan menunggu" menunjuk anchor yang tidak ada di DOM.
**Perbaikan**: `onClick` → drill-down `pending-approvals`.

### D4 — Analitik tanpa seri akademik & penyelesaian pembelajaran
**Perbaikan**: `grades_daily` (rata-rata + jumlah nilai per hari) dan `journals_daily` (jurnal mengajar
per hari), dihitung dari `grades` dan `journals` dengan scoping sekolah/tahun ajaran; dua grafik baru +
tabel fallback.
**Test**: `test_trends_expose_grades_and_journal_series`.

### D5 — Tidak ada drill-down
**Perbaikan**: `GET /api/v1/dashboard/executive/drilldown` dengan 5 metrik (`students`,
`attendance-unrecorded`, `syllabus-incomplete`, `grading-incomplete`, `pending-approvals`).
Seluruh query memakai konteks `resolveExecutiveContext()`, sehingga `school_id` dari URL tidak bisa
dipakai membaca tenant lain. Metrik tak dikenal → 422; non-eksekutif → 403.
**Test**: 4 test (scope, paginasi, daftar presensi kosong, guard).

### D6 — Activity feed tidak bisa difilter
**Perbaikan**: parameter `action` (prefix) dan `entity` (persis).
**Test**: `test_activity_feed_supports_entity_filter`.

### D7 — `phpunit.xml` melemahkan pagar database uji (risiko produksi)
**Perbaikan**: `force="true"` dikembalikan untuk `DB_CONNECTION`, `DB_HOST`, `DB_DATABASE`,
`DB_USERNAME`, `DB_SSLMODE`; hanya `DB_PORT` dan `DB_PASSWORD` dibiarkan dapat di-override agar cluster
lokal (5433) tetap terpakai. `DB_DATABASE` kini secara struktural tidak bisa menunjuk `sistlabum_db`.

### D8 — Halaman persetujuan menelan error approve
`catch { /* Fallback */ }` → kegagalan tidak terlihat. **Perbaikan**: error ditampilkan di banner.

### D9 — Sisa nesting mati di `executive-api.ts`
Blok `{ { ... } }` setelah mock fallback dibuang. **Perbaikan**: file dibersihkan, perilaku sama.

### D10 — CI tidak memvalidasi dashboard RPT & tidak menjaga gaya kode
**Perbaikan** pada step yang sudah ada (bukan workflow baru): Pint ter-scope + filter
`Batch9DashboardCompletionTest`. Service container PostgreSQL 17, health check, dan SHA action yang
di-pin tidak diubah.

### D11 — Test cache dashboard flaky (gagal ~1 dari 5 run)
`DashboardTest::test_be_rpt_02_cbt_live_metrics_are_not_cached_while_executive_aggregates_are_cached`
membandingkan `cached_at` dari dua request. Karena `cached_at` dihitung per request, dua request yang
melewati batas detik menghasilkan timestamp berbeda → gagal padahal cache benar.

**Perbaikan**: waktu dibekukan (`Carbon::setTestNow()` + `finally` reset) sehingga assertion menguji
cache, bukan jam. Diverifikasi 5/5 run lulus, lalu suite penuh 72/72 dua kali berturut-turut.

### Defect yang sudah diperbaiki pada Batch 9 sebelumnya (diverifikasi ulang di sini)
- `getExecutiveApprovals()` memfilter `leave_requests.school_id` — kolom tidak ada → endpoint 500.
  Kini scoping lewat `whereHas('student'|'requester', school_id)`; diverifikasi test.
- `executive-mock-data.ts` + `executeWithMockFallback` (angka karangan 742 siswa / 96,4 %,
  `ppdbTargetQuota ?? 120`) → dihapus. Diverifikasi: file tidak lagi ada, `ppdbTargetQuota: number | null`.

---

## 4. Daftar file

### Dibuat
| File | Isi |
|---|---|
| `apps/web/src/features/reports/dashboard/command-center.tsx` | Pusat kendali: banner, filter, 4 tab, 8 KPI, grafik, approval, alert, aktivitas |
| `apps/web/src/features/reports/dashboard/filter-bar.tsx` | Filter global + reset + refresh |
| `apps/web/src/features/reports/dashboard/kpi-card.tsx` | Kartu KPI: loading/error/link/drill-down |
| `apps/web/src/features/reports/dashboard/charts.tsx` | `TrendChart` (SVG), `BarList`, `ChartTableFallback` |
| `apps/web/src/features/reports/dashboard/approval-center.tsx` | Antrean + aksi approve/reject |
| `apps/web/src/features/reports/dashboard/alert-center.tsx` | Peringatan operasional |
| `apps/web/src/features/reports/dashboard/activity-feed.tsx` | Feed audit + pagination |
| `apps/web/src/features/reports/dashboard/drill-down.tsx` | **Baru sesi ini** — dialog drill-down |
| `apps/api/tests/Feature/Rpt/Batch9DashboardCompletionTest.php` | **Baru sesi ini** — 8 regression test |
| `apps/api/tests/Feature/Rpt/Batch8ADashboardFoundationTest.php` | 10 test fondasi |
| `apps/web/src/test/batch9-admin-command-center.test.tsx` | 11 test komponen |

### Diubah (sesi ini)
`apps/api/app/Services/Rpt/DashboardService.php` (D1,D2,D4,D5,D6 + Pint) ·
`apps/api/app/Services/Rpt/ApprovalService.php` (D2 + Pint) ·
`apps/api/app/Http/Controllers/Api/V1/Rpt/DashboardController.php` (`executiveDrilldown`) ·
`apps/api/routes/api/reports.php` (route drill-down) ·
`apps/api/phpunit.xml` (D7) ·
`apps/web/src/features/reports/types.ts` ·
`apps/web/src/features/reports/reports-api.ts` ·
`apps/web/src/features/reports/dashboard/command-center.tsx` ·
`apps/web/src/features/reports/dashboard/kpi-card.tsx` ·
`apps/web/src/features/reports/dashboard/activity-feed.tsx` ·
`apps/web/src/features/executive/executive-api.ts` (D9) ·
`apps/web/src/app/(admin)/admin/executive/approvals/page.tsx` (D8) ·
`apps/web/src/test/batch9-admin-command-center.test.tsx` ·
`.github/workflows/ci.yml` (D10)

### Dihapus
Tidak ada file dihapus pada sesi ini. Penghapusan `executive-mock-data.ts` berasal dari Batch 9
sebelumnya dan **dipertahankan** (mock eksekutif memang harus hilang).

---

## 5. Keputusan arsitektur

- **Tanpa charting library.** `package.json` tidak memuat library chart; kebutuhan hanya line/bar
  maksimum 90 titik. `TrendChart` SVG ±110 baris: 0 KB dependensi baru, aksesibel (`role="img"` +
  `aria-label` + tabel fallback), tanpa risiko kompatibilitas React 18 / Next 14.
- **Satu pusat kendali, bukan duplikat.** `/admin` = command center operasional.
  `/admin/executive` dipertahankan sebagai ringkasan pimpinan (memuat PPDB, insiden, dll. yang tidak ada
  di command center) dan `/admin/executive/approvals` sebagai antrean penuh. Tidak ada fungsi lama yang
  dihapus tanpa alasan.
- **Filter di `sessionStorage`**, bukan query string, agar bertahan antar tab tanpa memaksa dynamic
  rendering (`useSearchParams` butuh Suspense boundary di Next 14).
- **Drill-down lewat endpoint khusus**, bukan menambah parameter pada halaman modul lain, supaya
  otorisasi dan scoping tenant diperiksa ulang di backend untuk setiap daftar.

---

## 6. Yang masih terbuka

| Item | Status | Alasan |
|---|---|---|
| Runtime CI (GitHub Actions) | PENDING PUSH | Commit/push dilarang pada batch ini |
| Latency p50/p95/p99 | NOT MEASURED | Tidak ada staging + dataset representatif |
| Screenshot before/after | NOT CAPTURED | Tidak ada staging aman; kredensial produksi tidak dipakai |
| Repo-wide `pint --test` | GAGAL (pre-existing) | 25 file di luar scope (seeder, migration, beberapa test) sudah tidak pint-clean sejak sebelum Batch 8 → gate CI dibatasi ke scope RPT |
| `master_summary.pending_verifications.total` | Tidak diubah | Masih = prestasi + fasilitas (dipakai `/admin/executive`), berbeda dari `total` actionable di `/admin`. Perlu keputusan produk, bukan perubahan teknis diam-diam |
| Mock portal guru (`guru-mock-data`) | Di luar lingkup | Masih di balik flag `NEXT_PUBLIC_USE_MOCK` |

---

## 7. Kepatuhan batasan

- Tidak ada `git reset`, `git clean`, `git stash`, commit, push, merge, atau deploy.
- Tidak ada migration/perubahan pada database produksi (`sistlabum_db` tidak disentuh).
- Seluruh pengujian memakai `sistlabum_testing` pada cluster lokal port 5433.
- Perubahan Batch 8A–8E dipertahankan; tidak ada file yang dikembalikan ke baseline lama.
