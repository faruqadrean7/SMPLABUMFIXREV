<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('library_categories', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->uuid('school_id')->nullable()->index();
            $table->string('ddc_code', 30);
            $table->string('name', 150);
            $table->text('description')->nullable();
            $table->uuid('created_by')->nullable();
            $table->timestamps();
            $table->softDeletes();

            $table->foreign('created_by')->references('id')->on('users')->onDelete('set null');
        });

        Schema::create('library_members', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->uuid('school_id')->nullable()->index();
            $table->string('member_no', 60)->unique();
            $table->uuid('student_id')->nullable()->index();
            $table->string('full_name', 200);
            $table->string('member_type', 30)->default('siswa'); // siswa | guru | staf
            $table->string('status', 30)->default('aktif'); // aktif | nonaktif
            $table->uuid('created_by')->nullable();
            $table->timestamps();
            $table->softDeletes();

            $table->foreign('student_id')->references('id')->on('students')->onDelete('set null');
            $table->foreign('created_by')->references('id')->on('users')->onDelete('set null');
        });

        Schema::create('library_ebooks', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->uuid('school_id')->nullable()->index();
            $table->string('title', 255);
            $table->string('author', 200)->nullable();
            $table->string('category', 100)->default('Umum');
            $table->text('file_url')->nullable();
            $table->integer('read_count')->default(0);
            $table->string('status', 30)->default('aktif'); // aktif | arsip
            $table->uuid('created_by')->nullable();
            $table->timestamps();
            $table->softDeletes();

            $table->foreign('created_by')->references('id')->on('users')->onDelete('set null');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('library_ebooks');
        Schema::dropIfExists('library_members');
        Schema::dropIfExists('library_categories');
    }
};
