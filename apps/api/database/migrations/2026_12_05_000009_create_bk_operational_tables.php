<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('bk_sessions', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->uuid('school_id')->nullable()->index();
            $table->uuid('student_id')->nullable()->index();
            $table->string('session_type', 30)->default('individu'); // individu | kelompok
            $table->string('topic', 200);
            $table->text('session_notes_enc')->nullable();
            $table->date('session_date');
            $table->string('counselor_name', 150)->nullable();
            $table->string('status', 30)->default('selesai'); // terjadwal | selesai
            $table->uuid('created_by')->nullable();
            $table->timestamps();
            $table->softDeletes();

            $table->foreign('student_id')->references('id')->on('students')->onDelete('set null');
            $table->foreign('created_by')->references('id')->on('users')->onDelete('set null');
        });

        Schema::create('bk_follow_ups', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->uuid('school_id')->nullable()->index();
            $table->uuid('student_id')->nullable()->index();
            $table->string('evaluation_topic', 200);
            $table->text('progress_summary_enc')->nullable();
            $table->string('recommendation', 255)->nullable();
            $table->date('follow_up_date');
            $table->string('status', 30)->default('dipantau'); // dipantau | selesai
            $table->uuid('created_by')->nullable();
            $table->timestamps();
            $table->softDeletes();

            $table->foreign('student_id')->references('id')->on('students')->onDelete('set null');
            $table->foreign('created_by')->references('id')->on('users')->onDelete('set null');
        });

        Schema::create('bk_parent_contacts', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->uuid('school_id')->nullable()->index();
            $table->uuid('student_id')->nullable()->index();
            $table->string('parent_name', 200);
            $table->string('contact_channel', 30)->default('tatap_muka'); // tatap_muka | telepon | whatsapp | home_visit
            $table->date('meeting_date');
            $table->text('summary_enc')->nullable();
            $table->string('status', 30)->default('selesai'); // terjadwal | selesai
            $table->uuid('created_by')->nullable();
            $table->timestamps();
            $table->softDeletes();

            $table->foreign('student_id')->references('id')->on('students')->onDelete('set null');
            $table->foreign('created_by')->references('id')->on('users')->onDelete('set null');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('bk_parent_contacts');
        Schema::dropIfExists('bk_follow_ups');
        Schema::dropIfExists('bk_sessions');
    }
};
