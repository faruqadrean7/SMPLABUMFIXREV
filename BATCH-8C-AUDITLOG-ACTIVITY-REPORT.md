# BATCH 8C — AUDITLOG ACTIVITY FEED REPORT

## Integrasi Activity Feed
- **Endpoint**: `GET /api/v1/dashboard/executive/activity`
- **Permission**: `audit.read,dashboard.executive,executive.dashboard.view,principal`
- **Kolom yang Diekspos**: Hanya `id`, `action`, `entity`, `entity_id`, `actor_role`, `actor_name` (`username`), dan `created_at` (ISO-8601).
- **Keamanan Data**: `old_value`, `new_value`, `ip`, `user_agent`, password, dan token **tidak** diekspos pada feed ringkas ini.
- **Pagination**: Mendukung `page` dan `per_page` (dibatasi `1..50`) dengan `meta` (`current_page`, `last_page`, `per_page`, `total`).
