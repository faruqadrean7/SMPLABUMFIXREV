<?php

return [
    'question_cache_ttl' => (int) env('CBT_QUESTION_CACHE_TTL', 600),
    /*
    |--------------------------------------------------------------------------
    | Standalone CBT frontend
    |--------------------------------------------------------------------------
    |
    | Optional origin/domain for the standalone CBT web. It remains empty by
    | default so a deployment cannot accidentally trust an unapproved origin.
    |
    */
    'frontend_url' => trim((string) env('CBT_FRONTEND_URL', '')),

    'stateful_domains' => array_values(array_unique(array_filter(array_map(
        static fn (string $domain): string => trim($domain),
        explode(',', (string) env('CBT_STATEFUL_DOMAINS', ''))
    )))),

    /*
    |--------------------------------------------------------------------------
    | CBT Exam Timing & Grace Period Configurations
    |--------------------------------------------------------------------------
    |
    | Toleransi waktu (detik) untuk toleransi keterlambatan jaringan saat
    | autosave / submit akhir sebelum server menolak dengan EXAM_TIME_OVER.
    |
    */
    'grace_period_seconds' => (int) env('CBT_GRACE_PERIOD_SECONDS', 5),

    /*
    |--------------------------------------------------------------------------
    | Anti-Cheat Violation Thresholds
    |--------------------------------------------------------------------------
    |
    | Jumlah pelanggaran untuk mengunci sesi (lock) dan diskualifikasi (disqualify).
    |
    */
    'lock_threshold' => (int) env('CBT_LOCK_THRESHOLD', 3),
    'disqualify_threshold' => (int) env('CBT_DISQUALIFY_THRESHOLD', 5),

    /*
    |--------------------------------------------------------------------------
    | Question Import Execution Mode
    |--------------------------------------------------------------------------
    |
    | Set true untuk dispatch asynchronous via queue worker (memerlukan polling UI).
    |
    */
    'import_async' => (bool) env('CBT_IMPORT_ASYNC', false),
];
