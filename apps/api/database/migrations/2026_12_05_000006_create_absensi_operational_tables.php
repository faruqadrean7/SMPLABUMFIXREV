<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('attendance_qr_sessions', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->uuid('school_id')->nullable()->index();
            $table->string('session_code', 80)->unique();
            $table->string('title', 200);
            $table->string('target_role', 30)->default('semua'); // siswa | guru_staf | semua
            $table->date('valid_date');
            $table->timestamp('expires_at')->nullable();
            $table->boolean('is_active')->default(true);
            $table->uuid('created_by')->nullable();
            $table->timestamps();
            $table->softDeletes();

            $table->foreign('created_by')->references('id')->on('users')->onDelete('set null');
        });

        Schema::create('attendance_scan_logs', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->uuid('school_id')->nullable()->index();
            $table->uuid('qr_session_id')->nullable()->index();
            $table->string('source', 30)->default('qr_code'); // qr_code | fingerprint
            $table->string('person_name', 200);
            $table->string('person_identifier', 100)->nullable();
            $table->string('role_label', 40)->default('Siswa');
            $table->timestamp('scanned_at');
            $table->smallInteger('late_minutes')->default(0);
            $table->string('status', 30)->default('hadir'); // hadir | terlambat
            $table->uuid('created_by')->nullable();
            $table->timestamps();

            $table->foreign('qr_session_id')->references('id')->on('attendance_qr_sessions')->onDelete('set null');
            $table->foreign('created_by')->references('id')->on('users')->onDelete('set null');
        });

        Schema::create('attendance_event_logs', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->uuid('school_id')->nullable()->index();
            $table->string('event_name', 200);
            $table->date('event_date');
            $table->integer('total_participants')->default(0);
            $table->integer('present_count')->default(0);
            $table->integer('absent_count')->default(0);
            $table->text('notes')->nullable();
            $table->uuid('created_by')->nullable();
            $table->timestamps();
            $table->softDeletes();

            $table->foreign('created_by')->references('id')->on('users')->onDelete('set null');
        });

        Schema::create('attendance_parent_notifications', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->uuid('school_id')->nullable()->index();
            $table->uuid('student_id')->nullable()->index();
            $table->string('student_name', 200);
            $table->string('guardian_phone', 30)->nullable();
            $table->string('attendance_status', 40); // alpha | terlambat | izin | sakit
            $table->string('channel', 30)->default('whatsapp'); // whatsapp | push
            $table->text('message');
            $table->timestamp('sent_at');
            $table->string('status', 30)->default('terkirim'); // terkirim | gagal
            $table->uuid('created_by')->nullable();
            $table->timestamps();

            $table->foreign('student_id')->references('id')->on('students')->onDelete('set null');
            $table->foreign('created_by')->references('id')->on('users')->onDelete('set null');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('attendance_parent_notifications');
        Schema::dropIfExists('attendance_event_logs');
        Schema::dropIfExists('attendance_scan_logs');
        Schema::dropIfExists('attendance_qr_sessions');
    }
};
