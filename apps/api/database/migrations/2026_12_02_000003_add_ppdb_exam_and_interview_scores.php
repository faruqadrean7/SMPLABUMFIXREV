<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('applicants', function (Blueprint $table) {
            if (! Schema::hasColumn('applicants', 'exam_score')) {
                $table->decimal('exam_score', 6, 2)->nullable()->after('selection_status');
            }
            if (! Schema::hasColumn('applicants', 'interview_score')) {
                $table->decimal('interview_score', 6, 2)->nullable()->after('exam_score');
            }
            if (! Schema::hasColumn('applicants', 'program_test_score')) {
                $table->decimal('program_test_score', 6, 2)->nullable()->after('interview_score');
            }
            if (! Schema::hasColumn('applicants', 'final_selection_score')) {
                $table->decimal('final_selection_score', 6, 2)->nullable()->after('program_test_score');
            }
            if (! Schema::hasColumn('applicants', 'scored_at')) {
                $table->timestamp('scored_at')->nullable()->after('final_selection_score');
            }
            if (! Schema::hasColumn('applicants', 'scored_by')) {
                $table->uuid('scored_by')->nullable()->after('scored_at');
                $table->foreign('scored_by')->references('id')->on('users')->onDelete('set null');
            }
        });
    }

    public function down(): void
    {
        Schema::table('applicants', function (Blueprint $table) {
            if (Schema::hasColumn('applicants', 'scored_by')) {
                $table->dropForeign(['scored_by']);
            }
            $cols = array_filter([
                'exam_score',
                'interview_score',
                'program_test_score',
                'final_selection_score',
                'scored_at',
                'scored_by',
            ], fn (string $c) => Schema::hasColumn('applicants', $c));

            if ($cols !== []) {
                $table->dropColumn($cols);
            }
        });
    }
};
