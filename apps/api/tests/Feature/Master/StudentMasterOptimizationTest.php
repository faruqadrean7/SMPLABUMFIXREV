<?php

namespace Tests\Feature\Master;

use App\Models\AcademicYear;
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
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Hash;
use Tests\TestCase;

class StudentMasterOptimizationTest extends TestCase
{
    use RefreshDatabase;

    private function createMasterAdmin(School $school): User
    {
        $role = Role::ensureSystemRole('admin_tu', 'Admin Tata Usaha');
        $readPerm = Permission::firstOrCreate(['code' => 'master.student.read'], ['description' => 'Read Students']);
        $writePerm = Permission::firstOrCreate(['code' => 'master.student.write'], ['description' => 'Write Students']);
        $role->permissions()->syncWithoutDetaching([$readPerm->id, $writePerm->id]);

        $user = User::create([
            'school_id' => $school->id,
            'username' => 'master_opt_admin',
            'email' => 'master_opt_admin@smplab.sch.id',
            'password_hash' => Hash::make('Password123!'),
            'status' => 'active',
            'must_change_password' => false,
        ]);
        $user->roles()->attach($role->id);

        return $user;
    }

    public function test_student_filters_birth_month_status_normalization_and_sorting(): void
    {
        $school = School::create(['name' => 'SMP LAB Malang', 'npsn' => '20533001']);
        $admin = $this->createMasterAdmin($school);

        $year = AcademicYear::create([
            'school_id' => $school->id,
            'name' => '2026/2027',
            'start_date' => '2026-07-01',
            'end_date' => '2027-06-30',
            'is_active' => true,
        ]);
        $grade7 = GradeLevel::create(['school_id' => $school->id, 'name' => 'Kelas 7', 'sort_order' => 7]);
        $class7A = SchoolClass::create([
            'school_id' => $school->id,
            'academic_year_id' => $year->id,
            'grade_level_id' => $grade7->id,
            'name' => '7A',
            'capacity' => 32,
        ]);

        $s1 = Student::create([
            'school_id' => $school->id,
            'nis' => '2026001',
            'nisn' => '0090000001',
            'nik_enc' => '3573010101130001',
            'full_name' => 'Siswa Desember',
            'gender' => 'L',
            'birth_place' => 'Malang',
            'birth_date' => '2013-12-05',
            'religion' => 'Islam',
            'address' => 'Jl. Contoh 1',
            'entry_date' => '2026-07-15',
            'status' => 'aktif',
        ]);
        ClassStudent::create(['class_id' => $class7A->id, 'student_id' => $s1->id, 'joined_at' => '2026-07-15']);

        Student::create([
            'school_id' => $school->id,
            'nis' => '2026002',
            'nisn' => '0090000002',
            'nik_enc' => '3573010101130002',
            'full_name' => 'Siswa Mei',
            'gender' => 'P',
            'birth_place' => 'Malang',
            'birth_date' => '2013-05-10',
            'religion' => 'Islam',
            'address' => 'Jl. Contoh 2',
            'entry_date' => '2026-07-15',
            'status' => 'active',
        ]);

        $this->actingAs($admin)->putJson("/api/v1/students/{$s1->id}", ['nik' => '3573010101130002'])->assertConflict();
        $this->assertSame($s1->nik_hash, $s1->fresh()->nik_hash);

        // Filter birth_month=12 + status=aktif
        $this->actingAs($admin)->getJson('/api/v1/students?birth_month=12&status=aktif')
            ->assertStatus(200)
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.full_name', 'Siswa Desember');

        // Status normalization: status=aktif matches both 'aktif' and 'active'
        $this->actingAs($admin)->getJson('/api/v1/students?status=aktif')
            ->assertStatus(200)
            ->assertJsonCount(2, 'data');

        // Filter class_id & sort_by=class_name
        $this->actingAs($admin)->getJson("/api/v1/students?class_id={$class7A->id}&sort_by=class_name")
            ->assertStatus(200)
            ->assertJsonCount(1, 'data');
    }

    public function test_upsert_import_anti_conflict_and_batch_accounts(): void
    {
        $school = School::create(['name' => 'SMP LAB Malang', 'npsn' => '20533001']);
        $admin = $this->createMasterAdmin($school);

        $year = AcademicYear::create([
            'school_id' => $school->id,
            'name' => '2026/2027',
            'start_date' => '2026-07-01',
            'end_date' => '2027-06-30',
            'is_active' => true,
        ]);
        $grade7 = GradeLevel::create(['school_id' => $school->id, 'name' => 'Kelas 7', 'sort_order' => 7]);
        $grade8 = GradeLevel::create(['school_id' => $school->id, 'name' => 'Kelas 8', 'sort_order' => 8]);
        SchoolClass::create(['school_id' => $school->id, 'academic_year_id' => $year->id, 'grade_level_id' => $grade7->id, 'name' => '7A', 'capacity' => 32]);
        SchoolClass::create(['school_id' => $school->id, 'academic_year_id' => $year->id, 'grade_level_id' => $grade8->id, 'name' => '8A', 'capacity' => 32]);

        // Existing student with complete city='Kota Malang' (must NOT be overwritten!)
        $existing = Student::create([
            'school_id' => $school->id,
            'nis' => '202607010',
            'nisn' => '0097770010',
            'nik_enc' => '3573010101130010',
            'full_name' => 'Siswa Eksisting Kelas 7',
            'gender' => 'L',
            'birth_place' => 'Malang',
            'birth_date' => '2013-12-01',
            'city' => 'Kota Malang',
            'entry_date' => '2026-07-15',
            'status' => 'aktif',
        ]);

        $csv = "nis,nisn,nik,full_name,gender,birth_place,birth_date,entry_date,class_name,city,father_name,father_phone\n"
            ."202607010,0097770010,3573010101130010,Siswa Eksisting Kelas 7,L,Malang,2013-12-01,2026-07-15,7A,Kota Lain,Bapak Adi,081299990001\n"
            ."202508020,0087770020,3573010101120020,Adik Kelas 8 Baru,P,Malang,2012-12-12,2025-07-15,8A,Kota Batu,Bapak Adi,081299990001\n";

        $file = UploadedFile::fake()->createWithContent('kelas_7_8.csv', $csv);

        $resp = $this->actingAs($admin)->post('/api/v1/students/import', [
            'file' => $file,
            'mode' => 'upsert',
            'provision_accounts' => '0',
        ]);

        $resp->assertStatus(201)
            ->assertJsonPath('data.imported', 1)
            ->assertJsonPath('data.updated', 1)
            ->assertJsonPath('data.classes_assigned', 2)
            ->assertJsonPath('data.guardians_linked', 2);

        // Existing student's city must remain 'Kota Malang' (non-destructive merge)
        $this->assertEquals('Kota Malang', $existing->fresh()->city);

        // Siblings must share 1 guardian record ('Bapak Adi')
        $this->assertEquals(1, Guardian::where('phone', '081299990001')->count());

        // Batch provision accounts
        $batch = $this->actingAs($admin)->postJson('/api/v1/students/batch-accounts', [
            'include_guardians' => true,
        ]);
        $batch->assertStatus(201)
            ->assertJsonPath('data.created_students', 2)
            ->assertJsonPath('data.created_guardians', 1);

        $credentials = $batch->json('data.credentials');
        $this->assertCount(3, array_unique(array_column($credentials, 'default_password')));
        foreach ($credentials as $credential) {
            $account = User::where('username', $credential['username'])->firstOrFail();
            $this->assertTrue(Hash::check($credential['default_password'], $account->password_hash));
            $this->assertTrue((bool) $account->must_change_password);
        }

        // Calling batch-accounts again must skip existing without conflict
        $batch2 = $this->actingAs($admin)->postJson('/api/v1/students/batch-accounts', [
            'include_guardians' => true,
        ]);
        $batch2->assertStatus(201)
            ->assertJsonPath('data.created_students', 0)
            ->assertJsonPath('data.created_guardians', 0)
            ->assertJsonPath('data.skipped_existing', 2);

        // Guardian filters & sorting
        $this->actingAs($admin)->getJson('/api/v1/guardians?has_account=true&relationship=ayah&sort_by=students_count&sort_dir=desc')
            ->assertStatus(200)
            ->assertJsonCount(1, 'data');
    }

    public function test_upsert_import_supports_indonesian_headers_flexible_dates_and_auto_class(): void
    {
        $school = School::create(['name' => 'SMP LAB Malang', 'npsn' => '20533001']);
        $admin = $this->createMasterAdmin($school);

        AcademicYear::create([
            'school_id' => $school->id,
            'name' => '2026/2027',
            'start_date' => '2026-07-01',
            'end_date' => '2027-06-30',
            'is_active' => true,
        ]);

        // Format Excel Indonesia: titik koma (;), tanggal DD-MM-YYYY, kelas 9B belum ada di DB
        $csv = "NIS;Nama Lengkap;Jenis Kelamin;Tanggal Lahir;Kelas;Nama Ayah;HP Ayah;NISN;NIK;Tempat Lahir;Tanggal Masuk\n"
            ."202409055;Rafi Ahmad Fiktif;Laki-laki;15-12-2011;9B;Pak Hendra;+6281234567899;0000000055;0000000000000055;Uji;2026-07-10\n";

        $file = UploadedFile::fake()->createWithContent('excel_indo.csv', $csv);

        $resp = $this->actingAs($admin)->post('/api/v1/students/import', [
            'file' => $file,
            'mode' => 'upsert',
            'provision_accounts' => '1',
        ]);

        $resp->assertStatus(201)
            ->assertJsonPath('data.imported', 1)
            ->assertJsonPath('data.classes_assigned', 1)
            ->assertJsonPath('data.guardians_linked', 1)
            ->assertJsonPath('data.accounts_created', 2);

        $this->assertDatabaseHas('classes', ['name' => '9B']);
        $this->assertDatabaseHas('students', ['nis' => '202409055', 'gender' => 'L']);
        $this->assertDatabaseHas('guardians', ['phone' => '081234567899', 'full_name' => 'Pak Hendra']);
    }

    public function test_upsert_import_supports_dapodik_and_master_siswa_export_formats(): void
    {
        $school = School::create(['name' => 'SMP LAB Malang', 'npsn' => '20533001']);
        $admin = $this->createMasterAdmin($school);

        AcademicYear::create([
            'school_id' => $school->id,
            'name' => '2026/2027',
            'start_date' => '2026-07-01',
            'end_date' => '2027-06-30',
            'is_active' => true,
        ]);

        // 1. Format tab Dapodik (header berisi prefiks "Daftar Peserta Didik..." & "Pengunduh: ... NIPD")
        $dapodikCsv = "\"Daftar Peserta Didik SMP LAB No\",\"Nama \",\"Pengunduh: Admin NIPD \",\"JK \",\"NISN \",\"Tempat Lahir \",\"Tanggal Lahir \",\"NIK \",\"Rombel Saat Ini \",\"Data Ayah Nama\",\"Tanggal Masuk\"\n"
            ."\"1\",\"Siswa Dapodik Fiktif\",\"261408099\",\"P\",\"0146409999\",\"Malang\",\"2014-07-07\",\"3573010101140099\",\"7E\",\"Ayah Dapodik\",\"2026-07-10\"\n";

        $dapodikResp = $this->actingAs($admin)->post('/api/v1/students/import', [
            'file' => UploadedFile::fake()->createWithContent('dapodik.csv', $dapodikCsv),
            'mode' => 'upsert',
        ]);

        $dapodikResp->assertStatus(201)
            ->assertJsonPath('data.imported', 1)
            ->assertJsonPath('data.classes_assigned', 1)
            ->assertJsonPath('data.guardians_linked', 1);

        $this->assertDatabaseHas('students', ['nis' => '261408099', 'nisn' => '0146409999', 'gender' => 'P']);
        $this->assertDatabaseHas('classes', ['name' => '7E']);

        // 2. Format tab Master_Siswa (baris 1 angka 1,2,3..., baris 2 header ber-nomor)
        $masterCsv = "1,2,3,4,5,6,7,8,9,10\n"
            ."1,KLS,1a. Nama Lengkap,2. Jenis Kelamin,3.a NISN,4. Tempat Lahir,5. NIK (Nomor Induk Kependudukan),NIS,Tanggal Lahir,Tanggal Masuk\n"
            ."1,8C,Siswa Master Fiktif,Laki-laki,0130008888,Surabaya,3578010101130088,20260088,2013-01-03,2026-07-10\n";

        $masterResp = $this->actingAs($admin)->post('/api/v1/students/import', [
            'file' => UploadedFile::fake()->createWithContent('master_siswa.csv', $masterCsv),
            'mode' => 'upsert',
        ]);

        $masterResp->assertStatus(201)
            ->assertJsonPath('data.imported', 1)
            ->assertJsonPath('data.classes_assigned', 1);

        $this->assertDatabaseHas('students', ['nisn' => '0130008888', 'gender' => 'L']);
        $this->assertDatabaseHas('classes', ['name' => '8C']);
    }

    public function test_be_mst_02_school_isolation_for_student_and_guardian_workflows(): void
    {
        $home = School::create(['name' => 'Sekolah Uji A', 'npsn' => '90000001']);
        $away = School::create(['name' => 'Sekolah Uji B', 'npsn' => '90000002']);
        $admin = $this->createMasterAdmin($home);
        $student = Student::create([
            'school_id' => $away->id, 'nik_enc' => '0000000000000002', 'religion' => 'Islam', 'address' => 'Uji', 'nis' => 'TEST02', 'nisn' => '0000000002',
            'full_name' => 'Siswa Fiktif', 'gender' => 'P', 'birth_place' => 'Uji',
            'birth_date' => '2013-05-10', 'entry_date' => '2026-07-15', 'status' => 'aktif',
        ]);
        $guardian = Guardian::create(['school_id' => $away->id, 'full_name' => 'Wali Fiktif', 'phone' => '0000000000']);
        $student->guardians()->attach($guardian->id, ['relationship' => 'wali', 'is_primary' => true]);
        $s = "/api/v1/students/{$student->id}";
        $g = "/api/v1/guardians/{$guardian->id}";
        $link = "$s/guardians/{$guardian->id}";
        $this->getJson($s)->assertUnauthorized();
        $this->actingAs($admin);
        $this->getJson('/api/v1/students')->assertOk()->assertJsonCount(0, 'data');
        $this->getJson($s)->assertForbidden();
        $this->getJson("$s/guardians")->assertForbidden();
        foreach ([$s, $g] as $url) {
            $this->postJson("$url/account", ['password' => bin2hex(random_bytes(12))])->assertForbidden();
            $this->putJson($url, ['full_name' => 'Perubahan Uji'])->assertForbidden();
            $this->deleteJson($url)->assertForbidden();
        }
        $this->putJson($link, ['is_primary' => false])->assertForbidden();
        $this->deleteJson($link)->assertForbidden();
        $this->assertTrue($student->fresh()->guardians()->wherePivot('is_primary', true)->exists());
        $admin->update(['school_id' => $away->id]);
        $this->getJson($s)->assertOk();
        $this->putJson($s, ['full_name' => 'Siswa Uji Diperbarui'])->assertOk();
        $this->assertSame($student->nik_enc, $student->fresh()->nik_enc);
        $this->assertSame($student->nik_hash, $student->fresh()->nik_hash);
        $this->postJson("$g/account", ['password' => 'abc'])->assertUnprocessable();
        $this->postJson("$g/account", ['password' => bin2hex(random_bytes(12))])->assertOk();
        $this->assertTrue((bool) $guardian->fresh()->user->must_change_password);
        $admin->update(['school_id' => null]);
        $this->getJson($s)->assertForbidden();
        $this->deleteJson($link)->assertForbidden();
    }

    public function test_be_mst_02_incomplete_or_conflicting_import_is_atomic(): void
    {
        $school = School::create(['name' => 'Sekolah Uji', 'npsn' => '90000009']);
        $this->actingAs($this->createMasterAdmin($school));
        $header = "nis,nisn,nik,full_name,gender,birth_place,birth_date,entry_date\n";
        $valid = "001,0000000001,0000000000000001,Siswa Uji,P,Uji,2013-01-01,2026-07-01\n";
        foreach ([
            '002,0000000002,,Uji,L,Uji,2014-02-28,2026-07-01',
            '002,0000000002,0000000000000002,Uji,L,Uji,2014-02-31,2026-07-01',
            '002,0000000002,0000000000000001,Uji,L,Uji,2014-02-28,2026-07-01',
        ] as $invalid) {
            $this->post('/api/v1/students/import', [
                'mode' => 'upsert',
                'file' => UploadedFile::fake()->createWithContent('uji.csv', $header.$valid.$invalid),
            ])->assertStatus(400);
            $this->assertDatabaseCount('students', 0);
        }
    }

    public function test_be_mst_05_cannot_enroll_a_student_from_another_school(): void
    {
        $school = School::create(['name' => 'Sekolah A', 'npsn' => '90000051']);
        $other = School::create(['name' => 'Sekolah B', 'npsn' => '90000052']);
        $admin = $this->createMasterAdmin($school);
        $manage = Permission::firstOrCreate(['code' => 'master.class.manage'], ['description' => 'Kelola kelas']);
        $admin->roles()->first()->permissions()->attach($manage);
        $year = AcademicYear::create(['school_id' => $school->id, 'name' => '2026/2027', 'start_date' => '2026-07-01', 'end_date' => '2027-06-30', 'is_active' => true]);
        $grade = GradeLevel::create(['school_id' => $school->id, 'name' => 'Kelas 7', 'sort_order' => 7]);
        $class = SchoolClass::create(['school_id' => $school->id, 'academic_year_id' => $year->id, 'grade_level_id' => $grade->id, 'name' => '7A', 'capacity' => 1]);
        $student = Student::create([
            'school_id' => $other->id, 'nis' => '052', 'nisn' => '0000000052', 'nik_enc' => '0000000000000052',
            'full_name' => 'Siswa Uji', 'gender' => 'L', 'birth_place' => 'Uji',
            'birth_date' => '2013-01-10', 'entry_date' => '2026-07-10', 'status' => 'aktif',
        ]);
        $url = "/api/v1/classes/{$class->id}/students";
        $this->actingAs($admin)->postJson($url, ['student_id' => $student->id])->assertForbidden();
        $this->assertDatabaseCount('class_students', 0);
        $student->update(['school_id' => $school->id]);
        $this->postJson($url, ['student_id' => $student->id])->assertSuccessful();
        $this->assertDatabaseCount('class_students', 1);
    }
}
