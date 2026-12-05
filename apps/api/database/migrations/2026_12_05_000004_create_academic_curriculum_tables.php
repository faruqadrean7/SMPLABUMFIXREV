<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('academic_curriculums', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->uuid('school_id')->nullable()->index();
            $table->string('code', 50);
            $table->string('name', 200);
            $table->string('effective_year', 20)->default('2026/2027');
            $table->boolean('is_active')->default(true);
            $table->text('description')->nullable();
            $table->uuid('created_by')->nullable();
            $table->timestamps();
            $table->softDeletes();

            $table->foreign('created_by')->references('id')->on('users')->onDelete('set null');
        });

        Schema::create('academic_learning_outcomes', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->uuid('school_id')->nullable()->index();
            $table->uuid('curriculum_id')->nullable()->index();
            $table->uuid('subject_id')->nullable()->index();
            $table->string('code', 50);
            $table->string('phase', 20)->default('Fase D');
            $table->text('description');
            $table->string('status', 30)->default('aktif');
            $table->uuid('created_by')->nullable();
            $table->timestamps();
            $table->softDeletes();

            $table->foreign('curriculum_id')->references('id')->on('academic_curriculums')->onDelete('set null');
            $table->foreign('subject_id')->references('id')->on('subjects')->onDelete('set null');
            $table->foreign('created_by')->references('id')->on('users')->onDelete('set null');
        });

        Schema::create('academic_calendar_events', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->uuid('school_id')->nullable()->index();
            $table->string('title', 255);
            $table->string('category', 30)->default('efektif'); // efektif | ujian | libur | rapor | kegiatan
            $table->date('start_date');
            $table->date('end_date')->nullable();
            $table->string('semester_label', 30)->default('Ganjil 2026/2027');
            $table->text('description')->nullable();
            $table->uuid('created_by')->nullable();
            $table->timestamps();
            $table->softDeletes();

            $table->foreign('created_by')->references('id')->on('users')->onDelete('set null');
        });

        Schema::create('academic_lesson_modules', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->uuid('school_id')->nullable()->index();
            $table->uuid('subject_id')->nullable()->index();
            $table->uuid('teacher_id')->nullable()->index();
            $table->string('title', 255);
            $table->string('grade_level', 30)->default('Kelas 7');
            $table->string('semester_label', 30)->default('Ganjil');
            $table->string('status', 30)->default('disetujui'); // draft | disetujui
            $table->text('notes')->nullable();
            $table->uuid('created_by')->nullable();
            $table->timestamps();
            $table->softDeletes();

            $table->foreign('subject_id')->references('id')->on('subjects')->onDelete('set null');
            $table->foreign('teacher_id')->references('id')->on('teachers')->onDelete('set null');
            $table->foreign('created_by')->references('id')->on('users')->onDelete('set null');
        });

        Schema::create('academic_assessments', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->uuid('school_id')->nullable()->index();
            $table->uuid('subject_id')->nullable()->index();
            $table->uuid('class_id')->nullable()->index();
            $table->string('title', 255);
            $table->string('assessment_type', 30)->default('uts'); // uts | uas | sumatif | formatif
            $table->date('assessment_date');
            $table->smallInteger('weight_percent')->default(30);
            $table->string('status', 30)->default('terjadwal'); // terjadwal | selesai
            $table->uuid('created_by')->nullable();
            $table->timestamps();
            $table->softDeletes();

            $table->foreign('subject_id')->references('id')->on('subjects')->onDelete('set null');
            $table->foreign('class_id')->references('id')->on('classes')->onDelete('set null');
            $table->foreign('created_by')->references('id')->on('users')->onDelete('set null');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('academic_assessments');
        Schema::dropIfExists('academic_lesson_modules');
        Schema::dropIfExists('academic_calendar_events');
        Schema::dropIfExists('academic_learning_outcomes');
        Schema::dropIfExists('academic_curriculums');
    }
};
