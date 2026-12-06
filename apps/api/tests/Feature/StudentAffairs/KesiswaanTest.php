<?php

namespace Tests\Feature\StudentAffairs;

use App\Models\AcademicYear;
use App\Models\GradeLevel;
use App\Models\Permission;
use App\Models\Role;
use App\Models\School;
use App\Models\SchoolClass;
use App\Models\Student;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Tests\TestCase;

class KesiswaanTest extends TestCase
{
    use RefreshDatabase;

    private function createKesiswaanAdmin(School $school): User
    {
        $role = Role::ensureSystemRole('student_affairs', 'Admin Kesiswaan');
        foreach (['student.point.read', 'student.point.write', 'master.student.read', 'master.student.write'] as $code) {
            $perm = Permission::firstOrCreate(['code' => $code], ['description' => $code]);
            $role->permissions()->syncWithoutDetaching([$perm->id]);
        }

        $user = User::create([
            'school_id' => $school->id,
            'username' => 'kesiswaan_test_admin',
            'email' => 'kesiswaan_test@smplab.sch.id',
            'password_hash' => Hash::make('Password123!'),
            'status' => 'active',
            'must_change_password' => false,
        ]);
        $user->roles()->attach($role->id);

        return $user;
    }

    public function test_kesiswaan_requires_auth_and_permission(): void
    {
        $this->getJson('/api/v1/kesiswaan/students-lookup')->assertStatus(401);

        $school = School::create(['name' => 'SMP LAB Malang', 'npsn' => '20533001']);
        $role = Role::ensureSystemRole('guest', 'Tamu');
        $guest = User::create([
            'school_id' => $school->id,
            'username' => 'guest_kesiswaan_403',
            'email' => 'guest_kesiswaan_403@smplab.sch.id',
            'password_hash' => Hash::make('Password123!'),
            'status' => 'active',
            'must_change_password' => false,
        ]);
        $guest->roles()->attach($role->id);

        $this->actingAs($guest)->getJson('/api/v1/kesiswaan/students-lookup')->assertStatus(403);
    }

    public function test_kesiswaan_promote_graduate_mutation_scholarship_and_organization(): void
    {
        $school = School::create(['name' => 'SMP LAB Malang', 'npsn' => '20533001']);
        $admin = $this->createKesiswaanAdmin($school);

        $year = AcademicYear::create([
            'school_id' => $school->id,
            'name' => '2026/2027',
            'start_date' => '2026-07-01',
            'end_date' => '2027-06-30',
            'is_active' => true,
        ]);

        $grade8 = GradeLevel::create([
            'school_id' => $school->id,
            'name' => 'Kelas 8',
            'sort_order' => 8,
        ]);

        $class8 = SchoolClass::create([
            'school_id' => $school->id,
            'academic_year_id' => $year->id,
            'grade_level_id' => $grade8->id,
            'name' => '8A',
            'capacity' => 32,
        ]);

        $student = Student::create([
            'school_id' => $school->id,
            'nis' => '202600100',
            'nisn' => '0012345678',
            'nik_enc' => '3573010101120001',
            'full_name' => 'Aisyah Putri',
            'gender' => 'P',
            'birth_place' => 'Malang',
            'birth_date' => '2013-03-10',
            'entry_date' => '2026-07-15',
            'status' => 'aktif',
        ]);

        // Promote
        $this->actingAs($admin)->postJson('/api/v1/kesiswaan/promote', [
            'student_id' => $student->id,
            'target_class_id' => $class8->id,
        ])->assertStatus(201);

        // Scholarship
        $this->actingAs($admin)->postJson('/api/v1/kesiswaan/scholarships', [
            'student_id' => $student->id,
            'program_name' => 'Beasiswa Prestasi Akademik',
            'provider' => 'Yayasan UM',
            'amount' => 1500000,
        ])->assertStatus(201);

        // Organization
        $this->actingAs($admin)->postJson('/api/v1/kesiswaan/organizations', [
            'student_id' => $student->id,
            'organization_name' => 'OSIS',
            'position' => 'Ketua OSIS',
        ])->assertStatus(201);

        // Graduate -> updates status & creates alumni
        $this->actingAs($admin)->postJson('/api/v1/kesiswaan/graduate', [
            'student_id' => $student->id,
            'graduation_year' => 2027,
            'next_institution' => 'SMA Negeri 1 Malang',
        ])->assertStatus(201);

        $this->assertDatabaseHas('students', ['id' => $student->id, 'status' => 'lulus']);
        $this->assertDatabaseHas('alumni', ['student_id' => $student->id, 'next_institution' => 'SMA Negeri 1 Malang']);

        // Mutation
        $this->actingAs($admin)->postJson('/api/v1/kesiswaan/mutations', [
            'student_id' => $student->id,
            'mutation_type' => 'keluar',
            'mutation_date' => '2026-12-05',
            'origin_or_target_school' => 'SMPN 3 Malang',
        ])->assertStatus(201);
    }

    public function test_kesiswaan_family_crud(): void
    {
        $school = School::create(['name' => 'SMP LAB Malang', 'npsn' => '20533001']);
        $admin = $this->createKesiswaanAdmin($school);

        $student = Student::create([
            'school_id' => $school->id,
            'nis' => '20260099',
            'nisn' => '0099202601',
            'nik_enc' => '3573010101120001',
            'full_name' => 'Ananda Fajar',
            'gender' => 'L',
            'birth_place' => 'Malang',
            'birth_date' => '2013-05-12',
            'entry_date' => '2026-07-15',
            'status' => 'aktif',
        ]);

        $res = $this->actingAs($admin)->postJson('/api/v1/kesiswaan/families', [
            'student_id' => $student->id,
            'guardian_name' => 'Hendra Wijaya',
            'relationship' => 'ayah',
            'phone' => '081234567890',
            'occupation' => 'Wiraswasta',
            'is_primary' => true,
            'child_order' => 1,
            'siblings_count' => 2,
        ])->assertStatus(201);

        $guardianId = $res->json('data.guardians.0.id');
        $this->assertNotEmpty($guardianId);
        $this->assertDatabaseHas('guardians', [
            'id' => $guardianId,
            'full_name' => 'Hendra Wijaya',
        ]);
        $this->assertDatabaseHas('student_guardians', [
            'student_id' => $student->id,
            'guardian_id' => $guardianId,
            'relationship' => 'ayah',
            'is_primary' => true,
        ]);

        $this->actingAs($admin)
            ->getJson('/api/v1/kesiswaan/families')
            ->assertStatus(200)
            ->assertJsonFragment(['full_name' => 'Hendra Wijaya']);

        $this->actingAs($admin)
            ->deleteJson("/api/v1/kesiswaan/families/{$student->id}/guardians/{$guardianId}")
            ->assertStatus(200);

        $this->assertDatabaseMissing('student_guardians', [
            'student_id' => $student->id,
            'guardian_id' => $guardianId,
        ]);
    }
}
