<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('humas_social_posts', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->uuid('school_id')->nullable()->index();
            $table->string('platform', 40)->default('instagram'); // instagram | youtube | tiktok | facebook | website
            $table->string('title', 200);
            $table->text('caption')->nullable();
            $table->string('post_url', 500)->nullable();
            $table->date('scheduled_date');
            $table->string('status', 30)->default('terjadwal'); // draf | terjadwal | dipublikasikan
            $table->uuid('created_by')->nullable();
            $table->timestamps();
            $table->softDeletes();

            $table->foreign('created_by')->references('id')->on('users')->onDelete('set null');
        });

        Schema::create('humas_activity_docs', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->uuid('school_id')->nullable()->index();
            $table->string('activity_name', 200);
            $table->string('category', 80)->default('kegiatan_sekolah');
            $table->date('activity_date');
            $table->string('location', 180)->nullable();
            $table->text('summary')->nullable();
            $table->string('media_url', 500)->nullable();
            $table->string('status', 30)->default('dipublikasikan'); // arsip | dipublikasikan
            $table->uuid('created_by')->nullable();
            $table->timestamps();
            $table->softDeletes();

            $table->foreign('created_by')->references('id')->on('users')->onDelete('set null');
        });

        Schema::create('humas_parent_broadcasts', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->uuid('school_id')->nullable()->index();
            $table->string('title', 200);
            $table->string('channel', 40)->default('portal_wali'); // portal_wali | whatsapp | surat_edaran
            $table->string('target_audience', 100)->default('Semua Orang Tua');
            $table->text('message_body');
            $table->date('sent_date');
            $table->string('status', 30)->default('terkirim'); // draf | terkirim
            $table->uuid('created_by')->nullable();
            $table->timestamps();
            $table->softDeletes();

            $table->foreign('created_by')->references('id')->on('users')->onDelete('set null');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('humas_parent_broadcasts');
        Schema::dropIfExists('humas_activity_docs');
        Schema::dropIfExists('humas_social_posts');
    }
};
