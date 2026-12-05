<?php

namespace Tests\Feature\Reports;

use App\Models\AuditLog;
use App\Models\Permission;
use App\Models\Role;
use App\Models\School;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Tests\TestCase;

class PelaporanWorkspaceTest extends TestCase
{
    use RefreshDatabase;

    private function createPrincipalAdmin(School $school): User
    {
        $role = Role::ensureSystemRole('principal', 'Admin Pelaporan');
        $perm = Permission::firstOrCreate(['code' => 'reports.view'], ['description' => 'View Reports']);
        $role->permissions()->syncWithoutDetaching([$perm->id]);

        $user = User::create([
            'school_id' => $school->id,
            'username' => 'pelaporan_admin_test',
            'email' => 'pelaporan_admin_test@smplab.sch.id',
            'password_hash' => Hash::make('Password123!'),
            'status' => 'active',
            'must_change_password' => false,
        ]);
        $user->roles()->attach($role->id);

        return $user;
    }

    public function test_pelaporan_requires_auth_and_permission(): void
    {
        $this->getJson('/api/v1/pelaporan/summary')->assertStatus(401);
        $this->postJson('/api/v1/pelaporan/exports', [])->assertStatus(401);

        $school = School::create(['name' => 'SMP LAB Malang', 'npsn' => '20533001']);
        $role = Role::ensureSystemRole('guest', 'Tamu');
        $guest = User::create([
            'school_id' => $school->id,
            'username' => 'guest_rep_403',
            'email' => 'guest_rep_403@smplab.sch.id',
            'password_hash' => Hash::make('Password123!'),
            'status' => 'active',
            'must_change_password' => false,
        ]);
        $guest->roles()->attach($role->id);

        $this->actingAs($guest)->getJson('/api/v1/pelaporan/summary')->assertStatus(403);
    }

    public function test_pelaporan_summary_sections_and_export_audit(): void
    {
        $school = School::create(['name' => 'SMP LAB Malang', 'npsn' => '20533001']);
        $admin = $this->createPrincipalAdmin($school);

        $this->actingAs($admin)->getJson('/api/v1/pelaporan/summary?section=kesiswaan-akademik')
            ->assertStatus(200)
            ->assertJsonPath('data.section', 'kesiswaan-akademik');

        $this->actingAs($admin)->getJson('/api/v1/pelaporan/summary?section=keuangan-kepegawaian')
            ->assertStatus(200)
            ->assertJsonPath('data.section', 'keuangan-kepegawaian');

        $this->actingAs($admin)->getJson('/api/v1/pelaporan/summary?section=sarpras-statistik')
            ->assertStatus(200)
            ->assertJsonPath('data.section', 'sarpras-statistik');

        $exportRes = $this->actingAs($admin)->postJson('/api/v1/pelaporan/exports', [
            'report_type' => 'evaluasi-rekap',
            'format' => 'excel',
        ]);
        $exportRes->assertStatus(201)->assertJsonPath('data.export_log.format', 'excel');

        $this->actingAs($admin)->getJson('/api/v1/pelaporan/exports')->assertStatus(200)->assertJsonCount(1, 'data');
        $this->assertTrue(AuditLog::where('action', 'reports.exported')->exists());
    }
}
