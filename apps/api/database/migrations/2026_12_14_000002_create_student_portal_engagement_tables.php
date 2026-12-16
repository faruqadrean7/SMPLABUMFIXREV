<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('exam_question_reports', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->uuid('exam_id')->index();
            $table->uuid('session_id')->nullable()->index();
            $table->uuid('question_id')->index();
            $table->uuid('student_id')->index();
            $table->text('description');
            $table->string('status', 30)->default('terbuka');
            $table->uuid('resolved_by')->nullable();
            $table->timestamps();

            $table->foreign('exam_id')->references('id')->on('exams')->onDelete('cascade');
            $table->foreign('session_id')->references('id')->on('exam_sessions')->onDelete('set null');
            $table->foreign('question_id')->references('id')->on('questions')->onDelete('cascade');
            $table->foreign('student_id')->references('id')->on('students')->onDelete('cascade');
            $table->foreign('resolved_by')->references('id')->on('users')->onDelete('set null');
        });

        Schema::table('lms_discussions', function (Blueprint $table) {
            if (! Schema::hasColumn('lms_discussions', 'class_id')) {
                $table->uuid('class_id')->nullable()->after('school_id')->index();
            }
            if (! Schema::hasColumn('lms_discussions', 'subject_id')) {
                $table->uuid('subject_id')->nullable()->after('class_id')->index();
            }
            if (! Schema::hasColumn('lms_discussions', 'is_pinned')) {
                $table->boolean('is_pinned')->default(false)->after('status');
            }
            if (! Schema::hasColumn('lms_discussions', 'is_locked')) {
                $table->boolean('is_locked')->default(false)->after('is_pinned');
            }
        });

        Schema::create('lms_discussion_replies', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->uuid('discussion_id')->index();
            $table->uuid('user_id')->index();
            $table->text('body');
            $table->boolean('is_official')->default(false);
            $table->uuid('attachment_file_id')->nullable();
            $table->timestamps();
            $table->softDeletes();

            $table->foreign('discussion_id')->references('id')->on('lms_discussions')->onDelete('cascade');
            $table->foreign('user_id')->references('id')->on('users')->onDelete('cascade');
            $table->foreign('attachment_file_id')->references('id')->on('files')->onDelete('set null');
        });

        Schema::create('lms_discussion_reports', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->uuid('discussion_id')->index();
            $table->uuid('reporter_user_id')->index();
            $table->string('reason', 500);
            $table->string('status', 30)->default('terbuka');
            $table->timestamps();

            $table->foreign('discussion_id')->references('id')->on('lms_discussions')->onDelete('cascade');
            $table->foreign('reporter_user_id')->references('id')->on('users')->onDelete('cascade');
        });

        Schema::create('portal_direct_threads', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->uuid('school_id')->nullable()->index();
            $table->uuid('student_id')->index();
            $table->uuid('staff_user_id')->index();
            $table->string('subject', 200)->default('Konsultasi Belajar');
            $table->boolean('unread_by_student')->default(false);
            $table->boolean('unread_by_staff')->default(true);
            $table->timestamps();

            $table->foreign('student_id')->references('id')->on('students')->onDelete('cascade');
            $table->foreign('staff_user_id')->references('id')->on('users')->onDelete('cascade');
        });

        Schema::create('portal_direct_messages', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->uuid('thread_id')->index();
            $table->uuid('sender_user_id')->index();
            $table->string('sender_role', 30); // student | teacher | bk
            $table->text('body');
            $table->timestamps();

            $table->foreign('thread_id')->references('id')->on('portal_direct_threads')->onDelete('cascade');
            $table->foreign('sender_user_id')->references('id')->on('users')->onDelete('cascade');
        });

        Schema::create('library_loan_requests', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->uuid('school_id')->nullable()->index();
            $table->uuid('book_id')->index();
            $table->uuid('student_id')->index();
            $table->string('status', 30)->default('menunggu');
            $table->text('notes')->nullable();
            $table->timestamps();

            $table->foreign('book_id')->references('id')->on('library_books')->onDelete('cascade');
            $table->foreign('student_id')->references('id')->on('students')->onDelete('cascade');
        });

        Schema::create('student_planner_items', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->uuid('student_id')->index();
            $table->string('subject_name', 120)->default('Target Pribadi');
            $table->string('title', 255);
            $table->string('due_label', 80)->default('Minggu ini');
            $table->boolean('is_done')->default(false);
            $table->timestamps();

            $table->foreign('student_id')->references('id')->on('students')->onDelete('cascade');
        });

        Schema::create('student_study_notes', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->uuid('student_id')->index();
            $table->string('subject_name', 120)->default('Umum');
            $table->string('chapter', 150)->default('Ringkasan');
            $table->string('title', 200);
            $table->text('content');
            $table->timestamps();

            $table->foreign('student_id')->references('id')->on('students')->onDelete('cascade');
        });

        Schema::create('virtual_classes', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->uuid('school_id')->nullable()->index();
            $table->uuid('class_id')->nullable()->index();
            $table->uuid('subject_id')->nullable()->index();
            $table->uuid('teacher_id')->nullable()->index();
            $table->string('topic', 255);
            $table->string('scheduled_label', 120);
            $table->string('meeting_url', 500)->nullable();
            $table->string('recording_url', 500)->nullable();
            $table->string('material_name', 200)->nullable();
            $table->string('material_url', 500)->nullable();
            $table->string('status', 40)->default('Terjadwal');
            $table->timestamps();

            $table->foreign('class_id')->references('id')->on('classes')->onDelete('set null');
            $table->foreign('subject_id')->references('id')->on('subjects')->onDelete('set null');
            $table->foreign('teacher_id')->references('id')->on('teachers')->onDelete('set null');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('virtual_classes');
        Schema::dropIfExists('student_study_notes');
        Schema::dropIfExists('student_planner_items');
        Schema::dropIfExists('library_loan_requests');
        Schema::dropIfExists('portal_direct_messages');
        Schema::dropIfExists('portal_direct_threads');
        Schema::dropIfExists('lms_discussion_reports');
        Schema::dropIfExists('lms_discussion_replies');
        Schema::dropIfExists('exam_question_reports');

        Schema::table('lms_discussions', function (Blueprint $table) {
            $table->dropColumn(['class_id', 'subject_id', 'is_pinned', 'is_locked']);
        });
    }
};
