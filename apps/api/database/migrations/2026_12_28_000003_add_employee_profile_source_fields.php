<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('employee_profiles', function (Blueprint $table): void {
            if (! Schema::hasColumn('employee_profiles', 'bank_account_holder')) {
                $table->string('bank_account_holder', 200)->nullable()->after('bank_name');
            }
            if (! Schema::hasColumn('employee_profiles', 'work_location')) {
                $table->string('work_location', 150)->nullable()->after('bank_account_no_enc');
            }
        });
    }

    public function down(): void
    {
        Schema::table('employee_profiles', function (Blueprint $table): void {
            if (Schema::hasColumn('employee_profiles', 'work_location')) {
                $table->dropColumn('work_location');
            }
            if (Schema::hasColumn('employee_profiles', 'bank_account_holder')) {
                $table->dropColumn('bank_account_holder');
            }
        });
    }
};
