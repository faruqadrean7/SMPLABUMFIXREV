<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration {
    public function up(): void
    {
        Schema::table('payments', function (Blueprint $table) {
            $table->uuid('submitted_by')->nullable()->change();
        });
    }

    public function down(): void
    {
        // Do not make existing system-generated rows invalid during rollback.
    }
};
