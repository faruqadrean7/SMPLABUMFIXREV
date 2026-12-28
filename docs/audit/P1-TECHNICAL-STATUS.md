# P1 Teknis — Status Rekonsiliasi

Dokumen ini memisahkan P1 yang bisa diputuskan dari kode dengan P1 yang memerlukan kebijakan sekolah/provider.

## Sudah tersedia di branch saat ini

- Queue `after_commit` sudah aktif pada koneksi database/Redis dan scheduler finance, presensi, serta prune token sudah terdaftar.
- Helper paginasi sudah membatasi `per_page`; suite `PaginationClampSecurityTest` lulus.
- Security headers Laravel dan Next.js sudah aktif.
- Early warning presensi sudah dipusatkan ke `EarlyWarningService` dengan status siswa `aktif`/`active`.
- CSV laporan sudah memiliki sanitasi formula injection.
- Isolasi CBT, guardian, program khusus, queue, dan index PostgreSQL sudah memiliki regresi P1 yang lulus.
- Filter dashboard booking/tiket sudah memakai status kanonis; agregasi nilai kini hanya menghitung siswa aktif dan class membership aktif.

## Perubahan batch ini

- `DashboardService` tidak lagi menggandakan siswa mutasi/nonaktif pada agregasi nilai per jenjang.
- Ditambahkan regresi dashboard dan seluruh suite P1 terpilih dijalankan ulang.

## Tidak diubah tanpa keputusan eksternal

- Provider pembayaran/webhook, WhatsApp gateway, sinkronisasi langsung Dapodik, kebijakan E-Rapor, dan implementasi penuh Android.
- Rute kompatibilitas `/api/user` tidak dihapus karena dapat memutus klien lama; penghapusannya memerlukan inventaris kontrak API dan persetujuan.
- Migrasi dari cache/queue database ke Redis tidak dipaksakan di lingkungan lokal karena Redis belum dipastikan tersedia.

## Verifikasi

- Suite regresi P1 terpilih: **33 test, 365 assertion lulus**.
- Dashboard, pagination, dan queue: **20 test, 244 assertion lulus**.
