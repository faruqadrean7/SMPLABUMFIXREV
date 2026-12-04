<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (! Schema::hasTable('employee_profiles')) {
            Schema::create('employee_profiles', function (Blueprint $table) {
                $table->uuid('id')->primary();
                $table->uuid('school_id')->nullable()->index();
                $table->uuid('teacher_id')->nullable()->unique();
                $table->uuid('staff_id')->nullable()->unique();
                $table->string('employee_category', 30)->default('guru_kepsek'); // guru_kepsek | ktu | tendik
                $table->string('full_name', 200);
                $table->string('ktp_name', 200)->nullable();
                $table->string('gender', 10)->default('L'); // L | P
                $table->string('birth_place', 100)->nullable();
                $table->date('birth_date')->nullable();
                $table->string('religion', 50)->nullable();
                $table->string('mother_name', 200)->nullable();
                $table->text('nik_enc')->nullable();
                $table->string('nik_hash', 64)->nullable()->index();
                $table->text('kk_number_enc')->nullable();
                $table->string('marital_status', 50)->nullable();
                $table->smallInteger('children_count')->default(0);
                $table->string('spouse_name', 200)->nullable();
                $table->string('spouse_nip', 50)->nullable();
                $table->string('spouse_occupation', 100)->nullable();
                $table->text('spouse_nik_enc')->nullable();
                $table->string('spouse_birth_info', 150)->nullable();
                $table->string('spouse_phone', 30)->nullable();

                // Alamat KTP & Domisili
                $table->text('ktp_address')->nullable();
                $table->string('ktp_rt_rw', 20)->nullable();
                $table->string('ktp_dusun', 100)->nullable();
                $table->string('ktp_village', 100)->nullable();
                $table->string('ktp_district', 100)->nullable();
                $table->string('ktp_city', 100)->nullable();
                $table->string('ktp_province', 100)->nullable();
                $table->string('ktp_postal_code', 15)->nullable();

                $table->text('domicile_address')->nullable();
                $table->string('domicile_rt_rw', 20)->nullable();
                $table->string('domicile_dusun', 100)->nullable();
                $table->string('domicile_village', 100)->nullable();
                $table->string('domicile_district', 100)->nullable();
                $table->string('domicile_city', 100)->nullable();
                $table->string('domicile_province', 100)->nullable();
                $table->string('domicile_postal_code', 15)->nullable();

                // Kontak & Finansial
                $table->string('phone', 30)->nullable();
                $table->string('home_phone', 30)->nullable();
                $table->string('email', 150)->nullable();
                $table->string('bank_name', 80)->nullable();
                $table->text('bank_account_no_enc')->nullable();
                $table->string('tax_name', 200)->nullable();
                $table->text('npwp_enc')->nullable();
                $table->text('bpjs_kesehatan_enc')->nullable();
                $table->text('bpjs_ketenagakerjaan_enc')->nullable();
                $table->smallInteger('height_cm')->nullable();
                $table->smallInteger('weight_kg')->nullable();

                // Kepegawaian
                $table->string('nip', 50)->nullable();
                $table->string('niy_nigk', 50)->nullable();
                $table->string('nuptk', 50)->nullable();
                $table->string('nrg', 50)->nullable();
                $table->string('rank_grade', 100)->nullable();
                $table->string('rank_sk_number', 100)->nullable();
                $table->date('rank_sk_date')->nullable();
                $table->string('rank_issuer', 150)->nullable();
                $table->string('rank_signer', 150)->nullable();
                $table->string('status_dapodik', 80)->nullable();
                $table->string('status_upt', 50)->nullable(); // GT/PT | GTT/PTT | CGTT/CPTT | CGT/CPT | Kontrak
                $table->string('latest_education', 50)->nullable(); // SMP | SMA | D3 | S1 | S2 | S3
                $table->string('job_title', 150)->nullable();
                $table->date('tmt_entry')->nullable();
                $table->boolean('is_certified')->default(false);
                $table->boolean('has_principal_license')->default(false);
                $table->string('nukks_number', 100)->nullable();
                $table->string('lab_skill', 150)->nullable();
                $table->string('abk_skill', 100)->nullable();
                $table->string('braille_skill', 50)->nullable();
                $table->string('sign_language_skill', 50)->nullable();
                $table->json('additional_duties')->nullable();
                $table->json('document_links')->nullable();
                $table->boolean('is_active')->default(true);
                $table->timestamps();
                $table->softDeletes();

                $table->foreign('school_id')->references('id')->on('schools')->onDelete('cascade');
                $table->foreign('teacher_id')->references('id')->on('teachers')->onDelete('set null');
                $table->foreign('staff_id')->references('id')->on('staff')->onDelete('set null');
            });

            if (DB::getDriverName() === 'pgsql') {
                DB::statement('CREATE UNIQUE INDEX IF NOT EXISTS uq_employee_profiles_nik_hash ON employee_profiles (nik_hash) WHERE nik_hash IS NOT NULL AND deleted_at IS NULL');
            }
        }

        if (! Schema::hasTable('employee_educations')) {
            Schema::create('employee_educations', function (Blueprint $table) {
                $table->uuid('id')->primary();
                $table->uuid('employee_profile_id')->index();
                $table->string('level', 40); // SD | SMP | SMA | Diploma | S1 | S2 | S3 | PPG | Lainnya
                $table->string('institution_name', 200);
                $table->string('entry_year', 20)->nullable();
                $table->string('graduation_year', 20)->nullable();
                $table->string('front_title', 50)->nullable();
                $table->string('back_title', 50)->nullable();
                $table->text('document_url')->nullable();
                $table->smallInteger('sort_order')->default(0);
                $table->timestamps();

                $table->foreign('employee_profile_id')->references('id')->on('employee_profiles')->onDelete('cascade');
            });
        }

        if (! Schema::hasTable('employee_career_histories')) {
            Schema::create('employee_career_histories', function (Blueprint $table) {
                $table->uuid('id')->primary();
                $table->uuid('employee_profile_id')->index();
                $table->smallInteger('tier_order'); // 1=Kontrak, 2=CGTT/CPTT, 3=GTT/PTT, 4=CGT/CPT, 5=GT/PT
                $table->string('tier_name', 80);
                $table->string('sk_number', 120)->nullable();
                $table->date('sk_date')->nullable();
                $table->string('issuing_institution', 150)->nullable();
                $table->string('approving_official', 150)->nullable();
                $table->boolean('is_active_tier')->default(false);
                $table->text('document_url')->nullable();
                $table->timestamps();

                $table->foreign('employee_profile_id')->references('id')->on('employee_profiles')->onDelete('cascade');
            });
        }

        if (! Schema::hasTable('employee_certifications')) {
            Schema::create('employee_certifications', function (Blueprint $table) {
                $table->uuid('id')->primary();
                $table->uuid('employee_profile_id')->index();
                $table->string('certification_type', 100);
                $table->string('study_field', 150)->nullable();
                $table->string('certificate_number', 100)->nullable();
                $table->string('nrg', 80)->nullable();
                $table->string('participant_number', 80)->nullable();
                $table->string('issuing_institution', 150)->nullable();
                $table->date('valid_from')->nullable();
                $table->date('valid_until')->nullable();
                $table->string('qualification', 150)->nullable();
                $table->text('document_url')->nullable();
                $table->timestamps();

                $table->foreign('employee_profile_id')->references('id')->on('employee_profiles')->onDelete('cascade');
            });
        }

        if (! Schema::hasTable('employee_family_members')) {
            Schema::create('employee_family_members', function (Blueprint $table) {
                $table->uuid('id')->primary();
                $table->uuid('employee_profile_id')->index();
                $table->smallInteger('child_order')->nullable();
                $table->string('full_name', 200);
                $table->string('relationship', 50); // Anak Kandung | Anak Tiri | Anak Angkat | Suami | Istri
                $table->string('education_level', 80)->nullable();
                $table->text('nik_enc')->nullable();
                $table->string('nisn', 30)->nullable();
                $table->string('gender', 10)->nullable();
                $table->string('birth_place', 100)->nullable();
                $table->date('birth_date')->nullable();
                $table->string('occupation', 100)->nullable();
                $table->string('parent_name', 200)->nullable();
                $table->text('document_url')->nullable();
                $table->timestamps();

                $table->foreign('employee_profile_id')->references('id')->on('employee_profiles')->onDelete('cascade');
            });
        }
    }

    public function down(): void
    {
        Schema::dropIfExists('employee_family_members');
        Schema::dropIfExists('employee_certifications');
        Schema::dropIfExists('employee_career_histories');
        Schema::dropIfExists('employee_educations');
        Schema::dropIfExists('employee_profiles');
    }
};
