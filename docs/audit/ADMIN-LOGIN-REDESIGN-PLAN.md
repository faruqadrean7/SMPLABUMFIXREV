# Rencana Redesign Login Admin

Status: proposal untuk review, belum ada perubahan runtime.

## Baseline yang dipertahankan

- Target layar: `apps/web/src/app/(auth)/admin-gateway-internal/page.tsx`.
- Form dan alur: `apps/web/src/features/auth/admin-login-form.tsx`.
- Login tetap memakai username/email + kata sandi, redirect internal yang sudah disanitasi, cookie sesi HttpOnly, dan audit log.
- Tidak menambah 2FA/MFA karena keputusan proyek saat ini menonaktifkannya.
- Tidak menambah dependency, font, endpoint, atau perubahan API.

## Referensi yang dipakai

1. [Mobbin — Web screens / Admin Dashboard](https://mobbin.com/explore/web/screens): referensi struktur layar produk web, bukan untuk menyalin warna, logo, atau copy.
2. [Nielsen Norman Group — HealthCare.gov account setup](https://www.nngroup.com/articles/affordable_care_act_usability_issues/): referensi kontrol tampil/sembunyikan kata sandi dan pengurangan langkah yang tidak dibutuhkan.
3. [Ingot UI — contoh sign-in SaaS](https://ingotui.com/blog/login-page-design): referensi pembagian hierarki antara identitas produk, form, dan bantuan pemulihan akun.

## Arah visual yang diusulkan

Saya merekomendasikan **Institutional split-screen**: panel identitas sekolah di kiri, kartu login ringkas di kanan. Ini menjaga konteks “akses internal” tanpa membuat halaman terasa seperti halaman publik.

```text
┌──────────────────────────────────────────────────────────────┐
│  PANEL IDENTITAS SEKOLAH       │  AKSES ADMIN                │
│  logo                         │  Selamat datang kembali     │
│  SISTLABUM                    │  Kelola portal sekolah      │
│                              │                             │
│  “Satu pintu untuk           │  Username / email            │
│   operasional sekolah”       │  Kata sandi             ◉    │
│                              │  [ Masuk ke Back-Office ]    │
│  status sistem / bantuan     │  Lupa kata sandi?            │
│                              │  Aktivitas dicatat di audit  │
└──────────────────────────────────────────────────────────────┘
```

### Alternatif untuk dibandingkan

| Arah | Kelebihan | Risiko | Rekomendasi |
|---|---|---|---|
| Split-screen institusional | Konteks sekolah kuat; form tetap fokus | Butuh layout responsif untuk mobile | **Pilih** |
| Dark secure gateway | Perubahan paling kecil dari baseline; nuansa internal jelas | Lebih berat secara visual, identitas sekolah kurang terasa | Cadangan |
| Full-card minimal | Mudah dirawat dan cepat dibuat | Terlihat mirip login umum; konteks admin tipis | Tidak diprioritaskan |

## Rencana penerapan setelah disetujui

### Fase 1 — Struktur dan token

- Ubah layout hanya di `admin-gateway-internal/page.tsx`.
- Gunakan token warna, radius, shadow, dan komponen yang sudah ada di `school-ui.css`, `Button`, `Input`, dan `SchoolLogo`.
- Panel kiri hanya muncul pada viewport medium ke atas; mobile kembali ke satu kolom.

### Fase 2 — Form dan state

- Pertahankan `AdminLoginForm` dan seluruh fungsi submit/redirect.
- Perjelas label, fokus keyboard, `aria-label` pada tombol tampil kata sandi, dan target sentuh minimal.
- Pertahankan state error server, validasi field, loading submit, dan fallback `Suspense`.
- Tambahkan link pemulihan hanya bila rute reset admin yang sah sudah tersedia; bila belum, jangan membuat link palsu.

### Fase 3 — Aksesibilitas dan keamanan

- Kontras teks dan tombol diverifikasi terhadap WCAG AA.
- Fokus terlihat pada input, tombol, dan link.
- Tidak menaruh token/kredensial di `localStorage`.
- Tidak menampilkan detail error autentikasi yang membedakan akun ada/tidak ada.
- Pastikan halaman tetap `noindex` dan redirect tetap melalui `sanitizeInternalRedirect`.

### Fase 4 — Verifikasi

- Unit test form: validasi identifier/password, tampil/sembunyikan password, error server, submit loading.
- E2E: login sukses ke `/admin`, redirect aman, redirect eksternal ditolak, viewport mobile/desktop.
- Jalankan lint, typecheck, dan test web.
- Review visual sebelum/sesudah pada 375px, 768px, dan desktop.

## Acceptance criteria proposal

- AC1: Alur login dan tujuan redirect tidak berubah.
- AC2: Form admin menjadi fokus visual pertama; panel identitas tidak mengalahkan form.
- AC3: Layout tidak overflow pada mobile dan input tetap mudah disentuh.
- AC4: Error, loading, keyboard focus, dan show/hide password tetap jelas.
- AC5: Tidak ada perubahan API, auth policy, dependency, atau penyimpanan token.
- AC6: Lint, typecheck, test, dan pemeriksaan visual lulus.

## Keputusan yang diminta dari reviewer

1. Setujui arah **split-screen institusional** atau pilih alternatif dark gateway.
2. Setujui apakah panel kiri boleh memakai aset kampus yang sudah ada atau hanya logo + copy.
3. Konfirmasi rute pemulihan kata sandi admin sebelum link “Lupa kata sandi?” ditampilkan.

