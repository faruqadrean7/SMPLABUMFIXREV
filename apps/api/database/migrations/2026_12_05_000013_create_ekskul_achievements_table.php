<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('ekskul_achievements', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->uuid('school_id')->nullable()->index();
            $table->uuid('extracurricular_id')->index();
            $table->uuid('student_id')->index();
            $table->string('title', 200);
            $table->string('level', 60)->default('sekolah'); // sekolah | kota | provinsi | nasional
            $table->string('grade', 20)->nullable(); // A | B | C
            $table->string('certificate_number', 100)->nullable();
            $table->date('issued_date');
            $table->text('notes')->nullable();
            $table->uuid('created_by')->nullable();
            $table->timestamps();
            $table->softDeletes();

            $table->foreign('extracurricular_id')->references('id')->on('extracurriculars')->onDelete('cascade');
            $table->foreign('student_id')->references('id')->on('students')->onDelete('cascade');
            $table->foreign('created_by')->references('id')->on('users')->onDelete('set null');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('ekskul_achievements');
    }
};
