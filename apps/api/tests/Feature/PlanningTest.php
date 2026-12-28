<?php

namespace Tests\Feature;

use App\Models\Permission;
use App\Models\Role;
use App\Models\School;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Tests\TestCase;

class PlanningTest extends TestCase
{
    use RefreshDatabase;

    private function makeUser(School $school, string $roleCode, array $perms, string $username): User
    {
        $role = Role::ensureSystemRole($roleCode, ucfirst($roleCode));
        foreach ($perms as $code) {
            $perm = Permission::firstOrCreate(['code' => $code], ['description' => $code]);
            $role->permissions()->syncWithoutDetaching([$perm->id]);
        }
        $user = User::create([
            'school_id' => $school->id,
            'username' => $username,
            'email' => $username.'@example.test',
            'password_hash' => Hash::make('Password123!'),
            'status' => 'active',
            'must_change_password' => false,
        ]);
        $user->roles()->attach($role->id);

        return $user;
    }

    public function test_int_17_program_revision_school_isolation_and_deduplicated_rkas_summary(): void
    {
        $this->getJson('/api/v1/planning/programs')->assertStatus(401);

        $schoolA = School::create(['name' => 'SMP Contoh A', 'npsn' => '40000001']);
        $schoolB = School::create(['name' => 'SMP Contoh B', 'npsn' => '40000002']);
        $student = $this->makeUser($schoolA, 'student', [], 'siswa_pln');
        $plannerA = $this->makeUser($schoolA, 'principal', ['planning.manage'], 'kepsek_pln_a');
        $plannerB = $this->makeUser($schoolB, 'principal', ['planning.manage'], 'kepsek_pln_b');

        $this->actingAs($student)->getJson('/api/v1/planning/programs')->assertStatus(403);

        $programRes = $this->actingAs($plannerA)->postJson('/api/v1/planning/programs', [
            'plan_type' => 'rkt',
            'period_label' => '2026/2027',
            'strategic_goal' => 'Peningkatan literasi numerasi',
            'code' => 'PRG-01',
            'name' => 'Penguatan Literasi Sekolah',
            'pic_name' => 'Waka Kurikulum',
            'indicator' => 'Skor asesmen literasi',
            'target_value' => 85,
            'status' => 'active',
        ])->assertStatus(201);

        $programId = $programRes->json('data.id');
        $this->assertSame(1, $programRes->json('data.revision_no'));

        // Cross-school access forbidden
        $this->actingAs($plannerB)->getJson("/api/v1/planning/programs/{$programId}")->assertStatus(403);

        // Revision increments revision_no without modifying financial journals
        $revised = $this->actingAs($plannerA)->patchJson("/api/v1/planning/programs/{$programId}", [
            'achieved_value' => 88,
            'status' => 'evaluated',
            'evaluation_note' => 'Target terlampaui.',
        ])->assertOk();
        $this->assertSame(2, $revised->json('data.revision_no'));

        // Two activities referencing the SAME RKAS line must NOT be double-counted
        $this->actingAs($plannerA)->postJson("/api/v1/planning/programs/{$programId}/activities", [
            'name' => 'Pelatihan Guru Tahap 1',
            'rkas_code' => 'RKAS-LIT-01',
            'rkas_amount' => 10000000,
            'realized_amount' => 4000000,
        ])->assertStatus(201);

        $this->actingAs($plannerA)->postJson("/api/v1/planning/programs/{$programId}/activities", [
            'name' => 'Pelatihan Guru Tahap 2',
            'rkas_code' => 'rkas-lit-01',
            'rkas_amount' => 10000000,
            'realized_amount' => 6000000,
        ])->assertStatus(201);

        $this->actingAs($plannerA)->postJson("/api/v1/planning/programs/{$programId}/activities", [
            'name' => 'Pengadaan Buku Pojok Baca',
            'rkas_code' => 'RKAS-LIT-02',
            'rkas_amount' => 5000000,
            'realized_amount' => 5000000,
        ])->assertStatus(201);

        $summary = $this->actingAs($plannerA)->getJson('/api/v1/planning/budget-summary?period_label=2026/2027')
            ->assertOk();

        $this->assertEquals(15000000, $summary->json('data.total_allocated_deduplicated'));
        $this->assertEquals(11000000, $summary->json('data.total_realized_deduplicated'));
        $this->assertCount(2, $summary->json('data.rkas_lines'));
    }
}
