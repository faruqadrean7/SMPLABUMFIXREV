# Full Docker Produksi · SISTLABUM

## 1. Jalankan / Update Versi
Gunakan tag image berbasis **commit SHA** (bukan `:latest`) agar rollback instan hanya perlu mengganti `API_IMAGE` / `WEB_IMAGE`:
```bash
cp deploy/docker/.env.prod.example deploy/docker/.env.prod
chmod 600 deploy/docker/.env.prod

# Start / deploy versi baru
docker compose -f docker-compose.prod.yml --env-file deploy/docker/.env.prod up -d
```

## 2. Rollback Cepat Full Docker
1. Ubah `API_IMAGE` dan `WEB_IMAGE` di `deploy/docker/.env.prod` ke tag SHA stabil sebelumnya.
2. Jalankan:
   ```bash
   docker compose -f docker-compose.prod.yml --env-file deploy/docker/.env.prod up -d --no-build
   ```
3. Container PostgreSQL dan Redis **tidak perlu di-restart** — hanya container `api`, `worker`, `scheduler`, dan `web` yang diganti secara graceful (`stop_grace_period: 30s–90s`).

## 3. Prinsip Keamanan & Performa yang Sudah Diterapkan
- **Tanpa port DB/Redis ke host**: hanya terhubung di network internal `sistlabum-net`.
- **Reverse proxy only**: `api` (`127.0.0.1:8000`) dan `web` (`127.0.0.1:3100`) tidak dibuka langsung ke internet.
- **Log rotation wajib**: maks `5 × 20MB` per container agar disk VPS tidak pernah penuh.
- **`no-new-privileges:true`** di semua service.
- **Redis `noeviction`**: job antrean Laravel tidak akan pernah terhapus otomatis saat memori penuh.
- **Batas memori per container**: mencegah satu service OOM menjatuhkan seluruh VPS.
