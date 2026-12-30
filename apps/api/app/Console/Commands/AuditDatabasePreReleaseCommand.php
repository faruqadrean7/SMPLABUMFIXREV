<?php

namespace App\Console\Commands;

use Illuminate\Console\Command;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * Audit pra-rilis database non-destruktif:
 * 1. Mendeteksi FK PostgreSQL yang masih berstatus NOT VALID (opsional validasi aman jika 0 orphan).
 * 2. Mendeteksi baris duplikat pada tabel KBM & CBT sebelum migrasi constraint dijalankan.
 * 3. Memeriksa konsistensi konfigurasi Redis untuk cache/session/queue (syarat readiness CBT).
 */
class AuditDatabasePreReleaseCommand extends Command
{
    protected $signature = 'db:audit-pre-release
        {--validate-fks : Jalankan VALIDATE CONSTRAINT secara aman untuk FK NOT VALID yang memiliki 0 orphan row}
        {--strict-redis : Gagal (exit 1) jika cache, session, atau queue belum memakai driver redis}';

    protected $description = 'Audit pra-rilis database non-destruktif (FK NOT VALID, duplikat KBM/CBT, dan kesiapan Redis).';

    public function handle(): int
    {
        $hasIssues = false;
        $driver = DB::getDriverName();

        $this->info("=== Audit Pra-Rilis Database (driver: {$driver}) ===");

        // 1. Audit & validasi opsional FK NOT VALID (PostgreSQL)
        if ($driver === 'pgsql') {
            $unvalidatedFks = DB::select(<<<'SQL'
                SELECT
                    c.conname AS constraint_name,
                    src_ns.nspname AS table_schema,
                    src.relname AS table_name,
                    a_src.attname AS column_name,
                    ref.relname AS ref_table_name,
                    a_ref.attname AS ref_column_name
                FROM pg_constraint c
                JOIN pg_class src ON src.oid = c.conrelid
                JOIN pg_namespace src_ns ON src_ns.oid = src.relnamespace
                JOIN pg_class ref ON ref.oid = c.confrelid
                JOIN pg_attribute a_src ON a_src.attrelid = c.conrelid AND a_src.attnum = c.conkey[1]
                JOIN pg_attribute a_ref ON a_ref.attrelid = c.confrelid AND a_ref.attnum = c.confkey[1]
                WHERE c.contype = 'f'
                  AND NOT c.convalidated
                  AND src_ns.nspname = 'public'
                ORDER BY src.relname, c.conname
            SQL);

            if ($unvalidatedFks === []) {
                $this->line('  [OK] Tidak ada foreign key berstatus NOT VALID.');
            } else {
                $this->warn('  [WARN] Ditemukan '.count($unvalidatedFks).' foreign key berstatus NOT VALID:');
                foreach ($unvalidatedFks as $fk) {
                    $orphans = (int) DB::table($fk->table_name.' as t')
                        ->leftJoin($fk->ref_table_name.' as r', 't.'.$fk->column_name, '=', 'r.'.$fk->ref_column_name)
                        ->whereNotNull('t.'.$fk->column_name)
                        ->whereNull('r.'.$fk->ref_column_name)
                        ->count();

                    if ($orphans === 0 && $this->option('validate-fks')) {
                        DB::statement("ALTER TABLE \"{$fk->table_name}\" VALIDATE CONSTRAINT \"{$fk->constraint_name}\"");
                        $this->info("    - {$fk->table_name}.{$fk->constraint_name}: 0 orphan -> VALIDATED.");
                    } else {
                        $hasIssues = true;
                        $this->warn("    - {$fk->table_name}.{$fk->constraint_name} ({$fk->column_name} -> {$fk->ref_table_name}): {$orphans} orphan row(s).");
                    }
                }
            }
        } else {
            $this->line("  [SKIP] Pemeriksaan pg_constraint NOT VALID dilewati untuk driver {$driver}.");
        }

        // 2. Audit duplikat KBM & CBT (read-only)
        $duplicateChecks = [
            [
                'label' => 'journals (aktif per teacher_id, schedule_id, session_date)',
                'table' => 'journals',
                'columns' => ['teacher_id', 'schedule_id', 'session_date'],
                'whereNull' => 'archived_at',
            ],
            [
                'label' => 'exam_rooms (per exam_id, room_id, session_no)',
                'table' => 'exam_rooms',
                'columns' => ['exam_id', 'room_id', 'session_no'],
            ],
            [
                'label' => 'exam_questions (per exam_id, question_id, package_code)',
                'table' => 'exam_questions',
                'columns' => ['exam_id', 'question_id', 'package_code'],
            ],
            [
                'label' => 'question_options (per question_id, label)',
                'table' => 'question_options',
                'columns' => ['question_id', 'label'],
            ],
        ];

        foreach ($duplicateChecks as $check) {
            if (! Schema::hasTable($check['table'])) {
                continue;
            }

            $query = DB::table($check['table'])
                ->select($check['columns'])
                ->groupBy($check['columns'])
                ->havingRaw('COUNT(*) > 1');

            if (isset($check['whereNull']) && Schema::hasColumn($check['table'], $check['whereNull'])) {
                $query->whereNull($check['whereNull']);
            }

            $dupGroupCount = $query->get()->count();
            if ($dupGroupCount === 0) {
                $this->line("  [OK] Duplikat {$check['label']}: 0 grup.");
            } else {
                $hasIssues = true;
                $this->warn("  [WARN] Duplikat {$check['label']}: {$dupGroupCount} grup perlu ditinjau sebelum migrasi.");
            }
        }

        // 3. Audit konsistensi runtime Redis (syarat /api/v1/health/cbt)
        $runtime = [
            'cache' => (string) config('cache.default'),
            'session' => (string) config('session.driver'),
            'queue' => (string) config('queue.default'),
        ];
        $allRedis = $runtime['cache'] === 'redis'
            && $runtime['session'] === 'redis'
            && $runtime['queue'] === 'redis';

        if ($allRedis) {
            $this->line('  [OK] Konfigurasi runtime cache/session/queue konsisten menggunakan Redis.');
        } else {
            $msg = sprintf(
                'Konfigurasi runtime belum seluruhnya Redis (cache=%s, session=%s, queue=%s). Endpoint /api/v1/health/cbt mensyaratkan ketiganya Redis di produksi.',
                $runtime['cache'],
                $runtime['session'],
                $runtime['queue']
            );
            if ($this->option('strict-redis') || app()->environment('production')) {
                $hasIssues = true;
                $this->error('  [FAIL] '.$msg);
            } else {
                $this->warn('  [INFO] '.$msg);
            }
        }

        return $hasIssues ? self::FAILURE : self::SUCCESS;
    }
}
