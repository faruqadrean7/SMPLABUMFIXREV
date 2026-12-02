# BATCH 8C — APPROVAL WORKFLOW REPORT

## Integrasi Approval Center
- **Sumber Data Aktual**:
  1. `Achievement` (`verification_status = 'pending'`, scoped via `student.school_id`)
  2. `Booking` (`status = 'diajukan'`, scoped via `facility.school_id`)
  3. `LeaveRequest` (`status = 'pending'`, scoped via `school_id`) — ditambahkan pada Batch 8C.
- **Keamanan**: Perubahan status (approve/reject) tetap dilakukan melalui modul backend masing-masing (tidak ada mutasi langsung dari frontend tanpa validasi backend).
