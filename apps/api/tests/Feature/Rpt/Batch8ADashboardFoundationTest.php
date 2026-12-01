<?php

namespace Tests\Feature\Rpt;

use App\Models\AcademicYear;
use App\Models\Attendance;
use App\Models\AuditLog;
use App\Models\GradeLevel;
use App\Models\LeaveRequest;
use App\Models\Role;
use App\Models\School;
use App\Models\SchoolClass;
use App\Models\Semester;
use App\Models\Student;
use App\Models\User;
use Carbon\Carbon;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Tests\TestCase;

class Batch8ADashboardFoundationTest extends TestCase
{
    use RefreshDatabase;

    protected function createExecutiveUser(string $roleCode, ?string $schoolId): User
    {
        $role = Role::firstOrCreate(['code' => $roleCode], ['name' => ucfirst($roleCode)]);
        $user = User::factory()->create(['school_id' => $schoolId]);
        $user->roles()->syncWithoutDetaching([$role->id]);

        return $user;
    }

    /**
     * @return array{school: School, year: AcademicYear, semester: Semester, class: SchoolClass}
     */
    protected function makeContext(string $name = 'SMP Test', string $year = '2026/2027'): array
    {
        $school = School::create(['name' => $name, 'npsn' => (string) random_int(10000000, 99999999)]);
        $ay = AcademicYear::create([
            'school_id' => $school->id,
            'name' => $year,
            'start_date' => '2026-07-01',
            'end_date' => '2027-06-30',
            'is_active' => true,
        ]);
        $semester = Semester::create([
            'academic_year_id' => $ay->id,
            'name' => 'Ganjil',
            'start_date' => '2026-07-01',
            'end_date' => '2026-12-31',
            'is_active' => true,
        ]);
        $level = GradeLevel::create(['school_id' => $school->id, 'name' => 'Kelas 7', 'sort_order' => 7]);
        $class = SchoolClass::create([
            'school_id' => $school->id,
            'academic_year_id' => $ay->id,
            'grade_level_id' => $level->id,
            'name' => '7A',
        ]);

        return ['school' => $school, 'year' => $ay, 'semester' => $semester, 'class' => $class];
    }

    protected function makeStudent(string $schoolId, string $nis, string $status = 'aktif'): Student
    {
        return Student::create([
            'school_id' => $schoolId,
            'nis' => $nis,
            'nisn' => 'N'.$nis,
            'nik_enc' => 'enc-'.$nis,
            'full_name' => 'Siswa '.$nis,
            'gender' => 'L',
            'birth_place' => 'Malang',
            'birth_date' => '2013-01-01',
            'entry_date' => '2026-07-01',
            'status' => $status,
        ]);
    }

    protected function enroll(Student $student, SchoolClass $class): void
    {
        DB::table('class_students')->insert([
            'id' => (string) Str::uuid(),
            'class_id' => $class->id,
            'student_id' => $student->id,
            'joined_at' => now(),
        ]);
    }

    public function test_batch8a_attendance_kpi_uses_expected_students_denominator_and_deduplicates(): void
    {
        $ctx = $this->makeContext('SMP Test A');
        $s1 = $this->makeStudent($ctx['school']->id, '1001');
        $s2 = $this->makeStudent($ctx['school']->id, '1002');
        $sInactive = $this->makeStudent($ctx['school']->id, '1003', 'lulus');

        foreach ([$s1, $s2, $sInactive] as $s) {
            $this->enroll($s, $ctx['class']);
        }

        $today = Carbon::today('Asia/Jakarta')->toDateString();
        // Baris presensi ganda untuk siswa yang sama harus dihitung sekali.
        Attendance::create(['id' => (string) Str::uuid(), 'student_id' => $s1->id, 'att_date' => $today, 'status' => 'hadir']);
        Attendance::create(['id' => (string) Str::uuid(), 'student_id' => $s1->id, 'att_date' => $today, 'status' => 'hadir']);

        $principal = $this->createExecutiveUser('principal', $ctx['school']->id);
        Cache::flush();

        $this->actingAs($principal)
            ->getJson('/api/v1/dashboard/executive/attendance')
            ->assertOk()
            ->assertJsonPath('data.students.total_expected', 2)
            ->assertJsonPath('data.students.total_recorded', 1)
            ->assertJsonPath('data.students.unrecorded_count', 1)
            ->assertJsonPath('data.students.attendance_rate', 50)
            ->assertJsonPath('data.students.recording_completeness', 50);
    }

    public function test_batch8a_tenant_isolation_prevents_cross_school_override_and_cache_leakage(): void
    {
        $ctxA = $this->makeContext('SMP A', '2026/2027');
        $ctxB = $this->makeContext('SMP B', '2027/2028');

        $this->makeStudent($ctxA['school']->id, 'A1');
        $this->makeStudent($ctxB['school']->id, 'B1');
        $this->makeStudent($ctxB['school']->id, 'B2');

        $adminA = $this->createExecutiveUser('principal', $ctxA['school']->id);
        $superAdmin = $this->createExecutiveUser('super_admin', null);
        Cache::flush();

        // Principal A tidak boleh mengintip sekolah B lewat query string.
        $this->actingAs($adminA)
            ->getJson('/api/v1/dashboard/executive/overview?school_id='.$ctxB['school']->id)
            ->assertOk()
            ->assertJsonPath('data.master_summary.total_students', 1);

        $this->actingAs($superAdmin)
            ->getJson('/api/v1/dashboard/executive/overview?school_id='.$ctxB['school']->id)
            ->assertOk()
            ->assertJsonPath('data.master_summary.total_students', 2);

        $this->actingAs($superAdmin)
            ->getJson('/api/v1/dashboard/executive/overview')
            ->assertOk()
            ->assertJsonPath('data.master_summary.total_students', 3);
    }

    public function test_batch8a_modular_endpoints_and_legacy_facade_return_success(): void
    {
        $ctx = $this->makeContext('SMP Modular');
        $principal = $this->createExecutiveUser('principal', $ctx['school']->id);
        Cache::flush();

        foreach (['', '/overview', '/attendance', '/academic', '/approvals', '/alerts', '/trends', '/filters'] as $suffix) {
            $this->actingAs($principal)
                ->getJson('/api/v1/dashboard/executive'.$suffix)
                ->assertOk();
        }
    }

    public function test_batch9_approvals_use_canonical_status_and_never_query_missing_school_column(): void
    {
        $ctx = $this->makeContext('SMP Approvals');
        $student = $this->makeStudent($ctx['school']->id, '9001');
        $this->enroll($student, $ctx['class']);

        LeaveRequest::create([
            'student_id' => $student->id,
            'leave_type' => 'sakit',
            'start_date' => Carbon::today()->toDateString(),
            'end_date' => Carbon::today()->toDateString(),
            'reason' => 'Demam',
            'status' => 'menunggu',
        ]);

        $principal = $this->createExecutiveUser('principal', $ctx['school']->id);
        Cache::flush();

        $this->actingAs($principal)
            ->getJson('/api/v1/dashboard/executive/approvals')
            ->assertOk()
            ->assertJsonPath('data.leave_requests', 1)
            ->assertJsonPath('data.total', 1)
            ->assertJsonStructure(['data' => ['counts', 'items', 'can_manage']]);
    }

    public function test_batch9_approvals_are_tenant_scoped(): void
    {
        $ctxA = $this->makeContext('SMP A Approvals', '2026/2027');
        $ctxB = $this->makeContext('SMP B Approvals', '2027/2028');

        $studentB = $this->makeStudent($ctxB['school']->id, 'B-9001');
        $this->enroll($studentB, $ctxB['class']);

        LeaveRequest::create([
            'student_id' => $studentB->id,
            'leave_type' => 'izin',
            'start_date' => Carbon::today()->toDateString(),
            'end_date' => Carbon::today()->toDateString(),
            'reason' => 'Acara keluarga',
            'status' => 'menunggu',
        ]);

        $principalA = $this->createExecutiveUser('principal', $ctxA['school']->id);
        Cache::flush();

        $this->actingAs($principalA)
            ->getJson('/api/v1/dashboard/executive/approvals')
            ->assertOk()
            ->assertJsonPath('data.leave_requests', 0)
            ->assertJsonPath('data.items', []);
    }

    public function test_batch9_trends_return_real_series_without_dummy_data(): void
    {
        $ctx = $this->makeContext('SMP Trends');
        $s1 = $this->makeStudent($ctx['school']->id, 'T1');
        $s2 = $this->makeStudent($ctx['school']->id, 'T2');
        $this->enroll($s1, $ctx['class']);
        $this->enroll($s2, $ctx['class']);

        $today = Carbon::today('Asia/Jakarta');
        Attendance::create(['id' => (string) Str::uuid(), 'student_id' => $s1->id, 'att_date' => $today->toDateString(), 'status' => 'hadir']);
        Attendance::create(['id' => (string) Str::uuid(), 'student_id' => $s2->id, 'att_date' => $today->toDateString(), 'status' => 'izin']);

        $principal = $this->createExecutiveUser('principal', $ctx['school']->id);
        Cache::flush();

        $res = $this->actingAs($principal)->getJson('/api/v1/dashboard/executive/trends?days=7')->assertOk();

        $res->assertJsonPath('data.range.days', 7);
        $this->assertCount(7, $res->json('data.attendance_daily'));
        $this->assertCount(7, $res->json('data.approvals_daily'));

        $last = collect($res->json('data.attendance_daily'))->last();
        $this->assertSame($today->toDateString(), $last['date']);
        $this->assertSame(1, $last['hadir']);
        $this->assertSame(1, $last['izin']);
        $this->assertSame(50.0, (float) $last['rate']);
    }

    public function test_batch9_filters_are_scoped_and_hide_school_switcher_for_non_super_admin(): void
    {
        $ctx = $this->makeContext('SMP Filters');
        $principal = $this->createExecutiveUser('principal', $ctx['school']->id);
        $superAdmin = $this->createExecutiveUser('super_admin', null);
        Cache::flush();

        $this->actingAs($principal)
            ->getJson('/api/v1/dashboard/executive/filters')
            ->assertOk()
            ->assertJsonPath('data.can_switch_school', false)
            ->assertJsonPath('data.schools', [])
            ->assertJsonPath('data.academic_years.0.id', $ctx['year']->id);

        $this->actingAs($superAdmin)
            ->getJson('/api/v1/dashboard/executive/filters')
            ->assertOk()
            ->assertJsonPath('data.can_switch_school', true);
    }

    public function test_batch9_foreign_academic_year_is_rejected(): void
    {
        $ctxA = $this->makeContext('SMP A Periode', '2026/2027');
        $ctxB = $this->makeContext('SMP B Periode', '2027/2028');

        $principalA = $this->createExecutiveUser('principal', $ctxA['school']->id);
        Cache::flush();

        $this->actingAs($principalA)
            ->getJson('/api/v1/dashboard/executive/overview?academic_year_id='.$ctxB['year']->id)
            ->assertStatus(422);
    }

    public function test_batch9_activity_feed_is_paginated_and_tenant_isolated(): void
    {
        $ctxA = $this->makeContext('SMP Activity A', '2026/2027');
        $ctxB = $this->makeContext('SMP Activity B', '2027/2028');

        foreach (range(1, 3) as $i) {
            AuditLog::create([
                'school_id' => $ctxA['school']->id,
                'action' => 'update',
                'entity' => 'students',
                'entity_id' => (string) Str::uuid(),
                'created_at' => now()->subMinutes($i),
            ]);
        }

        $foreignLogId = (string) Str::uuid();
        AuditLog::create([
            'id' => $foreignLogId,
            'school_id' => $ctxB['school']->id,
            'action' => 'delete',
            'entity' => 'students',
            'entity_id' => (string) Str::uuid(),
            'created_at' => now(),
        ]);

        $principalA = $this->createExecutiveUser('principal', $ctxA['school']->id);
        Cache::flush();

        $res = $this->actingAs($principalA)
            ->getJson('/api/v1/dashboard/executive/activity?per_page=2')
            ->assertOk()
            ->assertJsonPath('data.meta.per_page', 2);

        // Model dengan trait Auditable juga menulis audit log, jadi total >= 3.
        $this->assertGreaterThanOrEqual(3, $res->json('data.meta.total'));
        $this->assertCount(2, $res->json('data.items'));

        // Tidak boleh ada log milik sekolah lain yang bocor.
        $ids = array_column($res->json('data.items'), 'id');
        $this->assertNotContains($foreignLogId, $ids);
    }

    public function test_batch9_alerts_are_derived_from_real_conditions(): void
    {
        $ctx = $this->makeContext('SMP Alerts');
        $student = $this->makeStudent($ctx['school']->id, 'AL1');
        $this->enroll($student, $ctx['class']);

        $principal = $this->createExecutiveUser('principal', $ctx['school']->id);
        Cache::flush();

        // Belum ada presensi hari ini -> minimal satu alert presensi belum lengkap.
        $res = $this->actingAs($principal)
            ->getJson('/api/v1/dashboard/executive/alerts')
            ->assertOk();

        $ids = array_column($res->json('data.items'), 'id');
        $this->assertContains('attendance-unrecorded', $ids);
    }
}
