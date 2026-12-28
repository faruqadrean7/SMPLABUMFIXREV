<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('tu_service_requests', function (Blueprint $table) {
            $table->json('issued_snapshot')->nullable()->after('verify_token');
        });
    }

    public function down(): void
    {
        Schema::table('tu_service_requests', function (Blueprint $table) {
            $table->dropColumn('issued_snapshot');
        });
    }
};
