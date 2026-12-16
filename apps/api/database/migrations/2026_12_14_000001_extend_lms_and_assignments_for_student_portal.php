<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('learning_materials', function (Blueprint $table) {
            if (! Schema::hasColumn('learning_materials', 'chapter_title')) {
                $table->string('chapter_title', 200)->nullable()->after('title');
            }
            if (! Schema::hasColumn('learning_materials', 'material_type')) {
                $table->string('material_type', 30)->default('PDF')->after('description');
            }
            if (! Schema::hasColumn('learning_materials', 'content_meta')) {
                $table->jsonb('content_meta')->nullable()->after('material_type');
            }
            if (! Schema::hasColumn('learning_materials', 'publish_at')) {
                $table->timestamp('publish_at')->nullable()->after('content_meta');
            }
            if (! Schema::hasColumn('learning_materials', 'downloadable')) {
                $table->boolean('downloadable')->default(true)->after('publish_at');
            }
            if (! Schema::hasColumn('learning_materials', 'sort_order')) {
                $table->integer('sort_order')->default(0)->after('downloadable');
            }
        });

        Schema::create('learning_material_progress', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->uuid('material_id');
            $table->uuid('student_id');
            $table->timestamp('completed_at')->nullable();
            $table->timestamps();

            $table->foreign('material_id')->references('id')->on('learning_materials')->onDelete('cascade');
            $table->foreign('student_id')->references('id')->on('students')->onDelete('cascade');
            $table->unique(['material_id', 'student_id']);
        });

        Schema::table('assignments', function (Blueprint $table) {
            if (! Schema::hasColumn('assignments', 'learning_goal')) {
                $table->text('learning_goal')->nullable()->after('description');
            }
            if (! Schema::hasColumn('assignments', 'rubric')) {
                $table->jsonb('rubric')->nullable()->after('learning_goal');
            }
            if (! Schema::hasColumn('assignments', 'allowed_methods')) {
                $table->jsonb('allowed_methods')->nullable()->after('rubric');
            }
            if (! Schema::hasColumn('assignments', 'allow_resubmit')) {
                $table->boolean('allow_resubmit')->default(true)->after('allowed_methods');
            }
        });

        Schema::table('assignment_submissions', function (Blueprint $table) {
            if (! Schema::hasColumn('assignment_submissions', 'version')) {
                $table->integer('version')->default(1)->after('student_id');
            }
            if (! Schema::hasColumn('assignment_submissions', 'is_draft')) {
                $table->boolean('is_draft')->default(false)->after('version');
            }
            if (! Schema::hasColumn('assignment_submissions', 'submission_method')) {
                $table->string('submission_method', 30)->default('file')->after('is_draft');
            }
            if (! Schema::hasColumn('assignment_submissions', 'text_answer')) {
                $table->text('text_answer')->nullable()->after('notes');
            }
            if (! Schema::hasColumn('assignment_submissions', 'draft_payload')) {
                $table->jsonb('draft_payload')->nullable()->after('text_answer');
            }
            if (! Schema::hasColumn('assignment_submissions', 'receipt_code')) {
                $table->string('receipt_code', 64)->nullable()->after('draft_payload');
            }
        });

        Schema::create('assignment_submission_versions', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->uuid('submission_id')->index();
            $table->uuid('assignment_id')->index();
            $table->uuid('student_id')->index();
            $table->integer('version')->default(1);
            $table->string('receipt_code', 64);
            $table->string('method', 30)->default('file');
            $table->text('summary')->nullable();
            $table->uuid('file_id')->nullable();
            $table->text('text_answer')->nullable();
            $table->string('drive_link', 1000)->nullable();
            $table->jsonb('payload')->nullable();
            $table->timestamp('submitted_at')->useCurrent();
            $table->timestamps();

            $table->foreign('submission_id')->references('id')->on('assignment_submissions')->onDelete('cascade');
            $table->foreign('assignment_id')->references('id')->on('assignments')->onDelete('cascade');
            $table->foreign('student_id')->references('id')->on('students')->onDelete('cascade');
            $table->foreign('file_id')->references('id')->on('files')->onDelete('set null');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('assignment_submission_versions');
        Schema::dropIfExists('learning_material_progress');

        Schema::table('assignment_submissions', function (Blueprint $table) {
            $table->dropColumn(['version', 'is_draft', 'submission_method', 'text_answer', 'draft_payload', 'receipt_code']);
        });

        Schema::table('assignments', function (Blueprint $table) {
            $table->dropColumn(['learning_goal', 'rubric', 'allowed_methods', 'allow_resubmit']);
        });

        Schema::table('learning_materials', function (Blueprint $table) {
            $table->dropColumn(['chapter_title', 'material_type', 'content_meta', 'publish_at', 'downloadable', 'sort_order']);
        });
    }
};
