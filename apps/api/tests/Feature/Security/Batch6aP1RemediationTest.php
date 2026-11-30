<?php

namespace Tests\Feature\Security;

use App\Models\Booking;
use App\Models\Facility;
use App\Models\GradeLevel;
use App\Models\Permission;
use App\Models\QuestionBank;
use App\Models\Role;
use App\Models\School;
use App\Models\Subject;
use App\Models\Teacher;
use App\Models\User;
use App\Services\RbacService;
use App\Services\Rpt\ApprovalService;
use App\Services\Sar\BookingService;
use Carbon\Carbon;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Hash;
use Symfony\Component\HttpKernel\Exception\HttpException;
use Tests\TestCase;

/**
 * Batch 6A Backend P1 Remediation Regression Tests:
 * - P1-A & P1-C: Booking timezone normalization (Z, +07:00, naive) & lockForUpdate conflict integrity
 * - P1-B: Permission-driven RBAC & tenant isolation on QuestionBankService
 */
class Batch6aP1RemediationTest extends TestCase
{
    use RefreshDatabase;

    protected School $schoolA;

    protected School $schoolB;

    protected User $teacherAUser;

    protected User $teacherBUser;

    protected Facility $facilityA;

    protected Facility $facilityB;

    protected function setUp(): void
    {
        parent::setUp();
        Cache::flush();

        $this->schoolA = School::create([
            'name' => 'SMP Lab Batch 6A - A',
            'npsn' => '20599101',
            'level' => 'smp',
            'status' => 'active',
        ]);

        $this->schoolB = School::create([
            'name' => 'SMP Lab Batch 6A - B',
            'npsn' => '20599102',
            'level' => 'smp',
            'status' => 'active',
        ]);

        $roleTeacher = Role::firstOrCreate(['code' => 'teacher'], ['name' => 'Guru', 'is_system' => true]);

        $this->teacherAUser = User::create([
            'school_id' => $this->schoolA->id,
            'username' => 'b6a_teacher_a',
            'email' => 'b6a_teacher_a@sekolah.sch.id',
            'password_hash' => Hash::make('Password123!'),
            'status' => 'active',
        ]);
        $this->teacherAUser->roles()->attach($roleTeacher->id);

        Teacher::create([
            'school_id' => $this->schoolA->id,
            'user_id' => $this->teacherAUser->id,
            'nip' => '198501012010011601',
            'full_name' => 'Guru A Batch 6A',
            'status' => 'aktif',
        ]);

        $this->teacherBUser = User::create([
            'school_id' => $this->schoolB->id,
            'username' => 'b6a_teacher_b',
            'email' => 'b6a_teacher_b@sekolah.sch.id',
            'password_hash' => Hash::make('Password123!'),
            'status' => 'active',
        ]);
        $this->teacherBUser->roles()->attach($roleTeacher->id);

        Teacher::create([
            'school_id' => $this->schoolB->id,
            'user_id' => $this->teacherBUser->id,
            'nip' => '198501012010011602',
            'full_name' => 'Guru B Batch 6A',
            'status' => 'aktif',
        ]);

        $this->facilityA = Facility::create([
            'school_id' => $this->schoolA->id,
            'code' => 'FAC-B6A-A',
            'name' => 'Lab Multimedia A',
            'facility_type' => 'ruang',
            'capacity' => 30,
            'requires_approval' => true,
            'status' => 'tersedia',
            'is_active' => true,
        ]);

        $this->facilityB = Facility::create([
            'school_id' => $this->schoolB->id,
            'code' => 'FAC-B6A-B',
            'name' => 'Lab Multimedia B',
            'facility_type' => 'ruang',
            'capacity' => 30,
            'requires_approval' => true,
            'status' => 'tersedia',
            'is_active' => true,
        ]);
    }

    public function test_b6a_p1_booking_timezone_consistency_with_utc_offset_and_naive_timestamps(): void
    {
        $day = Carbon::now('Asia/Jakarta')->addDays(4)->format('Y-m-d');

        // 1. Kirim booking pertama dengan offset +07:00 (09:00 - 11:00 WIB)
        $res1 = $this->actingAs($this->teacherAUser, 'sanctum')
            ->postJson('/api/v1/me/teacher/facility-bookings', [
                'facility_id' => $this->facilityA->id,
                'start_at' => "{$day}T09:00:00+07:00",
                'end_at' => "{$day}T11:00:00+07:00",
                'purpose' => 'Sesi Pagi Offset +07:00',
            ]);

        $res1->assertStatus(201);
        $bookingId = $res1->json('data.id');

        // Verifikasi tersimpan di DB dalam zona waktu Asia/Jakarta (09:00:00 - 11:00:00), tidak tergeser 7 jam
        $raw = \DB::table('bookings')->where('id', $bookingId)->first();
        $this->assertStringStartsWith("{$day} 09:00:00", (string) $raw->start_at);
        $this->assertStringStartsWith("{$day} 11:00:00", (string) $raw->end_at);

        // 2. Kirim booking kedua dengan UTC 'Z' yang bentrok (03:00Z = 10:00 WIB s.d. 05:00Z = 12:00 WIB) -> 409
        $utcOverlapStart = Carbon::parse("{$day} 10:00:00", 'Asia/Jakarta')->utc()->toISOString();
        $utcOverlapEnd = Carbon::parse("{$day} 12:00:00", 'Asia/Jakarta')->utc()->toISOString();

        $resConflictUtc = $this->actingAs($this->teacherAUser, 'sanctum')
            ->postJson('/api/v1/me/teacher/facility-bookings', [
                'facility_id' => $this->facilityA->id,
                'start_at' => $utcOverlapStart,
                'end_at' => $utcOverlapEnd,
                'purpose' => 'Bentrok via UTC Z',
            ]);

        $resConflictUtc->assertStatus(409)->assertJsonPath('error.code', 'CONFLICT');

        // 3. Kirim booking ketiga dengan naive timestamp tanpa timezone (10:30 - 11:30 WIB) -> 409
        $resConflictNaive = $this->actingAs($this->teacherAUser, 'sanctum')
            ->postJson('/api/v1/me/teacher/facility-bookings', [
                'facility_id' => $this->facilityA->id,
                'start_at' => "{$day} 10:30:00",
                'end_at' => "{$day} 11:30:00",
                'purpose' => 'Bentrok via naive timestamp',
            ]);

        $resConflictNaive->assertStatus(409)->assertJsonPath('error.code', 'CONFLICT');

        // Pastikan tidak ada partial write / baris tambahan di bookings maupun audit_logs akibat konflik
        $this->assertSame(1, Booking::where('facility_id', $this->facilityA->id)->count());

        // 4. Booking slot bebas tepat di batas akhir (11:00 - 13:00 WIB via UTC Z) -> 201
        $freeStartUtc = Carbon::parse("{$day} 11:00:00", 'Asia/Jakarta')->utc()->toISOString();
        $freeEndUtc = Carbon::parse("{$day} 13:00:00", 'Asia/Jakarta')->utc()->toISOString();

        $resFree = $this->actingAs($this->teacherAUser, 'sanctum')
            ->postJson('/api/v1/me/teacher/facility-bookings', [
                'facility_id' => $this->facilityA->id,
                'start_at' => $freeStartUtc,
                'end_at' => $freeEndUtc,
                'purpose' => 'Slot Tepat Setelahnya UTC Z',
            ]);

        $resFree->assertStatus(201);
        $this->assertSame(2, Booking::where('facility_id', $this->facilityA->id)->count());
    }

    public function test_b6a_p1_booking_crossing_midnight_and_cross_school_isolation(): void
    {
        $day = Carbon::now('Asia/Jakarta')->addDays(6)->format('Y-m-d');
        $nextDay = Carbon::now('Asia/Jakarta')->addDays(7)->format('Y-m-d');

        // Booking lintas tengah malam: 23:00 WIB hari H s.d. 01:00 WIB hari H+1 (dikirim sebagai UTC Z)
        $startUtc = Carbon::parse("{$day} 23:00:00", 'Asia/Jakarta')->utc()->toISOString();
        $endUtc = Carbon::parse("{$nextDay} 01:00:00", 'Asia/Jakarta')->utc()->toISOString();

        $resMidnight = $this->actingAs($this->teacherAUser, 'sanctum')
            ->postJson('/api/v1/me/teacher/facility-bookings', [
                'facility_id' => $this->facilityA->id,
                'start_at' => $startUtc,
                'end_at' => $endUtc,
                'purpose' => 'Maintenance Lintas Tengah Malam',
            ]);

        $resMidnight->assertStatus(201);

        // Booking bentrok pada pukul 00:30 - 02:00 WIB hari H+1 -> wajib 409
        $resOverlapNextDay = $this->actingAs($this->teacherAUser, 'sanctum')
            ->postJson('/api/v1/me/teacher/facility-bookings', [
                'facility_id' => $this->facilityA->id,
                'start_at' => "{$nextDay}T00:30:00+07:00",
                'end_at' => "{$nextDay}T02:00:00+07:00",
                'purpose' => 'Bentrok Lintas Hari',
            ]);

        $resOverlapNextDay->assertStatus(409);

        // Isolasi tenant: Guru sekolah B dilarang memesan fasilitas sekolah A -> 403
        $this->actingAs($this->teacherBUser, 'sanctum')
            ->postJson('/api/v1/me/teacher/facility-bookings', [
                'facility_id' => $this->facilityA->id,
                'start_at' => "{$nextDay}T08:00:00+07:00",
                'end_at' => "{$nextDay}T10:00:00+07:00",
                'purpose' => 'Cross-tenant booking',
            ])
            ->assertStatus(403);
    }

    public function test_b6a_p1_booking_service_availability_and_decision_consistency_under_php_utc(): void
    {
        $originalTz = date_default_timezone_get();
        date_default_timezone_set('UTC');

        try {
            $roleSarpras = Role::firstOrCreate(['code' => 'facility_staff'], ['name' => 'Sarpras', 'is_system' => true]);
            $permManage = Permission::firstOrCreate(['code' => 'facility.booking.manage'], ['description' => 'Manage bookings']);
            $roleSarpras->permissions()->syncWithoutDetaching([$permManage->id]);

            $sarpras = User::create([
                'school_id' => $this->schoolA->id,
                'username' => 'b6a_sarpras_a',
                'email' => 'b6a_sarpras_a@sekolah.sch.id',
                'password_hash' => Hash::make('Password123!'),
                'status' => 'active',
            ]);
            $sarpras->roles()->attach($roleSarpras->id);

            $day = Carbon::now('Asia/Jakarta')->addDays(8)->format('Y-m-d');

            // Buat booking diajukan (09:00 - 11:00 WIB) via BookingService menggunakan UTC Z
            $resCreate = $this->actingAs($this->teacherAUser, 'sanctum')
                ->postJson('/api/v1/bookings', [
                    'facility_id' => $this->facilityA->id,
                    'start_at' => Carbon::parse("{$day} 09:00:00", 'Asia/Jakarta')->utc()->toISOString(),
                    'end_at' => Carbon::parse("{$day} 11:00:00", 'Asia/Jakarta')->utc()->toISOString(),
                    'purpose' => 'Uji BookingService UTC',
                ]);
            $resCreate->assertStatus(201);
            $booking1Id = $resCreate->json('data.id');

            // Setujui booking 1
            $this->actingAs($sarpras, 'sanctum')
                ->patchJson("/api/v1/bookings/{$booking1Id}/decision", ['status' => 'disetujui'])
                ->assertStatus(200);

            // Cek availability menggunakan +07:00 -> wajib melaporkan is_available=false
            $startParam = urlencode("{$day}T10:00:00+07:00");
            $endParam = urlencode("{$day}T12:00:00+07:00");
            $resAvail = $this->actingAs($this->teacherAUser, 'sanctum')
                ->getJson("/api/v1/bookings/availability?facility_id={$this->facilityA->id}&start_at={$startParam}&end_at={$endParam}");

            $resAvail->assertStatus(200)->assertJsonPath('data.is_available', false);

            // Upaya decision disetujui pada booking kedua yang bentrok -> ditolak 422
            $b2 = Booking::create([
                'school_id' => $this->schoolA->id,
                'facility_id' => $this->facilityA->id,
                'requested_by' => $this->teacherAUser->id,
                'start_at' => Carbon::parse("{$day} 10:00:00", 'Asia/Jakarta'),
                'end_at' => Carbon::parse("{$day} 12:00:00", 'Asia/Jakarta'),
                'purpose' => 'Booking Kedua Bentrok',
                'status' => 'diajukan',
            ]);

            $this->actingAs($sarpras, 'sanctum')
                ->patchJson("/api/v1/bookings/{$b2->id}/decision", ['status' => 'disetujui'])
                ->assertStatus(422);
        } finally {
            date_default_timezone_set($originalTz);
        }
    }

    public function test_b6a_p1_question_bank_custom_rbac_permission_and_tenant_isolation(): void
    {
        $permBankWrite = Permission::firstOrCreate(['code' => 'cbt.bank.write'], ['description' => 'Kelola Bank Soal']);
        $roleAuthManage = Permission::firstOrCreate(['code' => 'auth.role.manage'], ['description' => 'Kelola Role']);

        $roleCustomWithPerm = Role::create(['code' => 'cbt_manager', 'name' => 'CBT Manager', 'is_system' => false]);
        $roleCustomWithPerm->permissions()->attach($permBankWrite->id);

        $roleCustomWithoutPerm = Role::create(['code' => 'cbt_viewer_no_perm', 'name' => 'No Perm', 'is_system' => false]);

        $roleAdminNoPerm = Role::firstOrCreate(['code' => 'cbt_operator'], ['name' => 'CBT Operator', 'is_system' => true]);
        $roleAdminNoPerm->permissions()->detach($permBankWrite->id);

        $roleSuperAdmin = Role::firstOrCreate(['code' => 'super_admin'], ['name' => 'Super Admin', 'is_system' => true]);
        $roleSuperAdmin->permissions()->syncWithoutDetaching([$permBankWrite->id, $roleAuthManage->id]);

        $customUserA = User::create([
            'school_id' => $this->schoolA->id,
            'username' => 'b6a_cbt_mgr_a',
            'email' => 'b6a_cbt_mgr_a@sekolah.sch.id',
            'password_hash' => Hash::make('Password123!'),
            'status' => 'active',
        ]);
        $customUserA->roles()->attach($roleCustomWithPerm->id);

        $customUserNoPerm = User::create([
            'school_id' => $this->schoolA->id,
            'username' => 'b6a_cbt_noperm',
            'email' => 'b6a_cbt_noperm@sekolah.sch.id',
            'password_hash' => Hash::make('Password123!'),
            'status' => 'active',
        ]);
        $customUserNoPerm->roles()->attach($roleCustomWithoutPerm->id);

        // Role bernama 'cbt_operator' TANPA permission cbt.bank.write wajib ditolak 403
        $operatorNoPerm = User::create([
            'school_id' => $this->schoolA->id,
            'username' => 'b6a_cbt_op_noperm',
            'email' => 'b6a_cbt_op_noperm@sekolah.sch.id',
            'password_hash' => Hash::make('Password123!'),
            'status' => 'active',
        ]);
        $operatorNoPerm->roles()->attach($roleAdminNoPerm->id);

        $superAdmin = User::create([
            'school_id' => null,
            'username' => 'b6a_superadmin',
            'email' => 'b6a_superadmin@sekolah.sch.id',
            'password_hash' => Hash::make('Password123!'),
            'status' => 'active',
        ]);
        $superAdmin->roles()->attach($roleSuperAdmin->id);

        $gradeLevelA = GradeLevel::create(['school_id' => $this->schoolA->id, 'name' => 'Kelas 7 B6A', 'sort_order' => 7]);
        $subjectA = Subject::create(['school_id' => $this->schoolA->id, 'code' => 'MAT-B6A', 'name' => 'Matematika B6A', 'subject_group' => 'wajib']);
        $subjectB = Subject::create(['school_id' => $this->schoolB->id, 'code' => 'MAT-B6B', 'name' => 'Matematika B6B', 'subject_group' => 'wajib']);

        $foreignBankB = QuestionBank::create([
            'school_id' => $this->schoolB->id,
            'subject_id' => $subjectB->id,
            'owner_id' => $this->teacherBUser->id,
            'name' => 'Bank Sekolah B',
        ]);

        $otherUserBankA = QuestionBank::create([
            'school_id' => $this->schoolA->id,
            'subject_id' => $subjectA->id,
            'owner_id' => $this->teacherAUser->id,
            'name' => 'Bank Guru A',
        ]);

        // 1. Custom role dengan cbt.bank.write dapat list + create + read + update + delete bank miliknya via /question-banks & /question-packages
        $this->actingAs($customUserA, 'sanctum')->getJson('/api/v1/question-banks')->assertOk();
        $this->actingAs($customUserA, 'sanctum')->getJson('/api/v1/question-packages')->assertOk();

        $resCreate = $this->actingAs($customUserA, 'sanctum')
            ->postJson('/api/v1/question-banks', [
                'name' => 'Bank Custom Role A',
                'subject_id' => $subjectA->id,
                'grade_level_id' => $gradeLevelA->id,
            ]);
        $resCreate->assertStatus(201);
        $ownBankId = $resCreate->json('data.id');

        $this->actingAs($customUserA, 'sanctum')->getJson("/api/v1/question-packages/{$ownBankId}")->assertOk();
        $this->actingAs($customUserA, 'sanctum')->putJson("/api/v1/question-banks/{$ownBankId}", [
            'name' => 'Bank Custom Role A Updated',
            'subject_id' => $subjectA->id,
        ])->assertOk();

        // 2. Custom role A tidak bisa mengakses bank sekolah B (403) atau bank milik guru lain di sekolah A (403), tidak bisa membuat atau memindahkan bank ke mapel sekolah B (403)
        $this->actingAs($customUserA, 'sanctum')->getJson("/api/v1/question-banks/{$foreignBankB->id}")->assertStatus(403);
        $this->actingAs($customUserA, 'sanctum')->getJson("/api/v1/question-banks/{$otherUserBankA->id}")->assertStatus(403);
        $this->actingAs($customUserA, 'sanctum')->postJson('/api/v1/question-banks', [
            'name' => 'Cross School Subject Bank',
            'subject_id' => $subjectB->id,
        ])->assertStatus(403);
        $this->actingAs($customUserA, 'sanctum')->putJson("/api/v1/question-banks/{$ownBankId}", [
            'name' => 'Reassign Cross School Subject',
            'subject_id' => $subjectB->id,
        ])->assertStatus(403);

        // 3. User tanpa permission dan user ber-role 'cbt_operator' tanpa permission -> 403
        $this->actingAs($customUserNoPerm, 'sanctum')->getJson('/api/v1/question-banks')->assertStatus(403);
        $this->actingAs($operatorNoPerm, 'sanctum')->getJson('/api/v1/question-banks')->assertStatus(403);

        // 4. Super admin tetap bisa membaca lintas sekolah sesuai kebijakan
        $this->actingAs($superAdmin, 'sanctum')->getJson("/api/v1/question-banks/{$foreignBankB->id}")->assertOk();
        $this->actingAs($superAdmin, 'sanctum')->getJson("/api/v1/question-banks/{$ownBankId}")->assertOk();

        // 5. Jika permission cbt.bank.write dicabut dari role kustom via RbacService, akses langsung ditolak 403
        $req = Request::create("/api/v1/roles/{$roleCustomWithPerm->id}", 'PUT');
        $req->setUserResolver(fn () => $superAdmin);
        app(RbacService::class)->updateRole($roleCustomWithPerm->id, ['permission_ids' => []], $req);

        $this->app['auth']->forgetGuards();
        $this->actingAs($customUserA->fresh(), 'sanctum')->getJson('/api/v1/question-banks')->assertStatus(403);
        $this->actingAs($customUserA->fresh(), 'sanctum')->getJson("/api/v1/question-banks/{$ownBankId}")->assertStatus(403);
    }

    public function test_scopeless_and_null_school_booking_isolation_fail_closed(): void
    {
        $roleTeacher = Role::firstOrCreate(['code' => 'teacher'], ['name' => 'Guru', 'is_system' => true]);
        $roleSarpras = Role::firstOrCreate(['code' => 'sarpras'], ['name' => 'Sarpras', 'is_system' => true]);
        $rolePrincipal = Role::firstOrCreate(['code' => 'principal'], ['name' => 'Kepala Sekolah', 'is_system' => true]);

        $permManage = Permission::firstOrCreate(['code' => 'facility.booking.manage'], ['description' => 'Kelola booking']);
        $permBook = Permission::firstOrCreate(['code' => 'facility.booking.create'], ['description' => 'Ajukan booking']);
        $roleSarpras->permissions()->syncWithoutDetaching([$permManage->id, $permBook->id]);

        $scopelessTeacher = User::create([
            'school_id' => null,
            'username' => 'b6a_scopeless_teacher',
            'email' => 'b6a_scopeless_teacher@sekolah.sch.id',
            'password_hash' => Hash::make('Password123!'),
            'status' => 'active',
        ]);
        $scopelessTeacher->roles()->attach($roleTeacher->id);

        Teacher::create([
            'school_id' => null,
            'user_id' => $scopelessTeacher->id,
            'nip' => '198501012010011699',
            'full_name' => 'Guru Tanpa Sekolah',
            'status' => 'aktif',
        ]);

        // Fail closed 403 for scopeless teacher when schools exist
        $this->actingAs($scopelessTeacher, 'sanctum')
            ->getJson('/api/v1/me/teacher/facilities')
            ->assertStatus(403);

        $this->actingAs($scopelessTeacher, 'sanctum')
            ->postJson('/api/v1/me/teacher/facility-bookings', [
                'facility_id' => $this->facilityA->id,
                'start_at' => '2026-12-20T09:00:00+07:00',
                'end_at' => '2026-12-20T10:00:00+07:00',
                'purpose' => 'Scopeless Booking Blocked',
            ])
            ->assertStatus(403);

        // Fail closed 403 for scopeless user on BookingService endpoints when schools exist
        $scopelessStaff = User::create([
            'school_id' => null,
            'username' => 'b6a_scopeless_staff',
            'email' => 'b6a_scopeless_staff@sekolah.sch.id',
            'password_hash' => Hash::make('Password123!'),
            'status' => 'active',
        ]);
        $scopelessStaff->roles()->attach($roleSarpras->id);

        $this->actingAs($scopelessStaff, 'sanctum')
            ->getJson('/api/v1/bookings/availability?facility_id='.$this->facilityA->id)
            ->assertStatus(403);

        $this->actingAs($scopelessStaff, 'sanctum')
            ->postJson('/api/v1/bookings', [
                'facility_id' => $this->facilityA->id,
                'start_at' => '2026-12-20T09:00:00+07:00',
                'end_at' => '2026-12-20T10:00:00+07:00',
                'purpose' => 'Scopeless Staff Blocked',
            ])
            ->assertStatus(403);

        // Booking with school_id = null attached to facilityB must not be accessible/approvable by schoolA staff/principal
        $legacyNullSchoolBookingOnB = Booking::create([
            'school_id' => null,
            'facility_id' => $this->facilityB->id,
            'requested_by' => $this->teacherBUser->id,
            'start_at' => Carbon::parse('2026-12-21 09:00:00', 'Asia/Jakarta'),
            'end_at' => Carbon::parse('2026-12-21 10:00:00', 'Asia/Jakarta'),
            'purpose' => 'Booking Sekolah B Tanpa School ID',
            'status' => 'diajukan',
        ]);

        $sarprasA = User::create([
            'school_id' => $this->schoolA->id,
            'username' => 'b6a_sarpras_a',
            'email' => 'b6a_sarpras_a@sekolah.sch.id',
            'password_hash' => Hash::make('Password123!'),
            'status' => 'active',
        ]);
        $sarprasA->roles()->attach($roleSarpras->id);

        $this->actingAs($sarprasA, 'sanctum')
            ->getJson("/api/v1/bookings/{$legacyNullSchoolBookingOnB->id}")
            ->assertStatus(403);

        $this->actingAs($sarprasA, 'sanctum')
            ->patchJson("/api/v1/bookings/{$legacyNullSchoolBookingOnB->id}/decision", [
                'status' => 'disetujui',
            ])
            ->assertStatus(403);

        $principalA = User::create([
            'school_id' => $this->schoolA->id,
            'username' => 'b6a_principal_a',
            'email' => 'b6a_principal_a@sekolah.sch.id',
            'password_hash' => Hash::make('Password123!'),
            'status' => 'active',
        ]);
        $principalA->roles()->attach($rolePrincipal->id);

        $req = Request::create("/api/v1/approvals/{$legacyNullSchoolBookingOnB->id}/review", 'POST');
        $req->setUserResolver(fn () => $principalA);
        try {
            app(ApprovalService::class)->reviewApproval(
                $legacyNullSchoolBookingOnB->id,
                ['action' => 'approve', 'notes' => 'Lintas sekolah'],
                $req
            );
            $this->fail('Expected 403 HttpException for cross-school booking approval');
        } catch (HttpException $e) {
            $this->assertSame(403, $e->getStatusCode());
            $this->assertStringContainsString('di luar sekolah', $e->getMessage());
        }

        // BookingService::getSummary must not count School B bookings (or shared-facility bookings belonging to School B) into School A or scopeless accounts
        $summaryReqA = Request::create('/api/v1/bookings/summary', 'GET');
        $summaryReqA->setUserResolver(fn () => $sarprasA);
        $summaryA = app(BookingService::class)->getSummary($summaryReqA);
        $this->assertSame(0, $summaryA['total_bookings']);

        $summaryReqScopeless = Request::create('/api/v1/bookings/summary', 'GET');
        $summaryReqScopeless->setUserResolver(fn () => $scopelessStaff);
        $summaryScopeless = app(BookingService::class)->getSummary($summaryReqScopeless);
        $this->assertSame(0, $summaryScopeless['total_facilities']);
        $this->assertSame(0, $summaryScopeless['total_bookings']);

        // ApprovalService::getPendingApprovals must return empty (fail closed) for scopeless non-super_admin when School exists
        $scopelessPrincipal = User::create([
            'school_id' => null,
            'username' => 'b6a_scopeless_principal',
            'email' => 'b6a_scopeless_principal@sekolah.sch.id',
            'password_hash' => Hash::make('Password123!'),
            'status' => 'active',
        ]);
        $scopelessPrincipal->roles()->attach($rolePrincipal->id);

        $pendingReqScopeless = Request::create('/api/v1/approvals/pending', 'GET');
        $pendingReqScopeless->setUserResolver(fn () => $scopelessPrincipal);
        $pendingScopeless = app(ApprovalService::class)->getPendingApprovals($pendingReqScopeless);
        $this->assertCount(0, $pendingScopeless);
    }
}
