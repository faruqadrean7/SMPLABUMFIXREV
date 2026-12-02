# SISTLABUM — UPSTREAM VITEST FAILURE BASELINE VERIFICATION

**Tanggal Verifikasi:** 2026-11-29  
**Repository:** `faruqadrean7/SMPLABUMFIXREV`  
**Commit Baseline Upstream (`origin/develop`):** `78249acbeeaa0ca9e7188f9336d8a6562e19e804` (`78249ac`)  
**Commit Batch 2 Pasca-Rebase:** `289da4f324f4f1373bd9ede2584a0bf17d166fdb` (`289da4f`)  
**Mode Verifikasi:** Read-only terhadap repository utama (`0` modifikasi kode, test, snapshot, mock, staging, commit, push, maupun deployment).

---

## Final Verdict

**`ALL FIVE FAILURES PROVEN PRE-EXISTING`**

Seluruh **5 kegagalan test pada 4 file Vitest** (`fe-antifake-02.test.tsx`, `fe-student-multiprogram-dashboard.test.tsx`, `fe-siswa-ui-01-academic-pages.test.tsx`, `tier33-erapor-ui.test.tsx`) terbukti **identik sudah gagal pada commit baseline upstream `78249ac`** di worktree terisolasi maupun pada `289da4f`. **Batch 2 (`289da4f`) memperkenalkan 0 regresi.**

---

## 1. Isolasi Baseline Worktree & Dependency

- **Worktree terisolasi:** `git worktree add --detach /tmp/smplabum-baseline-78249ac 78249acbeeaa0ca9e7188f9336d8a6562e19e804`
- **Verifikasi isolasi source:**
  - `git -C /tmp/smplabum-baseline-78249ac rev-parse HEAD` -> `78249acbeeaa0ca9e7188f9336d8a6562e19e804`
  - `stat -c "%F %N"` pada `/tmp/smplabum-baseline-78249ac/apps/web/src` -> `directory` (bukan symlink).
  - `stat -c "%F %N"` pada `/tmp/smplabum-baseline-78249ac/apps/web/node_modules` -> `directory` terpisah (bukan symlink ke repo utama).
  - `apps/web/vitest.config.ts` memakai alias `'@': path.resolve(__dirname, './src')`, dan perintah dijalankan dengan flag `--root /tmp/smplabum-baseline-78249ac/apps/web` (tercetak `RUN v2.1.9 /tmp/smplabum-baseline-78249ac/apps/web`), sehingga import source maupun test berasal 100% dari worktree baseline `78249ac`.
- **Verifikasi dependency baseline:**
  - `git diff 78249ac..289da4f -- apps/web/package.json apps/web/package-lock.json apps/web/vitest.config.ts apps/web/tsconfig.json` kosong (identik antara baseline dan Batch 2).
  - `npm ci` pada baseline memunculkan mismatch `package-lock.json` pra-ada (`eslint-config-next@14.2.35` vs `14.2.15`, `sonner@2.0.8`), sehingga instalasi terisolasi di worktree dijalankan dengan `npm --prefix /tmp/smplabum-baseline-78249ac/apps/web install --no-package-lock` (`added 537 packages`) tanpa mengubah `package.json` atau `package-lock.json` (`git -C /tmp/smplabum-baseline-78249ac status --short` tetap bersih).

---

## 2. Perintah Pengujian yang Dijalankan

1. **Baseline terisolasi (`78249ac`):**
   `/tmp/smplabum-baseline-78249ac/apps/web/node_modules/.bin/vitest run --root /tmp/smplabum-baseline-78249ac/apps/web --reporter=verbose src/test/fe-antifake-02.test.tsx src/test/fe-student-multiprogram-dashboard.test.tsx src/test/fe-siswa-ui-01-academic-pages.test.tsx src/test/tier33-erapor-ui.test.tsx`
2. **Branch Batch 2 (`289da4f`):**
   `./node_modules/.bin/vitest run --root /home/j1nkisaragi/projects/SMPLABUMFIXREV/apps/web --reporter=verbose src/test/fe-antifake-02.test.tsx src/test/fe-student-multiprogram-dashboard.test.tsx src/test/fe-siswa-ui-01-academic-pages.test.tsx src/test/tier33-erapor-ui.test.tsx`

---

## 3. Perbandingan Hasil Per Test Case (`78249ac` vs `289da4f`)

Ringkasan eksekusi kedua worktree identik: **`Test Files 4 failed (4)` | `Tests 5 failed | 18 passed (23)`** (`5.07s` pada baseline, `5.20s` pada Batch 2).

| File Test | Test Case | Baseline `78249ac` | Batch 2 `289da4f` | Klasifikasi |
|---|---|---|---|---|
| `src/test/fe-antifake-02.test.tsx` | `FE-ANTIFAKE-02: menampilkan "-" saat cambridge_candidate_id kosong dan BUKAN ID-MAL-2026-042` | **FAIL** (`Unable to find element: Belum Ada Data Kesiapan Checkpoint`) | **FAIL** (error identik) | **PRE-EXISTING** |
| `src/test/fe-antifake-02.test.tsx` | 8 test case lainnya di `fe-antifake-02.test.tsx` (Cambridge error, Hafalan x2, Konseling x1, P5/PPI x4) | **PASS** (8/8) | **PASS** (8/8) | Identik |
| `src/test/fe-student-multiprogram-dashboard.test.tsx` | `ICP widget tidak memfabrikasi candidate ID/skor/vocab saat programProfile kosong` | **FAIL** (`Unable to find element: Belum Ada Data Kesiapan Checkpoint`) | **FAIL** (error identik) | **PRE-EXISTING** |
| `src/test/fe-student-multiprogram-dashboard.test.tsx` | 6 test case widget lainnya (Tahfidz x2, ICP non-empty, Inklusi x2, Reguler x1) | **PASS** (6/6) | **PASS** (6/6) | Identik |
| `src/test/fe-siswa-ui-01-academic-pages.test.tsx` | `FE-SISWA-UI-01-nilai: renders the playful page header` | **FAIL** (`Error: useAuth harus digunakan di dalam AuthProvider`) | **FAIL** (error identik) | **PRE-EXISTING** |
| `src/test/fe-siswa-ui-01-academic-pages.test.tsx` | `FE-SISWA-UI-01-nilai: shows mascot error state with retry on error` | **FAIL** (`Error: useAuth harus digunakan di dalam AuthProvider`) | **FAIL** (error identik) | **PRE-EXISTING** |
| `src/test/fe-siswa-ui-01-academic-pages.test.tsx` | `FE-SISWA-UI-01-academic: tugas/jadwal/cbt use the mascot StudentError for error states` | **PASS** (1/1) | **PASS** (1/1) | Identik |
| `src/test/tier33-erapor-ui.test.tsx` | `P1-17-siswa: SiswaNilaiPage menampilkan tab E-Progress Report & E-Rapor Semester serta unduh PDF` | **FAIL** (`Error: useAuth harus digunakan di dalam AuthProvider`) | **FAIL** (error identik) | **PRE-EXISTING** |
| `src/test/tier33-erapor-ui.test.tsx` | 3 test case lainnya (`P1-17-ortu`, `P1-17-template`, `P1-17-hygiene`) | **PASS** (3/3) | **PASS** (3/3) | Identik |

---

## 4. Source Verification

`git diff 78249ac..289da4f` pada `cambridge/page.tsx`, `icp-widget.tsx`, `nilai/page.tsx`, `use-student-data.ts`, serta keempat file test menghasilkan **0 perubahan** — seluruh kondisi di bawah berasal langsung dari `78249ac` (commit `0036397` / merge `78249ac`):

1. **`cambridge/page.tsx` & `icp-widget.tsx` vs `fe-antifake-02.test.tsx` & `fe-student-multiprogram-dashboard.test.tsx`:**
   - Pada `78249ac` dan `289da4f`, `apps/web/src/app/(portal)/portal/siswa/cambridge/page.tsx` saat `hasSpecialData === false` merender teks:  
     `Belum Ada Data Mapel Khusus & Kesiapan Checkpoint`
   - Pada `78249ac` dan `289da4f`, `apps/web/src/features/portal/student-programs/icp-widget.tsx` (baris 168) saat `hasSpecialSubjects === false` merender teks:  
     `Belum Ada Data Nilai Mapel Khusus ICP (English, Mathematics, Science)`
   - Kedua test masih menegaskan string UI lama (`expect(screen.getByText('Belum Ada Data Kesiapan Checkpoint')).toBeInTheDocument()` di `fe-antifake-02.test.tsx:78` dan `fe-student-multiprogram-dashboard.test.tsx:178`). Ini murni ketidakcocokan kontrak test dengan UI ICP baru pada upstream `78249ac`.
2. **`nilai/page.tsx` vs `fe-siswa-ui-01-academic-pages.test.tsx` & `tier33-erapor-ui.test.tsx`:**
   - Pada `78249ac` dan `289da4f`, `apps/web/src/app/(portal)/portal/siswa/nilai/page.tsx` (baris 13) memanggil `useStudentDashboard()` di samping `useStudentGrades()`.
   - Di `apps/web/src/lib/use-student-data.ts` (baris 291–292), `useStudentDashboard()` memanggil `useAuth()`.
   - `fe-siswa-ui-01-academic-pages.test.tsx` (baris 16 & 23) dan `tier33-erapor-ui.test.tsx` (baris 39) hanya me-mock/spy `useStudentGrades` tanpa membungkus `AuthProvider` ataupun mem-mock `useStudentDashboard` / `@/providers/auth-provider`, sehingga `useAuth()` langsung melempar `Error: useAuth harus digunakan di dalam AuthProvider` (`src/providers/auth-provider.tsx:259:11`).

**Evaluasi Kebutuhan Perbaikan Test:**  
Kelima kegagalan bukan bug keamanan/runtime aplikasi maupun efek Batch 2, melainkan **ketidakcocokan kontrak 4 file test Vitest dengan UI & pemanggilan hook baru yang masuk pada upstream `0036397` / `78249ac`**. Pembaruan terhadap keempat file test Vitest tersebut (menyelaraskan teks empty-state ICP terbaru dan mem-mock `useStudentDashboard` pada test `SiswaNilaiPage`) memang **diperlukan** pada langkah perbaikan terpisah agar suite Vitest `apps/web` kembali 100% hijau.

---

## 5. Kesimpulan & Kebersihan Lingkungan

- **Regresi Batch 2 (`289da4f`):** **TIDAK ADA (0 regresi)**. Seluruh 5 kegagalan Vitest sudah ada secara identik pada upstream production commit `78249ac`.
- Worktree sementara `/tmp/smplabum-baseline-78249ac` telah dihapus bersih (`git worktree remove --force`).
- Tidak ada kode aplikasi, test, snapshot, mock, git index, atau database yang diubah.
