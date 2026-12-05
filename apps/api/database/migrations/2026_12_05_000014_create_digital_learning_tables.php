<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('lms_videos', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->uuid('school_id')->nullable()->index();
            $table->string('title', 200);
            $table->string('subject_name', 120)->nullable();
            $table->string('grade_level', 30)->default('Kelas VII');
            $table->string('video_url', 500);
            $table->integer('duration_minutes')->default(15);
            $table->text('description')->nullable();
            $table->string('status', 30)->default('dipublikasikan'); // draf | dipublikasikan
            $table->uuid('created_by')->nullable();
            $table->timestamps();
            $table->softDeletes();

            $table->foreign('created_by')->references('id')->on('users')->onDelete('set null');
        });

        Schema::create('lms_discussions', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->uuid('school_id')->nullable()->index();
            $table->string('topic', 200);
            $table->string('subject_name', 120)->nullable();
            $table->string('audience_role', 30)->default('semua'); // semua | siswa | orang_tua | guru
            $table->text('message_body');
            $table->string('status', 30)->default('aktif'); // aktif | ditutup
            $table->uuid('created_by')->nullable();
            $table->timestamps();
            $table->softDeletes();

            $table->foreign('created_by')->references('id')->on('users')->onDelete('set null');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('lms_discussions');
        Schema::dropIfExists('lms_videos');
    }
};
