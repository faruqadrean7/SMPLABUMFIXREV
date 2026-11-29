<?php

namespace Tests\Feature\Academic;

use App\Models\Role;
use App\Models\SiteSetting;
use App\Models\Teacher;
use App\Models\User;
use Carbon\Carbon;
use Illuminate\Console\Scheduling\Schedule;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Tests\TestCase;

class StaffAttendanceTimezoneTest extends TestCase
{
    use RefreshDatabase;

    protected User $teacherUser;

    protected function setUp(): void
    {
        parent::setUp();

        $roleTeacher = Role::firstOrCreate(['code' => 'teacher'], ['name' => 'Guru', 'is_system' => true]);

        $this->teacherUser = User::create([
            'username' => 'guru_wib',
            'email' => 'guru_wib@sekolah.sch.id',
            'password_hash' => Hash::make('password123'),
            'status' => 'active',
        ]);
        $this->teacherUser->roles()->attach($roleTeacher->id);

        Teacher::create([
            'user_id' => $this->teacherUser->id,
            'nip' => '198701012015011001',
            'full_name' => 'Guru Uji WIB, S.Pd.',
            'status' => 'tetap',
        ]);

        SiteSetting::create([
            'setting_key' => 'staff_attendance_gps',
            'setting_value' => [
                'latitude' => -7.9625000,
                'longitude' => 112.6175000,
                'radius_meters' => 150,
                'late_time' => '07:15:00',
            ],
        ]);
    }

    protected function tearDown(): void
    {
        Carbon::setTestNow();
        parent::tearDown();
    }

    public function test_batch1_app_timezone_and_scheduler_use_asia_jakarta(): void
    {
        $this->assertSame('Asia/Jakarta', config('app.timezone'));

        $schedule = app(Schedule::class);
        $events = collect($schedule->events());

        $expectedCommands = [
            'ppdb:close-wave',
            'exam:auto-submit',
            'attendance:daily-summary',
            'partnership:mou-expiry-reminder',
            'bk:evaluate-early-warnings',
            'reminder:dispatch --type=all',
            'reminder:dispatch --type=att',
            'finance:send-due-reminders',
        ];

        foreach ($expectedCommands as $cmd) {
            $event = $events->first(fn ($e) => str_contains((string) $e->command, $cmd));
            $this->assertNotNull($event, "Scheduled command {$cmd} harus terdaftar.");
            $this->assertSame('Asia/Jakarta', $event->timezone, "Scheduler {$cmd} wajib memakai Asia/Jakarta.");
        }
    }

    public function test_batch1_staff_check_in_at_0030_wib_uses_wib_calendar_date_and_marks_hadir(): void
    {
        // 2026-11-30 00:30 WIB == 2026-11-29 17:30 UTC (batas pergantian hari UTC vs WIB)
        Carbon::setTestNow(Carbon::create(2026, 11, 30, 0, 30, 0, 'Asia/Jakarta'));

        $token = $this->teacherUser->createToken('test')->plainTextToken;

        $res = $this->withHeader('Authorization', "Bearer {$token}")
            ->postJson('/api/v1/staff-attendances/check-in', [
                'lat' => -7.9625000,
                'lng' => 112.6175000,
            ]);

        $res->assertStatus(201)
            ->assertJsonPath('data.status', 'hadir');

        $todayRes = $this->withHeader('Authorization', "Bearer {$token}")
            ->getJson('/api/v1/staff-attendances/today');

        $todayRes->assertStatus(200)
            ->assertJsonPath('data.status', 'hadir');

        $this->assertDatabaseHas('staff_attendances', [
            'user_id' => $this->teacherUser->id,
            'att_date' => '2026-11-30',
            'status' => 'hadir',
        ]);
    }

    public function test_batch1_staff_check_in_at_0710_wib_is_hadir_and_0720_wib_is_terlambat(): void
    {
        // 07:10 WIB -> tepat waktu (hadir)
        Carbon::setTestNow(Carbon::create(2026, 11, 30, 7, 10, 0, 'Asia/Jakarta'));
        $tokenDay1 = $this->teacherUser->createToken('test-day1')->plainTextToken;
        $resOnTime = $this->withHeader('Authorization', "Bearer {$tokenDay1}")
            ->postJson('/api/v1/staff-attendances/check-in', [
                'lat' => -7.9625000,
                'lng' => 112.6175000,
            ]);
        $resOnTime->assertStatus(201)->assertJsonPath('data.status', 'hadir');

        // Hari berikutnya pukul 07:20 WIB -> terlambat (token dibuat pada waktu baru agar tidak expired 15 menit Sanctum)
        Carbon::setTestNow(Carbon::create(2026, 12, 1, 7, 20, 0, 'Asia/Jakarta'));
        $tokenDay2 = $this->teacherUser->createToken('test-day2')->plainTextToken;
        $resLate = $this->withHeader('Authorization', "Bearer {$tokenDay2}")
            ->postJson('/api/v1/staff-attendances/check-in', [
                'lat' => -7.9625000,
                'lng' => 112.6175000,
            ]);
        $resLate->assertStatus(201)->assertJsonPath('data.status', 'terlambat');
    }

    public function test_batch1_staff_check_in_at_2345_wib_stays_on_current_wib_date(): void
    {
        Carbon::setTestNow(Carbon::create(2026, 12, 2, 23, 45, 0, 'Asia/Jakarta'));
        $token = $this->teacherUser->createToken('test')->plainTextToken;

        $res = $this->withHeader('Authorization', "Bearer {$token}")
            ->postJson('/api/v1/staff-attendances/check-in', [
                'lat' => -7.9625000,
                'lng' => 112.6175000,
            ]);

        $res->assertStatus(201);
        $this->assertDatabaseHas('staff_attendances', [
            'user_id' => $this->teacherUser->id,
            'att_date' => '2026-12-02',
            'status' => 'terlambat',
        ]);
    }
}
