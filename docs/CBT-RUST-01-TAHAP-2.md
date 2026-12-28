# CBT-RUST-01 · Tahap 2 desain guru dan panitia

Status: prototipe desain interaktif.

## Tujuan

Menyediakan alur kerja lengkap dari penyusunan bank soal sampai ujian diterbitkan. Guru penyusun dan panitia menggunakan satu aplikasi dengan konteks role yang terlihat jelas.

## Halaman yang dibuat

### Guru penyusun

- Bank soal dengan metrik total, final, draft, dan butir yang perlu tindakan.
- Editor soal dengan enam tipe soal, pilihan, kunci, bobot, pembahasan, dan preview siswa.
- Import soal dari template dengan validasi sebelum commit.
- Paket soal dengan validasi bobot, kunci, media, versi, dan status pemakaian.

### Panitia

- Daftar ujian dengan status draft, terbit, berlangsung, dan perlu tinjauan.
- Wizard pembuatan ujian dengan langkah informasi, paket, aturan, peserta, ruang, jadwal, dan tinjau.
- Ruang dan peserta dengan kapasitas, plotting, pengawas, dan peserta belum terplot.
- Tinjau dan terbitkan dengan checklist, freeze versi, dan peringatan bentrok jadwal.

## Keputusan UX

- Guru dan panitia memiliki konteks role eksplisit di sidebar.
- Tombol tindakan berbahaya dipisahkan dari tindakan rutin.
- Paket soal memberi peringatan bahwa versi yang terpakai tidak diedit langsung.
- Wizard menyimpan draf di setiap langkah.
- Penerbitan ditahan ketika jadwal bentrok.
- Preview siswa tidak pernah menampilkan kunci jawaban.
- Semua halaman menggunakan kondisi data yang dapat dikembangkan menjadi loading, empty, error, dan retry pada implementasi API.

## Akses prototipe

- [Prototipe interaktif](../design/cbt-petugas/index.html)
- [Galeri halaman](../design/cbt-petugas/galeri.html)

## Verifikasi

`node design/cbt-petugas/check.cjs` lulus pada viewport 390, 768, dan 1366 piksel. Pemeriksaan mencakup seluruh rute guru dan panitia, pergantian role, luapan horizontal, serta dialog penerbitan.

Data yang tampil masih simulasi lokal. Prototipe belum terhubung ke Rust API, SISTLABUM, WebSocket, atau database.
