# P1 Batch — Notifikasi, Shell, Mobile, dan Integrasi Eksternal

## Sudah tersedia dan diverifikasi

- `NotificationBell` sudah melakukan polling berkala dan berhenti ketika tab tersembunyi.
- Mapping topik preferensi notifikasi FE ↔ BE dan sinkronisasi WebPush sudah tersedia.
- Service worker WebPush sudah memiliki handler deep-link aman.
- Shell portal Guru/Siswa/Ortu sudah memakai `NotificationBell` dan periode akademik aktif.
- `PublicHeader` sudah memuat menu CMS publik secara progresif dan normalisasi `/guru` ke `/pendidik`.
- Rute `/api/user` tetap dipertahankan sebagai kompatibilitas kontrak lama.

## Verifikasi web

- `comm-notifications-tier2b7.test.tsx`: lulus
- `web-push.test.ts`: lulus
- `public-shell.test.tsx`: lulus
- Total: **46 test lulus**

## Masih memerlukan input eksternal

1. **Android penuh** — perlu prioritas layar dan kontrak API final. Saat ini seluruh route inti sudah diregistrasikan, tetapi sebagian layar masih placeholder; menggantinya sekaligus tanpa prioritas akan menghasilkan UI yang tampak selesai namun belum operasional.
2. **Redis** — perlu konfirmasi host, TLS, password/secret manager, dan target environment. Konfigurasi lokal tidak dipaksa pindah agar tidak memutus aplikasi tanpa Redis.
3. **Pembayaran/webhook** — perlu provider resmi, merchant credentials, URL callback, dan aturan rekonsiliasi sekolah.
4. **WhatsApp** — perlu gateway resmi/token atau kredensial Meta Cloud API.
5. **Dapodik langsung** — perlu akses/kredensial resmi dan prosedur sinkronisasi sekolah. Fitur yang aman saat ini tetap rekonsiliasi ekspor berkas.
6. **E-Rapor** — alur finalisasi dan persetujuan Guru Mapel → Wali Kelas → Kepala Sekolah harus disetujui sekolah sebelum kontrak diubah.
