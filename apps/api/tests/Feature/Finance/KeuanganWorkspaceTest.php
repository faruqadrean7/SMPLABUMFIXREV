<?php

namespace Tests\Feature\Finance;

use App\Models\EmployeeProfile;
use App\Models\FinanceCashTransaction;
use App\Models\HrmPayroll;
use App\Models\Permission;
use App\Models\Role;
use App\Models\School;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Tests\TestCase;

class KeuanganWorkspaceTest extends TestCase
{
    use RefreshDatabase;

    private function createBendahara(School $school): User
    {
        $role = Role::ensureSystemRole('bendahara', 'Bendahara');
        foreach (['finance.fee.manage', 'finance.invoice.manage', 'finance.payment.verify', 'finance.report.view'] as $code) {
            $perm = Permission::firstOrCreate(['code' => $code], ['description' => $code]);
            $role->permissions()->syncWithoutDetaching([$perm->id]);
        }

        $user = User::create([
            'school_id' => $school->id,
            'username' => 'bendahara_test',
            'email' => 'bendahara_test@smplab.sch.id',
            'password_hash' => Hash::make('Password123!'),
            'status' => 'active',
            'must_change_password' => false,
        ]);
        $user->roles()->attach($role->id);

        return $user;
    }

    public function test_keuangan_requires_auth_and_permission(): void
    {
        $this->getJson('/api/v1/keuangan/cash-transactions')->assertStatus(401);

        $school = School::create(['name' => 'SMP LAB Malang', 'npsn' => '20533001']);
        $role = Role::ensureSystemRole('guest', 'Tamu');
        $guest = User::create([
            'school_id' => $school->id,
            'username' => 'guest_fin_403',
            'email' => 'guest_fin_403@smplab.sch.id',
            'password_hash' => Hash::make('Password123!'),
            'status' => 'active',
            'must_change_password' => false,
        ]);
        $guest->roles()->attach($role->id);

        $this->actingAs($guest)->getJson('/api/v1/keuangan/cash-transactions')->assertStatus(403);
    }

    public function test_keuangan_cash_budget_honorarium_and_reconciliation_crud(): void
    {
        $school = School::create(['name' => 'SMP LAB Malang', 'npsn' => '20533001']);
        $bendahara = $this->createBendahara($school);

        // Cash in
        $cashRes = $this->actingAs($bendahara)->postJson('/api/v1/keuangan/cash-transactions', [
            'transaction_type' => 'masuk',
            'category' => 'Dana BOS',
            'description' => 'Pencairan Dana BOS Tahap 1',
            'amount' => 50000000,
            'transaction_date' => '2026-12-05',
        ])->assertStatus(201);
        $this->assertStringStartsWith('KAS-IN-', $cashRes->json('data.transaction_no'));

        // RAPBS / RKAS
        $this->actingAs($bendahara)->postJson('/api/v1/keuangan/budgets', [
            'budget_year' => '2026',
            'budget_type' => 'rapbs_rkas',
            'code' => 'RKAS-01',
            'program_name' => 'Pengembangan Perpustakaan',
            'planned_amount' => 15000000,
        ])->assertStatus(201);

        // Honorarium
        $this->actingAs($bendahara)->postJson('/api/v1/keuangan/honorariums', [
            'recipient_name' => 'Ahmad Fauzi, S.Pd.',
            'activity_name' => 'Pembina Ekskul Robotik',
            'payment_date' => '2026-12-05',
            'amount' => 500000,
        ])->assertStatus(201);

        // Reconciliation (auto status cocok / selisih)
        $this->actingAs($bendahara)->postJson('/api/v1/keuangan/reconciliations', [
            'reconciliation_date' => '2026-12-05',
            'bank_reference' => 'VA-BRI-20261205',
            'bank_amount' => 1250000,
            'system_amount' => 1250000,
        ])->assertStatus(201)
            ->assertJsonPath('data.status', 'cocok');
    }

    public function test_keuangan_cross_school_idor_403(): void
    {
        $schoolA = School::create(['name' => 'SMP LAB A', 'npsn' => '20533011']);
        $schoolB = School::create(['name' => 'SMP LAB B', 'npsn' => '20533012']);
        $bendaharaA = $this->createBendahara($schoolA);

        $cashB = FinanceCashTransaction::create([
            'school_id' => $schoolB->id,
            'transaction_no' => 'KAS-IN-2026-EXT01',
            'transaction_type' => 'masuk',
            'category' => 'BOS',
            'description' => 'Kas Sekolah B',
            'amount' => 1000000,
            'transaction_date' => '2026-12-10',
            'status' => 'tercatat',
        ]);

        $this->actingAs($bendaharaA)
            ->patchJson("/api/v1/keuangan/cash-transactions/{$cashB->id}", ['status' => 'dibatalkan'])
            ->assertStatus(403);

        $this->actingAs($bendaharaA)
            ->deleteJson("/api/v1/keuangan/cash-transactions/{$cashB->id}")
            ->assertStatus(403);
    }

    public function test_keuangan_summary_budget_realization_honorarium_cash_out_and_payroll_payout(): void
    {
        $school = School::create(['name' => 'SMP LAB Malang', 'npsn' => '20533001']);
        $bendahara = $this->createBendahara($school);

        $this->actingAs($bendahara)->postJson('/api/v1/keuangan/cash-transactions', [
            'transaction_type' => 'masuk',
            'category' => 'Dana BOS',
            'description' => 'BOS Tahap 2',
            'amount' => 50000000,
            'transaction_date' => '2026-12-01',
        ])->assertStatus(201);

        $cashOut = $this->actingAs($bendahara)->postJson('/api/v1/keuangan/cash-transactions', [
            'transaction_type' => 'keluar',
            'category' => 'ATK',
            'description' => 'Pengadaan Kertas Ujian',
            'amount' => 10000000,
            'transaction_date' => '2026-12-02',
        ])->assertStatus(201);
        $this->actingAs($bendahara)->patchJson('/api/v1/keuangan/cash-transactions/'.$cashOut->json('data.id'), [
            'status' => 'terverifikasi',
        ])->assertStatus(200)->assertJsonPath('data.status', 'terverifikasi');

        // Budget update & remaining_amount
        $budgetRes = $this->actingAs($bendahara)->postJson('/api/v1/keuangan/budgets', [
            'budget_year' => '2026',
            'budget_type' => 'anggaran',
            'code' => 'POS-01',
            'program_name' => 'Operasional Lab IPA',
            'planned_amount' => 15000000,
        ])->assertStatus(201);
        $budgetId = $budgetRes->json('data.id');

        $this->actingAs($bendahara)->patchJson("/api/v1/keuangan/budgets/{$budgetId}", [
            'realized_amount' => 5000000,
            'status' => 'berjalan',
        ])->assertStatus(200)->assertJsonPath('data.remaining_amount', 10000000);

        // Honorarium dibayar with record_cash_out auto-creates Kas Keluar
        $honRes = $this->actingAs($bendahara)->postJson('/api/v1/keuangan/honorariums', [
            'recipient_name' => 'Drs. Budi Santoso',
            'activity_name' => 'Pengawas PAS',
            'payment_date' => '2026-12-08',
            'amount' => 1500000,
        ])->assertStatus(201);
        $honId = $honRes->json('data.id');

        $this->actingAs($bendahara)->patchJson("/api/v1/keuangan/honorariums/{$honId}", [
            'status' => 'dibayar',
            'record_cash_out' => true,
        ])->assertStatus(200)->assertJsonPath('data.status', 'dibayar');

        $this->assertDatabaseHas('finance_cash_transactions', [
            'school_id' => $school->id,
            'transaction_type' => 'keluar',
            'category' => 'Honorarium Kegiatan',
        ]);

        // Reconciliation mismatch -> update to match
        $recRes = $this->actingAs($bendahara)->postJson('/api/v1/keuangan/reconciliations', [
            'reconciliation_date' => '2026-12-09',
            'bank_reference' => 'VA-9988',
            'bank_amount' => 1200000,
            'system_amount' => 1000000,
        ])->assertStatus(201)->assertJsonPath('data.status', 'selisih');
        $recId = $recRes->json('data.id');

        $this->actingAs($bendahara)->patchJson("/api/v1/keuangan/reconciliations/{$recId}", [
            'system_amount' => 1200000,
        ])->assertStatus(200)->assertJsonPath('data.status', 'cocok');

        // Summary reflects cash_balance = 50M - 10M - 1.5M = 38.5M
        $this->actingAs($bendahara)->getJson('/api/v1/keuangan/summary')
            ->assertStatus(200)
            ->assertJsonPath('data.cash_in_total', 50000000)
            ->assertJsonPath('data.cash_out_total', 11500000)
            ->assertJsonPath('data.cash_balance', 38500000)
            ->assertJsonPath('data.mismatched_reconciliations_count', 0);

        // Payroll payout transition from Finance
        $emp = EmployeeProfile::create([
            'school_id' => $school->id,
            'employee_category' => 'guru_kepsek',
            'full_name' => 'Siti Aminah, S.Pd.',
            'is_active' => true,
        ]);
        $payroll = HrmPayroll::create([
            'school_id' => $school->id,
            'employee_profile_id' => $emp->id,
            'period_month' => '2026-12',
            'base_salary' => 4000000,
            'allowances' => 500000,
            'deductions' => 0,
            'net_salary' => 4500000,
            'status' => 'disetujui',
        ]);

        $this->actingAs($bendahara)->patchJson("/api/v1/keuangan/payrolls/{$payroll->id}/status", [
            'status' => 'dibayar',
            'record_cash_out' => true,
        ])->assertStatus(200)->assertJsonPath('data.status', 'dibayar');

        $this->actingAs($bendahara)->deleteJson("/api/v1/keuangan/budgets/{$budgetId}")->assertStatus(200);
        $this->actingAs($bendahara)->deleteJson("/api/v1/keuangan/honorariums/{$honId}")->assertStatus(200);
        $this->actingAs($bendahara)->deleteJson("/api/v1/keuangan/reconciliations/{$recId}")->assertStatus(200);
    }
}
