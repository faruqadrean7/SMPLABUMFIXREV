<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Str;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('journal_archives', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->uuid('journal_id');
            $table->uuid('primary_journal_id');
            $table->uuid('teacher_id');
            $table->uuid('schedule_id');
            $table->uuid('class_id')->nullable();
            $table->date('session_date');
            $table->string('topic', 255);
            $table->string('method', 150);
            $table->text('notes')->nullable();
            $table->unsignedInteger('valid_attendance_count')->default(0);
            $table->jsonb('journal_snapshot');
            $table->timestampTz('archived_at');
            $table->string('archive_reason', 100)->default('duplicate_journal');
            $table->timestamps();

            $table->unique('journal_id');
            $table->index(['teacher_id', 'schedule_id', 'session_date']);
        });

        Schema::table('journals', function (Blueprint $table) {
            $table->uuid('class_id')->nullable()->after('schedule_id');
            $table->timestampTz('archived_at')->nullable()->index();
        });

        Schema::table('attendances', function (Blueprint $table) {
            $table->uuid('class_id')->nullable()->after('student_id');
        });

        DB::statement('UPDATE journals j SET class_id = s.class_id FROM schedules s WHERE j.schedule_id = s.id AND j.class_id IS NULL');
        DB::statement('UPDATE attendances a SET class_id = j.class_id FROM journals j WHERE a.journal_id = j.id AND a.class_id IS NULL');

        $groups = DB::table('journals')
            ->select('teacher_id', 'schedule_id', 'session_date')
            ->whereNull('archived_at')
            ->groupBy('teacher_id', 'schedule_id', 'session_date')
            ->havingRaw('COUNT(*) > 1')
            ->get();

        foreach ($groups as $group) {
            $journals = DB::table('journals')
                ->where('teacher_id', $group->teacher_id)
                ->where('schedule_id', $group->schedule_id)
                ->whereDate('session_date', $group->session_date)
                ->whereNull('archived_at')
                ->get()
                ->map(function ($journal) {
                    $journal->valid_attendance_count = DB::table('attendances')
                        ->where('journal_id', $journal->id)
                        ->whereIn('status', ['hadir', 'izin', 'sakit', 'alpa', 'terlambat'])
                        ->distinct('student_id')
                        ->count('student_id');

                    return $journal;
                })
                ->sort(function ($left, $right) {
                    if ($left->valid_attendance_count !== $right->valid_attendance_count) {
                        return $right->valid_attendance_count <=> $left->valid_attendance_count;
                    }
                    if ($left->updated_at !== $right->updated_at) {
                        return strcmp($right->updated_at, $left->updated_at);
                    }
                    if ($left->created_at !== $right->created_at) {
                        return strcmp($left->created_at, $right->created_at);
                    }

                    return strcmp($left->id, $right->id);
                })
                ->values();

            $primary = $journals->first();
            foreach ($journals->skip(1) as $duplicate) {
                DB::table('journal_archives')->insert([
                    'id' => (string) Str::uuid(),
                    'journal_id' => $duplicate->id,
                    'primary_journal_id' => $primary->id,
                    'teacher_id' => $duplicate->teacher_id,
                    'schedule_id' => $duplicate->schedule_id,
                    'class_id' => $duplicate->class_id,
                    'session_date' => $duplicate->session_date,
                    'topic' => $duplicate->topic,
                    'method' => $duplicate->method,
                    'notes' => $duplicate->notes,
                    'valid_attendance_count' => $duplicate->valid_attendance_count,
                    'journal_snapshot' => json_encode((array) $duplicate, JSON_THROW_ON_ERROR),
                    'archived_at' => now(),
                    'archive_reason' => 'duplicate_journal',
                    'created_at' => now(),
                    'updated_at' => now(),
                ]);

                DB::table('journals')->where('id', $duplicate->id)->update(['archived_at' => now()]);
            }
        }

        DB::statement("CREATE UNIQUE INDEX uq_active_journals_teacher_schedule_date ON journals (teacher_id, schedule_id, session_date) WHERE archived_at IS NULL");
        DB::statement('CREATE INDEX idx_attendances_kbm_student_schedule_date ON attendances (student_id, class_id, att_date) WHERE source = \'guru\'');
    }

    public function down(): void
    {
        DB::statement('DROP INDEX IF EXISTS idx_attendances_kbm_student_schedule_date');
        DB::statement('DROP INDEX IF EXISTS uq_active_journals_teacher_schedule_date');
        Schema::table('attendances', fn (Blueprint $table) => $table->dropColumn('class_id'));
        Schema::table('journals', function (Blueprint $table) {
            $table->dropColumn(['class_id', 'archived_at']);
        });
        Schema::dropIfExists('journal_archives');
    }
};
