<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        // 1. Kelengkapan Bagian D (Keterangan Pendidikan - Sheet Buku Induk D.1 s.d D.5)
        Schema::table('students', function (Blueprint $table) {
            $add = function (string $col, callable $def) use ($table) {
                if (! Schema::hasColumn('students', $col)) {
                    $def($table);
                }
            };

            $add('paud_school_name', fn (Blueprint $t) => $t->string('paud_school_name', 200)->nullable()->after('paud_nonformal'));
            $add('transfer_from_grade', fn (Blueprint $t) => $t->string('transfer_from_grade', 30)->nullable()->after('transfer_from_province'));
            $add('transfer_letter_number', fn (Blueprint $t) => $t->string('transfer_letter_number', 100)->nullable()->after('transfer_from_grade'));
            $add('transfer_letter_date', fn (Blueprint $t) => $t->date('transfer_letter_date')->nullable()->after('transfer_letter_number'));
            $add('transfer_date', fn (Blueprint $t) => $t->date('transfer_date')->nullable()->after('transfer_letter_date'));
            $add('acceptance_decree_no', fn (Blueprint $t) => $t->string('acceptance_decree_no', 100)->nullable()->after('admission_grade_level'));
        });

        // 2. Pemisahan Pembayaran Daftar Ulang: DPP vs Seragam + Checkbox Verifikasi + Kwitansi Digital
        Schema::table('ppdb_re_registrations', function (Blueprint $table) {
            $add = function (string $col, callable $def) use ($table) {
                if (! Schema::hasColumn('ppdb_re_registrations', $col)) {
                    $def($table);
                }
            };

            // Pembayaran DPP (via Generate VA UM)
            $add('dpp_amount', fn (Blueprint $t) => $t->decimal('dpp_amount', 15, 2)->nullable());
            $add('dpp_proof_file_id', fn (Blueprint $t) => $t->foreignUuid('dpp_proof_file_id')->nullable()->constrained('files')->nullOnDelete());
            $add('dpp_paid_verified', fn (Blueprint $t) => $t->boolean('dpp_paid_verified')->default(false));
            $add('dpp_status', fn (Blueprint $t) => $t->string('dpp_status', 30)->default('belum_bayar'));
            $add('dpp_receipt_no', fn (Blueprint $t) => $t->string('dpp_receipt_no', 80)->nullable());
            $add('dpp_verified_at', fn (Blueprint $t) => $t->timestamp('dpp_verified_at')->nullable());
            $add('dpp_verified_by', fn (Blueprint $t) => $t->foreignUuid('dpp_verified_by')->nullable()->constrained('users')->nullOnDelete());
            $add('dpp_reject_reason', fn (Blueprint $t) => $t->text('dpp_reject_reason')->nullable());

            // Pembayaran Seragam (via Rekening Sekolah)
            $add('uniform_amount', fn (Blueprint $t) => $t->decimal('uniform_amount', 15, 2)->nullable());
            $add('uniform_proof_file_id', fn (Blueprint $t) => $t->foreignUuid('uniform_proof_file_id')->nullable()->constrained('files')->nullOnDelete());
            $add('uniform_paid_verified', fn (Blueprint $t) => $t->boolean('uniform_paid_verified')->default(false));
            $add('uniform_status', fn (Blueprint $t) => $t->string('uniform_status', 30)->default('belum_bayar'));
            $add('uniform_receipt_no', fn (Blueprint $t) => $t->string('uniform_receipt_no', 80)->nullable());
            $add('uniform_verified_at', fn (Blueprint $t) => $t->timestamp('uniform_verified_at')->nullable());
            $add('uniform_verified_by', fn (Blueprint $t) => $t->foreignUuid('uniform_verified_by')->nullable()->constrained('users')->nullOnDelete());
            $add('uniform_reject_reason', fn (Blueprint $t) => $t->text('uniform_reject_reason')->nullable());
        });

        // 3. Master Item Seragam SPMB Panitia
        if (! Schema::hasTable('ppdb_uniform_items')) {
            Schema::create('ppdb_uniform_items', function (Blueprint $table) {
                $table->uuid('id')->primary();
                $table->foreignUuid('school_id')->nullable()->constrained('schools')->cascadeOnDelete();
                $table->string('name', 150);
                $table->string('code', 50)->nullable();
                $table->string('category', 80)->default('Seragam Sekolah');
                $table->jsonb('available_sizes')->nullable();
                $table->string('target_gender', 10)->default('all');
                $table->integer('stock_qty')->default(0);
                $table->boolean('is_active')->default(true);
                $table->smallInteger('sort_order')->default(0);
                $table->timestamps();

                $table->index(['school_id', 'is_active']);
            });
        }

        // 4. Checklist Distribusi Seragam per Calon Murid / Siswa & Orang Tua
        if (! Schema::hasTable('ppdb_applicant_uniforms')) {
            Schema::create('ppdb_applicant_uniforms', function (Blueprint $table) {
                $table->uuid('id')->primary();
                $table->foreignUuid('school_id')->nullable()->constrained('schools')->cascadeOnDelete();
                $table->foreignUuid('applicant_id')->constrained('applicants')->cascadeOnDelete();
                $table->foreignUuid('student_id')->nullable()->constrained('students')->nullOnDelete();
                $table->foreignUuid('uniform_item_id')->constrained('ppdb_uniform_items')->cascadeOnDelete();
                $table->string('size', 30)->nullable();
                $table->smallInteger('quantity')->default(1);
                $table->boolean('is_delivered')->default(false);
                $table->timestamp('delivered_at')->nullable();
                $table->foreignUuid('delivered_by')->nullable()->constrained('users')->nullOnDelete();
                $table->string('received_by_name', 150)->nullable();
                $table->string('notes', 300)->nullable();
                $table->timestamps();

                $table->unique(['applicant_id', 'uniform_item_id']);
                $table->index(['student_id', 'is_delivered']);
            });
        }
    }

    public function down(): void
    {
        Schema::dropIfExists('ppdb_applicant_uniforms');
        Schema::dropIfExists('ppdb_uniform_items');

        Schema::table('ppdb_re_registrations', function (Blueprint $table) {
            $dropCols = array_filter([
                'dpp_amount', 'dpp_proof_file_id', 'dpp_paid_verified', 'dpp_status',
                'dpp_receipt_no', 'dpp_verified_at', 'dpp_verified_by', 'dpp_reject_reason',
                'uniform_amount', 'uniform_proof_file_id', 'uniform_paid_verified', 'uniform_status',
                'uniform_receipt_no', 'uniform_verified_at', 'uniform_verified_by', 'uniform_reject_reason',
            ], fn ($c) => Schema::hasColumn('ppdb_re_registrations', $c));
            if ($dropCols !== []) {
                $table->dropColumn($dropCols);
            }
        });

        Schema::table('students', function (Blueprint $table) {
            $dropCols = array_filter([
                'paud_school_name', 'transfer_from_grade', 'transfer_letter_number',
                'transfer_letter_date', 'transfer_date', 'acceptance_decree_no',
            ], fn ($c) => Schema::hasColumn('students', $c));
            if ($dropCols !== []) {
                $table->dropColumn($dropCols);
            }
        });
    }
};
