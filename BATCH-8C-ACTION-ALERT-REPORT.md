# BATCH 8C — ACTION & ALERT CENTER REPORT

## Action & Alert Center
- **Alert Center**: Menggunakan endpoint `GET /api/v1/dashboard/executive/alerts` yang memasok `student_affairs_follow_up` (`active_counseling_cases`, `recent_violations_count`) dan `infrastructure_status` (`critical_tickets_count`, `heavily_damaged_assets`).
- **Action Center**: Terhubung dengan `approvals` (`achievements`, `facility_bookings`, `leave_requests`) serta status `period_configured` dan `unrecorded_count` dari modul `attendance` & `academic`.
- Tidak ada alert fiktif; seluruh indikator berasal dari query database aktual.
