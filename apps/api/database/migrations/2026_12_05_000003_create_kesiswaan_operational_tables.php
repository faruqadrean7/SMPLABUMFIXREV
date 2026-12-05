<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('student_mutations', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->uuid('school_id')->nullable()->index();
            $table->uuid('student_id')->index();
            $table->string('mutation_type', 20); // masuk | keluar
            $table->date('mutation_date');
            $table->string('origin_or_target_school', 200);
            $table->string('sk_number', 100)->nullable();
            $table->text('reason')->nullable();
            $table->string('status', 30)->default('selesai'); // diproses | selesai
            $table->uuid('created_by')->nullable();
            $table->timestamps();
            $table->softDeletes();

            $table->foreign('student_id')->references('id')->on('students')->onDelete('cascade');
            $table->foreign('created_by')->references('id')->on('users')->onDelete('set null');
        });

        Schema::create('student_scholarships', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->uuid('school_id')->nullable()->index();
            $table->uuid('student_id')->index();
            $table->string('program_name', 150);
            $table->string('provider', 150)->nullable();
            $table->string('academic_year_label', 30)->default('2026/2027');
            $table->decimal('amount', 14, 2)->default(0);
            $table->string('status', 30)->default('aktif'); // aktif | selesai
            $table->text('notes')->nullable();
            $table->uuid('created_by')->nullable();
            $table->timestamps();
            $table->softDeletes();

            $table->foreign('student_id')->references('id')->on('students')->onDelete('cascade');
            $table->foreign('created_by')->references('id')->on('users')->onDelete('set null');
        });

        Schema::create('student_organizations', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->uuid('school_id')->nullable()->index();
            $table->uuid('student_id')->index();
            $table->string('organization_name', 100)->default('OSIS'); // OSIS | MPK | Pramuka | Lainnya
            $table->string('position', 100);
            $table->string('period_label', 30)->default('2026/2027');
            $table->string('status', 30)->default('aktif'); // aktif | purna
            $table->uuid('created_by')->nullable();
            $table->timestamps();
            $table->softDeletes();

            $table->foreign('student_id')->references('id')->on('students')->onDelete('cascade');
            $table->foreign('created_by')->references('id')->on('users')->onDelete('set null');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('student_organizations');
        Schema::dropIfExists('student_scholarships');
        Schema::dropIfExists('student_mutations');
    }
};
