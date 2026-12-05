<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('sarpras_rooms', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->uuid('school_id')->nullable()->index();
            $table->string('code', 50);
            $table->string('name', 200);
            $table->string('room_type', 30)->default('ruangan'); // gedung | ruangan | kelas | laboratorium
            $table->string('building_name', 150)->nullable();
            $table->smallInteger('capacity')->default(32);
            $table->string('condition', 30)->default('baik'); // baik | rusak_ringan | rusak_berat
            $table->string('pic_name', 150)->nullable();
            $table->uuid('created_by')->nullable();
            $table->timestamps();
            $table->softDeletes();

            $table->foreign('created_by')->references('id')->on('users')->onDelete('set null');
        });

        Schema::create('sarpras_asset_loans', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->uuid('school_id')->nullable()->index();
            $table->string('loan_no', 60)->unique();
            $table->string('asset_name', 200);
            $table->string('borrower_name', 200);
            $table->integer('quantity')->default(1);
            $table->date('loan_date');
            $table->date('return_date')->nullable();
            $table->string('status', 30)->default('dipinjam'); // dipinjam | dikembalikan
            $table->uuid('created_by')->nullable();
            $table->timestamps();
            $table->softDeletes();

            $table->foreign('created_by')->references('id')->on('users')->onDelete('set null');
        });

        Schema::create('sarpras_asset_movements', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->uuid('school_id')->nullable()->index();
            $table->string('asset_code', 80)->nullable();
            $table->string('asset_name', 200);
            $table->string('from_location', 200);
            $table->string('to_location', 200);
            $table->date('moved_date');
            $table->string('pic_name', 150)->nullable();
            $table->uuid('created_by')->nullable();
            $table->timestamps();
            $table->softDeletes();

            $table->foreign('created_by')->references('id')->on('users')->onDelete('set null');
        });

        Schema::create('sarpras_procurements', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->uuid('school_id')->nullable()->index();
            $table->string('request_no', 60)->unique();
            $table->string('item_name', 200);
            $table->string('category', 80)->default('Umum');
            $table->integer('quantity')->default(1);
            $table->decimal('estimated_cost', 14, 2)->default(0);
            $table->string('status', 30)->default('diajukan'); // diajukan | disetujui | dibeli | selesai
            $table->uuid('created_by')->nullable();
            $table->timestamps();
            $table->softDeletes();

            $table->foreign('created_by')->references('id')->on('users')->onDelete('set null');
        });

        Schema::create('sarpras_disposals', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->uuid('school_id')->nullable()->index();
            $table->string('asset_code', 80)->nullable();
            $table->string('asset_name', 200);
            $table->string('action_type', 30)->default('penyusutan'); // penyusutan | penghapusan
            $table->decimal('acquisition_value', 14, 2)->default(0);
            $table->decimal('book_value', 14, 2)->default(0);
            $table->date('effective_date');
            $table->text('reason')->nullable();
            $table->string('status', 30)->default('selesai');
            $table->uuid('created_by')->nullable();
            $table->timestamps();
            $table->softDeletes();

            $table->foreign('created_by')->references('id')->on('users')->onDelete('set null');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('sarpras_disposals');
        Schema::dropIfExists('sarpras_procurements');
        Schema::dropIfExists('sarpras_asset_movements');
        Schema::dropIfExists('sarpras_asset_loans');
        Schema::dropIfExists('sarpras_rooms');
    }
};
