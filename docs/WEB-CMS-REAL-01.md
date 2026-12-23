# WEB-CMS-REAL-01 — Konten publik resmi SMP Laboratorium UM

## Tujuan

Mengisi CMS dan fallback website publik dengan konten yang bersumber dari situs resmi `https://smplab-um.sch.id/`, bukan judul, narasi, atau foto sintetis.

## Implementasi

- `SmpPublicContentSeeder` membuat/memperbarui kategori, halaman visi-misi/tentang, lima berita terbit, dan URL sampul asli.
- Seeder idempoten dan dipanggil dari `DatabaseSeeder` setelah akun `superadmin` tersedia.
- Gambar tidak disalin ke repository. Kolom `files.object_key` menyimpan URL HTTPS asli dan model `File` mengekspos URL publik tersebut.
- Fallback TypeScript untuk berita dan galeri memakai URL aset resmi yang sama ketika API CMS masih kosong.

## Sumber yang dicatat

- Beranda: `https://smplab-um.sch.id/`
- SPMB 2026/2027: `https://smplab-um.sch.id/spmb-2026-2027/`
- Maulid Nabi Muhammad 1446: `https://smplab-um.sch.id/maulid-nabi-muhammad-1446/`
- ICP Camp “Kindness Keeps Nation”: `https://smplab-um.sch.id/icp-camp-kindness-keeps-nation/`
- Peningkatan Kualitas Diri: `https://smplab-um.sch.id/peningkatan-kualitas-diri-dimulai-dari-sekarang-untuk-manfaat-yang-akan-datang/`
- PPDB 2025/2026: `https://smplab-um.sch.id/ppdb-tahun-ajaran-2025-2026/`

## Privasi dan lisensi

Seeder hanya memuat informasi publik sekolah dan kontak institusi yang tampil pada situs sumber. Tidak ada data siswa, wali, NIK, atau foto anak yang ditambahkan. Penggunaan aset gambar tetap mengikuti izin dan kebijakan pemilik situs; sebelum produksi, sekolah perlu mengonfirmasi hak publikasi aset eksternal atau mengunggah salinan berlisensi ke storage sekolah.

## Cara uji

```bash
php -l apps/api/database/seeders/SmpPublicContentSeeder.php
npm run test --workspace=apps/web -- src/test/web-cms-real-01-content.test.ts
npm run typecheck --workspace=apps/web
```
