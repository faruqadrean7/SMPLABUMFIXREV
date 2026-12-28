<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('helpdesk_tickets', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->uuid('school_id')->nullable()->index();
            $table->string('unit_code', 40)->index(); // tu | sarpras | it | keuangan | humas | kesiswaan
            $table->string('ticket_no', 60);
            $table->string('source_type', 60)->nullable();
            $table->uuid('source_id')->nullable();
            $table->uuid('requester_id')->nullable()->index();
            $table->uuid('assignee_id')->nullable()->index();
            $table->string('subject', 180);
            $table->text('description');
            $table->string('priority', 20)->default('normal'); // rendah | normal | tinggi | darurat
            $table->string('status', 25)->default('open')->index(); // open | assigned | in_progress | returned | resolved | closed
            $table->boolean('is_sensitive')->default(false);
            $table->timestamp('due_at')->nullable();
            $table->timestamp('resolved_at')->nullable();
            $table->text('resolution_note')->nullable();
            $table->timestamps();
            $table->softDeletes();

            $table->foreign('school_id')->references('id')->on('schools')->nullOnDelete();
            $table->foreign('requester_id')->references('id')->on('users')->nullOnDelete();
            $table->foreign('assignee_id')->references('id')->on('users')->nullOnDelete();
            $table->unique(['school_id', 'unit_code', 'ticket_no']);
        });

        Schema::create('helpdesk_ticket_events', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->uuid('ticket_id')->index();
            $table->string('action', 30); // created | assigned | transferred | returned | resolved | closed
            $table->uuid('actor_id')->nullable();
            $table->string('from_unit', 40)->nullable();
            $table->string('to_unit', 40)->nullable();
            $table->text('note')->nullable();
            $table->timestamp('created_at')->useCurrent();

            $table->foreign('ticket_id')->references('id')->on('helpdesk_tickets')->cascadeOnDelete();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('helpdesk_ticket_events');
        Schema::dropIfExists('helpdesk_tickets');
    }
};
