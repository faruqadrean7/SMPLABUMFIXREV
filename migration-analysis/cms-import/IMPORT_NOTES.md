# Paket impor konten CMS

Paket ini dibuat dari hasil audit WordPress di `/Users/macbookprom12020/SISTLABUM/migration-analysis`. Tidak ada database aplikasi yang diubah.

## Isi

- `posts.json` berisi seluruh post WordPress berstatus publish atau historis yang dapat dipetakan ke CMS berita. Post terbaru mulai 2024 dan konten evergreen diberi `status=terbit`. Pengumuman operasional lama diberi `status=arsip`.
- `pages.json` berisi halaman yang dapat dipetakan ke CMS halaman. Template tema, halaman akun, duplikat Home dan halaman Elementor ditahan dalam `pages-review.json`.
- `media.json` berisi 404 file media yang pulih dengan checksum. File ini masih perlu dibuatkan record `files` sebelum dipakai sebagai cover atau unduhan.
- `downloads-candidates.json` berisi 29 file PDF/dokumen yang dapat dipertimbangkan untuk pusat unduhan.
- `agenda-candidates.json` berisi 52 artikel yang berkaitan dengan agenda. Tanggal acara sengaja kosong karena tanggal publikasi bukan bukti tanggal kegiatan.
- `gallery-candidates.json` berisi 160 kandidat album. WordPress lama tidak memberikan struktur album yang dapat dipercaya.
- `bulletin-candidates.json` berisi 1 kandidat buletin/newsletter yang masih perlu pemeriksaan.
- `menu-items.json` berisi item navigasi lama untuk penataan ulang menu baru.

## Rekomendasi impor

1. Import kategori target.
2. Upload `media.json` ke storage privat dengan idempotency berdasarkan SHA-256.
3. Buat record CMS `pages.json` dan `posts.json` menggunakan `legacy_wp_id` sebagai kunci eksternal.
4. Tinjau halaman dan post berstatus `needs_manual_review`.
5. Pilih tanggal agenda, anggota galeri dan dokumen unduhan melalui admin CMS.
6. Buat redirect dari `legacy_url` setelah domain target disetujui.

Paket tidak mempromosikan draft, private atau trash. Konten Elementor, shortcode, tautan lama dan media yang belum cocok tidak diubah menjadi data seolah-olah sudah valid.
