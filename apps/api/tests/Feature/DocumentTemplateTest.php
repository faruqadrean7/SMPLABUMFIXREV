<?php

namespace Tests\Feature;

use App\Models\DocumentTemplateVersion;
use App\Models\Permission;
use App\Models\Role;
use App\Models\School;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Tests\TestCase;

class DocumentTemplateTest extends TestCase
{
    use RefreshDatabase;

    private function makeUser(School $school, string $roleCode, array $permCodes, string $username): User
    {
        $role = Role::ensureSystemRole($roleCode, ucfirst($roleCode));
        foreach ($permCodes as $code) {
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

    public function test_tpl_00_auth_domain_and_school_isolation(): void
    {
        $this->getJson('/api/v1/document-templates')->assertStatus(401);

        $schoolA = School::create(['name' => 'SMP Contoh A', 'npsn' => '10000001']);
        $schoolB = School::create(['name' => 'SMP Contoh B', 'npsn' => '10000002']);

        $student = $this->makeUser($schoolA, 'student', [], 'siswa_tpl');
        $tuA = $this->makeUser($schoolA, 'admin_tu', ['tata_usaha.manage'], 'tu_tpl_a');
        $tuB = $this->makeUser($schoolB, 'admin_tu', ['tata_usaha.manage'], 'tu_tpl_b');

        $this->actingAs($student)->getJson('/api/v1/document-templates')->assertStatus(403);

        // TU cannot create rapor template
        $this->actingAs($tuA)->postJson('/api/v1/document-templates', [
            'doc_type' => 'rapor_semester',
            'code' => 'RPR-01',
            'name' => 'Template Rapor',
            'body_template' => '{nama_siswa}',
        ])->assertStatus(403);

        // TU A creates surat template
        $created = $this->actingAs($tuA)->postJson('/api/v1/document-templates', [
            'doc_type' => 'surat_keterangan_aktif',
            'code' => 'SK-AKTIF-01',
            'name' => 'Surat Keterangan Aktif',
            'body_template' => 'Nomor {nomor_surat} untuk {nama_siswa} di {nama_sekolah}.',
        ])->assertStatus(201);

        $tplId = $created->json('data.id');

        // TU B from another school cannot view it
        $this->actingAs($tuB)->getJson("/api/v1/document-templates/{$tplId}")->assertStatus(403);
    }

    public function test_tpl_00_rejects_unsafe_content_and_unknown_variables(): void
    {
        $school = School::create(['name' => 'SMP Contoh A', 'npsn' => '10000001']);
        $tu = $this->makeUser($school, 'admin_tu', ['tata_usaha.manage'], 'tu_sec');

        // Unknown variable
        $this->actingAs($tu)->postJson('/api/v1/document-templates', [
            'doc_type' => 'surat_keterangan_aktif',
            'code' => 'BAD-1',
            'name' => 'Bad Vars',
            'body_template' => 'Halo {variabel_rahasia}',
        ])->assertStatus(422);

        // Raw HTML
        $this->actingAs($tu)->postJson('/api/v1/document-templates', [
            'doc_type' => 'surat_keterangan_aktif',
            'code' => 'BAD-2',
            'name' => 'Bad HTML',
            'body_template' => '<script>alert(1)</script> {nama_siswa}',
        ])->assertStatus(422);

        // Code expression
        $this->actingAs($tu)->postJson('/api/v1/document-templates', [
            'doc_type' => 'surat_keterangan_aktif',
            'code' => 'BAD-3',
            'name' => 'Bad Expr',
            'body_template' => '{{ 1 + 1 }}',
        ])->assertStatus(422);

        // External URL
        $this->actingAs($tu)->postJson('/api/v1/document-templates', [
            'doc_type' => 'surat_keterangan_aktif',
            'code' => 'BAD-4',
            'name' => 'Bad URL',
            'body_template' => 'Lihat https://evil.example/logo.png',
        ])->assertStatus(422);
    }

    public function test_tpl_01_02_lifecycle_preview_review_activate_and_immutability(): void
    {
        $school = School::create(['name' => 'SMP Contoh Nusantara', 'npsn' => '10000009']);
        $tu = $this->makeUser($school, 'admin_tu', ['tata_usaha.manage'], 'tu_life');
        $principal = $this->makeUser($school, 'principal', ['executive.approval.manage'], 'kepsek_life');

        // Variables catalog returns fictional examples
        $this->actingAs($tu)->getJson('/api/v1/document-templates/variables?doc_type=rapor_semester')
            ->assertOk()
            ->assertJsonPath('data.rapor_semester.nama_siswa.example', 'Alya Contoh');

        // Create v1 draft
        $created = $this->actingAs($tu)->postJson('/api/v1/document-templates', [
            'doc_type' => 'surat_keterangan_aktif',
            'code' => 'SK-AKTIF-STD',
            'name' => 'Surat Keterangan Aktif Standar',
            'body_template' => 'Nomor {nomor_surat} · {nama_siswa} ({nis}) kelas {kelas} untuk {keperluan}.',
        ])->assertStatus(201);

        $tplId = $created->json('data.id');
        $v1Id = $created->json('data.versions.0.id');

        // Validate & preview without issuing official number
        $this->actingAs($tu)->postJson("/api/v1/document-template-versions/{$v1Id}/validate")
            ->assertOk()
            ->assertJsonPath('data.is_valid', true);

        $this->actingAs($tu)->postJson("/api/v1/document-template-versions/{$v1Id}/preview")
            ->assertOk()
            ->assertJsonPath('data.is_preview', true)
            ->assertJsonPath('data.official_number_issued', false)
            ->assertJsonPath('data.watermark', 'PRATINJAU CONTOH');

        // Submit -> reject without note fails -> reject with note succeeds
        $this->actingAs($tu)->postJson("/api/v1/document-template-versions/{$v1Id}/submit")
            ->assertOk()
            ->assertJsonPath('data.status', 'pending_review');

        $this->actingAs($principal)->postJson("/api/v1/document-template-versions/{$v1Id}/review", [
            'decision' => 'rejected',
        ])->assertStatus(422);

        $this->actingAs($principal)->postJson("/api/v1/document-template-versions/{$v1Id}/review", [
            'decision' => 'rejected',
            'note' => 'Tambahkan nama sekolah pada kalimat pembuka.',
        ])->assertOk()->assertJsonPath('data.status', 'rejected');

        // Clone to v2 -> update -> submit -> approve -> activate
        $v2 = $this->actingAs($tu)->postJson("/api/v1/document-templates/{$tplId}/clone", [
            'source_version_id' => $v1Id,
        ])->assertStatus(201);
        $v2Id = $v2->json('data.id');
        $this->assertSame(2, $v2->json('data.version_number'));

        $this->actingAs($tu)->patchJson("/api/v1/document-template-versions/{$v2Id}", [
            'body_template' => 'Nomor {nomor_surat} · {nama_siswa} aktif di {nama_sekolah} untuk {keperluan}.',
        ])->assertOk();

        $this->actingAs($tu)->postJson("/api/v1/document-template-versions/{$v2Id}/submit")->assertOk();

        // TU cannot approve its own template
        $this->actingAs($tu)->postJson("/api/v1/document-template-versions/{$v2Id}/review", [
            'decision' => 'approved',
        ])->assertStatus(403);

        $this->actingAs($principal)->postJson("/api/v1/document-template-versions/{$v2Id}/review", [
            'decision' => 'approved',
            'note' => 'Sesuai tata naskah.',
        ])->assertOk()->assertJsonPath('data.status', 'approved');

        $this->actingAs($principal)->postJson("/api/v1/document-template-versions/{$v2Id}/activate")
            ->assertOk()->assertJsonPath('data.status', 'active');

        // Active version cannot be edited directly
        $this->actingAs($tu)->patchJson("/api/v1/document-template-versions/{$v2Id}", [
            'body_template' => 'Ubah langsung',
        ])->assertStatus(422);

        // Clone v3 -> submit -> approve -> activate archives v2 (single active version invariant)
        $v3Id = $this->actingAs($tu)->postJson("/api/v1/document-templates/{$tplId}/clone", [
            'source_version_id' => $v2Id,
        ])->assertStatus(201)->json('data.id');

        $this->actingAs($tu)->postJson("/api/v1/document-template-versions/{$v3Id}/submit")->assertOk();
        $this->actingAs($principal)->postJson("/api/v1/document-template-versions/{$v3Id}/review", [
            'decision' => 'approved',
        ])->assertOk();
        $this->actingAs($principal)->postJson("/api/v1/document-template-versions/{$v3Id}/activate")
            ->assertOk()->assertJsonPath('data.status', 'active');

        $this->assertSame('archived', DocumentTemplateVersion::findOrFail($v2Id)->status);
        $this->assertSame(
            1,
            DocumentTemplateVersion::where('status', 'active')
                ->whereHas('template', fn ($q) => $q->where('school_id', $school->id)->where('doc_type', 'surat_keterangan_aktif'))
                ->count()
        );
    }
}
