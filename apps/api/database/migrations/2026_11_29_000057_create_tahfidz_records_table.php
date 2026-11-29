<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('tahfidz_records', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->uuid('school_id')->nullable()->index();
            $table->uuid('student_id')->index();
            $table->uuid('semester_id')->nullable()->index();
            $table->uuid('graded_by')->nullable()->index();
            $table->unsignedSmallInteger('juz_number');
            $table->unsignedSmallInteger('surah_number')->nullable();
            $table->string('surah_name', 120);
            $table->string('ayah_range', 50)->nullable();
            $table->string('assessment_type', 30)->default('setoran')->index();
            $table->decimal('score', 5, 2);
            $table->string('predicate', 40);
            $table->text('progress_note')->nullable();
            $table->date('assessed_at')->index();
            $table->timestamps();
            $table->softDeletes();

            $table->foreign('student_id')->references('id')->on('students')->onDelete('cascade');
            $table->foreign('semester_id')->references('id')->on('semesters')->nullOnDelete();
            $table->foreign('graded_by')->references('id')->on('users')->nullOnDelete();
        });

        if (DB::getDriverName() === 'pgsql') {
            DB::statement(<<<'SQL'
            DO $$
            BEGIN
                ALTER TABLE tahfidz_records DROP CONSTRAINT IF EXISTS chk_tahfidz_records_type;
                ALTER TABLE tahfidz_records ADD CONSTRAINT chk_tahfidz_records_type
                    CHECK (assessment_type IN ('setoran', 'murajaah', 'tasmi'));

                ALTER TABLE tahfidz_records DROP CONSTRAINT IF EXISTS chk_tahfidz_records_juz;
                ALTER TABLE tahfidz_records ADD CONSTRAINT chk_tahfidz_records_juz
                    CHECK (juz_number >= 1 AND juz_number <= 30);

                ALTER TABLE tahfidz_records DROP CONSTRAINT IF EXISTS chk_tahfidz_records_score;
                ALTER TABLE tahfidz_records ADD CONSTRAINT chk_tahfidz_records_score
                    CHECK (score >= 0 AND score <= 100);
            END $$;
SQL);
        }
    }

    public function down(): void
    {
        Schema::dropIfExists('tahfidz_records');
    }
};
