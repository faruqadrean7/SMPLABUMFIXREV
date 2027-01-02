# Monitoring Produksi SISTLABUM (Tahap B)

Semua port terikat ke **`127.0.0.1`** secara bawaan. Akses melalui SSH tunnel atau reverse proxy internal ber-TLS + autentikasi; jangan membuka port `3001`, `3002`, atau `9090` langsung ke internet publik.

## 1. Menjalankan Stack
```bash
cp deploy/monitoring/.env.monitoring.example deploy/monitoring/.env.monitoring
# Edit sandi Grafana & DSN read-only PostgreSQL di .env.monitoring

docker compose \
  -f deploy/monitoring/docker-compose.monitoring.yml \
  --env-file deploy/monitoring/.env.monitoring \
  up -d
```

## 2. Akses via SSH Tunnel
```bash
ssh -L 3001:127.0.0.1:3001 -L 3002:127.0.0.1:3002 -L 9090:127.0.0.1:9090 user@server
```
- **Uptime Kuma:** `http://127.0.0.1:3001`
- **Grafana:** `http://127.0.0.1:3002` (tambahkan data source Prometheus: `http://prometheus:9090`)
- **Prometheus:** `http://127.0.0.1:9090`

## 3. Target Monitor Uptime Kuma yang Disarankan
| Nama Monitor | Tipe | Target | Interval | Alert |
|---|---|---|---|---|
| Web Publik | HTTP(s) | `https://<domain-sekolah>/` | 60s | Telegram/WA (2× retry) |
| API Laravel Health | HTTP(s) Keyword | `https://<domain-sekolah>/api/v1/health` (keyword: `"database":"ok"`) | 30s | Telegram/WA (2× retry) |
| CBT Rust Health | HTTP(s) | `https://<domain-cbt>/health` | 30s | Telegram/WA (2× retry) |
| CBT Rust Ready | HTTP(s) | `https://<domain-cbt>/ready` | 30s | Telegram/WA (2× retry) |
| SSL Expiry | Cert | `<domain-sekolah>` | Harian | Warning < 14 hari |

## 4. Dashboard Grafana yang Direkomendasikan
- **Node Exporter Full** (ID `1860`) — CPU, RAM, disk, load, network.
- **PostgreSQL Database** (ID `9628`) — koneksi aktif, cache hit ratio, transaksi.
- **Redis Dashboard** (ID `11835`) — memory, hit/miss rate, connected clients.
