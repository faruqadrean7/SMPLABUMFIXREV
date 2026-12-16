<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (! Schema::hasTable('schedule_change_requests')) {
            Schema::create('schedule_change_requests', function (Blueprint $table) {
                $table->uuid('id')->primary();
                $table->foreignUuid('school_id')->constrained('schools')->cascadeOnDelete();
                $table->foreignUuid('teacher_id')->constrained('teachers')->cascadeOnDelete();
                $table->foreignUuid('schedule_id')->nullable()->constrained('schedules')->nullOnDelete();
                $table->string('subject_name');
                $table->string('class_name');
                $table->unsignedSmallInteger('requested_day');
                $table->string('requested_start_time', 10);
                $table->string('requested_end_time', 10);
                $table->text('reason');
                $table->string('status', 30)->default('menunggu');
                $table->text('review_note')->nullable();
                $table->foreignUuid('reviewed_by')->nullable()->constrained('users')->nullOnDelete();
                $table->timestamp('reviewed_at')->nullable();
                $table->timestamps();

                $table->index(['school_id', 'status']);
                $table->index(['teacher_id', 'created_at']);
            });
        }

        if (! Schema::hasTable('teacher_curriculum_plans')) {
            Schema::create('teacher_curriculum_plans', function (Blueprint $table) {
                $table->uuid('id')->primary();
                $table->foreignUuid('school_id')->constrained('schools')->cascadeOnDelete();
                $table->foreignUuid('teacher_id')->constrained('teachers')->cascadeOnDelete();
                $table->foreignUuid('subject_id')->constrained('subjects')->cascadeOnDelete();
                $table->text('cp_summary')->nullable();
                $table->jsonb('tp_items')->nullable();
                $table->text('plan_summary')->nullable();
                $table->timestamps();

                $table->unique(['teacher_id', 'subject_id']);
            });
        }
    }

    public function down(): void
    {
        Schema::dropIfExists('teacher_curriculum_plans');
        Schema::dropIfExists('schedule_change_requests');
    }
};
