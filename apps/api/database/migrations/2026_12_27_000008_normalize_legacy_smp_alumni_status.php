<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

return new class extends Migration
{
    /**
     * Legacy `kuliah` values do not identify a valid immediate post-SMP path.
     * Keep the record and destination intact while moving the status to a neutral value.
     */
    public function up(): void
    {
        DB::table('alumni')
            ->where('current_status', 'kuliah')
            ->update(['current_status' => 'lainnya']);
    }

    public function down(): void
    {
        // This migration intentionally does not reverse row-level decisions.
    }
};
