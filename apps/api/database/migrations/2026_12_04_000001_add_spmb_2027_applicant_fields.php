<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('applicants', function (Blueprint $table) {
            if (! Schema::hasColumn('applicants', 'nisn')) {
                $table->string('nisn', 30)->nullable()->index()->after('nis');
            }
            if (! Schema::hasColumn('applicants', 'gender')) {
                $table->string('gender', 10)->nullable()->after('full_name');
            }
            if (! Schema::hasColumn('applicants', 'mother_name')) {
                $table->string('mother_name', 200)->nullable()->after('whatsapp_number');
            }
        });
    }

    public function down(): void
    {
        Schema::table('applicants', function (Blueprint $table) {
            $cols = array_filter([
                'nisn',
                'gender',
                'mother_name',
            ], fn (string $c) => Schema::hasColumn('applicants', $c));

            if ($cols !== []) {
                $table->dropColumn($cols);
            }
        });
    }
};
