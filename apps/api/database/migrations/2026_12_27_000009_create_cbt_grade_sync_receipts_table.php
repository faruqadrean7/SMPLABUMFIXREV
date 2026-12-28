<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('cbt_grade_sync_receipts', function (Blueprint $table): void {
            $table->uuid('id')->primary();
            $table->uuid('job_id')->unique();
            $table->uuid('exam_id');
            $table->uuid('school_id');
            $table->integer('result_version');
            $table->string('idempotency_key', 180)->unique();
            $table->string('payload_hash', 64);
            $table->string('status', 30);
            $table->integer('accepted_count')->default(0);
            $table->integer('skipped_locked_count')->default(0);
            $table->json('skipped_result_ids')->nullable();
            $table->string('receipt_code', 80)->unique();
            $table->timestamps();
            $table->index(['school_id', 'exam_id']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('cbt_grade_sync_receipts');
    }
};
