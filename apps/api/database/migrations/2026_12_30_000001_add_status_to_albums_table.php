<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('albums', function (Blueprint $table): void {
            $table->string('status', 30)->default('terbit')->after('title');
            $table->index(['school_id', 'status']);
        });
    }

    public function down(): void
    {
        Schema::table('albums', function (Blueprint $table): void {
            $table->dropIndex(['school_id', 'status']);
            $table->dropColumn('status');
        });
    }
};
