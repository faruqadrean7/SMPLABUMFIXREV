<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * Additive performance indexes for high-traffic list queries:
 * - bookings: multi-tenant + requester + status + start_at ordering
 * - grades: created_at ordering & period/component/created_at filtering
 */
return new class extends Migration
{
    public function up(): void
    {
        if (DB::getDriverName() === 'pgsql') {
            DB::statement('CREATE INDEX IF NOT EXISTS idx_bookings_school_status_start_at ON bookings (school_id, status, start_at DESC)');
            DB::statement('CREATE INDEX IF NOT EXISTS idx_bookings_requester_status_start_at ON bookings (requested_by, status, start_at DESC)');
            DB::statement('CREATE INDEX IF NOT EXISTS idx_bookings_start_at_desc ON bookings (start_at DESC)');
            DB::statement('CREATE INDEX IF NOT EXISTS idx_grades_created_at_desc ON grades (created_at DESC)');
            DB::statement('CREATE INDEX IF NOT EXISTS idx_grades_period_component_created_at ON grades (period_id, component_id, created_at DESC)');

            return;
        }

        Schema::table('bookings', function (Blueprint $table): void {
            $table->index(['school_id', 'status', 'start_at'], 'idx_bookings_school_status_start_at');
            $table->index(['requested_by', 'status', 'start_at'], 'idx_bookings_requester_status_start_at');
            $table->index(['start_at'], 'idx_bookings_start_at_desc');
        });

        Schema::table('grades', function (Blueprint $table): void {
            $table->index(['created_at'], 'idx_grades_created_at_desc');
            $table->index(['period_id', 'component_id', 'created_at'], 'idx_grades_period_component_created_at');
        });
    }

    public function down(): void
    {
        if (DB::getDriverName() === 'pgsql') {
            DB::statement('DROP INDEX IF EXISTS idx_grades_period_component_created_at');
            DB::statement('DROP INDEX IF EXISTS idx_grades_created_at_desc');
            DB::statement('DROP INDEX IF EXISTS idx_bookings_start_at_desc');
            DB::statement('DROP INDEX IF EXISTS idx_bookings_requester_status_start_at');
            DB::statement('DROP INDEX IF EXISTS idx_bookings_school_status_start_at');

            return;
        }

        Schema::table('grades', function (Blueprint $table): void {
            $table->dropIndex('idx_grades_period_component_created_at');
            $table->dropIndex('idx_grades_created_at_desc');
        });

        Schema::table('bookings', function (Blueprint $table): void {
            $table->dropIndex('idx_bookings_start_at_desc');
            $table->dropIndex('idx_bookings_requester_status_start_at');
            $table->dropIndex('idx_bookings_school_status_start_at');
        });
    }
};
