<?php

namespace Tests\Feature\Master;

use App\Models\AcademicYear;
use App\Models\Attendance;
use App\Models\AuditLog;
use App\Models\GradeLevel;
use App\Models\Guardian;
use App\Models\Permission;
use App\Models\Role;
use App\Models\School;
use App\Models\SchoolClass;
use App\Models\Student;
use App\Models\Teacher;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Str;
use Tests\TestCase;

class MasterWorkspaceIntegrationTest extends TestCase
{
    use RefreshDatabase;

    protected School $school;

    protected AcademicYear $academicYear;

    protected GradeLevel $grade7;

    protected User $adminUser;

    protected User $homeroomAUser;

    protected User $homeroomBUser;

    protected User $studentUser;

    protected Teacher $teacherA;

    protected Teacher $teacherB;

    protected SchoolClass $classA;

    protected SchoolClass $classB;

    protected Student $studentA;

    protected Student $studentB;

    protected Student $mutatedStudent;

    protected function setUp(): void
    {
        parent::setUp();

        $this->school = School::create([
            'name' => 'SMP Lab Simulasi',
            'npsn' => '20500001',
            'address' => 'Jl. Simulasi No. 1',
            'timezone' => 'Asia/Jakarta',
            'is_active' => true,
        ]);

        $this->academicYear = AcademicYear::create([
            'school_id' => $this->school->id,
            'name' => '2026/2027',
            'start_date' => '2026-07-13',
            'end_date' => '2027-06-30',
            'is_active' => true,
        ]);

        $this->grade7 = GradeLevel::create([
            'school_id' => $this->school->id,
            'name' => 'Kelas VII',
            'sort_order' => 7,
        ]);

        $perms = [];
        foreach ([
            'master.student.read',
            'master.student.write',
            'reports.view',
            'dashboard.executive',
            'executive.dashboard.view',
        ] as $code) {
            $perms[$code] = Permission::create(['code' => $code, 'description' => $code]);
        }

        $adminRole = Role::create(['code' => 'admin_tu', 'name' => 'Admin TU', 'is_system' => true]);
        $adminRole->permissions()->attach(array_map(fn ($p) => $p->id, $perms));

        $homeroomRole = Role::create(['code' => 'homeroom', 'name' => 'Wali Kelas', 'is_system' => true]);
        $studentRole = Role::create(['code' => 'student', 'name' => 'Siswa', 'is_system' => true]);

        $this->adminUser = User::create([
            'school_id' => $this->school->id,
            'username' => 'admin_test',
            'email' => 'admin.test@example.test',
            'password_hash' => Hash::make('Secret123!'),
            'status' => 'active',
        ]);
        $this->adminUser->roles()->attach($adminRole->id);

        $this->homeroomAUser = User::create([
            'school_id' => $this->school->id,
            'username' => 'walas_7a',
            'email' => 'walas7a@example.test',
            'password_hash' => Hash::make('Secret123!'),
            'status' => 'active',
        ]);
        $this->homeroomAUser->roles()->attach($homeroomRole->id);

        $this->homeroomBUser = User::create([
            'school_id' => $this->school->id,
            'username' => 'walas_7b',
            'email' => 'walas7b@example.test',
            'password_hash' => Hash::make('Secret123!'),
            'status' => 'active',
        ]);
        $this->homeroomBUser->roles()->attach($homeroomRole->id);

        $this->studentUser = User::create([
            'school_id' => $this->school->id,
            'username' => 'siswa_test',
            'email' => 'siswa@example.test',
            'password_hash' => Hash::make('Secret123!'),
            'status' => 'active',
        ]);
        $this->studentUser->roles()->attach($studentRole->id);

        $this->teacherA = Teacher::create([
            'school_id' => $this->school->id,
            'user_id' => $this->homeroomAUser->id,
            'full_name' => 'Guru Wali 7A',
            'status' => 'tetap',
        ]);

        $this->teacherB = Teacher::create([
            'school_id' => $this->school->id,
            'user_id' => $this->homeroomBUser->id,
            'full_name' => 'Guru Wali 7B',
            'status' => 'tetap',
        ]);

        $this->classA = SchoolClass::create([
            'school_id' => $this->school->id,
            'academic_year_id' => $this->academicYear->id,
            'grade_level_id' => $this->grade7->id,
            'homeroom_teacher_id' => $this->teacherA->id,
            'name' => '7A',
            'capacity' => 32,
        ]);

        $this->classB = SchoolClass::create([
            'school_id' => $this->school->id,
            'academic_year_id' => $this->academicYear->id,
            'grade_level_id' => $this->grade7->id,
            'homeroom_teacher_id' => $this->teacherB->id,
            'name' => '7B',
            'capacity' => 32,
        ]);

        // Placeholder empty class (simulates 7I slot that must not inflate active rombel count)
        SchoolClass::create([
            'school_id' => $this->school->id,
            'academic_year_id' => $this->academicYear->id,
            'grade_level_id' => $this->grade7->id,
            'name' => '7I',
            'capacity' => 32,
        ]);

        $this->studentA = Student::create([
            'school_id' => $this->school->id,
            'user_id' => $this->studentUser->id,
            'nis' => '261490001',
            'nisn' => '0130000001',
            'nik_enc' => '3573010101130001',
            'full_name' => 'Siswa Uji Satu',
            'nickname' => 'Satu',
            'gender' => 'L',
            'birth_place' => 'Malang',
            'birth_date' => '2013-04-10',
            'religion' => 'Kristiani',
            'transportation_mode' => 'Jalan kaki',
            'living_with' => 'Bersama orang tua',
            'program_type' => 'icp',
            'status' => 'aktif',
            'entry_date' => '2026-07-13',
        ]);

        $this->studentB = Student::create([
            'school_id' => $this->school->id,
            'nis' => '261490002',
            'nisn' => '0130000002',
            'nik_enc' => '3573010101130002',
            'full_name' => 'Siswa Uji Dua',
            'gender' => 'P',
            'birth_place' => 'Batu',
            'birth_date' => '2013-08-20',
            'religion' => 'Islam',
            'transportation_mode' => 'Sepeda motor',
            'living_with' => 'Wali',
            'program_type' => 'reguler',
            'status' => 'aktif',
            'entry_date' => '2026-07-13',
        ]);

        $this->mutatedStudent = Student::create([
            'school_id' => $this->school->id,
            'nis' => '261490003',
            'nisn' => '0130000003',
            'nik_enc' => '3573010101130003',
            'full_name' => 'Siswa Mutasi Uji',
            'gender' => 'L',
            'birth_place' => 'Malang',
            'birth_date' => '2013-01-15',
            'religion' => 'Islam',
            'status' => 'mutasi_keluar',
            'mutation_destination' => 'SMPN 99 Simulasi',
            'mutation_letter_no' => '421/01/2026',
            'entry_date' => '2026-07-13',
        ]);

        $guardian = Guardian::create([
            'school_id' => $this->school->id,
            'full_name' => 'Bapak Simulasi',
            'phone' => '081200000001',
            'occupation' => 'Pegawai',
        ]);
        $this->studentA->guardians()->attach($guardian->id, ['relationship' => 'ayah', 'is_primary' => true]);

        DB::table('class_students')->insert([
            ['id' => Str::uuid()->toString(), 'class_id' => $this->classA->id, 'student_id' => $this->studentA->id, 'joined_at' => '2026-07-13', 'left_at' => null],
            ['id' => Str::uuid()->toString(), 'class_id' => $this->classB->id, 'student_id' => $this->studentB->id, 'joined_at' => '2026-07-13', 'left_at' => null],
            ['id' => Str::uuid()->toString(), 'class_id' => $this->classA->id, 'student_id' => $this->mutatedStudent->id, 'joined_at' => '2026-07-13', 'left_at' => '2026-09-01'],
        ]);
    }

    public function test_be_mst_02_buku_induk_requires_auth_and_enforces_idor(): void
    {
        $this->getJson("/api/v1/students/{$this->studentA->id}/buku-induk")->assertStatus(401);

        // Wali kelas 7B tidak boleh mengakses Buku Induk siswa 7A (403)
        $this->actingAs($this->homeroomBUser, 'sanctum')
            ->getJson("/api/v1/students/{$this->studentA->id}/buku-induk")
            ->assertStatus(403);

        // Siswa tidak boleh mengunduh Buku Induk PDF resmi (403)
        $this->actingAs($this->studentUser, 'sanctum')
            ->get("/api/v1/students/{$this->studentA->id}/buku-induk/pdf")
            ->assertStatus(403);

        // Admin TU dapat membaca Buku Induk & mencetak PDF + tercatat di AuditLog
        $res = $this->actingAs($this->adminUser, 'sanctum')
            ->getJson("/api/v1/students/{$this->studentA->id}/buku-induk")
            ->assertOk();
        $res->assertJsonPath('data.section_a.nickname', 'Satu')
            ->assertJsonPath('data.section_e_father.full_name', 'Bapak Simulasi');

        $pdfRes = $this->actingAs($this->adminUser, 'sanctum')
            ->get("/api/v1/students/{$this->studentA->id}/buku-induk/pdf")
            ->assertOk();
        $this->assertStringContainsString('application/pdf', (string) $pdfRes->headers->get('Content-Type'));
        $this->assertTrue(AuditLog::where('action', 'student.buku_induk.exported')->exists());
    }

    public function test_be_mst_02_mutasi_keluar_closes_active_class_and_filters_correctly(): void
    {
        $this->actingAs($this->adminUser, 'sanctum')
            ->postJson("/api/v1/students/{$this->studentB->id}/status", [
                'status' => 'mutasi_keluar',
                'effective_date' => '2026-11-15',
                'reason' => 'Pindah domisili keluarga',
                'destination_school' => 'SMPN 2 Simulasi',
                'letter_number' => '421/77/2026',
            ])
            ->assertOk()
            ->assertJsonPath('data.status', 'mutasi_keluar')
            ->assertJsonPath('data.mutation_destination', 'SMPN 2 Simulasi');

        $pivotLeftAt = DB::table('class_students')
            ->where('student_id', $this->studentB->id)
            ->value('left_at');
        $this->assertNotNull($pivotLeftAt);

        $mutasiList = $this->actingAs($this->adminUser, 'sanctum')
            ->getJson('/api/v1/students?status=mutasi_keluar')
            ->assertOk();
        $this->assertCount(2, $mutasiList->json('data'));
    }

    public function test_be_mst_09_dapodik_import_compare_and_sync_workflow(): void
    {
        // 401 & 403 checks
        $this->postJson('/api/v1/dapodik/import', [])->assertStatus(401);
        $this->actingAs($this->homeroomAUser, 'sanctum')
            ->postJson('/api/v1/dapodik/import', [])
            ->assertStatus(403);

        // Invalid empty CSV -> 422
        $badFile = UploadedFile::fake()->createWithContent('bad.csv', "ColA,ColB\n1,2\n");
        $this->actingAs($this->adminUser, 'sanctum')
            ->post('/api/v1/dapodik/import', ['file' => $badFile])
            ->assertStatus(422);

        // Valid Dapodik CSV: studentA has religion Kristiani vs Kristen (normalized match), birth_place diff Malang vs Kota Malang,
        // studentB matches, plus 1 unmatched row in Dapodik.
        $csv = implode("\n", [
            'Daftar Peserta Didik',
            'Tanggal Unduh: 2026-11-10 08:00:00',
            'No,Nama,NIPD,JK,NISN,Tempat Lahir,Tanggal Lahir,NIK,Agama,Rombel Saat Ini',
            '1,Siswa Uji Satu,261490001,L,0130000001,Kota Malang,2013-04-10,3573010101139999,Kristen,7A',
            '2,Siswa Uji Dua,261490002,P,0130000002,Batu,2013-08-20,3573010101130002,Islam,7B',
            '3,Siswa Baru Dapodik,261499999,P,0139999999,Malang,2013-09-01,3573010101138888,Islam,7A',
        ]);
        $file = UploadedFile::fake()->createWithContent('dapodik.csv', $csv);

        $importRes = $this->actingAs($this->adminUser, 'sanctum')
            ->post('/api/v1/dapodik/import', ['file' => $file])
            ->assertStatus(201);

        $importId = $importRes->json('data.id');
        $this->assertEquals(3, $importRes->json('data.total_rows'));
        $this->assertEquals(1, $importRes->json('data.matched_rows'));
        $this->assertEquals(1, $importRes->json('data.discrepancy_rows'));
        $this->assertEquals(1, $importRes->json('data.unmatched_rows'));

        // Compare per student
        $compare = $this->actingAs($this->adminUser, 'sanctum')
            ->getJson("/api/v1/dapodik/compare/{$this->studentA->id}?import_id={$importId}")
            ->assertOk();
        $rowsByKey = collect($compare->json('data.rows'))->keyBy('key');
        $this->assertEquals('SESUAI', $rowsByKey['religion']['status']);
        $this->assertEquals('BERBEDA', $rowsByKey['nik']['status']);

        // Sync NIK & birth_place from Dapodik with audit reason
        $this->actingAs($this->adminUser, 'sanctum')
            ->postJson("/api/v1/dapodik/sync/{$this->studentA->id}", [
                'import_id' => $importId,
                'fields' => ['nik', 'birth_place'],
                'reason' => 'Koreksi NIK sesuai KK & Dapodik',
            ])
            ->assertOk()
            ->assertJsonPath('data.birth_place', 'Kota Malang');

        $this->studentA->refresh();
        $this->assertEquals('3573010101139999', $this->studentA->nik_enc);
        $this->assertTrue(AuditLog::where('action', 'dapodik.synced')->exists());
    }

    public function test_be_rpt_02_demographics_and_homeroom_roster_exclude_empty_classes_and_mutated_students(): void
    {
        $demo = $this->actingAs($this->adminUser, 'sanctum')
            ->getJson('/api/v1/dashboard/executive/demographics')
            ->assertOk();

        // Only 7A & 7B have active students (7I is empty placeholder) -> active_rombel_count = 2
        $demo->assertJsonPath('data.kpi.total_students', 2)
            ->assertJsonPath('data.kpi.active_rombel_count', 2)
            ->assertJsonPath('data.kpi.avg_per_active_class', 1);

        // Homeroom 7A sees ONLY studentA (mutatedStudent excluded!)
        $rosterA = $this->actingAs($this->homeroomAUser, 'sanctum')
            ->getJson('/api/v1/dashboard/homeroom-roster')
            ->assertOk();
        $this->assertEquals(1, $rosterA->json('data.kpi.total'));
        $this->assertEquals('Siswa Uji Satu', $rosterA->json('data.students.0.full_name'));

        // IDOR: Homeroom 7A cannot query 7B roster
        $this->actingAs($this->homeroomAUser, 'sanctum')
            ->getJson("/api/v1/dashboard/homeroom-roster?class_id={$this->classB->id}")
            ->assertStatus(403);
    }

    public function test_be_rpt_01_printable_attendance_and_monthly_matrix(): void
    {
        Attendance::create([
            'student_id' => $this->studentA->id,
            'att_date' => '2026-11-05',
            'status' => 'hadir',
            'source' => 'gate',
            'recorded_by' => $this->homeroomAUser->id,
        ]);

        // Unauthenticated -> 401
        $this->getJson("/api/v1/reports/attendance/printable?class_id={$this->classA->id}")->assertStatus(401);

        // IDOR: Homeroom 7B cannot print 7A
        $this->actingAs($this->homeroomBUser, 'sanctum')
            ->getJson("/api/v1/reports/attendance/printable?class_id={$this->classA->id}")
            ->assertStatus(403);

        // Printable sheet excludes mutated student
        $printable = $this->actingAs($this->homeroomAUser, 'sanctum')
            ->getJson("/api/v1/reports/attendance/printable?class_id={$this->classA->id}")
            ->assertOk();
        $this->assertEquals(1, $printable->json('data.total_students'));

        // Monthly matrix 1..30 November
        $matrix = $this->actingAs($this->homeroomAUser, 'sanctum')
            ->getJson("/api/v1/reports/attendance/monthly-matrix?class_id={$this->classA->id}&month=11&year=2026")
            ->assertOk();
        $matrix->assertJsonPath('data.days_in_month', 30)
            ->assertJsonPath('data.rows.0.days.5', 'H')
            ->assertJsonPath('data.rows.0.totals.H', 1);

        // PDF exports succeed
        $this->actingAs($this->homeroomAUser, 'sanctum')
            ->get("/api/v1/reports/attendance/printable/pdf?class_id={$this->classA->id}")
            ->assertOk();
        $this->actingAs($this->homeroomAUser, 'sanctum')
            ->get("/api/v1/reports/attendance/monthly-matrix/export?class_id={$this->classA->id}&month=11&year=2026&format=csv")
            ->assertOk();
    }
}
