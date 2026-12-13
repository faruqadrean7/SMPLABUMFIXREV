<?php

namespace Tests\Feature\StudentAffairs;

use App\Models\AcademicYear;
use App\Models\AuditLog;
use App\Models\Extracurricular;
use App\Models\Permission;
use App\Models\ReportCard;
use App\Models\Role;
use App\Models\School;
use App\Models\Semester;
use App\Models\Student;
use App\Models\Teacher;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Str;
use Tests\TestCase;

class EkskulWorkspaceTest extends TestCase
{
    use RefreshDatabase;

    private function createEkskulAdmin(School $school, string $suffix = 'test'): User
    {
        $role = Role::ensureSystemRole('ekstrakurikuler_staff', 'Admin Ekstrakurikuler');
        $perm = Permission::firstOrCreate(['code' => 'ekstrakurikuler.manage'], ['description' => 'Manage Ekstrakurikuler']);
        $role->permissions()->syncWithoutDetaching([$perm->id]);

        $user = User::create([
            'school_id' => $school->id,
            'username' => "ekskul_admin_{$suffix}",
            'email' => "ekskul_admin_{$suffix}@smplab.sch.id",
            'password_hash' => Hash::make('Password123!'),
            'status' => 'active',
            'must_change_password' => false,
        ]);
        $user->roles()->attach($role->id);

        return $user;
    }

    private function createSampleStudent(School $school, string $nis = '202613001', string $name = 'Dimas Pratama Fiktif', ?User $user = null): Student
    {
        $clean = preg_replace('/\D/', '', $nis);
        $tail7 = str_pad(substr($clean, -7), 7, '0', STR_PAD_LEFT);
        $tail6 = str_pad(substr($clean, -6), 6, '0', STR_PAD_LEFT);

        return Student::create([
            'school_id' => $school->id,
            'user_id' => $user?->id,
            'nisn' => '009'.$tail7,
            'nis' => $nis,
            'full_name' => $name,
            'gender' => 'L',
            'birth_place' => 'Malang',
            'birth_date' => '2013-03-20',
            'religion' => 'Islam',
            'address' => 'Jl. Pramuka No. 13, Malang',
            'nik_enc' => '3573010101'.$tail6,
            'entry_date' => '2026-07-15',
            'status' => 'active',
        ]);
    }

    public function test_ekskul_requires_auth_and_permission(): void
    {
        $this->getJson('/api/v1/ekskul/members')->assertStatus(401);
        $this->getJson('/api/v1/ekskul/summary')->assertStatus(401);
        $this->postJson('/api/v1/ekskul/journals', [])->assertStatus(401);

        $school = School::create(['name' => 'SMP LAB Malang', 'npsn' => '20533001']);
        $role = Role::ensureSystemRole('guest', 'Tamu');
        $guest = User::create([
            'school_id' => $school->id,
            'username' => 'guest_ekskul_403',
            'email' => 'guest_ekskul_403@smplab.sch.id',
            'password_hash' => Hash::make('Password123!'),
            'status' => 'active',
            'must_change_password' => false,
        ]);
        $guest->roles()->attach($role->id);

        $this->actingAs($guest)->getJson('/api/v1/ekskul/members')->assertStatus(403);
        $this->actingAs($guest)->getJson('/api/v1/ekskul/summary')->assertStatus(403);
    }

    public function test_ekskul_members_journals_and_achievements_crud(): void
    {
        $school = School::create(['name' => 'SMP LAB Malang', 'npsn' => '20533001']);
        $admin = $this->createEkskulAdmin($school);

        $ekskul = Extracurricular::create([
            'school_id' => $school->id,
            'name' => 'Pramuka Inti',
            'category' => 'kepanduan',
            'quota' => 40,
            'schedule_day' => 'Jumat',
            'schedule_time' => '15:00',
            'is_active' => true,
        ]);

        $student = $this->createSampleStudent($school);

        $this->actingAs($admin)->postJson('/api/v1/ekskul/members', [
            'extracurricular_id' => $ekskul->id,
            'student_id' => $student->id,
            'role' => 'ketua',
            'joined_at' => '2026-07-20',
        ])->assertStatus(201)->assertJsonPath('data.role', 'ketua');

        $this->actingAs($admin)->postJson('/api/v1/ekskul/journals', [
            'extracurricular_id' => $ekskul->id,
            'session_date' => '2026-12-05',
            'activity' => 'Latihan Pionering & Tali Temali',
            'present_count' => 28,
            'notes' => 'Latihan berjalan tertib.',
        ])->assertStatus(201)->assertJsonPath('data.activity', 'Latihan Pionering & Tali Temali');

        $achRes = $this->actingAs($admin)->postJson('/api/v1/ekskul/achievements', [
            'extracurricular_id' => $ekskul->id,
            'student_id' => $student->id,
            'title' => 'Juara 1 Lomba Pionering Tingkat Kota',
            'level' => 'kota',
            'grade' => 'A',
            'certificate_number' => 'SERT/EKS/2026/001',
            'issued_date' => '2026-12-05',
            'sync_member_grade' => true,
        ])->assertStatus(201)->assertJsonPath('data.certificate_number', 'SERT/EKS/2026/001');

        $this->actingAs($admin)->getJson('/api/v1/ekskul/lookups')->assertStatus(200);
        $this->actingAs($admin)->getJson('/api/v1/ekskul/members')->assertStatus(200)->assertJsonCount(1, 'data');
        $this->actingAs($admin)->getJson('/api/v1/ekskul/journals')->assertStatus(200)->assertJsonCount(1, 'data');
        $this->actingAs($admin)->getJson('/api/v1/ekskul/achievements')->assertStatus(200)->assertJsonCount(1, 'data');

        $this->actingAs($admin)->getJson('/api/v1/ekskul/summary')
            ->assertStatus(200)
            ->assertJsonPath('data.extracurriculars_total', 1)
            ->assertJsonPath('data.members_active_total', 1)
            ->assertJsonPath('data.ungraded_members_total', 0)
            ->assertJsonPath('data.journals_total', 1)
            ->assertJsonPath('data.achievements_total', 1);

        $achId = $achRes->json('data.id');
        $this->actingAs($admin)->patchJson("/api/v1/ekskul/achievements/{$achId}", [
            'level' => 'provinsi',
        ])->assertStatus(200)->assertJsonPath('data.level', 'provinsi');

        $this->actingAs($admin)->deleteJson("/api/v1/ekskul/achievements/{$achId}")->assertStatus(200);
        $this->assertTrue(AuditLog::where('action', 'ekskul.achievement.created')->exists());
    }

    public function test_ekskul_staff_can_manage_master_extracurriculars_and_assign_coach(): void
    {
        $school = School::create(['name' => 'SMP LAB Malang', 'npsn' => '20533002']);
        $admin = $this->createEkskulAdmin($school, 'master');

        $coachUser = User::create([
            'school_id' => $school->id,
            'username' => 'pembina_tari_test',
            'email' => 'pembina_tari_test@smplab.sch.id',
            'password_hash' => Hash::make('Password123!'),
            'status' => 'active',
        ]);
        $coach = Teacher::create([
            'school_id' => $school->id,
            'user_id' => $coachUser->id,
            'nip' => '198802022015012001',
            'full_name' => 'Ibu Ratna Sari Fiktif',
            'gender' => 'P',
            'status' => 'active',
        ]);

        // Verify role ekstrakurikuler_staff / permission ekstrakurikuler.manage can access master CRUD
        $masterRes = $this->actingAs($admin)->postJson('/api/v1/extracurriculars', [
            'name' => 'Seni Tari Tradisional',
            'category' => 'seni',
            'quota' => 20,
            'schedule_day' => 'Rabu',
            'schedule_time' => '15:00',
            'is_active' => true,
        ])->assertStatus(201);

        $ekskulId = $masterRes->json('data.id');

        $this->actingAs($admin)->patchJson("/api/v1/ekskul/branches/{$ekskulId}/coach", [
            'coach_id' => $coach->id,
        ])->assertStatus(200)->assertJsonPath('data.coach_id', $coach->id);
    }

    public function test_ekskul_member_duplicate_quota_and_locked_report_card_guards(): void
    {
        $school = School::create(['name' => 'SMP LAB Malang', 'npsn' => '20533003']);
        $admin = $this->createEkskulAdmin($school, 'guards');

        $ekskul = Extracurricular::create([
            'school_id' => $school->id,
            'name' => 'Klub Robotik',
            'category' => 'sains',
            'quota' => 1,
            'is_active' => true,
        ]);

        $student1 = $this->createSampleStudent($school, '202613011', 'Siswa Satu Fiktif');
        $student2 = $this->createSampleStudent($school, '202613012', 'Siswa Dua Fiktif');

        $mem1Res = $this->actingAs($admin)->postJson('/api/v1/ekskul/members', [
            'extracurricular_id' => $ekskul->id,
            'student_id' => $student1->id,
            'role' => 'anggota',
        ])->assertStatus(201);

        // Duplicate active registration rejected
        $this->actingAs($admin)->postJson('/api/v1/ekskul/members', [
            'extracurricular_id' => $ekskul->id,
            'student_id' => $student1->id,
        ])->assertStatus(422);

        // Quota full rejected
        $this->actingAs($admin)->postJson('/api/v1/ekskul/members', [
            'extracurricular_id' => $ekskul->id,
            'student_id' => $student2->id,
        ])->assertStatus(422);

        // Deactivate student 1 frees quota for student 2
        $mem1Id = $mem1Res->json('data.id');
        $this->actingAs($admin)->patchJson("/api/v1/ekskul/members/{$mem1Id}", [
            'status' => 'nonaktif',
        ])->assertStatus(200);

        $this->actingAs($admin)->postJson('/api/v1/ekskul/members', [
            'extracurricular_id' => $ekskul->id,
            'student_id' => $student2->id,
        ])->assertStatus(201);

        // Locked report card rejects final_grade change
        $ay = AcademicYear::create([
            'name' => '2026/2027',
            'start_date' => '2026-07-01',
            'end_date' => '2027-06-30',
            'is_active' => true,
        ]);
        $sem = Semester::create([
            'academic_year_id' => $ay->id,
            'name' => 'Ganjil',
            'semester' => 'ganjil',
            'start_date' => '2026-07-01',
            'end_date' => '2026-12-31',
            'is_active' => true,
        ]);
        ReportCard::create([
            'student_id' => $student1->id,
            'semester_id' => $sem->id,
            'status' => 'locked',
            'locked_at' => now(),
            'verify_token' => Str::random(32),
            'data_snapshot' => ['extracurriculars' => []],
        ]);

        $this->actingAs($admin)->patchJson("/api/v1/ekskul/members/{$mem1Id}", [
            'final_grade' => 'A',
        ])->assertStatus(422);

        $this->actingAs($admin)->deleteJson("/api/v1/ekskul/members/{$mem1Id}")->assertStatus(200);
    }

    public function test_ekskul_journal_roll_call_student_portal_attendance_rate_and_school_isolation(): void
    {
        $schoolA = School::create(['name' => 'SMP LAB A', 'npsn' => '20533021']);
        $schoolB = School::create(['name' => 'SMP LAB B', 'npsn' => '20533022']);
        $adminA = $this->createEkskulAdmin($schoolA, 'school_a');
        $adminB = $this->createEkskulAdmin($schoolB, 'school_b');

        $roleStudent = Role::ensureSystemRole('student', 'Siswa');
        $studentUserA = User::create([
            'school_id' => $schoolA->id,
            'username' => 'siswa_ekskul_a',
            'email' => 'siswa_ekskul_a@smplab.sch.id',
            'password_hash' => Hash::make('Password123!'),
            'status' => 'active',
        ]);
        $studentUserA->roles()->attach($roleStudent->id);
        $studentA = $this->createSampleStudent($schoolA, '202613021', 'Siswa Sekolah A', $studentUserA);

        $ekskulA = Extracurricular::create([
            'school_id' => $schoolA->id,
            'name' => 'Paskibra A',
            'category' => 'kedisiplinan',
            'quota' => 25,
            'is_active' => true,
        ]);
        $ekskulB = Extracurricular::create([
            'school_id' => $schoolB->id,
            'name' => 'Paskibra B',
            'category' => 'kedisiplinan',
            'quota' => 25,
            'is_active' => true,
        ]);

        $memA = $this->actingAs($adminA)->postJson('/api/v1/ekskul/members', [
            'extracurricular_id' => $ekskulA->id,
            'student_id' => $studentA->id,
        ])->assertStatus(201);

        // Structured roll-call: 1 hadir, 1 alpha => 50% attendance_rate in student portal
        $j1 = $this->actingAs($adminA)->postJson('/api/v1/ekskul/journals', [
            'extracurricular_id' => $ekskulA->id,
            'session_date' => '2026-12-01',
            'activity' => 'Pertemuan 1',
            'records' => [['student_id' => $studentA->id, 'status' => 'hadir']],
        ])->assertStatus(201)->assertJsonPath('data.attendance.present_count', 1);

        $this->actingAs($adminA)->postJson('/api/v1/ekskul/journals', [
            'extracurricular_id' => $ekskulA->id,
            'session_date' => '2026-12-08',
            'activity' => 'Pertemuan 2',
            'records' => [['student_id' => $studentA->id, 'status' => 'alpha']],
        ])->assertStatus(201)->assertJsonPath('data.attendance.present_count', 0);

        // Student portal computes 50% and does NOT leak school B extracurricular
        $portalRes = $this->actingAs($studentUserA, 'sanctum')
            ->getJson('/api/v1/me/extracurriculars')
            ->assertStatus(200)
            ->assertJsonPath('data.myExtracurriculars.0.attendance_rate', '50%')
            ->assertJsonCount(0, 'data.availableExtracurriculars');

        $this->assertSame('Paskibra A', $portalRes->json('data.myExtracurriculars.0.name'));

        // Cross-school self-registration rejected with 403
        $this->actingAs($studentUserA, 'sanctum')
            ->postJson('/api/v1/me/extracurriculars/register', [
                'extracurricular_id' => $ekskulB->id,
            ])
            ->assertStatus(403);

        // Cross-school admin mutations return 404
        $memAId = $memA->json('data.id');
        $j1Id = $j1->json('data.id');
        $this->actingAs($adminB)->getJson('/api/v1/ekskul/members')->assertStatus(200)->assertJsonCount(0, 'data');
        $this->actingAs($adminB)->patchJson("/api/v1/ekskul/members/{$memAId}", ['role' => 'ketua'])->assertStatus(404);
        $this->actingAs($adminB)->deleteJson("/api/v1/ekskul/journals/{$j1Id}")->assertStatus(404);
    }
}
