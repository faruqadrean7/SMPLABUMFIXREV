<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('uks_health_profiles', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->uuid('school_id')->nullable()->index();
            $table->uuid('student_id')->index();
            $table->string('blood_type', 10)->nullable();
            $table->decimal('height_cm', 5, 1)->nullable();
            $table->decimal('weight_kg', 5, 1)->nullable();
            $table->text('allergies_enc')->nullable();
            $table->text('medical_history_enc')->nullable();
            $table->string('emergency_contact', 150)->nullable();
            $table->uuid('created_by')->nullable();
            $table->timestamps();
            $table->softDeletes();

            $table->foreign('student_id')->references('id')->on('students')->onDelete('cascade');
            $table->foreign('created_by')->references('id')->on('users')->onDelete('set null');
        });

        Schema::create('uks_periodic_checks', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->uuid('school_id')->nullable()->index();
            $table->uuid('student_id')->index();
            $table->date('check_date');
            $table->decimal('height_cm', 5, 1)->nullable();
            $table->decimal('weight_kg', 5, 1)->nullable();
            $table->string('vision_status', 80)->nullable();
            $table->string('dental_status', 80)->nullable();
            $table->text('notes_enc')->nullable();
            $table->string('examiner_name', 150)->nullable();
            $table->uuid('created_by')->nullable();
            $table->timestamps();
            $table->softDeletes();

            $table->foreign('student_id')->references('id')->on('students')->onDelete('cascade');
            $table->foreign('created_by')->references('id')->on('users')->onDelete('set null');
        });

        Schema::create('uks_visits', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->uuid('school_id')->nullable()->index();
            $table->uuid('student_id')->index();
            $table->date('visit_date');
            $table->string('visit_type', 30)->default('kunjungan_biasa'); // kunjungan_biasa | darurat
            $table->text('complaint_enc')->nullable();
            $table->text('treatment_enc')->nullable();
            $table->string('medicine_given', 200)->nullable();
            $table->string('officer_name', 150)->nullable();
            $table->string('status', 30)->default('ditangani'); // ditangani | dirujuk | pulang
            $table->uuid('created_by')->nullable();
            $table->timestamps();
            $table->softDeletes();

            $table->foreign('student_id')->references('id')->on('students')->onDelete('cascade');
            $table->foreign('created_by')->references('id')->on('users')->onDelete('set null');
        });

        Schema::create('uks_medicines', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->uuid('school_id')->nullable()->index();
            $table->string('medicine_code', 40);
            $table->string('name', 200);
            $table->string('category', 80)->default('obat_luar');
            $table->integer('stock_qty')->default(0);
            $table->string('unit', 40)->default('tablet');
            $table->date('expired_date')->nullable();
            $table->string('status', 30)->default('tersedia'); // tersedia | menipis | kedaluwarsa
            $table->uuid('created_by')->nullable();
            $table->timestamps();
            $table->softDeletes();

            $table->foreign('created_by')->references('id')->on('users')->onDelete('set null');
        });

        Schema::create('uks_referrals', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->uuid('school_id')->nullable()->index();
            $table->uuid('student_id')->index();
            $table->date('referral_date');
            $table->string('destination_facility', 200);
            $table->text('reason_enc')->nullable();
            $table->string('accompanied_by', 150)->nullable();
            $table->string('status', 30)->default('dirujuk'); // dirujuk | selesai
            $table->uuid('created_by')->nullable();
            $table->timestamps();
            $table->softDeletes();

            $table->foreign('student_id')->references('id')->on('students')->onDelete('cascade');
            $table->foreign('created_by')->references('id')->on('users')->onDelete('set null');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('uks_referrals');
        Schema::dropIfExists('uks_medicines');
        Schema::dropIfExists('uks_visits');
        Schema::dropIfExists('uks_periodic_checks');
        Schema::dropIfExists('uks_health_profiles');
    }
};
