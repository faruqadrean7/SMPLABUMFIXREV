# BE-CBT-10 · Kunci akses menu CBT siswa

## Perilaku

- Admin dengan permission `cbt.exam.manage` membuka hub `/admin/cbt`.
- Kartu **Akses menu CBT siswa** menampilkan status terbuka/terkunci.
- Saat dikunci, admin wajib mengisi alasan; perubahan dicatat sebagai `cbt.access.locked`.
- Saat dibuka kembali, alasan dihapus dan dicatat sebagai `cbt.access.unlocked`.
- Status tersimpan per `school_id`, bukan global lintas sekolah.
- Siswa melihat menu CBT sebagai disabled dan halaman CBT menampilkan instruksi menunggu jadwal.
- Server menolak `GET /me/exams` dan `POST /exams/{id}/start-session` dengan HTTP 423 dan kode `CBT_ACCESS_LOCKED`.
- Sesi yang sedang berjalan tidak dihentikan oleh toggle ini; pengawas tetap memakai kontrol sesi normal.

## API

```text
GET   /api/v1/cbt/access
PATCH /api/v1/cbt/access
      { "is_locked": true, "reason": "Di luar jadwal ujian." }
```

Migration: `2026_12_27_000001_create_cbt_access_controls_table.php`.

## Keamanan

- Update memakai middleware `permission:cbt.exam.manage`.
- School scope diambil dari user yang terautentikasi; tidak menerima `school_id` dari payload.
- Audit log menyimpan actor, sekolah, status lama/baru, dan alasan tanpa token/kunci jawaban.
- UI hanya affordance; keputusan akses tetap dilakukan di server sehingga direct URL tidak menjadi bypass.
