<?php

namespace Tests\Feature\Ppdb;

use App\Models\Applicant;
use App\Models\Permission;
use App\Models\PPDBTrack;
use App\Models\PPDBWave;
use App\Models\Role;
use App\Models\School;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

class PpdbFlowHardeningTest extends TestCase
{
    use RefreshDatabase;

    private School $schoolA;

    private School $schoolB;

    private PPDBWave $waveA;

    protected function setUp(): void
    {
        parent::setUp();
        Storage::fake('private');
        $this->schoolA = School::create(['name' => 'Sekolah Uji A', 'npsn' => '90001001']);
        $this->schoolB = School::create(['name' => 'Sekolah Uji B', 'npsn' => '90001002']);
        $this->waveA = $this->makeWave($this->schoolA->id, 'Gelombang A');
    }

    public function test_ppdb_export_requires_auth_and_school_scope(): void
    {
        $this->getJson('/api/v1/ppdb/exports/applications?stage=re_registration')->assertUnauthorized();
        $this->getJson('/api/v1/ppdb/re-registration/export')->assertUnauthorized();

        $user = $this->makeUser('export_no_school', null, ['ppdb.applicant.read']);
        $this->actingAs($user, 'sanctum')
            ->getJson('/api/v1/ppdb/exports/applications?stage=re_registration')
            ->assertForbidden();
        $this->actingAs($user, 'sanctum')
            ->get('/api/v1/ppdb/re-registration/export')
            ->assertForbidden();
    }

    public function test_ppdb_application_list_is_fail_closed_without_school_scope(): void
    {
        $user = $this->makeUser('list_no_school', null, ['ppdb.applicant.read']);

        $this->actingAs($user, 'sanctum')
            ->getJson('/api/v1/ppdb/applications?stage=selection')
            ->assertOk()
            ->assertJsonPath('data', []);
    }

    public function test_ppdb_export_does_not_include_other_school_records(): void
    {
        $user = $this->makeUser('export_school_a', $this->schoolA->id, ['ppdb.applicant.read']);
        $otherWave = $this->makeWave($this->schoolB->id, 'Gelombang B');
        $this->makeApplicant($this->waveA, 'A-001', 'Siswa Sekolah A', [
            'user_id' => $this->makeUser('export_applicant_a', $this->schoolA->id)->id,
        ]);
        $this->makeApplicant($otherWave, 'B-001', 'Siswa Sekolah B', [
            'user_id' => $this->makeUser('export_applicant_b', $this->schoolB->id)->id,
        ]);

        $response = $this->actingAs($user, 'sanctum')
            ->get('/api/v1/ppdb/exports/applications?stage=re_registration')
            ->assertOk();

        $content = $response->getContent();
        $this->assertIsString($content);
        $this->assertStringContainsString('Siswa Sekolah A', $content);
        $this->assertStringNotContainsString('Siswa Sekolah B', $content);

        $reRegistrationContent = $this->actingAs($user, 'sanctum')
            ->get('/api/v1/ppdb/re-registration/export?wave_id='.$this->waveA->id)
            ->assertOk()
            ->getContent();
        $this->assertIsString($reRegistrationContent);
        $this->assertStringContainsString('Siswa Sekolah A', $reRegistrationContent);
        $this->assertStringNotContainsString('Siswa Sekolah B', $reRegistrationContent);
    }

    public function test_document_deadline_extension_can_only_be_used_once(): void
    {
        $admin = $this->makeUser('deadline_admin', $this->schoolA->id, ['ppdb.applicant.verify']);
        $applicant = $this->makeApplicant($this->waveA, 'A-002', 'Siswa Deadline', [
            'user_id' => $this->makeUser('deadline_applicant', $this->schoolA->id)->id,
            'account_issued_at' => now()->subDays(4),
            'document_deadline_at' => now()->subDay(),
        ]);

        $this->actingAs($admin, 'sanctum')
            ->patchJson("/api/v1/ppdb/applications/{$applicant->id}/document-deadline/extend")
            ->assertOk();

        $this->actingAs($admin, 'sanctum')
            ->patchJson("/api/v1/ppdb/applications/{$applicant->id}/document-deadline/extend")
            ->assertStatus(422);
    }

    public function test_applicant_cannot_upload_document_after_deadline(): void
    {
        $user = $this->makeUser('expired_applicant', $this->schoolA->id, ['ppdb.applicant.read']);
        $applicant = $this->makeApplicant($this->waveA, 'A-003', 'Siswa Expired', [
            'user_id' => $user->id,
            'selection_status' => 'passed',
            'status' => 'selected',
            'account_issued_at' => now()->subDays(4),
            'document_deadline_at' => now()->subDay(),
        ]);

        $this->actingAs($user, 'sanctum')
            ->post("/api/v1/ppdb/applications/{$applicant->id}/documents", [
                'document_type' => 'AKTA_KELAHIRAN',
                'file' => UploadedFile::fake()->image('akta.jpg'),
            ])
            ->assertStatus(422);
    }

    public function test_mass_interview_schedule_updates_selected_applicants(): void
    {
        $admin = $this->makeUser('schedule_admin', $this->schoolA->id, ['ppdb.selection.run']);
        $applicant = $this->makeApplicant($this->waveA, 'A-004', 'Siswa Wawancara', [
            'user_id' => $this->makeUser('schedule_applicant', $this->schoolA->id)->id,
            'payment_status' => 'verified',
            'status' => 'verified',
        ]);

        $this->actingAs($admin, 'sanctum')
            ->postJson('/api/v1/ppdb/selection-stage/bulk', [
                'items' => [[
                    'applicant_id' => $applicant->id,
                    'selection_status' => 'scheduled',
                    'interview_schedule_at' => now()->addDay()->toIso8601String(),
                    'interview_location' => 'Ruang Uji A',
                ]],
            ])
            ->assertOk();

        $this->assertDatabaseHas('applicants', [
            'id' => $applicant->id,
            'selection_status' => 'scheduled',
            'interview_location' => 'Ruang Uji A',
        ]);
    }

    private function makeWave(string $schoolId, string $name): PPDBWave
    {
        return PPDBWave::create([
            'school_id' => $schoolId,
            'name' => $name,
            'open_at' => now()->subDay(),
            'close_at' => now()->addDays(10),
            'result_publish_at' => now()->addDays(12),
            'status' => 'aktif',
        ]);
    }

    private function makeApplicant(PPDBWave $wave, string $registrationNo, string $name, array $overrides = []): Applicant
    {
        $track = PPDBTrack::firstOrCreate([
            'wave_id' => $wave->id,
            'code' => 'reguler',
        ], ['name' => 'Jalur Reguler', 'quota' => 100]);

        return Applicant::create(array_merge([
            'wave_id' => $wave->id,
            'track_id' => $track->id,
            'registration_no' => $registrationNo,
            'full_name' => $name,
            'origin_school' => 'Sekolah Dasar Uji',
            'program_choice' => 'reguler',
            'status' => 'selected',
            'selection_status' => 'passed',
            'payment_status' => 'verified',
        ], $overrides));
    }

    private function makeUser(string $username, ?string $schoolId, array $permissions = []): User
    {
        $user = User::create([
            'school_id' => $schoolId,
            'username' => $username,
            'email' => $username.'@test.local',
            'password_hash' => Hash::make('Secret123!'),
            'status' => 'active',
        ]);
        $role = Role::ensureSystemRole('ppdb_test_'.$username, 'PPDB Test '.$username);
        foreach ($permissions as $permissionCode) {
            $permission = Permission::firstOrCreate(['code' => $permissionCode], ['description' => $permissionCode]);
            $role->permissions()->syncWithoutDetaching([$permission->id]);
        }
        $user->roles()->attach($role->id);

        return $user;
    }
}
