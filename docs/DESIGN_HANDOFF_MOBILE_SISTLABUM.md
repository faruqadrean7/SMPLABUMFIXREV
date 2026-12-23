# Desain UI, Handoff, & QA Checklist — SISTLABUM Mobile

Dokumen ini mendampingi berkas desain Figcraft [sistlabum-mobile.figcraft](file:///Users/macbookprom12020/SISTLABUM/design/sistlabum-mobile.figcraft) untuk implementasi **SISTLABUM Mobile** pada **Android (Jetpack Compose / Material 3)** dan **iOS (SwiftUI / HIG)** bagi peran **Siswa** dan **Orang Tua/Wali**.

> **Batasan Produk Wajib:** Aplikasi mobile **tidak** menyediakan alur ujian CBT, token ujian, daftar soal, layar pengerjaan, pengawas, atau hasil ujian CBT. Jika diperlukan, tampilkan catatan informatif bahwa ujian CBT dibuka di ruang CBT khusus melalui browser perangkat.

---

## 1. Design Tokens

### 1.1 Warna
| Token | Nilai | Peran / Penggunaan |
|---|---|---|
| `siswa.primary` | `#4F46E5` | Aksi utama, tab aktif, fokus Siswa |
| `siswa.deepBlue` | `#1E3A8A` | Header aksen & teks penekanan Siswa |
| `siswa.background` | `#F8FAFC` | Latar layar portal Siswa |
| `siswa.accentCyan` | `#06B6D4` | Aksen sekunder secukupnya (indikator materi baru) |
| `ortu.primary` | `#065F46` | Aksi utama, tab aktif Orang Tua |
| `ortu.teal` | `#0D9488` | Aksi sekunder, tombol salin VA, link |
| `ortu.background` | `#F0FDFA` | Latar layar portal Orang Tua |
| `surface.card` | `#FFFFFF` | Permukaan kartu & bottom sheet |
| `border.subtle` | `#E2E8F0` | Garis pemisah & border kartu |
| `text.primary` | `#0F172A` | Judul & teks isi utama (rasio > 12:1) |
| `text.secondary` | `#475569` | Label & deskripsi pendukung (WCAG AA ≥ 4.5:1) |
| `status.success` | `#10B981` | Status berhasil, hadir, lunas |
| `status.warning` | `#D97706` / `#F59E0B` | Peringatan, tenggat dekat, tagihan jatuh tempo |
| `status.error` | `#EF4444` / `#B91C1C` | Validasi gagal, error jaringan, ditolak |

### 1.2 Tipografi, Radius, Spacing, & Touch Target
- **Skala Tipografi (mendukung Dynamic Type s.d. 130%):**
  - `Display`: 24sp Bold · `H1`: 20sp SemiBold · `H2`: 16sp SemiBold · `Body`: 14sp Regular · `Caption`: 12sp Medium
- **Radius:** Card `16dp`, Input & Button `12dp`, Chip `8dp`
- **Spacing Grid:** `4dp`, `8dp`, `12dp`, `16dp`, `24dp`
- **Elevation:** `0dp–1dp` bayangan sangat halus + border `1dp` `#E2E8F0`
- **Touch Target Minimum:** `48dp × 48dp` (Android) / `44pt × 44pt` (iOS)

---

## 2. Komponen Reusable & State

Seluruh komponen tersedia pada halaman `01 - Design Tokens & Komponen` di Figcraft dan wajib mendukung state **Default, Loading, Empty, Error, Disabled, Success**:
- `AppHeader` (Siswa & Orang Tua), `MultiChildSwitcher`, `BottomNavigation` (5 tab Siswa & 5 tab Orang Tua)
- `SummaryCard`, `StatusChip`, `FilterPill`, `DataRow`, `TimelineItem`, `AnnouncementCard`, `NotificationRow`
- `LoadingSkeleton`, `EmptyState`, `ErrorState` (dengan CTA `Coba Lagi` 48dp), `OfflineBanner`, `Toast`
- `ConfirmationDialog`, `UploadSheet`, `CameraPermissionSheet`, `QRIdentitySheet`, `SecurePdfViewer`

---

## 3. Breakpoint & Tata Letak Responsif

| Ukuran Layar | Target Perangkat | Pola Navigasi & Grid |
|---|---|---|
| `390 × 844` | iPhone / Android Phone Standar | 1 kolom + `BottomNavigation` |
| `430 × 932` | iPhone Plus / Android Layar Besar | 1 kolom + `BottomNavigation` |
| `768 × 1024` | iPad / Android Tablet Portrait | `Navigation Rail` + konten 2 kolom |
| `1366 × 1024` | iPad Pro / Android Tablet Landscape | `Navigation Rail` + master-detail 2 kolom |

---

## 4. Handoff Layar, Aksesibilitas, & Mapping API

> **Data fiktif contoh:** `Alya Pratama` (`NIS 26001`, `Kelas 8A`), `Bima Pratama` (`NIS 26002`, `Kelas 7B`).  
> **Keamanan Token:** Simpan refresh/access token hanya di `EncryptedSharedPreferences` / Android Keystore & iOS Keychain; **dilarang** menaruh token di `localStorage` atau URL.

### 4.1 Portal Siswa (`Beranda`, `Belajar`, `Tugas`, `Nilai`, `Menu`)

| Layar | Komponen Utama | Perilaku & State | Accessibility Label | Mapping Endpoint API |
|---|---|---|---|---|
| **Splash, Login, Lupa Sandi, Ubah Sandi Wajib, Pilih Peran** | `FormInput`, `PrimaryButton` (48dp), `ErrorState` | Validasi input, konfirmasi, loading spinner, redirect sesuai peran | `Masukkan NIS atau username`, `Masuk ke portal sekolah` | `POST /api/v1/auth/login`, `POST /api/v1/auth/refresh`, `POST /api/v1/auth/logout`, `GET /api/v1/me` |
| **Beranda Siswa** | `AppHeader/Siswa`, `SummaryCard`, `NotificationRow`, info non-CBT | Menampilkan sapaan, ringkasan belajar, tugas aktif, materi baru, jadwal singkat; **tanpa** daftar/tombol ujian CBT | `Sapaan siswa Alya Pratama kelas 8A`, `Buka kartu pelajar digital` | `GET /api/v1/me/student-dashboard`, `GET /api/v1/me/schedule` |
| **Belajar & Detail Mapel** | `FilterPill`, `SummaryCard`, `DataRow`, `TimelineItem` | Pencarian & filter mapel, progres materi, tugas terkait, diskusi | `Cari mata pelajaran`, `Tandai materi selesai` | `GET /api/v1/me/courses`, `GET /api/v1/me/courses/{subjectId}`, `POST /api/v1/materials/{id}/complete`, `GET /api/v1/me/discussions` |
| **Tugas & Kumpulkan** | `FilterPill`, `StatusChip`, `UploadSheet`, `ConfirmationDialog`, `OfflineBanner` | Filter status, simpan draf, validasi berkas (tipe & ukuran), progress upload, retry | `Kumpulkan tugas`, `Simpan draf tugas` | `GET /api/v1/me/tasks`, `POST /api/v1/me/tasks/{id}/draft`, `POST /api/v1/me/tasks/{id}/submit` |
| **Jadwal & Kalender** | `TimelineItem`, `EmptyState` | Daftar jadwal pelajaran & agenda sekolah harian/mingguan | `Jadwal pelajaran hari ini` | `GET /api/v1/me/schedule`, `GET /api/v1/me/calendar` |
| **Nilai & Rapor Baca-Saja** | `SummaryCard`, `DataRow`, `SecurePdfViewer` | Ringkasan nilai per mapel, preview PDF rapor baca-saja dengan zoom & retry | `Lihat rincian nilai`, `Buka dokumen rapor` | `GET /api/v1/me/grades`, `GET /api/v1/me/documents` |
| **Kartu Pelajar QR** | `QRIdentitySheet` | Bottom sheet aman (`FLAG_SECURE` Android / screenshot warning iOS) | `Tutup kartu pelajar digital` | `GET /api/v1/me/student-card` |
| **Menu Siswa** | `DataRow`, `AnnouncementCard`, `ConfirmationDialog` | Dokumen, perpustakaan, diskusi, program khusus, poin, konseling aman, pengumuman, notifikasi, profil, keamanan, perangkat | `Buka konseling aman`, `Keluar akun` | `GET /api/v1/announcements`, `POST /api/v1/me/counseling-requests`, `GET /api/v1/me/points`, `GET /api/v1/me/profile` |

### 4.2 Portal Orang Tua/Wali (`Beranda`, `Presensi`, `Nilai`, `Biaya`, `Menu`)

| Layar | Komponen Utama | Perilaku & State | Accessibility Label | Mapping Endpoint API |
|---|---|---|---|---|
| **Beranda Orang Tua** | `AppHeader/OrangTua`, `MultiChildSwitcher`, `SummaryCard`, `AnnouncementCard` | Ganti anak memperbarui seluruh data (presensi, nilai, biaya, pengumuman) | `Pilih anak aktif`, `Ringkasan presensi hari ini` | `GET /api/v1/me/children`, `GET /api/v1/me/children/{child}` |
| **Profil Anak** | `DataRow`, `SummaryCard` | Menampilkan kelas, wali kelas, program, dan ringkasan aktivitas anak | `Profil anak terpilih` | `GET /api/v1/me/children/{child}` |
| **Presensi & Pengajuan Izin** | `TimelineItem`, `CameraPermissionSheet`, `UploadSheet`, `StatusChip`, `OfflineBanner` | Kalender hadir/izin/sakit/alpa, form izin, kamera lampiran, antre offline + retry | `Ajukan surat izin anak`, `Ambil foto surat izin` | `GET /api/v1/me/children/{child}/attendance` *(endpoint izin/surat menyertakan lampiran)* |
| **Nilai & E-Rapor** | `SummaryCard`, `DataRow`, `SecurePdfViewer` | Ringkasan nilai, progress report, viewer PDF rapor dengan zoom/retry/unduh aman | `Unduh e-rapor PDF`, `Muat ulang dokumen PDF` | `GET /api/v1/me/children/{child}/grades`, `GET /api/v1/me/children/{child}/report-cards`, `GET /api/v1/me/children/{child}/progress-reports` |
| **Program Khusus & Karakter** | `TimelineItem`, `DataRow`, `StatusChip` | Tahfidz, poin sikap, catatan karakter, progres kegiatan | `Perkembangan tahfidz dan karakter` | `GET /api/v1/me/children/{child}/tahfidz`, `GET /api/v1/me/children/{child}/points`, `GET /api/v1/me/children/{child}/character-notes` |
| **Biaya & Virtual Account** | `SummaryCard`, `DataRow`, `UploadSheet`, `Toast` | Salin nomor VA sekali tekan memicu toast *"Nomor berhasil disalin"*, upload bukti bayar, kuitansi | `Salin nomor virtual account`, `Unggah bukti pembayaran` | `GET /api/v1/me/children/{child}/invoices`, `POST /api/v1/me/invoices/{id}/payments`, `GET /api/v1/me/payments/{id}/receipt` |
| **Konseling & Safe Space** | `DataRow`, `StatusChip`, `ConfirmationDialog` | Kontak walas/BK, pesan aman dengan penjelasan privasi, status tindak lanjut | `Kirim pesan konseling aman` | `GET /api/v1/me/counseling-requests`, `POST /api/v1/me/counseling-requests` |
| **Menu Orang Tua** | `DataRow`, `NotificationRow`, `ConfirmationDialog` | Anak saya, pengumuman, notifikasi, profil, keamanan akun, perangkat, bantuan, keluar | `Keluar dari akun orang tua` | `GET /api/v1/announcements`, `POST /api/v1/announcements/{id}/read`, `POST /api/v1/auth/logout` |

---

## 5. Prototype Klik Utama
1. **Login & Pilih Peran:** `Masuk` → Verifikasi peran (`Siswa` / `Orang Tua`) → `Beranda` sesuai peran.
2. **Alur Siswa:** `Beranda` → `Belajar` → `Detail Mapel` → `Tugas` → `UploadSheet` → `Kumpulkan` (`ConfirmationDialog` → `Toast`) → `Nilai` → `SecurePdfViewer` → `Kartu Pelajar QR`.
3. **Alur Orang Tua:** `Beranda` → `MultiChildSwitcher` (ganti anak) → `Presensi` → `Ajukan Izin` (`CameraPermissionSheet` → `UploadSheet`) → `Biaya` → `Salin VA` (`Toast: Nomor berhasil disalin`) → `Menu` → `Keluar` (`ConfirmationDialog`).

---

## 6. Checklist QA Multi-Platform

### Android Phone (`390dp–430dp`) & Android Tablet (`768dp–1366dp`)
- [ ] Tidak ada menu, layar, atau tombol operasional ujian CBT.
- [ ] Semua tombol utama berukuran minimal `48dp × 48dp` dan mendukung **Dynamic Type 130%** tanpa teks terpotong.
- [ ] **TalkBack** membacakan label aksesibilitas & urutan fokus logis pada seluruh layar.
- [ ] Edge-to-edge & predictive back gesture berjalan mulus; `FLAG_SECURE` aktif pada Kartu Pelajar QR, Konseling, dan E-Rapor.
- [ ] Tablet (`>= 600dp`) berpindah dari `BottomNavigation` ke `Navigation Rail` + layout 2 kolom.
- [ ] Aksi offline (izin / draf tugas) masuk antrean WorkManager dan dapat di-retry saat koneksi kembali.

### iPhone (`390×844`, `430×932`) & iPad (`768×1024`, `1366×1024`)
- [ ] Tidak ada menu, layar, atau tombol operasional ujian CBT.
- [ ] Semua tombol utama berukuran minimal `44pt × 44pt` dan mematuhi **Safe Area** (notch, Dynamic Island, home indicator).
- [ ] **VoiceOver** dan Dynamic Type (130%) berjalan tanpa overlap komponen.
- [ ] Face ID / biometrik, swipe-back gesture, dan peringatan tangkapan layar pada layar sensitif berfungsi konsisten.
- [ ] iPad menggunakan `Navigation Rail` / sidebar 2 kolom dengan hierarki identik.
