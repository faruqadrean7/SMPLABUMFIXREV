# PRODUCTION RELEASE REPORT — `f265c89`

Tanggal: 1 Desember 2026 (WIB) · Repo: `faruqadrean7/SMPLABUMFIXREV`
Rilis: Batch 9 — Admin Command Center
Status: **RELEASED & VERIFIED**

---

## 1. Push result

| Item | Nilai |
|---|---|
| Perintah | `git push origin f265c89ed593182b146874d32e1a14ca033c7cd0:refs/heads/develop` |
| Hasil | `6e57724..f265c89` — **fast-forward**, exit 0 |
| `origin/develop` sebelum | `6e5772410d409c215682c4f63a550c6e099d0661` (baseline terverifikasi) |
| `origin/develop` sesudah | `f265c89ed593182b146874d32e1a14ca033c7cd0` |
| `origin/main` | `7c2fd1bf77e9ec0425f2f7ea93e13f15e8758979` — **tidak disentuh** |
| Commit tambahan | Tidak ada (hanya 1 commit yang sudah direview) |
| Isi commit | 26 file kode/test/CI, **0 file `.md`** |
| File laporan | 72 file `.md` tetap untracked di lokal, tidak ikut rilis |

Pre-push gate dijalankan dan lolos: branch `fix/batch9-dashboard`, SHA `f265c89…`, `origin/develop`
masih `6e57724…`, `merge-base --is-ancestor` true, staging kosong, 0 `.md` dalam commit.

---

## 2. Exact deployed SHA

```
f265c89ed593182b146874d32e1a14ca033c7cd0
```

Diverifikasi tiga lapis:
1. `origin/develop` = SHA tersebut (`git ls-remote`).
2. `head_sha` CI = SHA tersebut.
3. Isi direktori rilis dicocokkan per-file dengan commit (SHA-256):

| File | Hasil |
|---|---|
| `apps/api/routes/api/reports.php` | **MATCH** |
| `apps/web/src/features/reports/dashboard/drill-down.tsx` | **MATCH** |
| `apps/web/src/app/(admin)/admin/page.tsx` | **MATCH** |

---

## 3. CI run

| Item | Nilai |
|---|---|
| Run ID | **46552509482** |
| Workflow | `CI` (`.github/workflows/ci.yml`) |
| Event / branch | `push` / `develop` |
| `head_sha` | `f265c89ed593182b146874d32e1a14ca033c7cd0` — **exact match** |
| `run_attempt` | 1 |
| Conclusion | **success** |
| Window | 01:20:11 → 01:22:33 UTC (2 m 22 s) |

Kedua job hijau: `Backend (PostgreSQL & Concurrency)` (gerbang wajib, RPT + Pint, concurrency,
governance) dan `Frontend (Typecheck, Lint & Build)` (typecheck, lint, vitest, build).

---

## 4. Deploy workflow run

| Item | Nilai |
|---|---|
| Run ID | **46552834733** |
| Workflow | `Deploy` (dipicu otomatis via `workflow_run` dari CI) |
| Conclusion | **success** |
| Window | 01:22:37 → 01:38:48 UTC |

| Job | Hasil | Durasi |
|---|---|---|
| `Verify CI Gate (Exact SHA)` | success | 01:22:39 → 01:22:42 |
| `Test (Self-Hosted Parity & Debt Gate)` | success | 01:22:47 → 01:37:07 |
| `Deploy` | success | 01:37:12 → 01:38:48 |

Step penting pada job `Deploy`:
- `Pastikan commit SHA deploy identik dengan SHA teruji` → success
- `Tentukan release` → success
- `Upload ke release baru` → success
- `Aktifkan release (dengan pre-migrate backup & queue restart)` → success
- `Health check pasca-aktivasi` → success
- `Rollback bila aktivasi sudah terjadi dan gagal` → **skipped** (tidak ada kegagalan)

---

## 5. Release ID & direktori aktif

| Item | Nilai |
|---|---|
| Release ID | **`20261201013721-f265c89`** |
| Direktori rilis | `/var/www/sistlabum/releases/20261201013721-f265c89` |
| Symlink aktif | `/var/www/sistlabum/current` → direktori di atas |
| Artefak frontend | `apps/web/.next` ada, `BUILD_ID = rOUtkVkesicREynVsru6S` |
| Artefak backend | `apps/api/vendor` ada |
| Proses aplikasi | `next-server (v14.2.15)` PID 39855, **cwd = direktori rilis baru** |
| Queue worker | berjalan, di-restart saat aktivasi (`queue:work`, uptime ±3 mnt saat verifikasi) |

---

## 6. Health check

| Target | Hasil |
|---|---|
| `http://127.0.0.1:3100/` (frontend via Caddy) | **200** |
| `http://127.0.0.1:8000/api/v1/health` | `{"status":"ok","services":{"database":"ok","redis":"ok"},"version":"1.1.0"}` |
| `https://smplab.fadrean.web.id/` (publik) | **200**, 0,358 s |
| `https://smplab.fadrean.web.id/api/v1/health` | `database=ok`, `redis=ok`, `version=1.1.0` |

Health check internal workflow (`grep '"database":"ok"'` + `'"redis":"ok"'`) juga lulus sebagai bagian
dari job `Deploy`.

---

## 7. Verifikasi produksi (fungsional, bukan asumsi)

| Bukti | Hasil |
|---|---|
| Bundle admin publik `/_next/static/chunks/app/(admin)/admin/page-854deb335483a789.js` | **200**, 59.922 byte |
| Marker `drilldown-panel` di bundle publik | **ditemukan** |
| Marker `Pusat Kendali Operasional` di bundle publik | **ditemukan** |
| Route baru `GET /api/v1/dashboard/executive/drilldown?metric=students` tanpa auth | **401** (route ada & terproteksi, bukan 404) |
| `GET /api/v1/dashboard/executive/trends` & `/overview` | **401** (terproteksi, sesuai) |
| 8 komponen dashboard di direktori rilis | lengkap (`command-center`, `drill-down`, `filter-bar`, `kpi-card`, `charts`, `approval-center`, `alert-center`, `activity-feed`) |
| Marker route drilldown di `routes/api/reports.php` rilis | ada (1 kecocokan) |

Kesimpulan: frontend **dan** backend baru benar-benar aktif di produksi, bukan hanya "deploy sukses".

---

## 8. Log aplikasi

| Sumber | Hasil |
|---|---|
| `laravel-2026-12-01.log` — entri **setelah** deploy (≥ 08:37) | **0 ERROR/CRITICAL** |
| Entri terakhir di log | 08:30:01 (DEBUG rutin, sebelum deploy) |
| `journalctl -u 'sistlabum*'` 15 menit terakhir | 0 baris error (tidak ada unit bernama `sistlabum*`) |
| Catatan pra-rilis | 7 entri `ERROR: SQLSTATE[08006] … port 5433` pada **07:11:02–07:11:23**, yaitu ±1,5 jam **sebelum** rilis ini dibangun; tidak berulang dan tidak terkait kode baru |

Tidak ada migrasi yang dijalankan ulang secara destruktif: `php artisan migrate --force` berjalan
sebagai no-op (0 migrasi baru) setelah backup pra-migrasi sukses.

---

## 9. Rollback

| Item | Status |
|---|---|
| Rollback otomatis | **Tidak terpicu** (step `Rollback bila aktivasi sudah terjadi dan gagal` = skipped) |
| Release sebelumnya masih tersedia | `20261130063404-6e57724` |
| Release sebelumnya (2) | `20261129181206-f30b977` |
| Jalur rollback manual | `deploy/kit/bin/rollback.sh <app> --if-activated --target <rel>` |
| Risiko rollback | Rendah — tidak ada perubahan skema, sehingga rollback schema-safe |

---

## 10. Remaining issues (non-blocking)

| # | Item | Dampak | Tindak lanjut |
|---|---|---|---|
| 1 | 72 file laporan `.md` (Batch 8/9 + review) hanya ada di working tree lokal | Tidak ada di repo/`develop` | Putuskan: commit terpisah atau arsipkan di luar repo |
| 2 | p50/p95/p99 latency belum diukur | Tidak ada SLA terverifikasi | Ukur di staging berdataset atau pantau APM produksi |
| 3 | Instans PostgreSQL port 5433 tidak menulis file log persisten | Investigasi insiden 07:11 terbatas | Aktifkan `logging_collector` pada instans tersebut |
| 4 | Repo-wide `pint --test` masih gagal pada 25 file lama | Gate CI dibatasi ke scope RPT | Bersihkan terpisah, lalu naikkan scope gate |
| 5 | Perubahan UX: mock fallback dihapus | Saat API gagal, `/admin/executive` menampilkan error state, bukan angka karangan | Komunikasikan ke pengguna |
| 6 | `master_summary.pending_verifications.total` ≠ `approvals.total` | Dua definisi "menunggu tindakan" | Keputusan produk |

---

## 11. Ringkasan satu baris

`develop` = `f265c89` → CI `46552509482` success → Deploy `46552834733` success → release
`20261201013721-f265c89` aktif → health `database=ok, redis=ok` → bundle admin baru & route drilldown
terbukti hidup di produksi → rollback tidak diperlukan.
