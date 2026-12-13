<?php

namespace Tests\Feature\Counseling;

use App\Models\AcademicYear;
use App\Models\AuditLog;
use App\Models\ClassStudent;
use App\Models\GradeLevel;
use App\Models\Guardian;
use App\Models\Permission;
use App\Models\Role;
use App\Models\School;
use App\Models\SchoolClass;
use App\Models\Student;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Tests\TestCase;

class BkWorkspaceTest extends TestCase
{
    use RefreshDatabase;

    private function createBkCounselor(School $school, bool $withWrite = true, string $suffix = '1'): User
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
            'username' => ($withWrite ? 'bk_counselor_' : 'bk_viewer_').$suffix,
            'email' => ($withWrite ? 'bk_counselor_' : 'bk_viewer_')."{$suffix}@smplab.sch.id",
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
        $this->actingAs($viewer)->postJson('/api/v1/bk/cases', [
            'student_id' => '00000000-0000-0000-0000-000000000001',
            'category' => 'Pribadi',
            'summary' => 'Rahasia',
        ])->assertStatus(403);
        $this->actingAs($viewer)->postJson('/api/v1/bk/sessions', [
            'topic' => 'Konseling Uji',
            'session_date' => '2026-12-05',
        ])->assertStatus(403);
    }

    public function test_bk_cases_sessions_follow_ups_parent_contacts_confidentiality_and_summary(): void
    {
        $school = School::create(['name' => 'SMP LAB Malang', 'npsn' => '20533001']);
        $counselor = $this->createBkCounselor($school, true);
        $viewer = $this->createBkCounselor($school, false);

        $year = AcademicYear::create([
            'school_id' => $school->id,
            'name' => '2026/2027',
            'start_date' => '2026-07-01',
            'end_date' => '2027-06-30',
            'is_active' => true,
        ]);
        $grade7 = GradeLevel::create(['code' => '7', 'name' => 'Kelas VII']);
        $class7A = SchoolClass::create([
            'school_id' => $school->id,
            'academic_year_id' => $year->id,
            'grade_level_id' => $grade7->id,
            'name' => 'VII-A',
            'capacity' => 32,
        ]);

        $guardian = Guardian::create([
            'school_id' => $school->id,
            'full_name' => 'Ibu Sari (Fiktif)',
            'phone' => '081234567000',
            'whatsapp_number' => '081234567000',
        ]);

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
        ClassStudent::create(['class_id' => $class7A->id, 'student_id' => $student->id, 'joined_at' => '2026-07-15']);
        $student->guardians()->attach($guardian->id, ['relationship' => 'ibu', 'is_primary' => true]);

        // 1. Counseling Case CRUD (verifies counselor:id,username SQL fix!)
        $caseSecret = 'Siswa mengalami kesulitan fokus belajar pasca pindah kota.';
        $caseRes = $this->actingAs($counselor)->postJson('/api/v1/bk/cases', [
            'student_id' => $student->id,
            'category' => 'Belajar',
            'summary' => $caseSecret,
        ])->assertStatus(201)
            ->assertJsonPath('data.category', 'Belajar')
            ->assertJsonPath('data.counselor.username', $counselor->username);

        $this->actingAs($counselor)->getJson('/api/v1/bk/cases')
            ->assertStatus(200)
            ->assertJsonPath('data.0.summary_enc', $caseSecret)
            ->assertJsonPath('data.0.is_redacted', false);

        // Read-only viewer sees masked case summary (POP BK confidentiality!)
        $this->actingAs($viewer)->getJson('/api/v1/bk/cases')
            ->assertStatus(200)
            ->assertJsonPath('data.0.summary_enc', '[Terenkripsi - Khusus Guru BK]')
            ->assertJsonPath('data.0.is_redacted', true);

        // 2. Session encrypted at-rest & redacted in audit log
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

        // Viewer gets masked session notes
        $this->actingAs($viewer)->getJson('/api/v1/bk/sessions')
            ->assertStatus(200)
            ->assertJsonPath('data.0.session_notes_enc', '[Terenkripsi - Khusus Guru BK]');

        // 3. Follow-up & Parent Contact (home_visit)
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
            'contact_channel' => 'home_visit',
            'meeting_date' => '2026-12-06',
            'summary' => 'Orang tua mendukung jadwal belajar terstruktur di rumah.',
            'status' => 'selesai',
        ])->assertStatus(201);

        // Students lookup includes guardian_name and class_name
        $this->actingAs($counselor)->getJson('/api/v1/bk/students-lookup')
            ->assertStatus(200)
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.class_name', 'VII-A')
            ->assertJsonPath('data.0.guardian_name', 'Ibu Sari (Fiktif)');

        // POP BK Summary
        $this->actingAs($counselor)->getJson('/api/v1/bk/summary')
            ->assertStatus(200)
            ->assertJsonPath('data.cases_active', 1)
            ->assertJsonPath('data.cases_by_domain.Belajar', 1)
            ->assertJsonPath('data.sessions_individu', 1)
            ->assertJsonPath('data.home_visits_total', 1);

        // Update case status & verify multi-tenant isolation
        $this->actingAs($counselor)->patchJson('/api/v1/bk/cases/'.$caseRes->json('data.id'), [
            'status' => 'selesai',
        ])->assertStatus(200)->assertJsonPath('data.status', 'selesai');

        $schoolB = School::create(['name' => 'SMP LAB B', 'npsn' => '20533002']);
        $counselorB = $this->createBkCounselor($schoolB, true, 'b');

        $this->actingAs($counselorB)->patchJson('/api/v1/bk/cases/'.$caseRes->json('data.id'), [
            'status' => 'aktif',
        ])->assertStatus(404);
        $this->actingAs($counselorB)->deleteJson('/api/v1/bk/sessions/'.$sessionId)->assertStatus(404);

        $this->assertTrue(AuditLog::where('action', 'bk.sessions.viewed')->exists());
    }
}
