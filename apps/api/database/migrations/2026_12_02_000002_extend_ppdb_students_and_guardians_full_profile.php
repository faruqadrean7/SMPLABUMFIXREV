<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('applicants', function (Blueprint $table) {
            if (! Schema::hasColumn('applicants', 'payment_status')) {
                $table->string('payment_status', 30)->default('pending')->after('payment_proof_file_id');
            }
            if (! Schema::hasColumn('applicants', 'payment_reject_reason')) {
                $table->text('payment_reject_reason')->nullable()->after('payment_status');
            }
            if (! Schema::hasColumn('applicants', 'account_issued_at')) {
                $table->timestamp('account_issued_at')->nullable()->after('payment_verified_by');
            }
        });

        if (DB::getDriverName() === 'pgsql') {
            DB::statement(<<<'SQL'
            DO $$
            BEGIN
                ALTER TABLE applicants DROP CONSTRAINT IF EXISTS chk_applicants_status;
                ALTER TABLE applicants ADD CONSTRAINT chk_applicants_status
                    CHECK (status IN (
                        'draft',
                        'submitted',
                        'verified',
                        'revision',
                        'selected',
                        'waitlist',
                        'rejected',
                        're_registration_submitted',
                        'accepted_final',
                        'enrolled',
                        'cancelled',
                        'withdrawn'
                    ));
            END $$;
SQL);
        }

        Schema::table('ppdb_re_registrations', function (Blueprint $table) {
            if (! Schema::hasColumn('ppdb_re_registrations', 'payment_proof_file_id')) {
                $table->uuid('payment_proof_file_id')->nullable()->after('notes');
                $table->foreign('payment_proof_file_id')->references('id')->on('files')->onDelete('set null');
            }
            if (! Schema::hasColumn('ppdb_re_registrations', 'payment_amount')) {
                $table->decimal('payment_amount', 14, 2)->nullable()->after('payment_proof_file_id');
            }
            if (! Schema::hasColumn('ppdb_re_registrations', 'payment_status')) {
                $table->string('payment_status', 30)->default('pending')->after('payment_amount');
            }
            if (! Schema::hasColumn('ppdb_re_registrations', 'payment_verified_at')) {
                $table->timestamp('payment_verified_at')->nullable()->after('payment_status');
            }
            if (! Schema::hasColumn('ppdb_re_registrations', 'payment_verified_by')) {
                $table->uuid('payment_verified_by')->nullable()->after('payment_verified_at');
                $table->foreign('payment_verified_by')->references('id')->on('users')->onDelete('set null');
            }
            if (! Schema::hasColumn('ppdb_re_registrations', 'payment_reject_reason')) {
                $table->text('payment_reject_reason')->nullable()->after('payment_verified_by');
            }
            if (! Schema::hasColumn('ppdb_re_registrations', 'data_verified_at')) {
                $table->timestamp('data_verified_at')->nullable()->after('payment_reject_reason');
            }
            if (! Schema::hasColumn('ppdb_re_registrations', 'data_verified_by')) {
                $table->uuid('data_verified_by')->nullable()->after('data_verified_at');
                $table->foreign('data_verified_by')->references('id')->on('users')->onDelete('set null');
            }
        });

        Schema::table('applicant_parents', function (Blueprint $table) {
            if (! Schema::hasColumn('applicant_parents', 'nik_enc')) {
                $table->text('nik_enc')->nullable()->after('name');
            }
            if (! Schema::hasColumn('applicant_parents', 'nik_hash')) {
                $table->string('nik_hash', 64)->nullable()->index()->after('nik_enc');
            }
            if (! Schema::hasColumn('applicant_parents', 'gender')) {
                $table->string('gender', 10)->nullable()->after('nik_hash');
            }
            if (! Schema::hasColumn('applicant_parents', 'birth_place')) {
                $table->string('birth_place', 100)->nullable()->after('gender');
            }
            if (! Schema::hasColumn('applicant_parents', 'birth_date')) {
                $table->date('birth_date')->nullable()->after('birth_place');
            }
            if (! Schema::hasColumn('applicant_parents', 'education')) {
                $table->string('education', 50)->nullable()->after('birth_date');
            }
            if (! Schema::hasColumn('applicant_parents', 'whatsapp_number')) {
                $table->string('whatsapp_number', 30)->nullable()->after('phone');
            }
            if (! Schema::hasColumn('applicant_parents', 'email')) {
                $table->string('email', 150)->nullable()->after('whatsapp_number');
            }
            if (! Schema::hasColumn('applicant_parents', 'address')) {
                $table->text('address')->nullable()->after('email');
            }
            if (! Schema::hasColumn('applicant_parents', 'work_address')) {
                $table->text('work_address')->nullable()->after('address');
            }
            if (! Schema::hasColumn('applicant_parents', 'is_alive')) {
                $table->boolean('is_alive')->default(true)->after('work_address');
            }
            if (! Schema::hasColumn('applicant_parents', 'is_primary_contact')) {
                $table->boolean('is_primary_contact')->default(false)->after('is_alive');
            }
        });

        Schema::table('students', function (Blueprint $table) {
            if (! Schema::hasColumn('students', 'kk_number_enc')) {
                $table->text('kk_number_enc')->nullable()->after('nik_hash');
            }
            if (! Schema::hasColumn('students', 'phone')) {
                $table->string('phone', 30)->nullable()->after('address');
            }
            if (! Schema::hasColumn('students', 'whatsapp_number')) {
                $table->string('whatsapp_number', 30)->nullable()->after('phone');
            }
            if (! Schema::hasColumn('students', 'email')) {
                $table->string('email', 150)->nullable()->after('whatsapp_number');
            }
            if (! Schema::hasColumn('students', 'nationality')) {
                $table->string('nationality', 50)->nullable()->default('WNI')->after('email');
            }
            if (! Schema::hasColumn('students', 'child_order')) {
                $table->smallInteger('child_order')->nullable()->after('nationality');
            }
            if (! Schema::hasColumn('students', 'siblings_count')) {
                $table->smallInteger('siblings_count')->nullable()->after('child_order');
            }
            if (! Schema::hasColumn('students', 'living_with')) {
                $table->string('living_with', 50)->nullable()->after('siblings_count');
            }
            if (! Schema::hasColumn('students', 'rt_rw')) {
                $table->string('rt_rw', 20)->nullable()->after('living_with');
            }
            if (! Schema::hasColumn('students', 'village')) {
                $table->string('village', 100)->nullable()->after('rt_rw');
            }
            if (! Schema::hasColumn('students', 'district')) {
                $table->string('district', 100)->nullable()->after('village');
            }
            if (! Schema::hasColumn('students', 'city')) {
                $table->string('city', 100)->nullable()->after('district');
            }
            if (! Schema::hasColumn('students', 'province')) {
                $table->string('province', 100)->nullable()->after('city');
            }
            if (! Schema::hasColumn('students', 'postal_code')) {
                $table->string('postal_code', 15)->nullable()->after('province');
            }
            if (! Schema::hasColumn('students', 'origin_school_name')) {
                $table->string('origin_school_name', 200)->nullable()->after('postal_code');
            }
            if (! Schema::hasColumn('students', 'origin_school_npsn')) {
                $table->string('origin_school_npsn', 30)->nullable()->after('origin_school_name');
            }
            if (! Schema::hasColumn('students', 'origin_school_address')) {
                $table->text('origin_school_address')->nullable()->after('origin_school_npsn');
            }
            if (! Schema::hasColumn('students', 'graduation_year')) {
                $table->smallInteger('graduation_year')->nullable()->after('origin_school_address');
            }
            if (! Schema::hasColumn('students', 'ijazah_number')) {
                $table->string('ijazah_number', 100)->nullable()->after('graduation_year');
            }
            if (! Schema::hasColumn('students', 'skhun_number')) {
                $table->string('skhun_number', 100)->nullable()->after('ijazah_number');
            }
            if (! Schema::hasColumn('students', 'previous_academic_scores')) {
                $table->json('previous_academic_scores')->nullable()->after('skhun_number');
            }
            if (! Schema::hasColumn('students', 'ppdb_applicant_id')) {
                $table->uuid('ppdb_applicant_id')->nullable()->index()->after('previous_academic_scores');
                $table->foreign('ppdb_applicant_id')->references('id')->on('applicants')->onDelete('set null');
            }
            if (! Schema::hasColumn('students', 'ppdb_registration_no')) {
                $table->string('ppdb_registration_no', 50)->nullable()->after('ppdb_applicant_id');
            }
        });

        Schema::table('guardians', function (Blueprint $table) {
            if (! Schema::hasColumn('guardians', 'nik_enc')) {
                $table->text('nik_enc')->nullable()->after('full_name');
            }
            if (! Schema::hasColumn('guardians', 'nik_hash')) {
                $table->string('nik_hash', 64)->nullable()->index()->after('nik_enc');
            }
            if (! Schema::hasColumn('guardians', 'gender')) {
                $table->string('gender', 10)->nullable()->after('nik_hash');
            }
            if (! Schema::hasColumn('guardians', 'birth_place')) {
                $table->string('birth_place', 100)->nullable()->after('gender');
            }
            if (! Schema::hasColumn('guardians', 'birth_date')) {
                $table->date('birth_date')->nullable()->after('birth_place');
            }
            if (! Schema::hasColumn('guardians', 'education')) {
                $table->string('education', 50)->nullable()->after('birth_date');
            }
            if (! Schema::hasColumn('guardians', 'income_range')) {
                $table->string('income_range', 100)->nullable()->after('occupation');
            }
            if (! Schema::hasColumn('guardians', 'whatsapp_number')) {
                $table->string('whatsapp_number', 30)->nullable()->after('phone');
            }
            if (! Schema::hasColumn('guardians', 'email')) {
                $table->string('email', 150)->nullable()->after('whatsapp_number');
            }
            if (! Schema::hasColumn('guardians', 'work_address')) {
                $table->text('work_address')->nullable()->after('address');
            }
            if (! Schema::hasColumn('guardians', 'is_alive')) {
                $table->boolean('is_alive')->default(true)->after('work_address');
            }
        });

        if (! Schema::hasTable('student_documents')) {
            Schema::create('student_documents', function (Blueprint $table) {
                $table->uuid('id')->primary();
                $table->uuid('student_id')->index();
                $table->uuid('file_id');
                $table->string('document_type', 100);
                $table->uuid('source_applicant_document_id')->nullable();
                $table->uuid('uploaded_by')->nullable();
                $table->text('notes')->nullable();
                $table->timestamps();

                $table->foreign('student_id')->references('id')->on('students')->onDelete('cascade');
                $table->foreign('file_id')->references('id')->on('files')->onDelete('restrict');
                $table->foreign('uploaded_by')->references('id')->on('users')->onDelete('set null');
            });
        }
    }

    public function down(): void
    {
        Schema::dropIfExists('student_documents');

        Schema::table('guardians', function (Blueprint $table) {
            $cols = array_filter([
                'nik_enc', 'nik_hash', 'gender', 'birth_place', 'birth_date',
                'education', 'income_range', 'whatsapp_number', 'email', 'work_address', 'is_alive',
            ], fn (string $c) => Schema::hasColumn('guardians', $c));
            if ($cols !== []) {
                $table->dropColumn($cols);
            }
        });

        Schema::table('students', function (Blueprint $table) {
            if (Schema::hasColumn('students', 'ppdb_applicant_id')) {
                $table->dropForeign(['ppdb_applicant_id']);
            }
            $cols = array_filter([
                'kk_number_enc', 'phone', 'whatsapp_number', 'email', 'nationality',
                'child_order', 'siblings_count', 'living_with', 'rt_rw', 'village',
                'district', 'city', 'province', 'postal_code', 'origin_school_name',
                'origin_school_npsn', 'origin_school_address', 'graduation_year',
                'ijazah_number', 'skhun_number', 'previous_academic_scores',
                'ppdb_applicant_id', 'ppdb_registration_no',
            ], fn (string $c) => Schema::hasColumn('students', $c));
            if ($cols !== []) {
                $table->dropColumn($cols);
            }
        });

        Schema::table('applicant_parents', function (Blueprint $table) {
            $cols = array_filter([
                'nik_enc', 'nik_hash', 'gender', 'birth_place', 'birth_date',
                'education', 'whatsapp_number', 'email', 'address', 'work_address',
                'is_alive', 'is_primary_contact',
            ], fn (string $c) => Schema::hasColumn('applicant_parents', $c));
            if ($cols !== []) {
                $table->dropColumn($cols);
            }
        });

        Schema::table('ppdb_re_registrations', function (Blueprint $table) {
            if (Schema::hasColumn('ppdb_re_registrations', 'payment_proof_file_id')) {
                $table->dropForeign(['payment_proof_file_id']);
            }
            if (Schema::hasColumn('ppdb_re_registrations', 'payment_verified_by')) {
                $table->dropForeign(['payment_verified_by']);
            }
            if (Schema::hasColumn('ppdb_re_registrations', 'data_verified_by')) {
                $table->dropForeign(['data_verified_by']);
            }
            $cols = array_filter([
                'payment_proof_file_id', 'payment_amount', 'payment_status',
                'payment_verified_at', 'payment_verified_by', 'payment_reject_reason',
                'data_verified_at', 'data_verified_by',
            ], fn (string $c) => Schema::hasColumn('ppdb_re_registrations', $c));
            if ($cols !== []) {
                $table->dropColumn($cols);
            }
        });

        Schema::table('applicants', function (Blueprint $table) {
            $cols = array_filter([
                'payment_status', 'payment_reject_reason', 'account_issued_at',
            ], fn (string $c) => Schema::hasColumn('applicants', $c));
            if ($cols !== []) {
                $table->dropColumn($cols);
            }
        });
    }
};
