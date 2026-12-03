<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('students', function (Blueprint $table) {
            if (! Schema::hasColumn('students', 'latitude')) {
                $table->string('latitude', 30)->nullable()->after('postal_code');
            }
            if (! Schema::hasColumn('students', 'longitude')) {
                $table->string('longitude', 30)->nullable()->after('latitude');
            }
            if (! Schema::hasColumn('students', 'domicile_same_as_ktp')) {
                $table->boolean('domicile_same_as_ktp')->default(false)->after('longitude');
            }
            if (! Schema::hasColumn('students', 'ktp_address')) {
                $table->text('ktp_address')->nullable()->after('domicile_same_as_ktp');
            }
            if (! Schema::hasColumn('students', 'ktp_rt_rw')) {
                $table->string('ktp_rt_rw', 20)->nullable()->after('ktp_address');
            }
            if (! Schema::hasColumn('students', 'ktp_village')) {
                $table->string('ktp_village', 100)->nullable()->after('ktp_rt_rw');
            }
            if (! Schema::hasColumn('students', 'ktp_district')) {
                $table->string('ktp_district', 100)->nullable()->after('ktp_village');
            }
            if (! Schema::hasColumn('students', 'ktp_city')) {
                $table->string('ktp_city', 100)->nullable()->after('ktp_district');
            }
            if (! Schema::hasColumn('students', 'ktp_province')) {
                $table->string('ktp_province', 100)->nullable()->after('ktp_city');
            }
            if (! Schema::hasColumn('students', 'ktp_postal_code')) {
                $table->string('ktp_postal_code', 15)->nullable()->after('ktp_province');
            }
            if (! Schema::hasColumn('students', 'ktp_latitude')) {
                $table->string('ktp_latitude', 30)->nullable()->after('ktp_postal_code');
            }
            if (! Schema::hasColumn('students', 'ktp_longitude')) {
                $table->string('ktp_longitude', 30)->nullable()->after('ktp_latitude');
            }
        });

        Schema::table('guardians', function (Blueprint $table) {
            if (! Schema::hasColumn('guardians', 'latitude')) {
                $table->string('latitude', 30)->nullable()->after('address');
            }
            if (! Schema::hasColumn('guardians', 'longitude')) {
                $table->string('longitude', 30)->nullable()->after('latitude');
            }
            if (! Schema::hasColumn('guardians', 'domicile_same_as_ktp')) {
                $table->boolean('domicile_same_as_ktp')->default(false)->after('longitude');
            }
            if (! Schema::hasColumn('guardians', 'ktp_address')) {
                $table->text('ktp_address')->nullable()->after('domicile_same_as_ktp');
            }
            if (! Schema::hasColumn('guardians', 'ktp_latitude')) {
                $table->string('ktp_latitude', 30)->nullable()->after('ktp_address');
            }
            if (! Schema::hasColumn('guardians', 'ktp_longitude')) {
                $table->string('ktp_longitude', 30)->nullable()->after('ktp_latitude');
            }
        });
    }

    public function down(): void
    {
        Schema::table('students', function (Blueprint $table) {
            $cols = array_filter([
                'latitude', 'longitude', 'domicile_same_as_ktp',
                'ktp_address', 'ktp_rt_rw', 'ktp_village', 'ktp_district',
                'ktp_city', 'ktp_province', 'ktp_postal_code',
                'ktp_latitude', 'ktp_longitude',
            ], fn (string $c) => Schema::hasColumn('students', $c));
            if ($cols !== []) {
                $table->dropColumn($cols);
            }
        });

        Schema::table('guardians', function (Blueprint $table) {
            $cols = array_filter([
                'latitude', 'longitude', 'domicile_same_as_ktp',
                'ktp_address', 'ktp_latitude', 'ktp_longitude',
            ], fn (string $c) => Schema::hasColumn('guardians', $c));
            if ($cols !== []) {
                $table->dropColumn($cols);
            }
        });
    }
};
