<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

/**
 * Konversi constraint UNIQUE pada tabel operasional ber-softDeletes() (Desember 2026)
 * menjadi partial unique index `WHERE deleted_at IS NULL` di PostgreSQL agar
 * baris yang di-soft-delete tidak memblokir pembuatan ulang nomor/kode unik.
 */
return new class extends Migration
{
    /**
     * @var list<array{table: string, constraint: string, index: string, columns: string}>
     */
    private const PARTIAL_UNIQUES = [
        ['table' => 'employee_profiles', 'constraint' => 'employee_profiles_teacher_id_unique', 'index' => 'uq_employee_profiles_teacher_id_active', 'columns' => 'teacher_id'],
        ['table' => 'employee_profiles', 'constraint' => 'employee_profiles_staff_id_unique', 'index' => 'uq_employee_profiles_staff_id_active', 'columns' => 'staff_id'],
        ['table' => 'tu_service_requests', 'constraint' => 'tu_service_requests_request_no_unique', 'index' => 'uq_tu_service_requests_request_no_active', 'columns' => 'request_no'],
        ['table' => 'tu_service_requests', 'constraint' => 'tu_service_requests_verify_token_unique', 'index' => 'uq_tu_service_requests_verify_token_active', 'columns' => 'verify_token'],
        ['table' => 'tu_letters', 'constraint' => 'tu_letters_verify_token_unique', 'index' => 'uq_tu_letters_verify_token_active', 'columns' => 'verify_token'],
        ['table' => 'finance_cash_transactions', 'constraint' => 'finance_cash_transactions_transaction_no_unique', 'index' => 'uq_finance_cash_transactions_no_active', 'columns' => 'transaction_no'],
        ['table' => 'attendance_qr_sessions', 'constraint' => 'attendance_qr_sessions_session_code_unique', 'index' => 'uq_attendance_qr_sessions_code_active', 'columns' => 'session_code'],
        ['table' => 'sarpras_asset_loans', 'constraint' => 'sarpras_asset_loans_loan_no_unique', 'index' => 'uq_sarpras_asset_loans_no_active', 'columns' => 'loan_no'],
        ['table' => 'sarpras_procurements', 'constraint' => 'sarpras_procurements_request_no_unique', 'index' => 'uq_sarpras_procurements_no_active', 'columns' => 'request_no'],
        ['table' => 'library_members', 'constraint' => 'library_members_member_no_unique', 'index' => 'uq_library_members_no_active', 'columns' => 'member_no'],
    ];

    public function up(): void
    {
        if (DB::getDriverName() !== 'pgsql') {
            return;
        }

        foreach (self::PARTIAL_UNIQUES as $item) {
            DB::statement("ALTER TABLE {$item['table']} DROP CONSTRAINT IF EXISTS {$item['constraint']}");
            DB::statement("DROP INDEX IF EXISTS {$item['constraint']}");
            DB::statement("CREATE UNIQUE INDEX IF NOT EXISTS {$item['index']} ON {$item['table']} ({$item['columns']}) WHERE deleted_at IS NULL");
        }
    }

    public function down(): void
    {
        if (DB::getDriverName() !== 'pgsql') {
            return;
        }

        foreach (array_reverse(self::PARTIAL_UNIQUES) as $item) {
            DB::statement("DROP INDEX IF EXISTS {$item['index']}");
            DB::statement("CREATE UNIQUE INDEX IF NOT EXISTS {$item['constraint']} ON {$item['table']} ({$item['columns']})");
        }
    }
};
