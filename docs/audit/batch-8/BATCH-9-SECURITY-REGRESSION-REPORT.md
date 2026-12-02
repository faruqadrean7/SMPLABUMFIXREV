# BATCH 9 — SECURITY & REGRESSION REPORT

## 1. Perbaikan keamanan pada sesi ini

### S1 — `phpunit.xml` tidak lagi memaksa database uji (risiko menjalankan test ke produksi)
Percobaan Batch 9 sebelumnya menghapus `force="true"` dari **semua** `DB_*` di `phpunit.xml`.
Pada mesin ini `.env` berisi `DB_PORT=5433` dan `DB_DATABASE=sistlabum_db` (database produksi), sehingga
variabel environment yang ter-export dapat mengarahkan suite destruktif (`RefreshDatabase`) ke database
yang salah.

**Perbaikan:** `force="true"` dikembalikan untuk `DB_CONNECTION`, `DB_HOST`, `DB_DATABASE`,
`DB_USERNAME`, `DB_SSLMODE`. Hanya `DB_PORT` dan `DB_PASSWORD` yang dapat di-override — cukup untuk
cluster lokal port 5433, tetapi `DB_DATABASE` secara struktural terkunci ke `sistlabum_testing`.

### S2 — Filter sekolah pada antrean persetujuan
`getPendingApprovals()` sebelumnya mengabaikan filter `school_id` untuk `super_admin` (hanya angka yang
terfilter, item tidak). Kini override hanya diterima untuk `super_admin`:

```php
$schoolId = $isSuperAdmin ? ($schoolIdOverride ?: null) : $user?->school_id;
```

Non-super-admin **tidak pernah** bisa memakai `school_id` dari query untuk keluar dari sekolahnya.

### S3 — Drill-down tidak dapat dipakai membaca tenant lain
`getExecutiveDrilldown()` memakai `resolveExecutiveContext()`; `school_id` dari URL hanya berlaku untuk
`super_admin`, selain itu diabaikan. Diuji eksplisit:

```
principal A memanggil ?metric=students&school_id=<sekolah B>
→ 200, context.school_id = sekolah A, total = 3 (hanya siswa sekolah A)
```

### S4 — Kesalahan modul tidak membocorkan detail internal
`handleModularExecutive()` mengembalikan pesan generik + kode `INTERNAL_ERROR`; detail hanya ke log
(`report()`). `HttpException` tetap memakai status aslinya (403/422) dengan pesan yang aman.

## 2. Isolasi tenant & periode — hasil uji

| Skenario | Hasil |
|---|---|
| Principal A meminta `academic_year_id` milik sekolah B | **422** (`test_batch9_foreign_academic_year_is_rejected`) |
| Principal A melihat antrean izin sekolah B | `leave_requests=0`, `items=[]` (`test_batch9_approvals_are_tenant_scoped`) |
| Super admin filter sekolah A (izin hanya ada di B) | `0` item |
| Super admin filter sekolah B | `1` item (`test_super_admin_school_filter_scopes_approval_queue`) |
| Drill-down `students` principal A + `school_id=B` | hanya siswa A (3 baris, `D-B` tidak muncul) |
| Activity feed principal A | hanya `audit_logs.school_id = A` |
| Cache antar tenant | `Cache::flush()` antar skenario di seluruh test; suffix key memuat tenant+periode |
| Non-eksekutif memanggil drill-down | **403** |

## 3. Paparan data pada Activity Feed

Hanya kolom berikut yang di-`select` dan dikirim:

```
id, school_id, actor_id, actor_role, action, entity, entity_id, created_at
→ items[]: id, action, entity, entity_id, actor_role, actor_name (username), created_at
```

`old_values`, `new_values`, `ip`, `user_agent`, `request_id`, `reason` **tidak pernah** dikirim ke klien.
`actor_name` memakai `username` (bukan nama lengkap/email).

## 4. Regresi yang dijalankan

| Suite | Hasil |
|---|---|
| `tests/Feature/Rpt/` (Batch 8A, Batch 9, dashboard, approval, report) | **73 test / 346 assertion — PASS** |
| Daftar regression CI penuh (auth, security batch 2/3/4/6a, sarpras, CBT, integration) | **154 test / 1188 assertion — PASS** |
| `deploy/tests/test_deployment_safety.sh` | 24 lulus, 0 gagal |
| `deploy/tests/test_workflow_governance.sh` | 26 lulus, 0 gagal |
| Frontend vitest | 1080 test — PASS |
| Frontend typecheck / build | exit 0 / exit 0 |

## 5. Yang TIDAK dilakukan (dan disengaja)

- Tidak ada middleware yang dinonaktifkan.
- Tidak ada assertion yang dihapus atau dilonggarkan.
- Tidak ada data lama yang diubah agar test lulus (fixture test dibuat baru di database uji).
- Tidak ada fallback lintas tenant.
- Tidak ada role baru (`wakasek`, `operator`) — sesuai instruksi; workspace memakai permission aktual.

## 6. Temuan keamanan yang masih terbuka

| # | Temuan | Dampak | Rekomendasi |
|---|---|---|---|
| O1 | ~~Dapat dibaca semua pemegang `dashboard.executive`~~ **SELESAI** | — | Rute dibatasi ke `permission:audit.read,principal,admin_tu,bendahara`; pemegang dashboard eksekutif tanpa `audit.read` kini 403 (diuji). Tab Aktivitas disembunyikan di frontend bila izin tidak ada. |
| O2 | Repo-wide `pint --test` gagal pada 25 file lama | Bukan risiko keamanan; menghalangi gate gaya kode global | Bersihkan terpisah, lalu naikkan scope gate CI |
| O3 | ~~Mock portal guru dapat tampil di produksi~~ **DITUTUP (risiko terkendali)** | — | `isMockEnabled()` selalu `false` saat `NODE_ENV=production`; `assertValidEnvironment()` menggagalkan build production bila env mock `true`; `.env.local` = `false`; tidak ada fallback mock di jalur eksekutif/admin. |
| O4 | `master_summary.pending_verifications.total` ≠ `approvals.total` | Kebingungan angka, bukan kebocoran | Keputusan produk atas definisi "menunggu tindakan" |
