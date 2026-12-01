<?php

namespace Tests\Feature\Rpt;

use App\Models\AcademicYear;
use App\Models\Attendance;
use App\Models\Booking;
use App\Models\Facility;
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

/**
 * BATCH 9 — Regresi penyelesaian dashboard admin.
 *
 * Fokus: konsistensi Approval Center (angka vs isi antrean), filter sekolah
 * untuk super admin, seri analitik akademik/jurnal, drill-down ber-tenant,
 * dan filter activity feed.
 */
class Batch9DashboardCompletionTest extends TestCase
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

    protected function makeLeave(Student $student, string $status = 'menunggu'): LeaveRequest
    {
        return LeaveRequest::create([
            'student_id' => $student->id,
            'leave_type' => 'izin',
            'start_date' => Carbon::today()->toDateString(),
            'end_date' => Carbon::today()->toDateString(),
            'reason' => 'Keperluan keluarga',
            'status' => $status,
        ]);
    }

    protected function makeBooking(School $school, User $requester, string $status = 'diajukan'): Booking
    {
        $facility = Facility::create([
            'school_id' => $school->id,
            'name' => 'Aula Sekolah',
            'facility_type' => 'ruang',
        ]);

        return Booking::create([
            'school_id' => $school->id,
            'facility_id' => $facility->id,
            'requested_by' => $requester->id,
            'start_at' => Carbon::now()->addDay()->startOfHour(),
            'end_at' => Carbon::now()->addDay()->addHours(2),
            'purpose' => 'Rapat komite',
            'status' => $status,
        ]);
    }

    protected function makeReportCard(School $school, Semester $semester, string $nis = 'R1'): string
    {
        $student = $this->makeStudent($school->id, $nis);
        $id = (string) Str::uuid();

        DB::table('report_cards')->insert([
            'id' => $id,
            'student_id' => $student->id,
            'semester_id' => $semester->id,
            'data_snapshot' => json_encode(['items' => []]),
            'status' => 'terkunci',
            'verify_token' => Str::random(32),
            'created_at' => now(),
            'updated_at' => now(),
        ]);

        return $id;
    }

    public function test_approval_counts_are_consistent_with_queue_items(): void
    {
        $ctx = $this->makeContext('SMP Konsistensi');
        $student = $this->makeStudent($ctx['school']->id, 'K1');
        $this->enroll($student, $ctx['class']);

        $principal = $this->createExecutiveUser('principal', $ctx['school']->id);

        // 'diajukan' adalah status kanonik yang juga muncul di antrean — dulu tidak dihitung.
        $this->makeLeave($student, 'diajukan');
        $this->makeBooking($ctx['school'], $principal, 'diajukan');
        $this->makeReportCard($ctx['school'], $ctx['semester'], 'K2');

        Cache::flush();

        $res = $this->actingAs($principal)
            ->getJson('/api/v1/dashboard/executive/approvals?per_page=50')
            ->assertOk();

        $res->assertJsonPath('data.counts.leave_requests', 1)
            ->assertJsonPath('data.counts.facility_bookings', 1)
            ->assertJsonPath('data.counts.report_cards', 1)
            ->assertJsonPath('data.total', 3);

        $items = $res->json('data.items');
        $this->assertCount(3, $items);

        // Setiap kategori yang dihitung harus benar-benar ada di antrean.
        $categories = collect($items)->pluck('category')->unique()->values()->all();
        sort($categories);
        $this->assertSame(['facility_purchase', 'leave_request', 'report_card'], $categories);
    }

    public function test_super_admin_school_filter_scopes_approval_queue(): void
    {
        $ctxA = $this->makeContext('SMP Filter A', '2026/2027');
        $ctxB = $this->makeContext('SMP Filter B', '2027/2028');

        $studentB = $this->makeStudent($ctxB['school']->id, 'B-1');
        $this->enroll($studentB, $ctxB['class']);
        $this->makeLeave($studentB, 'menunggu');

        $superAdmin = $this->createExecutiveUser('super_admin', null);
        Cache::flush();

        $this->actingAs($superAdmin)
            ->getJson('/api/v1/dashboard/executive/approvals?school_id='.$ctxA['school']->id)
            ->assertOk()
            ->assertJsonPath('data.counts.leave_requests', 0)
            ->assertJsonPath('data.items', []);

        Cache::flush();

        $this->actingAs($superAdmin)
            ->getJson('/api/v1/dashboard/executive/approvals?school_id='.$ctxB['school']->id)
            ->assertOk()
            ->assertJsonPath('data.counts.leave_requests', 1);
    }

    public function test_trends_expose_grades_and_journal_series(): void
    {
        $ctx = $this->makeContext('SMP Analitik');
        $student = $this->makeStudent($ctx['school']->id, 'A1');
        $this->enroll($student, $ctx['class']);

        $subjectId = (string) Str::uuid();
        DB::table('subjects')->insert([
            'id' => $subjectId,
            'school_id' => $ctx['school']->id,
            'code' => 'MTK-A',
            'name' => 'Matematika',
            'subject_group' => 'wajib',
            'created_at' => now(),
            'updated_at' => now(),
        ]);

        $componentId = (string) Str::uuid();
        DB::table('grade_components')->insert([
            'id' => $componentId,
            'subject_id' => $subjectId,
            'semester_id' => $ctx['semester']->id,
            'class_id' => $ctx['class']->id,
            'code' => 'UH1',
            'name' => 'Ulangan Harian 1',
            'weight' => 1.0,
            'created_at' => now(),
            'updated_at' => now(),
        ]);

        $periodId = (string) Str::uuid();
        DB::table('grade_periods')->insert([
            'id' => $periodId,
            'semester_id' => $ctx['semester']->id,
            'month' => (int) Carbon::now()->month,
            'status' => 'open',
            'created_at' => now(),
            'updated_at' => now(),
        ]);

        DB::table('grades')->insert([
            'id' => (string) Str::uuid(),
            'student_id' => $student->id,
            'component_id' => $componentId,
            'period_id' => $periodId,
            'value' => 88.5,
            'source' => 'manual',
            'created_at' => Carbon::now(),
            'updated_at' => Carbon::now(),
        ]);

        $teacherId = (string) Str::uuid();
        DB::table('teachers')->insert([
            'id' => $teacherId,
            'school_id' => $ctx['school']->id,
            'full_name' => 'Guru Analitik',
            'status' => 'tetap',
            'created_at' => now(),
            'updated_at' => now(),
        ]);

        $slotId = (string) Str::uuid();
        DB::table('time_slots')->insert([
            'id' => $slotId,
            'school_id' => $ctx['school']->id,
            'name' => 'Jam 1',
            'start_time' => '07:00',
            'end_time' => '07:45',
            'day_type' => 'reguler',
            'created_at' => now(),
            'updated_at' => now(),
        ]);

        $scheduleId = (string) Str::uuid();
        DB::table('schedules')->insert([
            'id' => $scheduleId,
            'semester_id' => $ctx['semester']->id,
            'class_id' => $ctx['class']->id,
            'subject_id' => $subjectId,
            'teacher_id' => $teacherId,
            'time_slot_id' => $slotId,
            'day_of_week' => 1,
            'created_at' => now(),
            'updated_at' => now(),
        ]);

        DB::table('journals')->insert([
            'id' => (string) Str::uuid(),
            'schedule_id' => $scheduleId,
            'teacher_id' => $teacherId,
            'session_date' => Carbon::today('Asia/Jakarta')->toDateString(),
            'topic' => 'Bilangan bulat',
            'method' => 'diskusi',
            'created_at' => now(),
            'updated_at' => now(),
        ]);

        $principal = $this->createExecutiveUser('principal', $ctx['school']->id);
        Cache::flush();

        $res = $this->actingAs($principal)
            ->getJson('/api/v1/dashboard/executive/trends?days=7')
            ->assertOk();

        $this->assertCount(7, $res->json('data.grades_daily'));
        $this->assertCount(7, $res->json('data.journals_daily'));

        $lastGrade = collect($res->json('data.grades_daily'))->last();
        $this->assertSame(1, $lastGrade['count']);
        $this->assertSame(88.5, (float) $lastGrade['average']);

        $lastJournal = collect($res->json('data.journals_daily'))->last();
        $this->assertSame(1, $lastJournal['journals']);
    }

    public function test_drilldown_students_respects_tenant_scope_and_pagination(): void
    {
        $ctxA = $this->makeContext('SMP Drill A', '2026/2027');
        $ctxB = $this->makeContext('SMP Drill B', '2027/2028');

        foreach (['D1', 'D2', 'D3'] as $nis) {
            $s = $this->makeStudent($ctxA['school']->id, $nis);
            $this->enroll($s, $ctxA['class']);
        }
        $foreign = $this->makeStudent($ctxB['school']->id, 'D-B');
        $this->enroll($foreign, $ctxB['class']);

        $principalA = $this->createExecutiveUser('principal', $ctxA['school']->id);
        Cache::flush();

        $res = $this->actingAs($principalA)
            ->getJson('/api/v1/dashboard/executive/drilldown?metric=students&per_page=2&page=1')
            ->assertOk();

        $res->assertJsonPath('data.metric', 'students')
            ->assertJsonPath('data.meta.total', 3)
            ->assertJsonPath('data.meta.per_page', 2);

        $nisList = collect($res->json('data.rows'))->pluck('nis')->all();
        $this->assertCount(2, $nisList);
        $this->assertNotContains('D-B', $nisList);

        // Parameter school_id dari luar tidak boleh menembus tenant lain.
        $this->actingAs($principalA)
            ->getJson('/api/v1/dashboard/executive/drilldown?metric=students&school_id='.$ctxB['school']->id)
            ->assertOk()
            ->assertJsonPath('data.context.school_id', $ctxA['school']->id)
            ->assertJsonPath('data.meta.total', 3);
    }

    public function test_drilldown_attendance_unrecorded_lists_only_missing_students(): void
    {
        $ctx = $this->makeContext('SMP Drill Presensi');
        $s1 = $this->makeStudent($ctx['school']->id, 'P1');
        $s2 = $this->makeStudent($ctx['school']->id, 'P2');
        $this->enroll($s1, $ctx['class']);
        $this->enroll($s2, $ctx['class']);

        Attendance::create([
            'id' => (string) Str::uuid(),
            'student_id' => $s1->id,
            'att_date' => Carbon::today('Asia/Jakarta')->toDateString(),
            'status' => 'hadir',
        ]);

        $principal = $this->createExecutiveUser('principal', $ctx['school']->id);
        Cache::flush();

        $res = $this->actingAs($principal)
            ->getJson('/api/v1/dashboard/executive/drilldown?metric=attendance-unrecorded')
            ->assertOk();

        $res->assertJsonPath('data.meta.total', 1);
        $this->assertSame('P2', $res->json('data.rows.0.nis'));
    }

    public function test_drilldown_rejects_unknown_metric_and_non_executive_users(): void
    {
        $ctx = $this->makeContext('SMP Drill Guard');
        $principal = $this->createExecutiveUser('principal', $ctx['school']->id);
        $teacher = $this->createExecutiveUser('teacher', $ctx['school']->id);
        Cache::flush();

        $this->actingAs($principal)
            ->getJson('/api/v1/dashboard/executive/drilldown?metric=tidak-ada')
            ->assertStatus(422);

        $this->actingAs($teacher)
            ->getJson('/api/v1/dashboard/executive/drilldown?metric=students')
            ->assertStatus(403);
    }

    /**
     * Kebijakan akses audit: jejak audit mentah hanya untuk pemegang izin `audit.read`.
     * Role yang hanya punya akses dashboard eksekutif tidak boleh membacanya.
     */
    public function test_activity_feed_requires_audit_read_permission(): void
    {
        $ctx = $this->makeContext('SMP Audit Policy');
        $principal = $this->createExecutiveUser('principal', $ctx['school']->id);
        $viewer = $this->createExecutiveUser('waka_test', $ctx['school']->id);

        Cache::flush();

        $this->actingAs($viewer)
            ->getJson('/api/v1/dashboard/executive/activity')
            ->assertStatus(403);

        $this->actingAs($principal)
            ->getJson('/api/v1/dashboard/executive/activity')
            ->assertOk();
    }

    public function test_activity_feed_supports_entity_filter(): void
    {
        $ctx = $this->makeContext('SMP Activity');
        $principal = $this->createExecutiveUser('principal', $ctx['school']->id);

        foreach ([['entity' => 'students', 'action' => 'student.update'], ['entity' => 'grades', 'action' => 'grade.create']] as $row) {
            DB::table('audit_logs')->insert([
                'id' => (string) Str::uuid(),
                'school_id' => $ctx['school']->id,
                'actor_id' => $principal->id,
                'actor_role' => 'principal',
                'action' => $row['action'],
                'entity' => $row['entity'],
                'entity_id' => (string) Str::uuid(),
                'created_at' => now(),
            ]);
        }

        Cache::flush();

        $res = $this->actingAs($principal)
            ->getJson('/api/v1/dashboard/executive/activity?entity=grades')
            ->assertOk();

        $res->assertJsonPath('data.meta.total', 1);
        $this->assertSame('grades', $res->json('data.items.0.entity'));
    }

    /**
     * Anggaran query: dashboard overview cold-cache tidak boleh menjadi ledakan N+1.
     * Angka ini adalah hasil pengukuran nyata di CI, bukan perkiraan.
     */
    public function test_dashboard_overview_query_budget(): void
    {
        $ctx = $this->makeContext('SMP Query Budget');
        $student = $this->makeStudent($ctx['school']->id, 'Q1');
        $this->enroll($student, $ctx['class']);

        $principal = $this->createExecutiveUser('principal', $ctx['school']->id);
        Cache::flush();

        $count = 0;
        DB::listen(function () use (&$count) {
            $count++;
        });

        $this->actingAs($principal)
            ->getJson('/api/v1/dashboard/executive/overview')
            ->assertOk();

        $this->assertLessThanOrEqual(
            15,
            $count,
            "Overview memakai {$count} query; anggaran maksimum 15."
        );
    }
}
