<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('report_export_logs', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->uuid('school_id')->nullable()->index();
            $table->string('report_type', 80); // kesiswaan-akademik | keuangan-kepegawaian | sarpras-statistik | evaluasi-rekap
            $table->string('format', 20)->default('csv'); // csv | excel | pdf
            $table->integer('row_count')->default(0);
            $table->uuid('exported_by')->nullable();
            $table->timestamps();

            $table->foreign('exported_by')->references('id')->on('users')->onDelete('set null');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('report_export_logs');
    }
};
