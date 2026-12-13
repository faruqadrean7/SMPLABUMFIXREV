<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('tu_letters', function (Blueprint $table) {
            $table->string('agenda_no', 60)->nullable()->index()->after('letter_number');
            $table->date('due_date')->nullable()->after('disposition_at');
            $table->integer('attachments_count')->default(0)->after('summary');
            $table->string('verify_token', 80)->nullable()->unique()->after('file_id');
        });

        Schema::table('tu_service_requests', function (Blueprint $table) {
            $table->uuid('requested_by')->nullable()->index()->after('school_id');
            $table->string('verify_token', 80)->nullable()->unique()->after('issued_letter_number');

            $table->foreign('requested_by')->references('id')->on('users')->onDelete('set null');
        });
    }

    public function down(): void
    {
        Schema::table('tu_service_requests', function (Blueprint $table) {
            $table->dropForeign(['requested_by']);
            $table->dropUnique(['verify_token']);
            $table->dropColumn(['requested_by', 'verify_token']);
        });

        Schema::table('tu_letters', function (Blueprint $table) {
            $table->dropUnique(['verify_token']);
            $table->dropIndex(['agenda_no']);
            $table->dropColumn(['agenda_no', 'due_date', 'attachments_count', 'verify_token']);
        });
    }
};
