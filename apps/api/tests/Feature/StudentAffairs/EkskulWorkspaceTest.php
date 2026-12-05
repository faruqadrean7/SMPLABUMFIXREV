<?php

namespace Tests\Feature\StudentAffairs;

use App\Models\AuditLog;
use App\Models\Extracurricular;
use App\Models\Permission;
use App\Models\Role;
use App\Models\School;
use App\Models\Student;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Tests\TestCase;

class EkskulWorkspaceTest extends TestCase
{
    use RefreshDatabase;

    private function createEkskulAdmin(School $school): User
    {
        $role = Role::ensureSystemRole('ekstrakurikuler_staff', 'Admin Ekstrakurikuler');
        $perm = Permission::firstOrCreate(['code' => 'ekstrakurikuler.manage'], ['description' => 'Manage Ekstrakurikuler']);
        $role->permissions()->syncWithoutDetaching([$perm->id]);

        $user = User::create([
            'school_id' => $school->id,
            'username' => 'ekskul_admin_test',
            'email' => 'ekskul_admin_test@smplab.sch.id',
            'password_hash' => Hash::make('Password123!'),
            'status' => 'active',
            'must_change_password' => false,
        ]);
        $user->roles()->attach($role->id);

        return $user;
    }

    public function test_ekskul_requires_auth_and_permission(): void
    {
        $this->getJson('/api/v1/ekskul/members')->assertStatus(401);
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

        $student = Student::create([
            'school_id' => $school->id,
            'nisn' => '0091234577',
            'nis' => '202613001',
            'full_name' => 'Dimas Pratama Fiktif',
            'gender' => 'L',
            'birth_place' => 'Malang',
            'birth_date' => '2013-03-20',
            'religion' => 'Islam',
            'address' => 'Jl. Pramuka No. 13, Malang',
            'nik_enc' => '3573010101120077',
            'entry_date' => '2026-07-15',
            'status' => 'active',
        ]);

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

        $this->actingAs($admin)->postJson('/api/v1/ekskul/achievements', [
            'extracurricular_id' => $ekskul->id,
            'student_id' => $student->id,
            'title' => 'Juara 1 Lomba Pionering Tingkat Kota',
            'level' => 'kota',
            'grade' => 'A',
            'certificate_number' => 'SERT/EKS/2026/001',
            'issued_date' => '2026-12-05',
        ])->assertStatus(201)->assertJsonPath('data.certificate_number', 'SERT/EKS/2026/001');

        $this->actingAs($admin)->getJson('/api/v1/ekskul/lookups')->assertStatus(200);
        $this->actingAs($admin)->getJson('/api/v1/ekskul/members')->assertStatus(200)->assertJsonCount(1, 'data');
        $this->actingAs($admin)->getJson('/api/v1/ekskul/journals')->assertStatus(200)->assertJsonCount(1, 'data');
        $this->actingAs($admin)->getJson('/api/v1/ekskul/achievements')->assertStatus(200)->assertJsonCount(1, 'data');

        $this->assertTrue(AuditLog::where('action', 'ekskul.achievement.created')->exists());
    }
}
