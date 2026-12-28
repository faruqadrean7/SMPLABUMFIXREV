<?php

namespace Tests\Feature;

use App\Models\Permission;
use App\Models\PlanningProgram;
use App\Models\Role;
use App\Models\School;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Tests\TestCase;

class QualityTest extends TestCase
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

    public function test_int_16_quality_evidence_validation_finding_link_and_closure(): void
    {
        $this->getJson('/api/v1/quality/indicators')->assertStatus(401);

        $schoolA = School::create(['name' => 'SMP Contoh A', 'npsn' => '50000001']);
        $schoolB = School::create(['name' => 'SMP Contoh B', 'npsn' => '50000002']);
        $student = $this->makeUser($schoolA, 'student', [], 'siswa_qm');
        $qaA = $this->makeUser($schoolA, 'principal', ['quality.manage'], 'qa_a');
        $qaB = $this->makeUser($schoolB, 'principal', ['quality.manage'], 'qa_b');

        $this->actingAs($student)->getJson('/api/v1/quality/indicators')->assertStatus(403);

        $indicator = $this->actingAs($qaA)->postJson('/api/v1/quality/indicators', [
            'instrument_version' => 'BAN-PDM-2026',
            'code' => 'IND-01',
            'title' => 'Keterlaksanaan pembelajaran terdiferensiasi',
            'standard_group' => 'Proses',
            'owner_name' => 'Waka Kurikulum',
        ])->assertStatus(201);
        $indicatorId = $indicator->json('data.id');

        // Sensitive / BK / UKS sources are rejected
        $this->actingAs($qaA)->postJson("/api/v1/quality/indicators/{$indicatorId}/evidences", [
            'title' => 'Catatan BK',
            'source_type' => 'bk_case',
        ])->assertStatus(422);

        $this->actingAs($qaA)->postJson("/api/v1/quality/indicators/{$indicatorId}/evidences", [
            'title' => 'Data medis UKS',
            'source_type' => 'uks_medical',
        ])->assertStatus(422);

        // Expired evidence cannot be verified
        $expired = $this->actingAs($qaA)->postJson("/api/v1/quality/indicators/{$indicatorId}/evidences", [
            'title' => 'Dokumen lama',
            'source_type' => 'tu_document',
            'expires_at' => now()->subDay()->toDateString(),
        ])->assertStatus(201);
        $expiredId = $expired->json('data.id');

        $this->actingAs($qaA)->postJson("/api/v1/quality/evidences/{$expiredId}/verify", [
            'decision' => 'verified',
        ])->assertStatus(422);

        // Rejection requires review_note
        $this->actingAs($qaA)->postJson("/api/v1/quality/evidences/{$expiredId}/verify", [
            'decision' => 'rejected',
        ])->assertStatus(422);

        $this->actingAs($qaA)->postJson("/api/v1/quality/evidences/{$expiredId}/verify", [
            'decision' => 'rejected',
            'review_note' => 'Dokumen sudah kedaluwarsa.',
        ])->assertOk()->assertJsonPath('data.status', 'rejected');

        // Valid evidence verifies cleanly
        $valid = $this->actingAs($qaA)->postJson("/api/v1/quality/indicators/{$indicatorId}/evidences", [
            'title' => 'RPP terbaru',
            'source_type' => 'academic_document',
            'source_revision' => 'v2',
            'expires_at' => now()->addMonths(6)->toDateString(),
        ])->assertStatus(201);
        $validId = $valid->json('data.id');

        // Cross-school verify forbidden
        $this->actingAs($qaB)->postJson("/api/v1/quality/evidences/{$validId}/verify", [
            'decision' => 'verified',
        ])->assertStatus(403);

        $this->actingAs($qaA)->postJson("/api/v1/quality/evidences/{$validId}/verify", [
            'decision' => 'verified',
        ])->assertOk()->assertJsonPath('data.status', 'verified');

        // Finding linked to INT-17 PlanningProgram
        $program = PlanningProgram::create([
            'school_id' => $schoolA->id,
            'plan_type' => 'rkt',
            'period_label' => '2026/2027',
            'strategic_goal' => 'Peningkatan mutu proses',
            'code' => 'PRG-MUTU-01',
            'name' => 'Supervisi Akademik Berkala',
            'status' => 'active',
            'revision_no' => 1,
        ]);

        $finding = $this->actingAs($qaA)->postJson("/api/v1/quality/indicators/{$indicatorId}/findings", [
            'program_id' => $program->id,
            'title' => 'Perlu pendampingan penyusunan modul',
            'description' => 'Beberapa mapel belum mencantumkan asesmen formatif.',
            'severity' => 'sedang',
        ])->assertStatus(201);
        $findingId = $finding->json('data.id');
        $this->assertSame($program->id, $finding->json('data.program.id'));

        $this->actingAs($qaA)->patchJson("/api/v1/quality/findings/{$findingId}", [
            'status' => 'closed',
            'action_plan' => 'Workshop modul ajar selesai dilaksanakan.',
        ])->assertOk()->assertJsonPath('data.status', 'closed');
    }
}
