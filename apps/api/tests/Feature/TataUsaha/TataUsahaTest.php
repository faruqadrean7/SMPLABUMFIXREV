<?php

namespace Tests\Feature\TataUsaha;

use App\Models\Permission;
use App\Models\Role;
use App\Models\School;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Tests\TestCase;

class TataUsahaTest extends TestCase
{
    use RefreshDatabase;

    private function createTuAdmin(School $school): User
    {
        $role = Role::ensureSystemRole('admin_tu', 'Admin Tata Usaha');
        $perm = Permission::firstOrCreate(['code' => 'tata_usaha.manage'], ['description' => 'Manage TU']);
        $role->permissions()->syncWithoutDetaching([$perm->id]);

        $user = User::create([
            'school_id' => $school->id,
            'username' => 'tu_test_admin',
            'email' => 'tu_test@smplab.sch.id',
            'password_hash' => Hash::make('Password123!'),
            'status' => 'active',
            'must_change_password' => false,
        ]);
        $user->roles()->attach($role->id);

        return $user;
    }

    public function test_tu_requires_authentication_and_permission(): void
    {
        $this->getJson('/api/v1/tata-usaha/dashboard')->assertStatus(401);

        $school = School::create(['name' => 'SMP LAB Malang', 'npsn' => '20533001']);
        $studentRole = Role::ensureSystemRole('student', 'Siswa');
        $student = User::create([
            'school_id' => $school->id,
            'username' => 'siswa_tu_403',
            'email' => 'siswa_tu_403@smplab.sch.id',
            'password_hash' => Hash::make('Password123!'),
            'status' => 'active',
            'must_change_password' => false,
        ]);
        $student->roles()->attach($studentRole->id);

        $this->actingAs($student)->getJson('/api/v1/tata-usaha/dashboard')->assertStatus(403);
    }

    public function test_tu_full_crud_and_configurable_formal_letter_numbering(): void
    {
        $school = School::create(['name' => 'SMP LAB Malang', 'npsn' => '20533001']);
        $tuAdmin = $this->createTuAdmin($school);

        // 1. Dashboard & default formal numbering preview
        $dashRes = $this->actingAs($tuAdmin)->getJson('/api/v1/tata-usaha/dashboard');
        $dashRes->assertStatus(200);
        $this->assertStringContainsString('/SMP-LAB/', $dashRes->json('data.preview_next_number'));

        // 2. Create outgoing letter with automatic formal numbering
        $letterOutRes = $this->actingAs($tuAdmin)->postJson('/api/v1/tata-usaha/letters', [
            'direction' => 'keluar',
            'classification_code' => 'UND',
            'subject' => 'Undangan Rapat Komite',
            'sender_or_recipient' => 'Orang Tua / Wali Kelas 7',
            'letter_date' => '2026-12-05',
        ]);
        $letterOutRes->assertStatus(201);
        $this->assertSame('001/UND/SMP-LAB/XII/2026', $letterOutRes->json('data.letter_number'));

        // 3. Create incoming letter & dispose it
        $letterInRes = $this->actingAs($tuAdmin)->postJson('/api/v1/tata-usaha/letters', [
            'direction' => 'masuk',
            'letter_number' => '421.3/120/DINAS/2026',
            'subject' => 'Edaran Dinas Pendidikan',
            'sender_or_recipient' => 'Dinas Pendidikan Kota Malang',
            'letter_date' => '2026-12-04',
        ]);
        $letterInRes->assertStatus(201);
        $inId = $letterInRes->json('data.id');

        $disposeRes = $this->actingAs($tuAdmin)->patchJson("/api/v1/tata-usaha/letters/{$inId}/dispose", [
            'disposition_to' => 'Waka Kurikulum',
            'disposition_note' => 'Mohon ditindaklanjuti segera.',
        ]);
        $disposeRes->assertStatus(200)
            ->assertJsonPath('data.status', 'disposisi')
            ->assertJsonPath('data.disposition_to', 'Waka Kurikulum');

        // 4. Update numbering config (customizable upon confirmation)
        $cfgRes = $this->actingAs($tuAdmin)->putJson('/api/v1/tata-usaha/numbering-config', [
            'pattern' => '{seq}/{code}/SMPLAB-UM/{roman_month}/{year}',
            'institution_code' => 'SMPLAB-UM',
            'seq_padding' => 4,
        ]);
        $cfgRes->assertStatus(200);

        // 5. Create & process service request -> issues formal letter number with new pattern
        $reqRes = $this->actingAs($tuAdmin)->postJson('/api/v1/tata-usaha/service-requests', [
            'service_type' => 'surat_keterangan',
            'applicant_name' => 'Aditya Pratama',
            'purpose' => 'Surat Keterangan Siswa Aktif',
        ]);
        $reqRes->assertStatus(201);
        $reqId = $reqRes->json('data.id');

        $procRes = $this->actingAs($tuAdmin)->patchJson("/api/v1/tata-usaha/service-requests/{$reqId}/process", [
            'status' => 'selesai',
        ]);
        $procRes->assertStatus(200)
            ->assertJsonPath('data.status', 'selesai');
        $this->assertStringContainsString('/KET/SMPLAB-UM/', $procRes->json('data.issued_letter_number'));

        // 6. Document & Agenda CRUD
        $this->actingAs($tuAdmin)->postJson('/api/v1/tata-usaha/documents', [
            'title' => 'SK Pengangkatan Panitia',
            'category' => 'dokumen_sekolah',
        ])->assertStatus(201);

        $this->actingAs($tuAdmin)->postJson('/api/v1/tata-usaha/agendas', [
            'title' => 'Rapat Dinas Akhir Semester',
            'event_date' => '2026-12-15',
            'location' => 'Aula SMP LAB',
        ])->assertStatus(201);
    }
}
