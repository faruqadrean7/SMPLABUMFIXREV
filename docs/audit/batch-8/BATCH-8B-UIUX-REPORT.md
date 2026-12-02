# BATCH 8B — UI/UX REPORT

## Peningkatan UI/UX
- **Graceful Degradation**: Penggunaan `Promise.allSettled` pada `AdminDashboardPage` memastikan kegagalan satu endpoint (mis. `alerts` atau `academic`) tidak memblokir tampilan KPI utama (`overview`, `attendance`).
- **Loading, Empty, Error States**: Skeleton loading (`dashboard-loading`), error retry (`dashboard-error`), dan empty state tetap terjaga.
- **Charting Library**: Tidak ditambahkan dependency baru; visualisasi tetap menggunakan progress bar Tailwind CSS yang ringan dan kompatibel dengan design system SMPLABUM.
