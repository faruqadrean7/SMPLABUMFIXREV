<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (Schema::hasTable('employee_source_snapshots')) {
            return;
        }

        Schema::create('employee_source_snapshots', function (Blueprint $table): void {
            $table->uuid('id')->primary();
            $table->uuid('school_id')->nullable()->index();
            $table->uuid('employee_profile_id')->nullable()->index();
            $table->string('source_tab', 120);
            $table->unsignedInteger('source_row_number');
            $table->string('source_checksum', 64);
            $table->text('payload');
            $table->timestamp('captured_at');
            $table->timestamps();
            $table->unique(['school_id', 'source_tab', 'source_row_number']);
            $table->foreign('school_id')->references('id')->on('schools')->nullOnDelete();
            $table->foreign('employee_profile_id')->references('id')->on('employee_profiles')->nullOnDelete();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('employee_source_snapshots');
    }
};
