<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('finance_cash_transactions', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->uuid('school_id')->nullable()->index();
            $table->string('transaction_no', 60)->unique();
            $table->string('transaction_type', 20); // masuk | keluar
            $table->string('category', 100);
            $table->string('description', 255);
            $table->decimal('amount', 14, 2);
            $table->date('transaction_date');
            $table->string('status', 30)->default('tercatat'); // tercatat | terverifikasi | dibatalkan
            $table->uuid('created_by')->nullable();
            $table->timestamps();
            $table->softDeletes();

            $table->foreign('created_by')->references('id')->on('users')->onDelete('set null');
        });

        Schema::create('finance_budgets', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->uuid('school_id')->nullable()->index();
            $table->string('budget_year', 20)->default('2026');
            $table->string('budget_type', 30)->default('anggaran'); // anggaran | rapbs_rkas
            $table->string('code', 50);
            $table->string('program_name', 200);
            $table->string('funding_source', 100)->default('BOS / Komite');
            $table->decimal('planned_amount', 15, 2)->default(0);
            $table->decimal('realized_amount', 15, 2)->default(0);
            $table->string('status', 30)->default('disetujui'); // draft | disetujui | berjalan
            $table->uuid('created_by')->nullable();
            $table->timestamps();
            $table->softDeletes();

            $table->foreign('created_by')->references('id')->on('users')->onDelete('set null');
        });

        Schema::create('finance_honorariums', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->uuid('school_id')->nullable()->index();
            $table->string('recipient_name', 200);
            $table->string('activity_name', 200);
            $table->date('payment_date');
            $table->decimal('amount', 14, 2);
            $table->string('status', 30)->default('diajukan'); // diajukan | dibayar
            $table->text('notes')->nullable();
            $table->uuid('created_by')->nullable();
            $table->timestamps();
            $table->softDeletes();

            $table->foreign('created_by')->references('id')->on('users')->onDelete('set null');
        });

        Schema::create('finance_reconciliations', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->uuid('school_id')->nullable()->index();
            $table->date('reconciliation_date');
            $table->string('bank_reference', 100);
            $table->decimal('bank_amount', 14, 2);
            $table->decimal('system_amount', 14, 2);
            $table->string('status', 30)->default('cocok'); // cocok | selisih
            $table->text('notes')->nullable();
            $table->uuid('created_by')->nullable();
            $table->timestamps();
            $table->softDeletes();

            $table->foreign('created_by')->references('id')->on('users')->onDelete('set null');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('finance_reconciliations');
        Schema::dropIfExists('finance_honorariums');
        Schema::dropIfExists('finance_budgets');
        Schema::dropIfExists('finance_cash_transactions');
    }
};
