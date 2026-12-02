# BATCH 9 — PERFORMANCE REPORT

## 1. Status pengukuran

| Metrik | Status |
|---|---|
| p50 / p95 / p99 latency API | **NOT MEASURED** |
| Jumlah query per endpoint (cold & warm cache) | **DIUKUR** (lihat §3) |
| Bundle frontend | **DIUKUR** (lihat §4) |
| Duplicate request / waterfall | **DIVERIFIKASI dari kode + query log** |
| N+1 | **DIVERIFIKASI** (query budget test di CI) |

Alasan latency tidak diukur: tidak tersedia environment staging dengan dataset representatif
(±800 siswa × 3 tahun ajaran) dan sesi login. Mengukur pada database uji berisi 20 siswa akan
menghasilkan angka yang menyesatkan. Target `p95 ≤ 1,5 s` **tidak** dinyatakan tercapai.

## 2. Metode

Probe sementara (sudah dihapus setelah pengukuran) menjalankan satu request per endpoint melalui
HTTP kernel Laravel dengan `DB::listen()` menghitung query, pada database uji berisi:

- 1 sekolah, 1 tahun ajaran, 1 semester, 1 kelas, **20 siswa** (10 dengan presensi hari ini), 1 pengajuan izin.

Setiap endpoint diukur dua kali: **cold** (setelah `Cache::flush()`) dan **warm** (cache 120–180 s terisi).

## 3. Jumlah query terukur

| Endpoint | Cold | Warm |
|---|---|---|
| `/dashboard/executive/overview` | 14 | 7 |
| `/dashboard/executive/attendance` | 7 | 4 |
| `/dashboard/executive/academic` | 9 | 4 |
| `/dashboard/executive/approvals` | 12 | 8 |
| `/dashboard/executive/alerts` | 16 | 4 |
| `/dashboard/executive/trends?days=14` | 10 | 4 |
| `/dashboard/executive/activity` | 6 | 6 |
| `/dashboard/executive/drilldown?metric=students` | 7 | 7 |

Catatan:
- `activity` dan `drilldown` tidak memakai cache (data harus segar / bergantung paginasi), sehingga
  cold = warm. Keduanya memakai `paginate()` (LIMIT/OFFSET), jadi jumlah query konstan terhadap
  jumlah baris — tidak ada N+1.
- `alerts` cold 16 query karena menggabungkan 4 agregat (presensi, BK/pelanggaran, tiket/aset,
  akademik) yang masing-masing memakai cache sendiri; warm turun ke 4.
- `approvals` warm 8 query karena `ApprovalService::getPendingApprovals()` melakukan 3 query tipe
  (izin, peminjaman, e-rapor) + eager loading relasi; jumlahnya konstan, tidak tumbuh per baris.

**Regression guard**: `test_dashboard_overview_query_budget` menetapkan anggaran ≤ 15 query untuk
`overview` cold cache dan dijalankan di CI. Nilai terukur saat ini: **14**.

## 4. Bundle frontend (hasil `next build`)

```
/admin                    16.9 kB route    160 kB first load
First Load JS shared      87.3 kB
```

- **Tidak ada dependensi baru** — `package.json` tidak berubah. Grafik memakai SVG internal
  (`charts.tsx`), bukan recharts/chart.js (±100 KB).
- Halaman `/admin` tetap `○ (Static)` (client component) sehingga tidak menambah kerja server render.

## 5. Duplicate request & waterfall

- Dashboard memakai **hook `useQuery` terpisah per modul** (overview, attendance, academic, approvals,
  alerts) — React Query menjalankannya **paralel**, bukan berantai.
- `trends` dan `activity` dibatasi dengan `enabled: tab === 'analitik' || tab === 'ringkasan'` sehingga
  tidak dimuat saat tab lain aktif.
- Query key memuat objek filter → perubahan filter membentuk key baru (data lama tidak dipakai),
  dan respons yang datang terlambat untuk key lama dibuang oleh React Query (tidak ada race condition
  yang menimpa data baru).
- Refresh manual memakai `invalidateQueries({ queryKey: ['exec'] })` sekali, bukan satu request per panel.
- Drill-down hanya aktif saat `metric != null` (`enabled`), dan kembali ke halaman 1 ketika filter
  berubah — tidak ada request halaman kosong.

## 6. Optimasi struktural yang sudah ada

- Cache backend 120 s (KPI/approvals/alerts) dan 180 s (trends) dengan suffix
  `school + academic_year + semester + tanggal` → isolasi tenant dan invalidasi alami per hari.
- Agregasi di SQL (`count(distinct ...)`, `group by`, `avg`) alih-alih memuat koleksi ke PHP.
- Pagination server-side untuk activity (maks 50/hal) dan drill-down (maks 50/hal).
- `select()` terbatas pada kolom yang dikirim (tidak ada `SELECT *` pada activity feed).

## 7. Rekomendasi pengukuran lanjutan (belum dijalankan)

1. Seed dataset 1 sekolah × 3 tahun × ±800 siswa pada staging.
2. Ukur `GET /dashboard/executive/{overview,attendance,academic,approvals,alerts,trends}` cold & warm
   dengan k6/artillery; catat p50/p95/p99.
3. Ukur dengan Redis aktif (produksi memakai `phpredis`) — pengukuran lokal ini memakai `CACHE_STORE=array`.
4. Pantau `pg_stat_statements` untuk `attendances`/`grades`/`audit_logs` setelah dataset besar.
5. Lighthouse pada `/admin` di viewport 390 px dan 1440 px.
