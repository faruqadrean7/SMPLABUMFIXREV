<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('tu_numbering_configs', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->uuid('school_id')->nullable()->unique();
            $table->string('pattern', 150)->default('{seq}/{code}/SMP-LAB/{roman_month}/{year}');
            $table->string('institution_code', 50)->default('SMP-LAB');
            $table->integer('seq_padding')->default(3);
            $table->boolean('reset_yearly')->default(true);
            $table->timestamps();
        });

        Schema::create('tu_letters', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->uuid('school_id')->nullable()->index();
            $table->string('direction', 20); // masuk | keluar
            $table->string('letter_number', 120);
            $table->string('classification_code', 30)->default('TU'); // TU | SK | UND | KET | SP
            $table->string('subject', 255);
            $table->string('sender_or_recipient', 255);
            $table->date('letter_date');
            $table->string('priority', 20)->default('biasa'); // biasa | penting | segera | rahasia
            $table->string('status', 30)->default('terdaftar'); // draft | terdaftar | disposisi | selesai | arsip
            $table->string('disposition_to', 255)->nullable();
            $table->text('disposition_note')->nullable();
            $table->timestamp('disposition_at')->nullable();
            $table->uuid('disposition_by')->nullable();
            $table->uuid('file_id')->nullable();
            $table->text('summary')->nullable();
            $table->uuid('created_by')->nullable();
            $table->uuid('updated_by')->nullable();
            $table->timestamps();
            $table->softDeletes();

            $table->index(['school_id', 'direction', 'letter_date']);
            $table->index(['school_id', 'status']);
            $table->foreign('file_id')->references('id')->on('files')->onDelete('set null');
            $table->foreign('disposition_by')->references('id')->on('users')->onDelete('set null');
            $table->foreign('created_by')->references('id')->on('users')->onDelete('set null');
            $table->foreign('updated_by')->references('id')->on('users')->onDelete('set null');
        });

        Schema::create('tu_documents', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->uuid('school_id')->nullable()->index();
            $table->string('code', 60);
            $table->string('title', 255);
            $table->string('category', 40); // arsip_digital | dokumen_sekolah | template | inventaris
            $table->string('rack_location', 150)->nullable();
            $table->integer('document_year')->nullable();
            $table->date('valid_until')->nullable();
            $table->string('status', 30)->default('aktif'); // aktif | kadaluarsa | arsip
            $table->text('description')->nullable();
            $table->uuid('file_id')->nullable();
            $table->uuid('created_by')->nullable();
            $table->timestamps();
            $table->softDeletes();

            $table->index(['school_id', 'category']);
            $table->foreign('file_id')->references('id')->on('files')->onDelete('set null');
            $table->foreign('created_by')->references('id')->on('users')->onDelete('set null');
        });

        Schema::create('tu_service_requests', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->uuid('school_id')->nullable()->index();
            $table->string('request_no', 60)->unique();
            $table->string('service_type', 40); // surat_keterangan | legalisir | pengajuan_lain
            $table->string('applicant_name', 200);
            $table->string('applicant_role', 30)->default('siswa'); // siswa | guru | pegawai | alumni | umum
            $table->string('applicant_identifier', 100)->nullable();
            $table->string('purpose', 255);
            $table->integer('copies_count')->default(1);
            $table->string('issued_letter_number', 120)->nullable();
            $table->string('status', 30)->default('diajukan'); // diajukan | diproses | selesai | ditolak
            $table->text('notes')->nullable();
            $table->uuid('file_id')->nullable();
            $table->uuid('processed_by')->nullable();
            $table->timestamp('processed_at')->nullable();
            $table->timestamps();
            $table->softDeletes();

            $table->index(['school_id', 'service_type', 'status']);
            $table->foreign('file_id')->references('id')->on('files')->onDelete('set null');
            $table->foreign('processed_by')->references('id')->on('users')->onDelete('set null');
        });

        Schema::create('tu_agendas', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->uuid('school_id')->nullable()->index();
            $table->string('title', 255);
            $table->string('category', 40)->default('rapat'); // rapat | upacara | kegiatan_siswa | kunjungan | lainnya
            $table->date('event_date');
            $table->string('start_time', 10)->nullable();
            $table->string('end_time', 10)->nullable();
            $table->string('location', 200)->nullable();
            $table->string('pic_name', 150)->nullable();
            $table->string('status', 30)->default('terjadwal'); // terjadwal | berlangsung | selesai | dibatalkan
            $table->text('description')->nullable();
            $table->uuid('created_by')->nullable();
            $table->timestamps();
            $table->softDeletes();

            $table->index(['school_id', 'event_date']);
            $table->foreign('created_by')->references('id')->on('users')->onDelete('set null');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('tu_agendas');
        Schema::dropIfExists('tu_service_requests');
        Schema::dropIfExists('tu_documents');
        Schema::dropIfExists('tu_letters');
        Schema::dropIfExists('tu_numbering_configs');
    }
};
