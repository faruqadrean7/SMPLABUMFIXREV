<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (! Schema::hasTable('dapodik_imports')) {
            Schema::create('dapodik_imports', function (Blueprint $table) {
                $table->uuid('id')->primary();
                $table->uuid('school_id')->nullable()->index();
                $table->uuid('academic_year_id')->nullable()->index();
                $table->uuid('uploaded_by')->nullable()->index();
                $table->string('source_filename', 255);
                $table->timestamp('downloaded_at')->nullable();
                $table->integer('total_rows')->default(0);
                $table->integer('matched_rows')->default(0);
                $table->integer('discrepancy_rows')->default(0);
                $table->integer('unmatched_rows')->default(0);
                $table->json('summary')->nullable();
                $table->timestamps();

                $table->foreign('school_id')->references('id')->on('schools')->onDelete('cascade');
                $table->foreign('academic_year_id')->references('id')->on('academic_years')->onDelete('set null');
                $table->foreign('uploaded_by')->references('id')->on('users')->onDelete('set null');
            });
        }

        if (! Schema::hasTable('dapodik_records')) {
            Schema::create('dapodik_records', function (Blueprint $table) {
                $table->uuid('id')->primary();
                $table->uuid('import_id')->index();
                $table->uuid('school_id')->nullable()->index();
                $table->integer('row_number');
                $table->string('nipd', 30)->nullable()->index();
                $table->string('nisn', 30)->nullable()->index();
                $table->text('nik_enc')->nullable();
                $table->string('nik_hash', 64)->nullable()->index();
                $table->text('kk_number_enc')->nullable();
                $table->string('full_name', 200);
                $table->string('gender', 10)->nullable();
                $table->string('birth_place', 100)->nullable();
                $table->date('birth_date')->nullable();
                $table->string('religion', 50)->nullable();
                $table->string('rombel_name', 50)->nullable();
                $table->text('raw_payload_enc')->nullable();
                $table->uuid('matched_student_id')->nullable()->index();
                $table->string('reconcile_status', 30)->default('unmatched')->index(); // matched | diff | unmatched
                $table->json('diff_fields')->nullable();
                $table->timestamp('resolved_at')->nullable();
                $table->uuid('resolved_by')->nullable();
                $table->timestamps();

                $table->foreign('import_id')->references('id')->on('dapodik_imports')->onDelete('cascade');
                $table->foreign('matched_student_id')->references('id')->on('students')->onDelete('set null');
                $table->foreign('resolved_by')->references('id')->on('users')->onDelete('set null');
            });
        }
    }

    public function down(): void
    {
        Schema::dropIfExists('dapodik_records');
        Schema::dropIfExists('dapodik_imports');
    }
};
