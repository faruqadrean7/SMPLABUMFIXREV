<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('document_templates', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->uuid('school_id')->nullable()->index();
            $table->string('domain', 20)->index(); // rapor | surat_tu
            $table->string('doc_type', 50)->index(); // rapor_semester | laporan_bulanan | surat_keterangan_aktif | bukti_legalisir | skl | disposisi
            $table->string('code', 80);
            $table->string('name', 150);
            $table->text('description')->nullable();
            $table->boolean('is_system')->default(false);
            $table->uuid('created_by')->nullable();
            $table->timestamps();
            $table->softDeletes();

            $table->foreign('school_id')->references('id')->on('schools')->nullOnDelete();
            $table->unique(['school_id', 'doc_type', 'code']);
        });

        Schema::create('document_template_versions', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->uuid('template_id')->index();
            $table->integer('version_number');
            $table->string('status', 25)->default('draft')->index(); // draft | pending_review | active | rejected | archived
            $table->string('paper_size', 20)->default('a4');
            $table->string('orientation', 20)->default('portrait');
            $table->json('layout_json');
            $table->text('body_template')->nullable();
            $table->date('effective_from')->nullable();
            $table->date('effective_until')->nullable();
            $table->text('review_note')->nullable();
            $table->uuid('created_by')->nullable();
            $table->uuid('reviewed_by')->nullable();
            $table->uuid('activated_by')->nullable();
            $table->timestamp('submitted_at')->nullable();
            $table->timestamp('reviewed_at')->nullable();
            $table->timestamp('activated_at')->nullable();
            $table->timestamps();

            $table->foreign('template_id')->references('id')->on('document_templates')->cascadeOnDelete();
            $table->unique(['template_id', 'version_number']);
        });

        Schema::create('document_template_approvals', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->uuid('template_version_id')->index();
            $table->string('action', 30); // created | cloned | submitted | approved | rejected | activated | archived
            $table->uuid('actor_id')->nullable();
            $table->text('note')->nullable();
            $table->timestamp('created_at')->useCurrent();

            $table->foreign('template_version_id')->references('id')->on('document_template_versions')->cascadeOnDelete();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('document_template_approvals');
        Schema::dropIfExists('document_template_versions');
        Schema::dropIfExists('document_templates');
    }
};
