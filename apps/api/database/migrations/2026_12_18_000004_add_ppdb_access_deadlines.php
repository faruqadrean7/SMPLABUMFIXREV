<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('applicants', function (Blueprint $table): void {
            if (! Schema::hasColumn('applicants', 'whatsapp_sent_at')) {
                $table->timestamp('whatsapp_sent_at')->nullable()->after('account_issued_at');
            }
            if (! Schema::hasColumn('applicants', 'login_expires_at')) {
                $table->timestamp('login_expires_at')->nullable()->after('whatsapp_sent_at');
            }
            if (! Schema::hasColumn('applicants', 'document_deadline_at')) {
                $table->timestamp('document_deadline_at')->nullable()->after('login_expires_at');
            }
            if (! Schema::hasColumn('applicants', 'document_extension_until')) {
                $table->timestamp('document_extension_until')->nullable()->after('document_deadline_at');
            }
            if (! Schema::hasColumn('applicants', 'document_extension_count')) {
                $table->unsignedSmallInteger('document_extension_count')->default(0)->after('document_extension_until');
            }
            if (! Schema::hasIndex('applicants', 'idx_applicants_ppdb_login_expiry')) {
                $table->index(['login_expires_at', 'user_id'], 'idx_applicants_ppdb_login_expiry');
            }
            if (! Schema::hasIndex('applicants', 'idx_applicants_ppdb_document_deadline')) {
                $table->index(['document_deadline_at', 'document_extension_until'], 'idx_applicants_ppdb_document_deadline');
            }
        });
    }

    public function down(): void
    {
        Schema::table('applicants', function (Blueprint $table): void {
            $table->dropIndex('idx_applicants_ppdb_login_expiry');
            $table->dropIndex('idx_applicants_ppdb_document_deadline');
            $table->dropColumn([
                'whatsapp_sent_at',
                'login_expires_at',
                'document_deadline_at',
                'document_extension_until',
                'document_extension_count',
            ]);
        });
    }
};
