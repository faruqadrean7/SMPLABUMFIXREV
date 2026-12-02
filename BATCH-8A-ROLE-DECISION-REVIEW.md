# BATCH 8A — ROLE & PERMISSION DECISION REVIEW

**Tanggal:** 2026-11-30  
**Status:** Belum diimplementasikan (sesuai aturan read-only role).

## Evaluasi Proposal (`wakasek` & `operator`)
- **`wakasek`**: Diusulkan terbatas pada `school_id`, memiliki akses `dashboard.executive`, `academic.*`, `executive.approval.manage`, `reports.view`, tanpa `auth.role.manage` atau `auth.user.write` (tidak ada eskalasi ke `super_admin`).
- **`operator`**: Diusulkan terbatas pada `school_id`, fokus pada `master.*` (tahun ajaran, siswa, guru, kelas, mapel), tanpa `executive.approval.manage` atau `counseling.case.read`.
- **Keputusan Bisnis yang Diperlukan**: Konfirmasi sekolah apakah `wakasek` boleh menyetujui seluruh jenis pengajuan (`Achievement`, `Booking`, `LeaveRequest`) atau hanya sebagian.
