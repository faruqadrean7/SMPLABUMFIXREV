<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('planning_programs', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->uuid('school_id')->nullable()->index();
            $table->string('plan_type', 20)->index(); // rkjm | rkt
            $table->string('period_label', 40)->index(); // e.g. 2026/2027 or 2026-2030
            $table->string('strategic_goal', 200);
            $table->string('code', 60);
            $table->string('name', 180);
            $table->string('pic_name', 120)->nullable();
            $table->string('indicator', 200)->nullable();
            $table->decimal('target_value', 12, 2)->nullable();
            $table->decimal('achieved_value', 12, 2)->nullable();
            $table->string('status', 30)->default('draft'); // draft | active | evaluated | archived
            $table->text('evaluation_note')->nullable();
            $table->integer('revision_no')->default(1);
            $table->uuid('created_by')->nullable();
            $table->timestamps();
            $table->softDeletes();

            $table->foreign('school_id')->references('id')->on('schools')->nullOnDelete();
            $table->unique(['school_id', 'plan_type', 'period_label', 'code']);
        });

        Schema::create('planning_activities', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->uuid('program_id')->index();
            $table->string('name', 180);
            $table->string('pic_name', 120)->nullable();
            $table->string('rkas_code', 80)->nullable()->index();
            $table->decimal('rkas_amount', 15, 2)->default(0);
            $table->decimal('realized_amount', 15, 2)->default(0);
            $table->string('status', 30)->default('planned'); // planned | running | completed | cancelled
            $table->date('start_date')->nullable();
            $table->date('end_date')->nullable();
            $table->text('notes')->nullable();
            $table->timestamps();
            $table->softDeletes();

            $table->foreign('program_id')->references('id')->on('planning_programs')->cascadeOnDelete();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('planning_activities');
        Schema::dropIfExists('planning_programs');
    }
};
