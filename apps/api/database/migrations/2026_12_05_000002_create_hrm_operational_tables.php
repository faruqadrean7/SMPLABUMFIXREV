<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('hrm_contracts', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->uuid('school_id')->nullable()->index();
            $table->uuid('employee_profile_id')->index();
            $table->string('record_type', 30)->default('kontrak'); // kontrak | sk_pengangkatan
            $table->string('number', 100);
            $table->string('title', 200);
            $table->date('start_date');
            $table->date('end_date')->nullable();
            $table->string('issuer', 150)->nullable();
            $table->string('status', 30)->default('aktif'); // aktif | diperpanjang | berakhir | nonaktif
            $table->text('notes')->nullable();
            $table->uuid('created_by')->nullable();
            $table->timestamps();
            $table->softDeletes();

            $table->foreign('employee_profile_id')->references('id')->on('employee_profiles')->onDelete('cascade');
            $table->foreign('created_by')->references('id')->on('users')->onDelete('set null');
        });

        Schema::create('hrm_assignments', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->uuid('school_id')->nullable()->index();
            $table->uuid('employee_profile_id')->index();
            $table->string('academic_year_label', 30)->default('2026/2027');
            $table->string('role_or_subject', 200);
            $table->smallInteger('weekly_hours')->default(0);
            $table->smallInteger('equivalence_hours')->default(0);
            $table->string('status', 30)->default('aktif'); // aktif | selesai
            $table->text('notes')->nullable();
            $table->uuid('created_by')->nullable();
            $table->timestamps();
            $table->softDeletes();

            $table->foreign('employee_profile_id')->references('id')->on('employee_profiles')->onDelete('cascade');
            $table->foreign('created_by')->references('id')->on('users')->onDelete('set null');
        });

        Schema::create('hrm_performance_reviews', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->uuid('school_id')->nullable()->index();
            $table->uuid('employee_profile_id')->index();
            $table->string('period_label', 60);
            $table->decimal('score', 5, 2)->default(0);
            $table->string('predicate', 50)->default('Baik'); // Amat Baik | Baik | Cukup | Kurang
            $table->string('reviewer_name', 150)->nullable();
            $table->date('reviewed_at')->nullable();
            $table->text('notes')->nullable();
            $table->uuid('created_by')->nullable();
            $table->timestamps();
            $table->softDeletes();

            $table->foreign('employee_profile_id')->references('id')->on('employee_profiles')->onDelete('cascade');
            $table->foreign('created_by')->references('id')->on('users')->onDelete('set null');
        });

        Schema::create('hrm_payrolls', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->uuid('school_id')->nullable()->index();
            $table->uuid('employee_profile_id')->index();
            $table->string('period_month', 20); // YYYY-MM
            $table->decimal('base_salary', 14, 2)->default(0);
            $table->decimal('allowances', 14, 2)->default(0);
            $table->decimal('deductions', 14, 2)->default(0);
            $table->decimal('net_salary', 14, 2)->default(0);
            $table->string('status', 30)->default('draft'); // draft | disetujui | dibayar
            $table->text('notes')->nullable();
            $table->uuid('created_by')->nullable();
            $table->timestamps();
            $table->softDeletes();

            $table->foreign('employee_profile_id')->references('id')->on('employee_profiles')->onDelete('cascade');
            $table->foreign('created_by')->references('id')->on('users')->onDelete('set null');
        });

        Schema::create('hrm_offboardings', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->uuid('school_id')->nullable()->index();
            $table->uuid('employee_profile_id')->index();
            $table->string('offboarding_type', 30)->default('pensiun'); // pensiun | mutasi | berhenti
            $table->date('effective_date');
            $table->string('sk_number', 100)->nullable();
            $table->text('reason')->nullable();
            $table->string('status', 30)->default('diproses'); // diproses | selesai
            $table->uuid('created_by')->nullable();
            $table->timestamps();
            $table->softDeletes();

            $table->foreign('employee_profile_id')->references('id')->on('employee_profiles')->onDelete('cascade');
            $table->foreign('created_by')->references('id')->on('users')->onDelete('set null');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('hrm_offboardings');
        Schema::dropIfExists('hrm_payrolls');
        Schema::dropIfExists('hrm_performance_reviews');
        Schema::dropIfExists('hrm_assignments');
        Schema::dropIfExists('hrm_contracts');
    }
};
