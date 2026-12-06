<?php

namespace Tests\Feature\Integration;

use App\Models\Applicant;
use App\Models\EmployeeProfile;
use App\Models\FinanceCashTransaction;
use App\Models\PPDBReRegistration;
use App\Models\PPDBTrack;
use App\Models\PPDBWave;
use App\Models\Permission;
use App\Models\Role;
use App\Models\School;
use App\Models\Teacher;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Tests\TestCase;

class PpdbFinanceAndHrmSyncTest extends TestCase
{
    use RefreshDatabase;

    public function test_hrm_employees_lookup_auto_syncs_existing_teachers(): void
    {
        $school = School::create(['name' => 'SMP LAB Malang', 'npsn' => '20533001']);
        $role = Role::ensureSystemRole('kepegawaian', 'Staf Kepegawaian');
        $perm = Permission::firstOrCreate(['code' => 'kepegawaian.manage'], ['description' => 'Manage HRM']);
        $role->permissions()->syncWithoutDetaching([$perm->id]);

        $admin = User::create([
            'school_id' => $school->id,
            'username' => 'hrm_sync_admin',
            'email' => 'hrm_sync_admin@smplab.sch.id',
            'password_hash' => Hash::make('Password123!'),
            'status' => 'active',
            'must_change_password' => false,
        ]);
        $admin->roles()->attach($role->id);

        Teacher::create([
            'school_id' => $school->id,
            'nip' => '198501012010011001',
            'full_name' => 'Budi Santoso, S.Pd',
            'gender' => 'L',
            'phone' => '081234567800',
        ]);

        $this->assertEquals(0, EmployeeProfile::count());

        $res = $this->actingAs($admin)->getJson('/api/v1/hrm/employees-lookup');
        $res->assertStatus(200)
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.full_name', 'Budi Santoso, S.Pd');

        $this->assertEquals(1, EmployeeProfile::count());
    }

    public function test_ppdb_initial_and_reregistration_payments_record_to_school_finance(): void
    {
        $school = School::create(['name' => 'SMP LAB Malang', 'npsn' => '20533001']);
        $role = Role::ensureSystemRole('ppdb_committee', 'Panitia PPDB');
        $perm = Permission::firstOrCreate(['code' => 'ppdb.applicant.verify'], ['description' => 'Verify PPDB']);
        $role->permissions()->syncWithoutDetaching([$perm->id]);

        $admin = User::create([
            'school_id' => $school->id,
            'username' => 'ppdb_fin_admin',
            'email' => 'ppdb_fin_admin@smplab.sch.id',
            'password_hash' => Hash::make('Password123!'),
            'status' => 'active',
            'must_change_password' => false,
        ]);
        $admin->roles()->attach($role->id);

        $wave = PPDBWave::create([
            'school_id' => $school->id,
            'name' => 'Gelombang 1',
            'open_at' => now()->subDays(5),
            'close_at' => now()->addDays(20),
            'result_publish_at' => now()->addDays(25),
            'status' => 'aktif',
        ]);

        $track = PPDBTrack::create([
            'wave_id' => $wave->id,
            'code' => 'reguler',
            'name' => 'Reguler',
            'quota' => 100,
        ]);

        $applicant = Applicant::create([
            'wave_id' => $wave->id,
            'track_id' => $track->id,
            'registration_no' => 'SPMB-2026-0001',
            'full_name' => 'Calon Siswa Uji',
            'gender' => 'L',
            'birth_date' => '2014-01-10',
            'whatsapp_number' => '081234567891',
            'status' => 'submitted',
            'payment_status' => 'pending',
        ]);

        // 1. Verifikasi pembayaran formulir -> otomatis tercatat di kas_masuk Keuangan
        $this->actingAs($admin)->postJson("/api/v1/ppdb/applications/{$applicant->id}/issue-account", [
            'action' => 'approve',
            'payment_amount' => 250000,
        ])->assertStatus(200);

        $this->assertDatabaseHas('finance_cash_transactions', [
            'school_id' => $school->id,
            'transaction_no' => 'PPDB-FORM-SPMB-2026-0001',
            'transaction_type' => 'masuk',
            'category' => 'PPDB - Formulir Pendaftaran',
            'amount' => 250000.00,
        ]);

        // 2. Verifikasi daftar ulang -> otomatis tercatat di kas_masuk Keuangan
        PPDBReRegistration::create([
            'applicant_id' => $applicant->id,
            'status' => 'dikonfirmasi',
            'payment_amount' => 3500000,
            'payment_status' => 'pending',
        ]);

        $this->actingAs($admin)->patchJson("/api/v1/ppdb/applications/{$applicant->id}/re-registration/verify", [
            'decision' => 'approve',
        ])->assertStatus(200);

        $this->assertDatabaseHas('finance_cash_transactions', [
            'school_id' => $school->id,
            'transaction_no' => 'PPDB-REG-SPMB-2026-0001',
            'transaction_type' => 'masuk',
            'category' => 'PPDB - Daftar Ulang',
            'amount' => 3500000.00,
        ]);

        $this->assertEquals(2, FinanceCashTransaction::where('school_id', $school->id)->count());
    }
}
