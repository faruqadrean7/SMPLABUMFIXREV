# ADR 0006: Web CBT Mandiri dengan API Inti Tunggal

Status: Proposed  
Tanggal: 2026-12-22  
Referensi: `docs/CBT_MANDIRI_BLUEPRINT.md`

## Konteks

Web Utama saat ini memuat menu administrasi, guru, siswa, dan modul CBT dalam satu aplikasi Next.js. Pada pekan ujian, lalu lintas layar soal dan monitoring bercampur dengan portal sekolah. Pemilik proyek menginginkan CBT terasa seperti web tersendiri, sementara soal, peserta, dan nilai tetap terhubung dengan proyek inti.

## Keputusan

CBT dirancang sebagai aplikasi Next.js mandiri `apps/cbt` yang dideploy stateless di Server 2–4. Aplikasi memakai API Laravel dan PostgreSQL yang sama di Server 1, tanpa database CBT kedua. Web Utama hanya menyediakan tombol masuk ke Portal CBT dan halaman Hasil Ujian baca-saja.

Perpindahan Web Utama ke Web CBT menggunakan tiket SSO sekali pakai yang disimpan di Redis dengan TTL maksimal 60 detik. Bearer token tidak boleh ditempatkan di URL. Login Nomor Peserta + Token Pengawas tetap menjadi gerbang khusus siswa dan diverifikasi server.

Implementasi dipisah dalam PR bertahap dengan feature flag dan redirect kompatibilitas. Pemindahan seluruh modul tidak dilakukan sebelum domain, kebijakan SSO, kapasitas ujian, dan kebijakan rilis nilai disetujui.

## Konsekuensi

Keuntungan:

- Beban Web Utama lebih ringan saat ujian.
- UX siswa fokus pada ujian dan tidak bercampur dengan menu sekolah.
- Sumber data dan kunci jawaban tetap tunggal.
- Web CBT dapat diskalakan horizontal tanpa sesi lokal.

Konsekuensi/risiko:

- Ada pekerjaan pemisahan build, deployment, CORS, Sanctum, dan observability.
- SSO lintas subdomain membutuhkan pengujian replay, expiry, cookie, dan logout.
- API/Database Server 1 tetap menjadi dependensi utama; ini bukan offline mode.
- Selama migrasi, redirect dan dua shell berpotensi menimbulkan drift sehingga kontrak dan owner komponen harus ditetapkan.

## Alternatif yang ditolak sementara

- **Menyalin database CBT ke tiga server:** ditolak karena menimbulkan konflik nilai, sinkronisasi, dan risiko kunci jawaban.
- **Mengirim Bearer token di query URL:** ditolak karena bocor ke history, referer, dan log proxy.
- **Memindahkan semua modul sekaligus:** ditolak karena rollback dan diagnosis saat pekan ujian terlalu berisiko.
- **Offline node penuh:** ditunda sampai kebutuhan putus koneksi, topologi LAN, dan kapasitas sinkronisasi disepakati.

