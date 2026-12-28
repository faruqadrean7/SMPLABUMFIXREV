<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('quality_indicators', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->uuid('school_id')->nullable()->index();
            $table->string('instrument_version', 40)->index();
            $table->string('code', 60);
            $table->string('title', 200);
            $table->string('standard_group', 80)->nullable();
            $table->string('owner_name', 120)->nullable();
            $table->string('status', 25)->default('active'); // active | archived
            $table->timestamps();
            $table->softDeletes();

            $table->foreign('school_id')->references('id')->on('schools')->nullOnDelete();
            $table->unique(['school_id', 'instrument_version', 'code']);
        });

        Schema::create('quality_evidences', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->uuid('indicator_id')->index();
            $table->string('title', 180);
            $table->string('source_type', 60);
            $table->uuid('source_id')->nullable();
            $table->string('source_revision', 40)->nullable();
            $table->date('expires_at')->nullable();
            $table->string('status', 25)->default('pending'); // pending | verified | rejected
            $table->text('review_note')->nullable();
            $table->uuid('submitted_by')->nullable();
            $table->uuid('verified_by')->nullable();
            $table->timestamp('verified_at')->nullable();
            $table->timestamps();

            $table->foreign('indicator_id')->references('id')->on('quality_indicators')->cascadeOnDelete();
        });

        Schema::create('quality_findings', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->uuid('indicator_id')->index();
            $table->uuid('program_id')->nullable()->index(); // Tautan ke INT-17 planning_programs
            $table->string('title', 180);
            $table->text('description');
            $table->string('severity', 20)->default('sedang'); // rendah | sedang | tinggi
            $table->string('status', 25)->default('open'); // open | in_progress | closed
            $table->text('action_plan')->nullable();
            $table->date('due_date')->nullable();
            $table->timestamp('closed_at')->nullable();
            $table->uuid('created_by')->nullable();
            $table->timestamps();

            $table->foreign('indicator_id')->references('id')->on('quality_indicators')->cascadeOnDelete();
            $table->foreign('program_id')->references('id')->on('planning_programs')->nullOnDelete();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('quality_findings');
        Schema::dropIfExists('quality_evidences');
        Schema::dropIfExists('quality_indicators');
    }
};
