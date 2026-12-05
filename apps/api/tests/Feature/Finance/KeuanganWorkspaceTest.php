<?php

namespace Tests\Feature\Finance;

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
}
