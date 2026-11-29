<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('guests', function (Blueprint $table) {
            if (! Schema::hasColumn('guests', 'signature_token_hash')) {
                $table->string('signature_token_hash', 64)->nullable()->after('signature_hash');
            }
            if (! Schema::hasColumn('guests', 'signature_token_expires_at')) {
                $table->timestamp('signature_token_expires_at')->nullable()->after('signature_token_hash');
            }
        });
    }

    public function down(): void
    {
        Schema::table('guests', function (Blueprint $table) {
            if (Schema::hasColumn('guests', 'signature_token_expires_at')) {
                $table->dropColumn('signature_token_expires_at');
            }
            if (Schema::hasColumn('guests', 'signature_token_hash')) {
                $table->dropColumn('signature_token_hash');
            }
        });
    }
};
