<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        $this->failIfDuplicatesExist();

        Schema::table('exam_violations', function (Blueprint $table): void {
            if (! Schema::hasColumn('exam_violations', 'client_event_id')) {
                $table->string('client_event_id', 120)->nullable()->after('session_id');
            }
        });

        Schema::table('cbt_sync_logs', function (Blueprint $table): void {
            if (! Schema::hasColumn('cbt_sync_logs', 'sync_batch_id')) {
                $table->string('sync_batch_id', 120)->nullable()->after('node_id');
            }
        });

        Schema::table('exams', function (Blueprint $table): void {
            if (! Schema::hasColumn('exams', 'gradebook_synced_at')) {
                $table->timestamp('gradebook_synced_at')->nullable()->after('sync_node_token');
            }
            if (! Schema::hasColumn('exams', 'gradebook_component_id')) {
                $table->uuid('gradebook_component_id')->nullable()->after('gradebook_synced_at');
            }
            if (! Schema::hasColumn('exams', 'gradebook_period_id')) {
                $table->uuid('gradebook_period_id')->nullable()->after('gradebook_component_id');
            }
        });

        DB::statement('CREATE UNIQUE INDEX IF NOT EXISTS exam_questions_exam_question_package_unique_v2 ON exam_questions (exam_id, question_id, package_code) NULLS NOT DISTINCT');
        DB::statement('CREATE UNIQUE INDEX IF NOT EXISTS exam_violations_session_client_event_unique ON exam_violations (session_id, client_event_id)');
        DB::statement('CREATE UNIQUE INDEX IF NOT EXISTS cbt_sync_logs_batch_unique ON cbt_sync_logs (sync_batch_id) WHERE sync_batch_id IS NOT NULL');
        DB::statement('CREATE UNIQUE INDEX IF NOT EXISTS question_options_question_label_unique_v2 ON question_options (question_id, label)');
        DB::statement('CREATE UNIQUE INDEX IF NOT EXISTS exam_rooms_exam_room_session_unique_v2 ON exam_rooms (exam_id, room_id, session_no)');
    }

    public function down(): void
    {
        DB::statement('DROP INDEX IF EXISTS exam_questions_exam_question_package_unique_v2');
        DB::statement('DROP INDEX IF EXISTS exam_violations_session_client_event_unique');
        DB::statement('DROP INDEX IF EXISTS cbt_sync_logs_batch_unique');
        DB::statement('DROP INDEX IF EXISTS question_options_question_label_unique_v2');
        DB::statement('DROP INDEX IF EXISTS exam_rooms_exam_room_session_unique_v2');

        Schema::table('exams', function (Blueprint $table): void {
            $columns = array_filter(['gradebook_synced_at', 'gradebook_component_id', 'gradebook_period_id'], fn (string $column): bool => Schema::hasColumn('exams', $column));
            if ($columns) {
                $table->dropColumn($columns);
            }
        });
        Schema::table('cbt_sync_logs', function (Blueprint $table): void {
            if (Schema::hasColumn('cbt_sync_logs', 'sync_batch_id')) {
                $table->dropColumn('sync_batch_id');
            }
        });
        Schema::table('exam_violations', function (Blueprint $table): void {
            if (Schema::hasColumn('exam_violations', 'client_event_id')) {
                $table->dropColumn('client_event_id');
            }
        });
    }

    private function failIfDuplicatesExist(): void
    {
        $checks = [
            ['exam_questions', ['exam_id', 'question_id', 'package_code']],
            ['question_options', ['question_id', 'label']],
            ['exam_rooms', ['exam_id', 'room_id', 'session_no']],
        ];

        foreach ($checks as [$table, $columns]) {
            $grouped = DB::table($table)
                ->select(array_merge($columns, [DB::raw('COUNT(*) AS duplicate_count')]))
                ->groupBy($columns)
                ->havingRaw('COUNT(*) > 1')
                ->limit(1)
                ->first();

            if ($grouped) {
                throw new RuntimeException("CBT integrity migration stopped: duplicate key exists in {$table}. Resolve duplicates before retrying.");
            }
        }
    }
};
