# Rencana Kesiapan Produksi: Rollback Zero-Downtime, Monitoring, & SEO

Dokumen ini merangkum rencana terpadu untuk **SISTLABUM** saat naik ke produksi, menyesuaikan struktur asli repo ([deploy.yml](../.github/workflows/deploy.yml) dan `apps/web/src/app/`).

---

## 1. Rollback Zero-Downtime

### Pondasi yang sudah ada
- Workflow [deploy.yml](../.github/workflows/deploy.yml) sudah menerapkan:
  - CI gate wajib pada commit SHA yang identik.
  - Deploy berbasis folder rilis: `/var/www/sistlabum/releases/<TIMESTAMP>-<SHA>`.
  - Pre-migrate backup & `php artisan queue:restart` lewat `./deploy/kit/bin/release.sh`.
  - Health check otomatis (`/` web, `/api/v1/health` → `database=ok`, `redis=ok`).
  - Auto-rollback via `./deploy/kit/bin/rollback.sh sistlabum --if-activated --target "$REL"`.

### Aturan operasional agar tetap zero-downtime
| Tahap | Tindakan |
|---|---|
| **Retensi rilis** | Simpan minimal 3–5 folder `releases/<REL>` terakhir di server agar rollback manual instan tanpa rebuild. |
| **Perubahan DB (Expand–Contract)** | Jangan hapus/rename kolom yang masih dipakai rilis lama. Tambah kolom baru `nullable` dulu → migrasikan kode → hapus kolom lama di rilis terpisah setelah stabil. |
| **Migrasi Rust CBT** | Selalu aditif agar binary `apps/cbt-api` versi sebelumnya tetap bisa berjalan bila di-rollback. |
| **Reload layanan** | Gunakan `nginx -s reload` dan `php artisan queue:restart` (graceful, transaksi berjalan tidak diputus). |
| **Keputusan revisi mendadak** | Bug kritis (login, pembayaran, CBT, rapor) → **rollback dulu**. Bug minor → **hotfix forward** lewat `develop` → CI gate → deploy. |
| **Cadangan DB** | Backup PostgreSQL harian otomatis + salinan off-site (S3/R2/Backblaze) + **uji restore 1×/bulan** di DB terisolasi. |

---

## 2. Monitoring Produksi Optimal

| Lapis | Alat | Target & Cakupan | Alert |
|---|---|---|---|
| **Uptime & Health** | **Uptime Kuma** (self-hosted) | Ping 30–60 detik ke `/`, `/api/v1/health` (`database=ok`, `redis=ok`), dan `/health` + `/ready` Rust CBT. | Critical ke Telegram/WA bila gagal 2× beruntun. |
| **Error Tracking** | **Sentry** atau **GlitchTip** (self-hosted) | Laravel, Next.js (client & server), Rust CBT, dan Android. Tag `release` SHA & `X-Request-Id`. | Critical bila lonjakan exception baru / HTTP 5xx > 1% selama 5 menit. |
| **Metrik & Kapasitas** | **Prometheus + Grafana** (`node_exporter`, `postgres_exporter`, `redis_exporter`) | CPU/RAM/disk, koneksi & slow query PostgreSQL, memory Redis, latency p95/p99 API, lonjakan trafik CBT/SPMB/rapor. | Critical: disk > 85% atau backup gagal. Warning: p95 > 2 s, SSL < 14 hari. |
| **Log Terpusat** | **Grafana Loki** (atau logrotate + Dozzle) | Log Nginx, Laravel, queue worker, dan Rust CBT dengan filter `X-Request-Id`. | **Wajib redaksi** NIK, isi BK/konseling, token, password, dan kunci jawaban CBT. |
| **Kesehatan Antrean** | Endpoint health / cron internal | `failed_jobs`, antrean queue tertahan, serta `cbt_outbox_events` / `cbt_grade_sync_jobs` gagal atau menumpuk. | Warning bila job gagal bertambah atau pending > 5 menit. |

---

## 3. SEO, `robots.txt`, `sitemap.xml`, & Proteksi `noindex`

### Peta rute `apps/web/src/app/`

| Route group / path | Indeks Google? | Aturan |
|---|---|---|
| `(public)`: `/`, `/profil`, `/akademik`, `/berita`, `/buletin`, `/agenda`, `/galeri`, `/pendidik`, `/unduhan`, `/kontak` | **Ya** | Masuk `sitemap.xml`, metadata unik, Open Graph, canonical URL. |
| `(spmb)`: `/spmb` | **Ya** (halaman info) | Masuk `sitemap.xml`; halaman status/dashboard pendaftar wajib `noindex`. |
| `(public)/lapor` | **Opsional** | Informasi umum boleh terindeks; halaman pelacakan aduan/tiket wajib `noindex`. |
| `(public)/verifikasi/[token]` | **Tidak** | `disallow: /verifikasi` + `robots: { index: false, follow: false }` agar token QR tidak pernah terindeks. |
| `(admin)/admin/**` | **Tidak** | `disallow: /admin` + `noindex, nofollow`. |
| `(portal)/portal/**` | **Tidak** | `disallow: /portal` + `noindex, nofollow`. |
| `(proctor)/pengawas/**` | **Tidak** | `disallow: /pengawas` + `noindex, nofollow`. |
| `(auth)/masuk`, `/lupa-password`, `/reset-password`, `/auth` | **Tidak** | `disallow` + `noindex, nofollow`. |
| **Gateway login admin internal** | **Tidak** | **Jangan tulis path rahasia di `robots.txt`** (mencegah enumerasi). Cukup pasang meta `noindex, nofollow` + header `X-Robots-Tag: noindex, nofollow`. |
| `/api/**` | **Tidak** | `disallow: /api`. |

### File yang akan dibuat / diperbarui di `apps/web`
1. **`src/app/robots.ts`**: menghasilkan `/robots.txt` dinamis memakai `NEXT_PUBLIC_SITE_URL`, dan otomatis `disallow: '/'` bila environment bukan produksi (`NEXT_PUBLIC_ALLOW_INDEXING !== 'true'`).
2. **`src/app/sitemap.ts`**: hanya mendaftarkan halaman publik statis (dan berita CMS berstatus `published` bila diinginkan).
3. **`src/app/layout.tsx`**: tambah `metadataBase`, `title.template` (`'%s | SMP Laboratorium UM'`), `openGraph` (`locale: 'id_ID'`), `twitter` (`summary_large_image`), dan `icons`.
4. **Layout/page `noindex`**: pasang `robots: { index: false, follow: false }` pada `(admin)`, `(portal)`, `(proctor)`, `(auth)`, dan `(public)/verifikasi`.
5. **Verifikasi pasca-live**:
   - Cek `/robots.txt` dan `/sitemap.xml` langsung di browser.
   - Uji tautan beranda & berita di WhatsApp untuk memastikan preview gambar & judul rapi.
   - Daftarkan `https://<domain-resmi>/sitemap.xml` ke Google Search Console.

---

## 4. Urutan Implementasi yang Disarankan

1. **Tahap A · SEO & Proteksi Indeks (cepat, risiko nol)**: buat `robots.ts`, `sitemap.ts`, perbarui `layout.tsx`, pasang `noindex` di area privat & `/verifikasi`.
2. **Tahap B · Monitoring Ringan**: siapkan `docker-compose.monitoring.yml` (Uptime Kuma + Prometheus + Grafana + exporter) dan perluas cek queue di `/api/v1/health`.
3. **Tahap C · Error Tracking & Backup Off-site**: hubungkan Sentry/GlitchTip (Laravel, Next.js, Rust CBT) dan jadwalkan backup off-site + uji restore bulanan.
4. **Tahap D · Gladi Resik Rollback**: uji `release.sh` → simulasi gagal → `rollback.sh` di staging sebelum hari peluncuran.
