<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('applicants', function (Blueprint $table) {
            $table->string('nik_enc', 255)->nullable()->change();
            $table->date('birth_date')->nullable()->change();

            $table->string('nis', 50)->nullable()->after('full_name');
            $table->string('origin_school', 200)->nullable()->after('nis');
            $table->string('program_choice', 100)->nullable()->after('origin_school');
            $table->string('whatsapp_number', 30)->nullable()->after('program_choice');
            $table->uuid('payment_proof_file_id')->nullable()->after('whatsapp_number');
            $table->timestamp('payment_verified_at')->nullable()->after('payment_proof_file_id');
            $table->uuid('payment_verified_by')->nullable()->after('payment_verified_at');

            $table->timestamp('exam_schedule_at')->nullable()->after('decision');
            $table->string('exam_location', 200)->nullable()->after('exam_schedule_at');
            $table->timestamp('interview_schedule_at')->nullable()->after('exam_location');
            $table->string('interview_location', 200)->nullable()->after('interview_schedule_at');
            $table->string('selection_status', 50)->nullable()->after('interview_location');
            $table->text('selection_notes')->nullable()->after('selection_status');

            $table->foreign('payment_proof_file_id')->references('id')->on('files')->onDelete('set null');
            $table->foreign('payment_verified_by')->references('id')->on('users')->onDelete('set null');
        });
    }

    public function down(): void
    {
        Schema::table('applicants', function (Blueprint $table) {
            $table->dropForeign(['payment_proof_file_id']);
            $table->dropForeign(['payment_verified_by']);

            $table->dropColumn([
                'nis',
                'origin_school',
                'program_choice',
                'whatsapp_number',
                'payment_proof_file_id',
                'payment_verified_at',
                'payment_verified_by',
                'exam_schedule_at',
                'exam_location',
                'interview_schedule_at',
                'interview_location',
                'selection_status',
                'selection_notes',
            ]);
        });
    }
};
