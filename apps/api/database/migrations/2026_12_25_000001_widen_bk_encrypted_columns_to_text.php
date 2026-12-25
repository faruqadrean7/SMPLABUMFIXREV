<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Perlebar kolom BK yang memakai SafeEncryptedCast dari varchar(200/255) ke text
 * agar ciphertext Laravel AES-256-CBC tidak terpotong di PostgreSQL.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('bk_sessions', function (Blueprint $table): void {
            $table->text('topic')->change();
        });

        Schema::table('bk_follow_ups', function (Blueprint $table): void {
            $table->text('evaluation_topic')->change();
            $table->text('recommendation')->nullable()->change();
        });
    }

    public function down(): void
    {
        Schema::table('bk_sessions', function (Blueprint $table): void {
            $table->string('topic', 200)->change();
        });

        Schema::table('bk_follow_ups', function (Blueprint $table): void {
            $table->string('evaluation_topic', 200)->change();
            $table->string('recommendation', 255)->nullable()->change();
        });
    }
};
