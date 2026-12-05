<?php

namespace Tests\Feature\Counseling;

use App\Models\AuditLog;
use App\Models\Permission;
use App\Models\Role;
use App\Models\School;
use App\Models\Student;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Tests\TestCase;

class BkWorkspaceTest extends TestCase
{
    use RefreshDatabase;

    private function createBkCounselor(School $school, bool $withWrite = true): User
    {
        $role = Role::ensureSystemRole($withWrite ? 'bk_counselor' : 'bk_viewer', 'Guru BK');
        $readPerm = Permission::firstOrCreate(['code' => 'counseling.case.read'], ['description' => 'Read Counseling Cases']);
        $perms = [$readPerm->id];

        if ($withWrite) {
            $writePerm = Permission::firstOrCreate(['code' => 'counseling.case.write'], ['description' => 'Write Counseling Cases']);
            $perms[] = $writePerm->id;
        }

        $role->permissions()->syncWithoutDetaching($perms);

        $user = User::create([
            'school_id' => $school->id,
            'username' => $withWrite ? 'bk_counselor_test' : 'bk_viewer_test',
            'email' => $withWrite ? 'bk_counselor_test@smplab.sch.id' : 'bk_viewer_test@smplab.sch.id',
            'password_hash' => Hash::make('Password123!'),
            'status' => 'active',
            'must_change_password' => false,
        ]);
        $user->roles()->attach($role->id);

        return $user;
    }

    public function test_bk_requires_auth_and_permission(): void
    {
        $this->getJson('/api/v1/bk/cases')->assertStatus(401);
        $this->postJson('/api/v1/bk/sessions', [])->assertStatus(401);

        $school = School::create(['name' => 'SMP LAB Malang', 'npsn' => '20533001']);
        $role = Role::ensureSystemRole('guest', 'Tamu');
        $guest = User::create([
            'school_id' => $school->id,
            'username' => 'guest_bk_403',
            'email' => 'guest_bk_403@smplab.sch.id',
            'password_hash' => Hash::make('Password123!'),
            'status' => 'active',
            'must_change_password' => false,
        ]);
        $guest->roles()->attach($role->id);

        $this->actingAs($guest)->getJson('/api/v1/bk/cases')->assertStatus(403);

        $viewer = $this->createBkCounselor($school, false);
        $this->actingAs($viewer)->getJson('/api/v1/bk/cases')->assertStatus(200);
        $this->actingAs($viewer)->postJson('/api/v1/bk/sessions', [
            'topic' => 'Konseling Uji',
            'session_date' => '2026-12-05',
        ])->assertStatus(403);
    }

    public function test_bk_sessions_follow_ups_parent_contacts_encrypted_and_audited(): void
    {
        $school = School::create(['name' => 'SMP LAB Malang', 'npsn' => '20533001']);
        $counselor = $this->createBkCounselor($school, true);

        $student = Student::create([
            'school_id' => $school->id,
            'nisn' => '0091234567',
            'nis' => '202609001',
            'full_name' => 'Budi Santoso Fiktif',
            'gender' => 'L',
            'birth_place' => 'Malang',
            'birth_date' => '2013-05-10',
            'religion' => 'Islam',
            'address' => 'Jl. Pendidikan No. 1, Malang',
            'nik_enc' => '3573010101120001',
            'entry_date' => '2026-07-15',
            'status' => 'active',
        ]);

        $secretNote = 'Catatan konseling sangat rahasia terkait adaptasi belajar.';

        $sessionRes = $this->actingAs($counselor)->postJson('/api/v1/bk/sessions', [
            'student_id' => $student->id,
            'session_type' => 'individu',
            'topic' => 'Pendampingan Motivasi Belajar',
            'session_notes' => $secretNote,
            'session_date' => '2026-12-05',
            'counselor_name' => 'Ibu Rina, S.Pd',
            'status' => 'selesai',
        ]);
        $sessionRes->assertStatus(201)->assertJsonPath('data.topic', 'Pendampingan Motivasi Belajar');

        $sessionId = $sessionRes->json('data.id');
        $rawEncrypted = DB::table('bk_sessions')->where('id', $sessionId)->value('session_notes_enc');
        $this->assertNotNull($rawEncrypted);
        $this->assertNotEquals($secretNote, $rawEncrypted);

        $audit = AuditLog::where('action', 'bk.session.created')->where('entity_id', $sessionId)->first();
        $this->assertNotNull($audit);
        $this->assertStringNotContainsString($secretNote, json_encode($audit->new_value));

        $this->actingAs($counselor)->postJson('/api/v1/bk/follow-ups', [
            'student_id' => $student->id,
            'evaluation_topic' => 'Evaluasi Pekan Kedua',
            'progress_summary' => 'Siswa mulai aktif berdiskusi di kelas.',
            'recommendation' => 'Lanjutkan pemantauan wali kelas',
            'follow_up_date' => '2026-12-12',
            'status' => 'dipantau',
        ])->assertStatus(201);

        $this->actingAs($counselor)->postJson('/api/v1/bk/parent-contacts', [
            'student_id' => $student->id,
            'parent_name' => 'Ibu Sari (Fiktif)',
            'contact_channel' => 'tatap_muka',
            'meeting_date' => '2026-12-06',
            'summary' => 'Orang tua mendukung jadwal belajar terstruktur di rumah.',
            'status' => 'selesai',
        ])->assertStatus(201);

        $this->actingAs($counselor)->getJson('/api/v1/bk/sessions')->assertStatus(200)->assertJsonCount(1, 'data');
        $this->actingAs($counselor)->getJson('/api/v1/bk/follow-ups')->assertStatus(200)->assertJsonCount(1, 'data');
        $this->actingAs($counselor)->getJson('/api/v1/bk/parent-contacts')->assertStatus(200)->assertJsonCount(1, 'data');
        $this->actingAs($counselor)->getJson('/api/v1/bk/students-lookup')->assertStatus(200)->assertJsonCount(1, 'data');

        $this->assertTrue(AuditLog::where('action', 'bk.sessions.viewed')->exists());
    }
}
