# BATCH 9 — DASHBOARD UI REPORT

## 1. Struktur halaman `/admin`

1. Banner identitas: nama pengguna, badge "Pusat Kendali Operasional", periode aktif, waktu sinkronisasi
   dari `cached_at` API, badge sesi terverifikasi.
2. `DashboardFilterBar` — sekolah (hanya super admin), tahun ajaran, semester, tombol Reset, tombol Perbarui.
3. Tab aksesibel (`role="tablist"`, panah kiri/kanan, `aria-selected`, `aria-controls`, roving `tabIndex`).
4. **Ringkasan** — 8 KPI, rincian presensi (hadir/izin/sakit/alpa/terlambat/belum dicatat), rerata nilai
   per tingkat, Approval Center, Alert Center, Activity Feed.
5. **Analitik** — 5 grafik: tren kehadiran, tren pengajuan, distribusi siswa per kelas,
   tren rata-rata nilai, jurnal mengajar tercatat; masing-masing dengan tabel fallback.
6. **Persetujuan** — antrean lengkap + ringkasan per kategori (izin / fasilitas / e-rapor).
7. **Aktivitas** — feed audit berhalaman.
8. Navigasi cepat ke modul terkait.

## 2. KPI dan drill-down

| KPI | Sumber data | Interaksi |
|---|---|---|
| Siswa aktif | `master_summary.total_students` | Drill-down `students` (dialog) |
| Guru aktif | `master_summary.total_teachers` | Tautan `/admin/master/teachers` |
| Kelas aktif | `master_summary.total_classes` | Tautan `/admin/master/classes` |
| Persetujuan menunggu | `approvals.total` + rincian izin/fasilitas/e-rapor | Drill-down `pending-approvals` |
| Kehadiran siswa | `attendance.students.rate` | Drill-down `attendance-unrecorded` |
| Kehadiran guru & staf | `attendance.staff.rate` | Tautan `/admin/academic/staff-attendance` |
| Penyelesaian jurnal | `syllabus_completion.completion_rate` | Drill-down `syllabus-incomplete` |
| Penilaian guru tuntas | `teacher_grading_completion.completion_rate` | Drill-down `grading-incomplete` |

Tidak ada angka hardcoded dan tidak ada tautan mati. Sebelumnya kartu "Persetujuan menunggu" memakai
`href="#persetujuan"` yang tidak menunjuk elemen apa pun; sekarang membuka drill-down.

## 3. Drill-down (baru)

`drill-down.tsx` — dialog `role="dialog" aria-modal="true"`:

- Judul & jumlah baris dari API (`12 baris`), periode aktif ditampilkan di subjudul.
- Tabel dari `columns` + `rows` yang dikirim backend (bukan field yang di-hardcode di klien).
- Paginasi server-side (10 baris/halaman) dengan tombol Sebelumnya/Berikutnya dan status halaman.
- Loading skeleton (`aria-busy`), empty state, error state + tombol "Coba lagi".
- Tutup lewat tombol X, klik latar, atau tombol **Escape**; fokus awal dipindahkan ke tombol tutup.
- Tautan ke modul sumber ("Buka presensi harian", dst.) untuk menyelesaikan temuan.
- Halaman kembali ke 1 setiap metrik atau filter berubah (menghindari halaman kosong).

## 4. State

- **Loading**: skeleton per KPI dan per panel (`aria-busy="true"`, teks `sr-only`).
- **Empty**: pesan spesifik per konteks ("Belum ada nilai pada periode ini", "Tidak ada pengajuan menunggu",
  "Belum ada kelas pada periode ini", "Tidak ada baris untuk filter dan periode ini").
- **Error**: pesan per modul; bila empat modul inti gagal bersamaan muncul panel "Dashboard gagal dimuat"
  + tombol "Coba lagi" (`role="alert"`).
- **Refresh**: tombol Perbarui menandai `isFetching` (ikon berputar, label "Memuat…").

## 5. Responsivitas

- Grid KPI: 1 kolom (mobile) → 2 (`sm`) → 4 (`lg`).
- Panel: 1 kolom → 3 kolom pada `lg`; tabel memakai `overflow-x-auto` (tidak ada horizontal overflow halaman).
- Filter: `flex-col` → `sm:flex-row`; setiap kontrol `w-full sm:w-*`.
- Banner: `flex-col` → `md:flex-row`.
- Drill-down: lebar penuh dengan padding pada mobile, `max-w-3xl` pada desktop.

Verifikasi: kelas Tailwind di atas ditinjau kode dan lolos build; **tidak ada verifikasi visual di
viewport 390 px** pada sesi ini (lihat batasan di laporan akhir).

## 6. Aksesibilitas

- Tab: `role="tab"`, `aria-selected`, `aria-controls`, navigasi panah, `tabIndex` roving.
- Semua `<select>` punya `<label htmlFor>`; tombol ikon punya `aria-label`.
- Grafik: `role="img"` + `aria-label` deskriptif, plus `<details><summary>Lihat data tabel</summary>` —
  informasi tidak bergantung pada warna.
- Severity alert memakai **teks** ("Tinggi"/"Sedang"/"Rendah") + ikon, bukan warna saja.
- Loading/error diumumkan lewat `aria-live="polite"` dan `role="alert"`.
- Fokus terlihat: `focus-visible:ring-2 ring-brand-blue` pada seluruh kontrol interaktif.
- Hierarki heading: `h1` di banner, `h2`/`CardTitle` di panel, `h3` di subbagian rincian presensi.

## 7. Sebelum vs sesudah (deskriptif)

| Aspek | Sebelum | Sesudah |
|---|---|---|
| KPI | 8 kartu, 4 di antaranya tanpa tujuan klik yang valid | 8 kartu; 5 drill-down, 3 tautan modul valid |
| Grafik | 3 grafik | 5 grafik (2 baru: rata-rata nilai, jurnal) |
| Approval | Angka bisa tidak cocok dengan antrean | Angka = isi antrean, termasuk e-rapor |
| Drill-down | Tidak ada | 5 metrik, paginasi server, tenant-scoped |
| Activity | Tanpa filter | Filter `entity`/`action` di API |

**Screenshot:** `NOT CAPTURED`. Tidak ada environment staging dengan sesi login yang aman untuk
menghasilkan tangkapan layar before/after; kredensial produksi sengaja tidak dipakai. Bukti pengganti:
`apps/web/src/test/batch9-admin-command-center.test.tsx` (11 test render nyata dengan React Testing
Library) + build sukses.


## Revisi tampilan feed aktivitas (kode audit → bahasa manusia)

Sebelumnya panel "Aktivitas Terbaru" menampilkan kode mentah (`auth.admin_login`,
`TICKET_SLA_CHECK_PROCESSED`, `REMINDER_ENGINE_DISPATCH_ALL`) dan nama tabel apa adanya, dengan
pagination `Page 1 of 423` tanpa pemisah ribuan.

Sesudah:
- `activity-labels.ts` menerjemahkan aksi menjadi kalimat Indonesia: "superadmin masuk ke panel admin",
  "Sistem mengirim pengingat terjadwal", "memperbarui data siswa".
- Nama tabel dipetakan ke label: `audit_logs` → "log audit", `students` → "data siswa".
- Badge kategori menggantikan kode mentah: Autentikasi, Sarpras, Pengingat, Akademik, Keuangan, dst.
- Aktor otomatis diberi ikon robot + chip "otomatis"; aktor manusia menampilkan role (mis. `super admin`).
- Kode asli tetap tersedia sebagai tooltip (`title`) untuk penelusuran teknis, tidak lagi menjadi teks utama.
- Pagination: tombol Pertama/‹/›/Terakhir, teks "Halaman 1 dari 423 · 3.383 entri".
- Entitas kosong tidak lagi menghasilkan kalimat janggal ("… data sekolah").

Bukti: `apps/web/src/test/batch9-activity-labels.test.tsx` (8 test) memverifikasi kode mentah tidak
pernah muncul di DOM.
