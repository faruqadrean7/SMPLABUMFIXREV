<?php

namespace Tests\Feature\StudentAffairs;

use App\Models\AcademicYear;
use App\Models\ClassStudent;
use App\Models\GradeLevel;
use App\Models\Permission;
use App\Models\Role;
use App\Models\School;
use App\Models\SchoolClass;
use App\Models\Student;
use App\Models\Teacher;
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

    public function test_kesiswaan_cross_school_idor_and_promote_target_class_403(): void
    {
        $schoolA = School::create(['name' => 'SMP LAB A', 'npsn' => '20533011']);
        $schoolB = School::create(['name' => 'SMP LAB B', 'npsn' => '20533012']);
        $adminA = $this->createKesiswaanAdmin($schoolA);

        $yearB = AcademicYear::create([
            'school_id' => $schoolB->id,
            'name' => '2026/2027-B',
            'start_date' => '2026-07-01',
            'end_date' => '2027-06-30',
            'is_active' => true,
        ]);
        $gradeB = GradeLevel::create([
            'school_id' => $schoolB->id,
            'name' => 'Kelas 8 B',
            'sort_order' => 8,
        ]);
        $classB = SchoolClass::create([
            'school_id' => $schoolB->id,
            'academic_year_id' => $yearB->id,
            'grade_level_id' => $gradeB->id,
            'name' => '8B-LUAR',
            'capacity' => 30,
        ]);

        $studentA = Student::create([
            'school_id' => $schoolA->id,
            'nis' => '202611101',
            'nisn' => '0011122201',
            'nik_enc' => '3573010101120011',
            'full_name' => 'Siswa Sekolah A',
            'gender' => 'L',
            'birth_place' => 'Malang',
            'birth_date' => '2013-02-01',
            'entry_date' => '2026-07-15',
            'status' => 'aktif',
        ]);

        $studentB = Student::create([
            'school_id' => $schoolB->id,
            'nis' => '202622201',
            'nisn' => '0022233301',
            'nik_enc' => '3573010101120022',
            'full_name' => 'Siswa Sekolah B',
            'gender' => 'P',
            'birth_place' => 'Surabaya',
            'birth_date' => '2013-04-12',
            'entry_date' => '2026-07-15',
            'status' => 'aktif',
        ]);

        // Cross-school promote target_class_id must return 403
        $this->actingAs($adminA)->postJson('/api/v1/kesiswaan/promote', [
            'student_id' => $studentA->id,
            'target_class_id' => $classB->id,
        ])->assertStatus(403);

        // Cross-school profile update & card-pdf must return 403
        $this->actingAs($adminA)->patchJson("/api/v1/kesiswaan/students/{$studentB->id}/profile", [
            'address' => 'Alamat Ilegal',
        ])->assertStatus(403);

        $this->actingAs($adminA)->get("/api/v1/kesiswaan/students/{$studentB->id}/card-pdf")
            ->assertStatus(403);
    }

    public function test_kesiswaan_student_address_education_update_and_card_pdf(): void
    {
        $school = School::create(['name' => 'SMP LAB Malang', 'npsn' => '20533001']);
        $admin = $this->createKesiswaanAdmin($school);

        $teacher = Teacher::create([
            'school_id' => $school->id,
            'full_name' => 'Dra. Nurul Hidayah',
            'status' => 'tetap',
        ]);
        $year = AcademicYear::create([
            'school_id' => $school->id,
            'name' => '2026/2027',
            'start_date' => '2026-07-01',
            'end_date' => '2027-06-30',
            'is_active' => true,
        ]);
        $grade = GradeLevel::create([
            'school_id' => $school->id,
            'name' => 'Kelas 7',
            'sort_order' => 7,
        ]);
        $class = SchoolClass::create([
            'school_id' => $school->id,
            'academic_year_id' => $year->id,
            'grade_level_id' => $grade->id,
            'homeroom_teacher_id' => $teacher->id,
            'name' => '7A',
            'capacity' => 32,
        ]);

        $student = Student::create([
            'school_id' => $school->id,
            'nis' => '202600501',
            'nisn' => '0055566601',
            'nik_enc' => '3573010101120055',
            'full_name' => 'Nadia Kusuma',
            'gender' => 'P',
            'birth_place' => 'Malang',
            'birth_date' => '2014-01-20',
            'entry_date' => '2026-07-15',
            'status' => 'aktif',
        ]);

        $this->actingAs($admin)->postJson('/api/v1/kesiswaan/promote', [
            'student_id' => $student->id,
            'target_class_id' => $class->id,
        ])->assertStatus(201);

        $this->actingAs($admin)->patchJson("/api/v1/kesiswaan/students/{$student->id}/profile", [
            'address' => 'Jl. Veteran No. 12',
            'whatsapp_number' => '081234560000',
            'origin_school_name' => 'SDN Percobaan 1 Malang',
            'ijazah_number' => 'DN-05-SD-123456',
            'sd_study_duration_years' => 6,
        ])->assertStatus(200)
            ->assertJsonPath('data.address', 'Jl. Veteran No. 12')
            ->assertJsonPath('data.origin_school_name', 'SDN Percobaan 1 Malang')
            ->assertJsonPath('data.ijazah_number', 'DN-05-SD-123456');

        // Summary & class histories with academic year and homeroom teacher
        $this->actingAs($admin)->getJson('/api/v1/kesiswaan/summary')
            ->assertStatus(200)
            ->assertJsonPath('data.active_students', 1);

        $this->actingAs($admin)->getJson('/api/v1/kesiswaan/class-histories')
            ->assertStatus(200)
            ->assertJsonFragment(['name' => '7A'])
            ->assertJsonFragment(['full_name' => 'Dra. Nurul Hidayah']);

        // Student Card PDF
        $pdfRes = $this->actingAs($admin)->get("/api/v1/kesiswaan/students/{$student->id}/card-pdf");
        $pdfRes->assertStatus(200);
        $this->assertStringContainsString('application/pdf', (string) $pdfRes->headers->get('Content-Type'));
        $this->assertStringStartsWith('%PDF', $pdfRes->getContent());
    }

    public function test_kesiswaan_mutation_out_deactivates_class_and_user_and_crud(): void
    {
        $school = School::create(['name' => 'SMP LAB Malang', 'npsn' => '20533001']);
        $admin = $this->createKesiswaanAdmin($school);

        $studentUser = User::create([
            'school_id' => $school->id,
            'username' => 'siswa_mutasi_01',
            'email' => 'siswa_mutasi@smplab.sch.id',
            'password_hash' => Hash::make('Password123!'),
            'status' => 'active',
            'must_change_password' => false,
        ]);
        $year = AcademicYear::create([
            'school_id' => $school->id,
            'name' => '2026/2027',
            'start_date' => '2026-07-01',
            'end_date' => '2027-06-30',
            'is_active' => true,
        ]);
        $grade = GradeLevel::create([
            'school_id' => $school->id,
            'name' => 'Kelas 8',
            'sort_order' => 8,
        ]);
        $class = SchoolClass::create([
            'school_id' => $school->id,
            'academic_year_id' => $year->id,
            'grade_level_id' => $grade->id,
            'name' => '8B',
            'capacity' => 30,
        ]);
        $student = Student::create([
            'school_id' => $school->id,
            'user_id' => $studentUser->id,
            'nis' => '202600701',
            'nisn' => '0077788801',
            'nik_enc' => '3573010101120077',
            'full_name' => 'Dimas Saputra',
            'gender' => 'L',
            'birth_place' => 'Malang',
            'birth_date' => '2013-08-10',
            'entry_date' => '2026-07-15',
            'status' => 'aktif',
        ]);
        ClassStudent::create([
            'class_id' => $class->id,
            'student_id' => $student->id,
            'joined_at' => '2026-07-15',
        ]);

        $mutRes = $this->actingAs($admin)->postJson('/api/v1/kesiswaan/mutations', [
            'student_id' => $student->id,
            'mutation_type' => 'keluar',
            'mutation_date' => '2026-12-10',
            'origin_or_target_school' => 'SMPN 5 Malang',
            'sk_number' => 'SK-MUT/2026/10',
            'reason' => 'Mengikuti kepindahan orang tua',
            'status' => 'selesai',
        ])->assertStatus(201);
        $mutId = $mutRes->json('data.id');

        $this->assertDatabaseHas('students', [
            'id' => $student->id,
            'status' => 'pindah',
            'mutation_destination' => 'SMPN 5 Malang',
        ]);
        $this->assertDatabaseHas('users', [
            'id' => $studentUser->id,
            'status' => 'inactive',
        ]);
        $this->assertDatabaseMissing('class_students', [
            'student_id' => $student->id,
            'left_at' => null,
        ]);

        $this->actingAs($admin)->patchJson("/api/v1/kesiswaan/mutations/{$mutId}", [
            'origin_or_target_school' => 'SMPN 4 Malang',
        ])->assertStatus(200)->assertJsonPath('data.origin_or_target_school', 'SMPN 4 Malang');

        $this->actingAs($admin)->deleteJson("/api/v1/kesiswaan/mutations/{$mutId}")
            ->assertStatus(200);
    }

    public function test_kesiswaan_scholarship_organization_alumni_crud_and_graduate_sync(): void
    {
        $school = School::create(['name' => 'SMP LAB Malang', 'npsn' => '20533001']);
        $admin = $this->createKesiswaanAdmin($school);

        $student = Student::create([
            'school_id' => $school->id,
            'nis' => '202600801',
            'nisn' => '0088899901',
            'nik_enc' => '3573010101120088',
            'full_name' => 'Rizky Pratama',
            'gender' => 'L',
            'birth_place' => 'Malang',
            'birth_date' => '2012-11-11',
            'entry_date' => '2024-07-15',
            'status' => 'aktif',
        ]);

        // Scholarship update & delete
        $schRes = $this->actingAs($admin)->postJson('/api/v1/kesiswaan/scholarships', [
            'student_id' => $student->id,
            'program_name' => 'PIP Kemendikbud',
            'provider' => 'Kemendikdasmen',
            'amount' => 750000,
        ])->assertStatus(201);
        $schId = $schRes->json('data.id');

        $this->actingAs($admin)->patchJson("/api/v1/kesiswaan/scholarships/{$schId}", [
            'amount' => 1000000,
            'status' => 'selesai',
        ])->assertStatus(200)->assertJsonPath('data.status', 'selesai');
        $this->actingAs($admin)->deleteJson("/api/v1/kesiswaan/scholarships/{$schId}")->assertStatus(200);

        // Organization update & delete
        $orgRes = $this->actingAs($admin)->postJson('/api/v1/kesiswaan/organizations', [
            'student_id' => $student->id,
            'organization_name' => 'OSIS',
            'position' => 'Sekretaris',
        ])->assertStatus(201);
        $orgId = $orgRes->json('data.id');

        $this->actingAs($admin)->patchJson("/api/v1/kesiswaan/organizations/{$orgId}", [
            'position' => 'Ketua OSIS',
            'status' => 'purna',
        ])->assertStatus(200)->assertJsonPath('data.position', 'Ketua OSIS');
        $this->actingAs($admin)->deleteJson("/api/v1/kesiswaan/organizations/{$orgId}")->assertStatus(200);

        // Graduate syncs ijazah_number, graduation_year, graduation_destination & creates alumni
        $gradRes = $this->actingAs($admin)->postJson('/api/v1/kesiswaan/graduate', [
            'student_id' => $student->id,
            'graduation_year' => 2027,
            'next_institution' => 'SMAN 3 Malang',
            'ijazah_number' => 'DN-05-SMP-777001',
        ])->assertStatus(201);
        $alumniId = $gradRes->json('data.id');

        $this->assertDatabaseHas('students', [
            'id' => $student->id,
            'status' => 'lulus',
            'graduation_year' => 2027,
            'graduation_destination' => 'SMAN 3 Malang',
            'ijazah_number' => 'DN-05-SMP-777001',
        ]);

        $this->actingAs($admin)->patchJson("/api/v1/kesiswaan/alumni/{$alumniId}", [
            'next_institution' => 'SMAN 1 Malang',
            'current_status' => 'lanjut_studi',
        ])->assertStatus(200)->assertJsonPath('data.next_institution', 'SMAN 1 Malang');

        $this->actingAs($admin)->deleteJson("/api/v1/kesiswaan/alumni/{$alumniId}")->assertStatus(200);
    }
}
