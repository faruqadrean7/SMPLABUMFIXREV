# BATCH 9 — ANALYTICS REPORT

## 1. Keputusan library

`apps/web/package.json` tidak memuat library chart apa pun (dependensi: React 18, Next 14, axios,
react-query, react-hook-form, zod, lucide, sonner, clsx, tailwind-merge).

Keputusan: **tidak menambah dependensi**. `charts.tsx` menyediakan `TrendChart` berbasis SVG murni.

Alasan terukur/teknis:
- Kebutuhan hanya line & bar; dataset maksimum 90 titik (`days` dibatasi 7–90).
- 0 KB dependensi baru; recharts menambah ±100 KB dan satu lagi risiko kompatibilitas React 18/Next 14.
- Aksesibilitas lebih mudah dikendalikan: `role="img"` + `aria-label` + tabel fallback `<details>`.
- Tidak ada library chart kedua yang ditambahkan (sesuai instruksi).

## 2. Grafik yang tersedia

| # | Grafik | Sumber data | Perilaku data kosong |
|---|---|---|---|
| 1 | Tren kehadiran siswa (14 hari) | `attendance_daily[].rate` | `null` → titik tidak digambar, garis terputus (bukan 0) |
| 2 | Tren pengajuan (izin & fasilitas) | `approvals_daily[].leaves` / `.bookings` | 0 sah ditampilkan (memang nol pengajuan) |
| 3 | Distribusi siswa per kelas | `student_distribution[]` | "Belum ada kelas pada periode ini." |
| 4 | **Tren rata-rata nilai (baru)** | `grades_daily[].average` | `null` → garis terputus + tabel menampilkan `-` |
| 5 | **Jurnal mengajar tercatat (baru)** | `journals_daily[].journals` | 0 ditampilkan sebagai garis dasar |
| 6 | Rerata nilai per tingkat | `grades_by_grade_level[]` | "Belum ada nilai pada periode ini." |

Setiap grafik punya: legenda teks (bukan warna saja), `aria-label` deskriptif, `<title>` per titik
(tooltip native SVG), dan tabel alternatif "Lihat data tabel".

## 3. Perubahan backend

`DashboardService::getExecutiveTrends()` — cache 180 detik, key memuat suffix
`school_id + academic_year_id + semester_id + tanggal + days`.

Seri baru:

```
grades_daily   : DB::table('grades') join students
                 whereBetween(created_at, [from 00:00, to 23:59])
                 when(school_id) where students.school_id
                 selectRaw('date(created_at) d, avg(value) avg_value, count(*) total')
                 group by d   → satu titik per hari, `average: null` bila tidak ada nilai

journals_daily : DB::table('journals') join schedules join classes
                 whereBetween(session_date, [from, to])
                 when(school_id)   where classes.school_id
                 when(academic_year) where classes.academic_year_id
                 selectRaw('session_date d, count(*) total') group by d
```

Seri yang sudah ada (dipertahankan):
- kehadiran: `attendances` group by `att_date` + `status`, `count(distinct student_id)`, siswa aktif saja;
- pengajuan: `leave_requests` (via relasi siswa) dan `bookings.school_id` per `date(created_at)`;
- distribusi: `classes` + `withCount(students)` pada tahun ajaran aktif/terpilih (maks 24 kelas).

## 4. Filter periode

- Tahun ajaran memengaruhi: distribusi kelas, `journals_daily`, `grades_by_grade_level`, KPI akademik.
- Semester memengaruhi: KPI komponen penilaian dan drill-down `grading-incomplete`.
- `days` (7–90) memengaruhi jendela kelima seri harian.
- Kehadiran & pengajuan sengaja memakai jendela tanggal relatif (14 hari terakhir) karena keduanya
  peristiwa harian, bukan agregat periode akademik — ini ditulis di deskripsi kartu agar tidak
  menyesatkan.

## 5. Anti-fabrikasi

- Tidak ada deret historis yang dikarang; hari tanpa data dikembalikan `null`/`0` sesuai semantiknya.
- Test `test_trends_expose_grades_and_journal_series` membuat 1 nilai (88.5) dan 1 jurnal pada hari ini,
  lalu memastikan titik terakhir berisi angka tersebut dan panjang seri = `days`.
- Test `test_trends_return_real_series_without_dummy_data` memastikan 7 titik/hari dan `rate` 50.0 dari
  2 siswa (1 hadir, 1 izin).

## 6. Keterbatasan

- Belum ada agregasi per kelas/mapel untuk tren nilai; yang tersedia adalah rata-rata harian seluruh
  sekolah pada konteks filter. Menambah dimensi itu memerlukan endpoint baru + indeks, di luar lingkup
  batch ini.
- Grafik tidak memiliki zoom/brush; kebutuhan operasional belum menuntutnya.
