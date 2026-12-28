<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (Schema::hasTable('students')) {
            $this->makeStudentColumnsNullable();
        }
        if (Schema::hasTable('guardians') && Schema::hasColumn('guardians', 'phone')) {
            if (DB::getDriverName() === 'pgsql') {
                DB::statement('ALTER TABLE guardians ALTER COLUMN phone DROP NOT NULL');
            } elseif (DB::getDriverName() === 'mysql') {
                DB::statement('ALTER TABLE guardians MODIFY phone VARCHAR(30) NULL');
            } else {
                Schema::table('guardians', function (Blueprint $table) {
                    $table->string('phone', 30)->nullable()->change();
                });
            }
        }
        if (Schema::hasTable('dapodik_records') && Schema::hasColumn('dapodik_records', 'full_name')) {
            if (DB::getDriverName() === 'pgsql') {
                DB::statement('ALTER TABLE dapodik_records ALTER COLUMN full_name DROP NOT NULL');
            } elseif (DB::getDriverName() === 'mysql') {
                DB::statement('ALTER TABLE dapodik_records MODIFY full_name VARCHAR(200) NULL');
            } else {
                Schema::table('dapodik_records', function (Blueprint $table) {
                    $table->string('full_name', 200)->nullable()->change();
                });
            }
        }

        if (! Schema::hasTable('student_source_snapshots')) {
            Schema::create('student_source_snapshots', function (Blueprint $table) {
                $table->uuid('id')->primary();
                $table->uuid('school_id')->nullable()->index();
                $table->uuid('student_id')->nullable()->index();
                $table->string('source_type', 40);
                $table->string('source_sheet', 120);
                $table->unsignedInteger('source_row_number');
                $table->unsignedInteger('column_count')->default(0);
                $table->char('header_hash', 64);
                $table->char('row_hash', 64);
                $table->text('payload_enc');
                $table->string('mapping_status', 30)->default('captured');
                $table->json('warnings')->nullable();
                $table->boolean('is_current')->default(true);
                $table->timestamps();

                $table->foreign('school_id')->references('id')->on('schools')->onDelete('set null');
                $table->foreign('student_id')->references('id')->on('students')->onDelete('set null');
                $table->unique(['source_type', 'source_sheet', 'source_row_number', 'row_hash'], 'student_source_snapshot_identity');
                $table->index(['source_type', 'source_sheet', 'source_row_number', 'is_current'], 'student_source_snapshot_current_idx');
            });
        }
    }

    public function down(): void
    {
        Schema::dropIfExists('student_source_snapshots');
    }

    private function columnType(string $column): string
    {
        return match ($column) {
            'birth_date', 'entry_date' => 'date',
            'nik_enc' => 'text',
            default => 'string',
        };
    }

    private function makeStudentColumnsNullable(): void
    {
        if (DB::getDriverName() === 'pgsql') {
            foreach (['nisn', 'nik_enc', 'birth_place', 'birth_date', 'gender', 'entry_date'] as $column) {
                if (Schema::hasColumn('students', $column)) {
                    DB::statement("ALTER TABLE students ALTER COLUMN {$column} DROP NOT NULL");
                }
            }

            return;
        }
        if (DB::getDriverName() === 'mysql') {
            DB::statement('ALTER TABLE students MODIFY nisn VARCHAR(30) NULL');
            DB::statement('ALTER TABLE students MODIFY nik_enc TEXT NULL');
            DB::statement('ALTER TABLE students MODIFY birth_place VARCHAR(100) NULL');
            DB::statement('ALTER TABLE students MODIFY birth_date DATE NULL');
            DB::statement('ALTER TABLE students MODIFY gender VARCHAR(10) NULL');
            DB::statement('ALTER TABLE students MODIFY entry_date DATE NULL');

            return;
        }
        Schema::table('students', function (Blueprint $table) {
            foreach (['nisn', 'nik_enc', 'birth_place', 'birth_date', 'gender', 'entry_date'] as $column) {
                if (Schema::hasColumn('students', $column)) {
                    $table->{$this->columnType($column)}($column)->nullable()->change();
                }
            }
        });
    }
};
