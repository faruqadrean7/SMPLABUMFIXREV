# Paket impor konten CMS

Paket ini dibuat dari hasil audit WordPress di `/Users/macbookprom12020/SISTLABUM/migration-analysis`. Tidak ada database aplikasi yang diubah.

## Isi

- `posts.json` berisi seluruh post WordPress berstatus publish atau historis yang dapat dipetakan ke CMS berita. Post terbaru mulai 2024 dan konten evergreen diberi `status=terbit`. Pengumuman operasional lama diberi `status=arsip`.
- `pages.json` berisi halaman yang dapat dipetakan ke CMS halaman. Template tema, halaman akun, duplikat Home dan halaman Elementor ditahan dalam `pages-review.json`.
- `media.json` berisi 404 file media yang pulih dengan checksum. File ini masih perlu dibuatkan record `files` sebelum dipakai sebagai cover atau unduhan.
- `downloads-candidates.json` berisi 29 file PDF/dokumen yang akan dipetakan ke `files` dan `downloads` bila command dijalankan dengan `--with-media`.
- `agenda-candidates.json` berisi 52 artikel yang diubah menjadi agenda. Tanggal sumber dipakai bila tersedia; tiga record tanpa tanggal diberi tanggal estimasi deterministik dan judulnya ditandai `Tanggal estimasi migrasi`.
- `gallery-candidates.json` berisi 160 kandidat album. Kandidat yang memiliki media cocok dibuat sebagai album `draft` untuk review admin, tidak langsung tampil publik.
- `bulletin-candidates.json` berisi 1 kandidat buletin/newsletter yang masih perlu pemeriksaan.
- `menu-items.json` berisi item navigasi lama untuk penataan ulang menu baru.

## Perintah import server

Repository menyediakan command Laravel `cms:import-wordpress` di
`apps/api/app/Console/Commands/ImportWordPressCms.php`. Jalankan dari direktori
`apps/api` setelah migrasi database dan akun penulis tersedia. Selalu lakukan
dry-run lebih dahulu:

```bash
php artisan cms:import-wordpress \
  --source=/var/www/sistlabum/migration-analysis/cms-import \
  --school-id=<UUID_SEKOLAH> \
  --author=superadmin \
  --dry-run
```

Jika ringkasannya benar, jalankan import idempoten:

```bash
php artisan cms:import-wordpress \
  --source=/var/www/sistlabum/migration-analysis/cms-import \
  --school-id=<UUID_SEKOLAH> \
  --author=superadmin \
  --with-media
```

Tanpa `--with-media`, berita, halaman, dan agenda tetap diimpor tetapi media,
unduhan, dan album tidak dibuat karena tidak memiliki `file_id`. Command memakai
transaksi database, men-sanitasi HTML berbahaya, dan tidak mengimpor halaman lama
yang terdeteksi sebagai defacement. Album hasil migrasi harus diubah dari
`draft` menjadi `terbit` oleh admin setelah foto ditinjau.

## Rekomendasi impor

1. Import kategori target.
2. Upload `media.json` ke storage publik dengan idempotency berdasarkan SHA-256.
3. Buat record CMS `pages.json`, `posts.json`, `downloads-candidates.json`, dan `agenda-candidates.json`.
4. Tinjau album hasil import berstatus `draft` di admin, lalu klik `Tayang` setelah disetujui.
5. Tinjau halaman dan post berstatus `needs_manual_review`.
6. Buat redirect dari `legacy_url` setelah domain target disetujui.

Paket tidak mempromosikan draft, private atau trash. Konten Elementor, shortcode, tautan lama dan media yang belum cocok tidak diubah menjadi data seolah-olah sudah valid.
