# Analisis Arsitektur & Pembagian Tugas Karina

Tanggal pemeriksaan: 2026-12-21  
Ruang lingkup: baseline monorepo `apps/api` Laravel dan `apps/web` Next.js.

## Tugas yang saya ambil

1. Menjaga peta dependensi antar-modul dan kontrak API tetap konsisten.
2. Menemukan risiko arsitektur yang dapat menyebabkan data salah, rilis gagal, atau pekerjaan agen saling bertabrakan.
3. Menentukan urutan kerja yang aman: fondasi konfigurasi → kontrak/otorisasi → fitur → verifikasi lintas aplikasi.
4. Menyediakan acceptance checklist untuk review akhir, tanpa mengubah kode fitur milik agen lain.

## Temuan terverifikasi

| ID | Severity | Bukti | Dampak | Tindakan yang disarankan |
|---|---|---|---|---|
| ARC-01 | Tinggi | `apps/api/config/database.php:20` memakai default `pgsql`, tetapi `apps/api/config/queue.php:106` dan `:125` masih memakai default `sqlite`. | Job batching dan failed-job dapat masuk koneksi berbeda dari database aplikasi saat `DB_CONNECTION` tidak terisi. | Samakan fallback queue ke `pgsql`, lalu uji `config:cache`, dispatch job, failed job, dan migrasi database queue pada PostgreSQL. |
| ARC-02 | Sedang | `02_TECH_STACK.md` masih menyebut Prisma pada aturan migrasi, sementara `15_DAFTAR_MASALAH.md` menetapkan migration Laravel sebagai sumber skema tunggal. | Agen dapat mengambil keputusan migrasi dari aturan yang sudah tidak berlaku. | Koreksi kalimat aturan migrasi agar hanya menyebut Laravel migration untuk backend; catat perubahan sebagai dokumentasi/ADR. |
| ARC-03 | Sedang | `apps/api/routes/api.php:5-34` memuat banyak domain route di bawah `/api/v1`, sedangkan sebagian workspace baru juga memetakan domain serupa (`academic.php` dan `academic_curriculum.php`, `facilities.php` dan `sarpras_workspace.php`). | Risiko endpoint duplikat, permission berbeda, dan drift kontrak antar modul. | Buat matriks route canonical: method + path + controller + permission + status deprecated; jangan menghapus route sebelum klien dipindahkan. |
| ARC-04 | Rendah | `apps/web/src/lib/guardian-context.tsx:103-123` menyimpan ID anak aktif di `localStorage`, walaupun token tidak disimpan di sana. | Pilihan anak dapat tertinggal di perangkat bersama; bukan kebocoran token, tetapi UX/privacy perlu dibatasi saat logout atau berganti akun. | Hapus key saat logout dan namespace key berdasarkan user; tambahkan uji pergantian akun serta validasi ID terhadap daftar anak dari API. |

## Urutan dependensi yang direkomendasikan

```mermaid
flowchart TD
  A[Konfigurasi DB dan queue konsisten] --> B[Route/API permission matrix]
  B --> C[Service dan UI per modul]
  C --> D[Contract, integration, E2E]
  D --> E[Security gate dan release]
```

### Checklist acceptance untuk pekerjaan lintas agen

- Tidak ada fallback koneksi queue yang berbeda dari koneksi utama.
- Setiap endpoint baru memiliki `auth:sanctum`, permission yang sesuai, validasi request, dan uji 401/403.
- Setiap akses berdasarkan ID memeriksa school scope/ownership, bukan hanya permission.
- Perubahan kontrak API disertai pembaruan dokumentasi/OpenAPI dan klien terdampak.
- Uji minimal mencakup jalur berhasil, validasi gagal, batas bisnis, dan regresi IDOR.
- Lint, typecheck, test, dan build dicatat terpisah; kegagalan pra-eksisiting tidak disamarkan.

## Batasan pemeriksaan

Pemeriksaan ini berbasis pembacaan langsung file dan dokumen yang disebut di atas. Knowledge graph codebase tidak tersedia sebagai tool pada sesi ini, sehingga klaim tidak diperluas menjadi inventaris lengkap seluruh simbol/call graph. Temuan di atas tetap menunjuk lokasi file dan baris yang dapat diverifikasi ulang.

