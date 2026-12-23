# Prompt Desain UI Mobile SISTLABUM

Prompt ini dipakai untuk membuat desain antarmuka mobile Android dan iOS di Figma atau alat desain/generatif lain. Gunakan data contoh fiktif, bukan data siswa nyata.

## Prompt utama

Rancang aplikasi mobile sekolah bernama **SISTLABUM Mobile** untuk dua peran utama: **Siswa** dan **Orang Tua/Wali**. Aplikasi harus terasa ringan, cepat, aman, dan mudah dipakai oleh keluarga Indonesia. Gunakan Bahasa Indonesia pada seluruh label UI.

### Batasan produk

- Aplikasi mobile hanya berisi layanan portal siswa dan orang tua.
- **Jangan membuat alur ujian CBT, token ujian, daftar soal, layar pengerjaan, pengawas, atau hasil ujian di dalam mobile.** Jika diperlukan, tampilkan teks informatif bahwa ujian dibuka di ruang CBT khusus melalui browser, tanpa menaruh menu ujian di navigasi mobile.
- Jangan menampilkan data pribadi nyata. Pakai contoh seperti “Alya Pratama”, “Kelas 8A”, dan nomor fiktif.
- Semua layar harus memiliki state loading, kosong, error, dan berhasil.
- Semua tombol utama minimal berukuran 44pt iOS / 48dp Android.
- Desain harus mendukung Dynamic Type sampai 130%, TalkBack, VoiceOver, kontras WCAG AA, dan navigasi keyboard/switch bila relevan.

### Identitas visual

- Siswa: indigo `#4F46E5`, biru `#1E3A8A`, latar `#F8FAFC`, aksen cyan secukupnya, maskot Labi yang ramah namun tidak memenuhi layar.
- Orang tua: hijau emerald `#065F46`, teal `#0D9488`, latar `#F0FDFA`, status sukses hijau dan peringatan amber.
- Gunakan kartu dengan radius 16dp, bayangan sangat halus, ruang putih lapang, hierarki tipografi jelas, dan ikon konsisten.
- Hindari dashboard yang padat. Satu layar memiliki satu tujuan utama dan satu CTA utama.

### Struktur navigasi Siswa

Gunakan bottom navigation lima tab: **Beranda**, **Belajar**, **Tugas**, **Nilai**, **Menu**.

Buat layar berikut:

1. Splash, login, lupa kata sandi, perubahan kata sandi wajib, dan pemilih peran.
2. Beranda siswa: sapaan, ringkasan belajar, tugas aktif, materi baru, jadwal singkat, notifikasi, dan satu kartu akses layanan sekolah. Jangan tampilkan daftar ujian atau tombol operasional CBT.
3. Belajar: daftar mata pelajaran dengan pencarian dan filter; detail mata pelajaran berisi materi, progres, tugas terkait, dan diskusi.
4. Tugas: daftar tugas dengan filter status; detail tugas dengan deskripsi, lampiran, tenggat, draf, validasi, dan tombol kumpulkan.
5. Jadwal dan kalender kegiatan sekolah.
6. Nilai: ringkasan nilai, detail per mata pelajaran, dan dokumen rapor baca-saja.
7. Kartu pelajar digital dengan QR dalam bottom sheet yang aman.
8. Menu: dokumen, perpustakaan, diskusi/pesan, program khusus, poin/apresiasi, konseling aman, pengumuman, notifikasi, profil, keamanan akun, dan perangkat.

### Struktur navigasi Orang Tua/Wali

Gunakan bottom navigation lima tab: **Beranda**, **Presensi**, **Nilai**, **Biaya**, **Menu**.

Buat layar berikut:

1. Beranda orang tua dengan multi-anak switcher di header, ringkasan presensi, nilai terbaru, pengumuman, biaya jatuh tempo, dan status komunikasi.
2. Profil anak yang dipilih: kelas, wali kelas, program, dan ringkasan aktivitas.
3. Presensi: kalender hadir/izin/sakit/alpa, detail harian, riwayat, dan formulir pengajuan izin.
4. Pengajuan izin: alasan, tanggal mulai/selesai, kamera untuk lampiran, pratinjau, status terkirim/diproses/disetujui/ditolak, retry offline, dan riwayat.
5. Nilai dan E-Rapor: ringkasan nilai, progress report, rapor semester, viewer PDF, dan aksi unduh/bagikan yang aman.
6. Program khusus dan perkembangan anak: tahfidz, poin, catatan karakter, dan progres kegiatan.
7. Biaya: tagihan, virtual account dengan tombol salin sekali tekan, status pembayaran, upload bukti pembayaran, kuitansi, dan riwayat transaksi.
8. Konseling dan safe space: kontak wali kelas/BK, formulir pesan aman, penjelasan privasi singkat, dan status tindak lanjut.
9. Menu: anak saya, pengumuman, notifikasi, profil, keamanan akun, perangkat, bantuan, dan keluar.

### Komponen reusable

Buat komponen dan variasi berikut: AppHeader, MultiChildSwitcher, BottomNavigation, SummaryCard, StatusChip, EmptyState, ErrorState dengan tombol coba lagi, LoadingSkeleton, FilterPill, DataRow, TimelineItem, SecurePdfViewer, UploadSheet, CameraPermissionSheet, QRIdentitySheet, AnnouncementCard, NotificationRow, ConfirmationDialog, OfflineBanner, dan Toast.

### Interaksi wajib

- Login berhasil membawa pengguna ke portal sesuai peran.
- Ganti anak memperbarui seluruh data orang tua yang terlihat.
- Submit tugas dan pengajuan izin memiliki validasi, konfirmasi, loading, sukses, error, dan retry.
- Upload file menampilkan tipe, ukuran, progress, batal, ulangi, dan hasil.
- Tombol salin virtual account menampilkan toast “Nomor berhasil disalin”.
- PDF memiliki loading, gagal memuat, retry, zoom, dan tombol kembali.
- Notifikasi dapat dibaca, difilter, dan membuka deep link yang aman.
- Logout dan penghapusan perangkat memerlukan konfirmasi.
- Jangan simpan token di local storage biasa dan jangan tampilkan token di URL.

### Responsive dan platform

- Phone: satu kolom dan bottom navigation.
- Tablet/iPad mulai 600dp: gunakan layout dua kolom atau Navigation Rail, tetapi pertahankan hierarki yang sama.
- Android: siapkan edge-to-edge, predictive back, FLAG_SECURE untuk data sensitif, dan izin kamera/notifikasi yang jelas.
- iOS: Safe Area, Face ID, screenshot warning pada layar sensitif, dan pola swipe-back yang konsisten.

### Output desain yang diminta

Hasilkan:

1. Design tokens warna, tipografi, radius, spacing, elevation, status, dan ikon.
2. Komponen reusable dalam keadaan default, loading, kosong, error, disabled, dan success.
3. Semua layar siswa dan orang tua dalam ukuran 390x844, 430x932, 768x1024, dan 1366x1024.
4. Prototype klik untuk login, pindah peran, pilih anak, buka tugas, submit tugas, lihat nilai, ajukan izin, upload bukti, buka PDF, baca notifikasi, dan logout.
5. Handoff berisi nama layar, nama komponen, state, perilaku tombol, accessibility label, dan mapping endpoint API.
6. Checklist QA untuk Android phone, Android tablet, iPhone, dan iPad.

### Kriteria penerimaan desain

- Tidak ada menu atau layar operasional CBT di mobile.
- Semua fitur portal siswa dan orang tua non-ujian memiliki tujuan layar dan CTA yang jelas.
- Tidak ada layar kosong tanpa state kosong/error/loading.
- Semua aksi penting memiliki feedback dan dapat dipulihkan ketika jaringan terputus.
- Kontras, ukuran sentuh, label aksesibilitas, dan urutan fokus memenuhi standar yang ditetapkan.
- Desain dapat diimplementasikan langsung oleh Jetpack Compose Android dan komponen iOS tanpa membuat dua pola UI yang bertentangan.
