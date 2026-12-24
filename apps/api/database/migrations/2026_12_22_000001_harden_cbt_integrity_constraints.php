<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        $this->deduplicateCbtTables();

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

        if (DB::getDriverName() === 'pgsql') {
            DB::statement('CREATE UNIQUE INDEX IF NOT EXISTS exam_questions_exam_question_package_unique_v2 ON exam_questions (exam_id, question_id, package_code) NULLS NOT DISTINCT');
            DB::statement('CREATE UNIQUE INDEX IF NOT EXISTS cbt_sync_logs_batch_unique ON cbt_sync_logs (sync_batch_id) WHERE sync_batch_id IS NOT NULL');
        } else {
            DB::statement('CREATE UNIQUE INDEX IF NOT EXISTS exam_questions_exam_question_package_unique_v2 ON exam_questions (exam_id, question_id, package_code)');
            DB::statement('CREATE UNIQUE INDEX IF NOT EXISTS cbt_sync_logs_batch_unique ON cbt_sync_logs (sync_batch_id)');
        }

        DB::statement('CREATE UNIQUE INDEX IF NOT EXISTS exam_violations_session_client_event_unique ON exam_violations (session_id, client_event_id)');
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

    /**
     * Resolve duplicate rows in CBT tables safely before adding unique indexes.
     */
    private function deduplicateCbtTables(): void
    {
        // 1. exam_rooms: keep row with participants (or latest updated_at), re-point exam_participants, then delete duplicates.
        $roomGroups = DB::table('exam_rooms')
            ->select('exam_id', 'room_id', 'session_no')
            ->groupBy('exam_id', 'room_id', 'session_no')
            ->havingRaw('COUNT(*) > 1')
            ->get();

        foreach ($roomGroups as $group) {
            $rooms = DB::table('exam_rooms')
                ->where('exam_id', $group->exam_id)
                ->where('room_id', $group->room_id)
                ->where('session_no', $group->session_no)
                ->get()
                ->map(function ($room) {
                    $room->participant_count = DB::table('exam_participants')
                        ->where('exam_room_id', $room->id)
                        ->count();

                    return $room;
                })
                ->sort(function ($left, $right) {
                    if ($left->participant_count !== $right->participant_count) {
                        return $right->participant_count <=> $left->participant_count;
                    }

                    return strcmp((string) $right->updated_at, (string) $left->updated_at)
                        ?: strcmp((string) $left->id, (string) $right->id);
                })
                ->values();

            $primary = $rooms->first();
            $duplicateIds = $rooms->skip(1)->pluck('id')->all();

            if ($primary && $duplicateIds !== []) {
                DB::table('exam_participants')
                    ->whereIn('exam_room_id', $duplicateIds)
                    ->update(['exam_room_id' => $primary->id]);

                DB::table('exam_rooms')->whereIn('id', $duplicateIds)->delete();
            }
        }

        // 2. exam_questions: keep primary row per (exam_id, question_id, package_code) and delete duplicates.
        $questionGroups = DB::table('exam_questions')
            ->select('exam_id', 'question_id', 'package_code')
            ->groupBy('exam_id', 'question_id', 'package_code')
            ->havingRaw('COUNT(*) > 1')
            ->get();

        foreach ($questionGroups as $group) {
            $query = DB::table('exam_questions')
                ->where('exam_id', $group->exam_id)
                ->where('question_id', $group->question_id);

            if ($group->package_code === null) {
                $query->whereNull('package_code');
            } else {
                $query->where('package_code', $group->package_code);
            }

            $rows = $query->orderByDesc('updated_at')->orderBy('id')->get();
            $duplicateIds = $rows->skip(1)->pluck('id')->all();

            if ($duplicateIds !== []) {
                DB::table('exam_questions')->whereIn('id', $duplicateIds)->delete();
            }
        }

        // 3. question_options: keep primary row per (question_id, label) and delete duplicates.
        $optionGroups = DB::table('question_options')
            ->select('question_id', 'label')
            ->groupBy('question_id', 'label')
            ->havingRaw('COUNT(*) > 1')
            ->get();

        foreach ($optionGroups as $group) {
            $rows = DB::table('question_options')
                ->where('question_id', $group->question_id)
                ->where('label', $group->label)
                ->orderByDesc('updated_at')
                ->orderBy('id')
                ->get();

            $duplicateIds = $rows->skip(1)->pluck('id')->all();

            if ($duplicateIds !== []) {
                DB::table('question_options')->whereIn('id', $duplicateIds)->delete();
            }
        }
    }
};
