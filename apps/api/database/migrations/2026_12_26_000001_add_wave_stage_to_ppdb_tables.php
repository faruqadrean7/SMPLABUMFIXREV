<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('ppdb_waves', function (Blueprint $table): void {
            if (! Schema::hasColumn('ppdb_waves', 'stage_options')) {
                $table->json('stage_options')->nullable()->after('status');
            }
        });

        Schema::table('applicants', function (Blueprint $table): void {
            if (! Schema::hasColumn('applicants', 'wave_stage')) {
                $table->string('wave_stage', 50)->nullable()->after('wave_id');
                $table->index(['wave_id', 'wave_stage'], 'applicants_wave_id_wave_stage_idx');
            }
        });
    }

    public function down(): void
    {
        Schema::table('applicants', function (Blueprint $table): void {
            if (Schema::hasColumn('applicants', 'wave_stage')) {
                $table->dropIndex('applicants_wave_id_wave_stage_idx');
                $table->dropColumn('wave_stage');
            }
        });

        Schema::table('ppdb_waves', function (Blueprint $table): void {
            if (Schema::hasColumn('ppdb_waves', 'stage_options')) {
                $table->dropColumn('stage_options');
            }
        });
    }
};
