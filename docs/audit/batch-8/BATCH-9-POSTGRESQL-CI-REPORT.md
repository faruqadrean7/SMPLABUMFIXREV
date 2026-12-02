# BATCH 9 — POSTGRESQL CI REPORT

## 1. Kondisi awal (fakta, bukan asumsi)

`.github/workflows/ci.yml` **sudah** memiliki semua yang dibutuhkan backend CI:

| Komponen | Status |
|---|---|
| Service container `postgres:17` | ADA (job `backend`) |
| `POSTGRES_DB: sistlabum_testing` | ADA |
| Health check `pg_isready -U postgres -d sistlabum_testing` (interval 10s, timeout 5s, retries 5) | ADA |
| `php artisan migrate --force` sebelum test | ADA |
| Env `DB_*` pada setiap step | ADA |
| Extension PHP (`pdo_pgsql`, `pgsql`, `intl`, `bcmath`, …) | ADA |
| Redis | Tidak diperlukan (phpunit memakai `CACHE_STORE=array`, `QUEUE_CONNECTION=sync`) |

Kesimpulan: **tidak perlu** membuat workflow baru atau menambah service container.

## 2. Blocker `pg_isready ... no response` — akar masalah sebenarnya

Blocker itu **bukan** masalah CI. Di mesin lokal:

```
pg_lsclusters → 17 main 5432 online   (memerlukan password yang tidak tersedia)
127.0.0.1:5433 - accepting connections (cluster yang dipakai aplikasi, trust auth)
apps/api/.env  → DB_PORT=5433, DB_DATABASE=sistlabum_db  (produksi)
```

`phpunit.xml` memaksa `DB_PORT=5432` dengan `force="true"`, sehingga `DB_PORT=5433` dari environment
**tidak pernah** berlaku → koneksi ke 5432 gagal autentikasi. Percobaan Batch 9 sebelumnya memperbaiki
gejala ini dengan menghapus `force="true"` dari **semua** `DB_*`.

Koreksi Batch 9 ini: penghapusan itu terlalu luas — ia juga menghapus pagar yang mencegah suite
`RefreshDatabase` diarahkan ke `sistlabum_db`. Perbaikan yang benar adalah **selektif**.

## 3. Perbaikan yang diterapkan

### 3.1 `apps/api/phpunit.xml`

```xml
<env name="DB_CONNECTION" value="pgsql"          force="true"/>
<env name="DB_HOST"       value="127.0.0.1"      force="true"/>
<env name="DB_PORT"       value="5432"/>            <!-- dapat di-override lokal -->
<env name="DB_DATABASE"   value="sistlabum_testing" force="true"/>  <!-- pagar produksi -->
<env name="DB_USERNAME"   value="postgres"        force="true"/>
<env name="DB_PASSWORD"   value="postgres"/>        <!-- dapat di-override lokal -->
<env name="DB_SSLMODE"    value="prefer"          force="true"/>
```

Konsekuensi:
- CI (port 5432, `sistlabum_testing`, `postgres/postgres`) → perilaku identik seperti sebelumnya.
- Lokal → `DB_PORT=5433 php artisan test` bekerja tanpa mengorbankan pagar database.
- `DB_DATABASE` tidak dapat diarahkan ke `sistlabum_db` oleh environment apa pun.

### 3.2 `.github/workflows/ci.yml` (step yang sudah ada, diperluas)

```yaml
- name: Backend — RPT dashboard (Batch 8 & 9)
  working-directory: apps/api
  env: { DB_CONNECTION: pgsql, DB_HOST: 127.0.0.1, DB_PORT: 5432,
         DB_DATABASE: sistlabum_testing, DB_USERNAME: postgres, DB_PASSWORD: postgres }
  run: |
    ./vendor/bin/pint --test \
      app/Services/Rpt/DashboardService.php \
      app/Services/Rpt/ApprovalService.php \
      app/Http/Controllers/Api/V1/Rpt \
      tests/Feature/Rpt
    php artisan test --filter=Batch8ADashboardFoundationTest
    php artisan test --filter=Batch9DashboardCompletionTest
    php artisan test tests/Feature/Rpt/
```

Ditambah step yang sudah ada dari Batch 9 sebelumnya: `Frontend — unit tests` (`npm test`).

Yang **tidak** diubah:
- Service container, image `postgres:17`, health check, `POSTGRES_DB`.
- SHA action yang di-pin (`actions/checkout@3d3c42e…`, `setup-php@eb7c497…`, `cache@55cc834…`,
  `setup-node@949feb2…`) — governance exact-SHA tetap utuh.
- Tidak ada job/test lama yang dihapus; tidak ada workflow duplikat.
- Tidak ada credential baru di source (masih `postgres/postgres` milik container ephemeral CI).

### 3.3 Validasi statis

```
python3 -c "yaml.safe_load(open('.github/workflows/ci.yml'))"
→ jobs: ['backend', 'frontend']
→ backend steps: checkout, Setup PHP, cache, install, env, migrate,
                 test (gerbang wajib), RPT dashboard (Batch 8 & 9),
                 PostgreSQL concurrency (gerbang wajib), deployment safety
→ postgres service: postgres:17 / sistlabum_testing
```

`bash deploy/tests/test_workflow_governance.sh` → **26 lulus, 0 gagal**
`bash deploy/tests/test_deployment_safety.sh` → **24 lulus, 0 gagal**

## 4. Eksekusi lokal (bukti nyata, bukan klaim)

Cluster: PostgreSQL 17.12 pada `127.0.0.1:5433`, database `sistlabum_testing` (bukan produksi).

```
$ cd apps/api && DB_PORT=5433 php artisan test --filter=Batch8ADashboardFoundationTest
{"tool":"phpunit","result":"passed","tests":10,"passed":10,"assertions":53,"duration_ms":3302}
exit 0

$ DB_PORT=5433 php artisan test tests/Feature/Rpt/
{"tool":"phpunit","result":"passed","tests":72,"passed":72,"assertions":344,"duration_ms":7587}
exit 0

$ DB_PORT=5433 php artisan test <daftar lengkap CI>
{"tool":"phpunit","result":"passed","tests":154,"passed":154,"assertions":1188,"duration_ms":28038}
exit 0
```

## 5. Status

**STATIC VALIDATED — RUNTIME PENDING PUSH.**

Perubahan workflow belum di-push (commit/push dilarang pada batch ini), sehingga GitHub Actions belum
menjalankan konfigurasi baru. Klaim "PHPUnit lulus di CI" **tidak** dibuat; yang diklaim hanya eksekusi
lokal terhadap PostgreSQL 17 nyata dengan konfigurasi database yang sama seperti CI.
