# BATCH 9 — API INTEGRATION REPORT

## 1. Endpoint yang dipakai frontend

| Method | Path | Permission | Dipakai oleh |
|---|---|---|---|
| GET | `/api/v1/dashboard/executive` | `dashboard.executive` / `executive.dashboard.view` / `principal` | `/admin/executive` (ringkasan pimpinan) |
| GET | `/api/v1/dashboard/executive/overview` | idem | 4 KPI master + CBT |
| GET | `/api/v1/dashboard/executive/attendance` | idem | KPI presensi + alert presensi |
| GET | `/api/v1/dashboard/executive/academic` | idem | KPI jurnal/penilaian + rerata tingkat |
| GET | `/api/v1/dashboard/executive/approvals` | idem | Approval Center |
| GET | `/api/v1/dashboard/executive/alerts` | idem | Alert Center |
| GET | `/api/v1/dashboard/executive/activity` | `audit.read` / `dashboard.executive` / `executive.dashboard.view` / `principal` | Activity Feed |
| GET | `/api/v1/dashboard/executive/trends` | idem | 5 grafik analitik |
| GET | `/api/v1/dashboard/executive/filters` | idem | Filter global |
| GET | `/api/v1/dashboard/executive/drilldown` | idem | **Baru** — dialog drill-down |
| POST | `/api/v1/approvals/{id}/review` | `executive.approval.manage` / `principal` | Aksi Setujui/Tolak |

Diverifikasi dengan `php artisan route:list --path=dashboard/executive` → 10 route terdaftar.

## 2. Kontrak respons

Semua endpoint memakai envelope `{ success, data }` yang sudah berlaku di proyek (`ApiResponse` trait).

- `overview` → `{ cbt_live, master_summary { total_students, total_teachers, total_classes,
  pending_verifications {achievements, facility_bookings, total} }, cached_at }`
- `attendance` → `{ date, students { total_expected, total_recorded, unrecorded_count, hadir, izin, sakit,
  alpa, terlambat, rate, attendance_rate, recording_completeness }, staff { total_recorded, hadir,
  terlambat, izin, rate } }`
- `academic` → `{ syllabus_completion, teacher_grading_completion, grades_by_grade_level[] }`
  (masing-masing KPI memuat `period_configured`)
- `approvals` → `{ counts {leave_requests, facility_bookings, report_cards, achievements, total},
  leave_requests, facility_bookings, report_cards, achievements, total, items[], can_manage, cached_at }`
  — `total` = jumlah item yang dapat diputuskan; `achievements` informasi terpisah.
- `alerts` → `{ items[] {id, severity, title, description, link, created_at, count}, total,
  student_affairs_follow_up, infrastructure_status, generated_at }`
- `trends` → `{ range {from,to,days}, attendance_daily[], approvals_daily[], grades_daily[],
  journals_daily[], student_distribution[], generated_at }`
- `filters` → `{ schools[] (kosong untuk non-super-admin), academic_years[], semesters[],
  active {school_id, academic_year_id, semester_id}, can_switch_school }`
- `drilldown` → `{ metric, title, columns[] {key,label}, rows[], meta {current_page,last_page,per_page,total},
  context {school_id, academic_year_id, semester_id}, generated_at }`
- `activity` → `{ items[] {id, action, entity, entity_id, actor_role, actor_name, created_at},
  meta {current_page,last_page,per_page,total} }`

## 3. Kesesuaian parameter frontend ↔ backend

| Parameter | Frontend | Backend |
|---|---|---|
| `school_id` | filter (hanya dirender bila `can_switch_school`) | dibaca hanya untuk `super_admin`, selain itu diabaikan |
| `academic_year_id` | filter tahun ajaran | divalidasi kepemilikannya → 422 bila lintas sekolah |
| `semester_id` | filter semester (dibatasi ke tahun ajaran terpilih) | divalidasi harus milik tahun ajaran → 422 |
| `days` | 14 (tetap) | 7–90, default 14 |
| `page`, `per_page` | activity 8/hal, drilldown 10/hal | dibatasi 1–50 |
| `action`, `entity` | tersedia di `reportsApi.getExecutiveActivity` | prefix `action`, exact `entity` |
| `metric` | salah satu dari 5 nilai | selain itu → 422 |

## 4. Penanganan error

- Setiap modul memakai `useQuery` terpisah → kegagalan satu modul tidak mengosongkan modul lain
  (kecuali empat modul inti gagal semua → panel "Dashboard gagal dimuat" + retry).
- Mock fallback eksekutif sudah dihapus, sehingga 401/403/422/5xx tidak lagi tersamar sebagai data sukses.
- Controller memakai `handleModularExecutive()`: `HttpException` → status aslinya (403/422),
  error lain → `500` dengan pesan generik ("Terjadi kesalahan saat memuat modul X") dan detail hanya
  masuk `report()` — tidak ada stack trace ke klien.
- Aksi persetujuan: kegagalan ditampilkan di panel (sebelumnya `catch` kosong di halaman
  `/admin/executive/approvals`), dan UI tidak diubah optimistis bila gagal.

## 5. Integrasi data nyata (bukti anti-dummy)

- `executive-mock-data.ts` dihapus; `executeWithMockFallback` tidak lagi dipakai di jalur eksekutif.
- `ppdbTargetQuota` tidak lagi default `120`; menjadi `number | null` dan dirender "belum tersedia".
- `ppdbEnrolledCount` tidak lagi dipetakan dari jumlah approval (salah makna).
- `rate` pada tren kehadiran bernilai `null` bila hari itu belum ada catatan — bukan `0`.
- Regression test `test_trends_return_real_series_without_dummy_data` dan
  `test_approval_counts_are_consistent_with_queue_items` mengunci perilaku ini.

## 6. Catatan integrasi yang masih terbuka

- `master_summary.pending_verifications.total` (dipakai `/admin/executive`) masih = prestasi + fasilitas,
  berbeda dari `total` actionable di `/admin` (izin + fasilitas + e-rapor). Keduanya benar untuk
  konteksnya masing-masing, tetapi penamaannya membingungkan → perlu keputusan produk.
- `/dashboard/executive/activity` memberi akses baca audit log kepada pemegang `dashboard.executive`
  (termasuk `principal`). Kolom sudah dibatasi ke data aman; kebijakan ini perlu konfirmasi produk.
