<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('students', function (Blueprint $table) {
            $add = function (string $col, callable $def) use ($table) {
                if (! Schema::hasColumn('students', $col)) {
                    $def($table);
                }
            };

            // Bagian A: Identitas & Keluarga Tambahan
            $add('nickname', fn (Blueprint $t) => $t->string('nickname', 100)->nullable()->after('full_name'));
            $add('akta_reg_no', fn (Blueprint $t) => $t->string('akta_reg_no', 100)->nullable()->after('kk_number_enc'));
            $add('special_needs', fn (Blueprint $t) => $t->string('special_needs', 150)->nullable()->after('religion'));
            $add('siblings_step_count', fn (Blueprint $t) => $t->smallInteger('siblings_step_count')->nullable()->after('siblings_count'));
            $add('siblings_foster_count', fn (Blueprint $t) => $t->smallInteger('siblings_foster_count')->nullable()->after('siblings_step_count'));
            $add('blood_type', fn (Blueprint $t) => $t->string('blood_type', 5)->nullable()->after('siblings_foster_count'));
            $add('orphan_status', fn (Blueprint $t) => $t->string('orphan_status', 50)->nullable()->after('blood_type'));
            $add('home_language', fn (Blueprint $t) => $t->string('home_language', 100)->nullable()->after('orphan_status'));

            // Bagian B: Tempat Tinggal & Mobilitas
            $add('dusun', fn (Blueprint $t) => $t->string('dusun', 100)->nullable()->after('rt_rw'));
            $add('ktp_dusun', fn (Blueprint $t) => $t->string('ktp_dusun', 100)->nullable()->after('ktp_rt_rw'));
            $add('distance_km', fn (Blueprint $t) => $t->decimal('distance_km', 6, 2)->nullable()->after('living_with'));
            $add('travel_time_minutes', fn (Blueprint $t) => $t->smallInteger('travel_time_minutes')->nullable()->after('distance_km'));
            $add('transportation_mode', fn (Blueprint $t) => $t->string('transportation_mode', 80)->nullable()->after('travel_time_minutes'));

            // Bagian C: Kesehatan
            $add('medical_history', fn (Blueprint $t) => $t->text('medical_history')->nullable()->after('transportation_mode'));
            $add('physical_disability', fn (Blueprint $t) => $t->text('physical_disability')->nullable()->after('medical_history'));
            $add('height_cm', fn (Blueprint $t) => $t->smallInteger('height_cm')->nullable()->after('physical_disability'));
            $add('weight_kg', fn (Blueprint $t) => $t->smallInteger('weight_kg')->nullable()->after('height_cm'));
            $add('head_circumference_cm', fn (Blueprint $t) => $t->smallInteger('head_circumference_cm')->nullable()->after('weight_kg'));

            // Bagian D: Pendidikan Sebelumnya & Pindahan
            $add('paud_formal', fn (Blueprint $t) => $t->boolean('paud_formal')->nullable()->after('head_circumference_cm'));
            $add('paud_nonformal', fn (Blueprint $t) => $t->boolean('paud_nonformal')->nullable()->after('paud_formal'));
            $add('sd_district', fn (Blueprint $t) => $t->string('sd_district', 100)->nullable()->after('origin_school_address'));
            $add('sd_city', fn (Blueprint $t) => $t->string('sd_city', 100)->nullable()->after('sd_district'));
            $add('sd_province', fn (Blueprint $t) => $t->string('sd_province', 100)->nullable()->after('sd_city'));
            $add('sd_study_duration_years', fn (Blueprint $t) => $t->smallInteger('sd_study_duration_years')->nullable()->after('sd_province'));
            $add('transfer_from_school', fn (Blueprint $t) => $t->string('transfer_from_school', 200)->nullable()->after('sd_study_duration_years'));
            $add('transfer_from_npsn', fn (Blueprint $t) => $t->string('transfer_from_npsn', 30)->nullable()->after('transfer_from_school'));
            $add('transfer_from_district', fn (Blueprint $t) => $t->string('transfer_from_district', 100)->nullable()->after('transfer_from_npsn'));
            $add('transfer_from_city', fn (Blueprint $t) => $t->string('transfer_from_city', 100)->nullable()->after('transfer_from_district'));
            $add('transfer_from_province', fn (Blueprint $t) => $t->string('transfer_from_province', 100)->nullable()->after('transfer_from_city'));
            $add('transfer_reason', fn (Blueprint $t) => $t->text('transfer_reason')->nullable()->after('transfer_from_province'));
            $add('admission_type', fn (Blueprint $t) => $t->string('admission_type', 30)->nullable()->after('transfer_reason'));
            $add('admission_grade_level', fn (Blueprint $t) => $t->string('admission_grade_level', 20)->nullable()->after('admission_type'));

            // Bagian H & J: Kegemaran & Catatan
            $add('hobby', fn (Blueprint $t) => $t->string('hobby', 150)->nullable()->after('admission_grade_level'));
            $add('aspiration', fn (Blueprint $t) => $t->string('aspiration', 150)->nullable()->after('hobby'));
            $add('arts_interest', fn (Blueprint $t) => $t->string('arts_interest', 150)->nullable()->after('aspiration'));
            $add('sports_interest', fn (Blueprint $t) => $t->string('sports_interest', 150)->nullable()->after('arts_interest'));
            $add('organization_interest', fn (Blueprint $t) => $t->string('organization_interest', 150)->nullable()->after('sports_interest'));
            $add('important_notes', fn (Blueprint $t) => $t->text('important_notes')->nullable()->after('organization_interest'));

            // Bagian I: Mutasi & Kelulusan
            $add('ijazah_date', fn (Blueprint $t) => $t->date('ijazah_date')->nullable()->after('ijazah_number'));
            $add('graduation_destination', fn (Blueprint $t) => $t->string('graduation_destination', 200)->nullable()->after('graduated_at'));
            $add('mutation_destination', fn (Blueprint $t) => $t->string('mutation_destination', 200)->nullable()->after('graduation_destination'));
            $add('mutation_letter_no', fn (Blueprint $t) => $t->string('mutation_letter_no', 100)->nullable()->after('mutation_destination'));
            $add('mutation_reason', fn (Blueprint $t) => $t->text('mutation_reason')->nullable()->after('mutation_letter_no'));
        });

        Schema::table('guardians', function (Blueprint $table) {
            $add = function (string $col, callable $def) use ($table) {
                if (! Schema::hasColumn('guardians', $col)) {
                    $def($table);
                }
            };

            $add('religion', fn (Blueprint $t) => $t->string('religion', 50)->nullable()->after('birth_date'));
            $add('nationality', fn (Blueprint $t) => $t->string('nationality', 50)->nullable()->default('WNI')->after('religion'));
            $add('special_needs', fn (Blueprint $t) => $t->string('special_needs', 150)->nullable()->after('income_range'));
            $add('rt_rw', fn (Blueprint $t) => $t->string('rt_rw', 20)->nullable()->after('address'));
            $add('dusun', fn (Blueprint $t) => $t->string('dusun', 100)->nullable()->after('rt_rw'));
            $add('village', fn (Blueprint $t) => $t->string('village', 100)->nullable()->after('dusun'));
            $add('district', fn (Blueprint $t) => $t->string('district', 100)->nullable()->after('village'));
            $add('city', fn (Blueprint $t) => $t->string('city', 100)->nullable()->after('district'));
            $add('province', fn (Blueprint $t) => $t->string('province', 100)->nullable()->after('city'));
            $add('postal_code', fn (Blueprint $t) => $t->string('postal_code', 15)->nullable()->after('province'));
        });

        Schema::table('student_status_history', function (Blueprint $table) {
            if (! Schema::hasColumn('student_status_history', 'destination_school')) {
                $table->string('destination_school', 200)->nullable()->after('reason');
            }
            if (! Schema::hasColumn('student_status_history', 'letter_number')) {
                $table->string('letter_number', 100)->nullable()->after('destination_school');
            }
        });
    }

    public function down(): void
    {
        Schema::table('student_status_history', function (Blueprint $table) {
            $cols = array_filter(['destination_school', 'letter_number'], fn ($c) => Schema::hasColumn('student_status_history', $c));
            if ($cols !== []) {
                $table->dropColumn($cols);
            }
        });

        Schema::table('guardians', function (Blueprint $table) {
            $cols = array_filter([
                'religion', 'nationality', 'special_needs', 'rt_rw', 'dusun',
                'village', 'district', 'city', 'province', 'postal_code',
            ], fn ($c) => Schema::hasColumn('guardians', $c));
            if ($cols !== []) {
                $table->dropColumn($cols);
            }
        });

        Schema::table('students', function (Blueprint $table) {
            $cols = array_filter([
                'nickname', 'akta_reg_no', 'special_needs', 'siblings_step_count',
                'siblings_foster_count', 'blood_type', 'orphan_status', 'home_language',
                'dusun', 'ktp_dusun', 'distance_km', 'travel_time_minutes', 'transportation_mode',
                'medical_history', 'physical_disability', 'height_cm', 'weight_kg', 'head_circumference_cm',
                'paud_formal', 'paud_nonformal', 'sd_district', 'sd_city', 'sd_province',
                'sd_study_duration_years', 'transfer_from_school', 'transfer_from_npsn',
                'transfer_from_district', 'transfer_from_city', 'transfer_from_province',
                'transfer_reason', 'admission_type', 'admission_grade_level',
                'hobby', 'aspiration', 'arts_interest', 'sports_interest',
                'organization_interest', 'important_notes', 'ijazah_date',
                'graduation_destination', 'mutation_destination', 'mutation_letter_no', 'mutation_reason',
            ], fn ($c) => Schema::hasColumn('students', $c));
            if ($cols !== []) {
                $table->dropColumn($cols);
            }
        });
    }
};
