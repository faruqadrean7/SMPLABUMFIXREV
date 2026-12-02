# BATCH 8A — API MODULARIZATION

## 1. Endpoint Baru (Modular)
Seluruh endpoint dilindungi `auth:sanctum` + `permission:dashboard.executive,executive.dashboard.view,principal`:
- `GET /api/v1/dashboard/executive/overview` -> `cbt_live`, `master_summary`, `cached_at`
- `GET /api/v1/dashboard/executive/attendance` -> `attendance_today`
- `GET /api/v1/dashboard/executive/academic` -> `syllabus_completion`, `teacher_grading_completion`, `grades_by_grade_level`
- `GET /api/v1/dashboard/executive/approvals` -> `achievements`, `facility_bookings`, `total`
- `GET /api/v1/dashboard/executive/alerts` -> `student_affairs_follow_up`, `infrastructure_status`

## 2. Backward Compatibility & Graceful Degradation
- `GET /api/v1/dashboard/executive` dipertahankan sebagai **facade** yang memanggil seluruh blok di atas dalam `try/catch` terpisah. Jika satu blok gagal, blok lain tetap dikembalikan dan error dicatat pada key `_errors`.
