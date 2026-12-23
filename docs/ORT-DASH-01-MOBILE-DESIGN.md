# ORT-DASH-01 — Portal orang tua dengan tema mobile

## Hasil dan ruang lingkup

Desain diterapkan ke portal Next.js `/portal/ortu/*`, selaras dengan tema siswa yang sudah direvisi. Aplikasi Android native tidak diubah. ID acuan: ORT-DASH-01 (pemilih anak dan dashboard), dengan penyesuaian presentasi pada menu orang tua yang sudah ada.

Tema memakai teal `#0C7278`, permukaan terang, ikon dua warna, dan aksen mint/biru/kuning/koral/rose sesuai layanan. Ilustrasi buku dan hati dibuat sebagai SVG asli dalam kode. Tidak ada dependency baru.

## Perubahan

- Beranda mobile: sapaan wali, presensi hari ini, delapan pintasan layanan, informasi administrasi, jadwal, nilai, pengumuman, dan akses konsultasi. Kartu SPMB yang sudah ada dipertahankan.
- Pemilih anak native pada seluruh halaman mobile; pilihan berasal dari daftar anak yang sudah ditautkan dalam `GuardianProvider`.
- Pergantian anak pada profil mengubah URL profil. Deep link profil hanya menyinkronkan pemilih untuk ID yang ada pada daftar anak wali.
- Halaman Menu: pencarian, ikon layanan, pemilih peran, dan keluar akun.
- Daftar Anak menggantikan pengalihan lama, dengan tautan ke profil anak yang sudah ada.
- Nilai mobile memakai kartu per mapel; tabel desktop dipertahankan. Nilai terbit 0 tetap ditampilkan sebagai 0, komponen yang belum ada ditandai `—`.
- Notifikasi dan Pengumuman dapat dibuka di dalam shell orang tua, menggunakan layanan/komponen yang sudah ada.
- Formulir izin dan konsultasi memakai dialog native: tinggi dibatasi layar, bisa digulir, fokus keyboard terkandung, Escape menutup, dan fokus kembali ke pemicu.
- Fallback statis 96% dan tahun ajaran 2024/2025 pada profil anak dihapus agar data kosong tidak ditampilkan sebagai angka/tahun rekaan.

## AC desain

| AC | Bukti |
|---|---|
| AC1: pemilih anak tersedia di semua halaman mobile | `GuardianMobileChildSelector`, uji pilihan anak dan deep link |
| AC2: data Beranda sesuai anak yang dipilih | uji penggantian konteks dan pemeriksaan request browser untuk child-b |
| AC3: presensi hari ini tidak memakai riwayat lama/default | uji tanpa catatan, catatan kemarin, dan catatan hari ini |
| AC4: seluruh menu orang tua tersedia dalam desain mobile | galeri 11 halaman, termasuk profil anak dan pengumuman |
| AC5: nilai terbaca tanpa tabel lebar pada ponsel | kartu nilai, uji nilai 0/komponen kosong, screenshot Nilai |
| AC6: formulir muat di viewport dan mendukung keyboard | pemeriksaan browser dialog izin/konseling, Escape, dan pengembalian fokus |

## File utama

- `apps/web/src/app/(portal)/portal/ortu/guardian-mobile.css`
- `apps/web/src/features/portal/ortu/guardian-mobile-dashboard.tsx`
- `apps/web/src/features/portal/ortu/guardian-mobile-ui.tsx`
- `apps/web/src/features/portal/ortu/guardian-mobile-menu.tsx`
- `apps/web/src/features/portal/ortu/guardian-mobile-navigation.ts`
- `apps/web/src/features/portal/ortu/guardian-form-dialog.tsx`
- Layout, halaman Anak/Nilai/Presensi/Konseling, dan rute presentasi Menu/Notifikasi/Pengumuman.

## DB, API, dan privasi

Tidak ada perubahan database, kontrak API, permission, atau konfigurasi keamanan. Sumber data tetap `GuardianProvider` dan klien API yang sudah ada. Root `RoleGuard` dan pemeriksaan perwalian pada profil anak dipertahankan. Perubahan ini tidak merupakan audit keamanan atau pembuktian IDOR backend. Tidak ada data pribadi nyata pada fixture atau screenshot.

## Verifikasi

- `npm run typecheck --workspace=apps/web`: lulus.
- `npm run lint --workspace=apps/web`: lulus dengan peringatan lama proyek.
- Vitest: 81 kasus pada 7 berkas terkait (12 kasus baru ORT-DASH-01, regresi data orang tua, mobile bersama, dan portal siswa).
- Build produksi pada salinan sumber di `/private/tmp/sistlabum-student-mobile-build`: lulus; `.env` tidak disalin dan keluaran server pengguna tidak ditimpa.
- Browser: 11 halaman × 375/390 px, Beranda pada 768/1024/1440 px; 25 pemeriksaan tanpa luapan horizontal dokumen. Tab yang dapat digeser serta dekorasi yang dipotong tidak dihitung sebagai luapan dokumen.
- Interaksi: anak A → B memperbarui request/data; profil mengikuti anak; dialog izin/konseling muat di layar, ditutup dengan Escape, dan mengembalikan fokus.
- Pemeriksaan browser dapat diulang dengan server pemeriksaan pada port 3109: `node docs/audit/guardian-mobile-design/review.cjs`. Seluruh respons `/api/v1/*` dimock dengan data contoh, tanpa pengiriman formulir.

## Artefak dan batasan

- `design/portal-ortu-konsep/galeri.html`: 14 layar/variasi, termasuk dua formulir dan Beranda anak kedua.
- `docs/audit/guardian-mobile-design/review.json`: hasil pemeriksaan browser.
- Screenshot menggunakan API mock. Tidak ada klaim transaksi, pengiriman izin, penerbitan rapor, pembayaran, atau konsultasi berhasil pada backend nyata. Perhitungan dan aturan bisnis lama di halaman lain tidak diaudit ulang dalam pekerjaan desain ini.
