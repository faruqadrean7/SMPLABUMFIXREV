<?php

namespace Tests\Feature\Academic;

use App\Models\AcademicYear;
use App\Models\Attendance;
use App\Models\ClassStudent;
use App\Models\GradeLevel;
use App\Models\Guardian;
use App\Models\Notification;
use App\Models\Permission;
use App\Models\Role;
use App\Models\School;
use App\Models\SchoolClass;
use App\Models\Student;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Str;
use Tests\TestCase;

class AbsensiWorkspaceTest extends TestCase
{
    use RefreshDatabase;

    private function createUserWithPermissions(School $school, string $roleCode, array $permCodes, string $username): User
    {
        $role = Role::ensureSystemRole($roleCode, ucfirst($roleCode));
        foreach ($permCodes as $code) {
            $perm = Permission::firstOrCreate(['code' => $code], ['description' => $code]);
            $role->permissions()->syncWithoutDetaching([$perm->id]);
        }

        $user = User::create([
            'school_id' => $school->id,
            'username' => $username,
            'email' => "{$username}@smplab.sch.id",
            'password_hash' => Hash::make('Password123!'),
            'status' => 'active',
            'must_change_password' => false,
        ]);
        $user->roles()->attach($role->id);

        return $user;
    }

    private function createAbsensiAdmin(School $school, string $suffix = '1'): User
    {
        return $this->createUserWithPermissions(
            $school,
            'absensi_staff',
            ['academic.attendance.read', 'academic.attendance.write'],
            'absensi_admin_'.$suffix
        );
    }

    public function test_absensi_requires_auth_permission_and_blocks_read_only_writes(): void
    {
        $this->getJson('/api/v1/absensi/recap')->assertStatus(401);

        $school = School::create(['name' => 'SMP LAB Malang', 'npsn' => '20533001']);
        $guest = $this->createUserWithPermissions($school, 'guest', [], 'guest_abs_403');
        $this->actingAs($guest)->getJson('/api/v1/absensi/recap')->assertStatus(403);

        // User dengan hanya academic.attendance.read TIDAK boleh memanggil endpoint tulis (POST/PATCH/DELETE)
        $reader = $this->createUserWithPermissions(
            $school,
            'guardian',
            ['academic.attendance.read'],
            'guardian_reader_abs'
        );

        $this->actingAs($reader)->getJson('/api/v1/absensi/recap')->assertStatus(200);
        $this->actingAs($reader)->postJson('/api/v1/absensi/qr-sessions', ['title' => 'Ilegal'])->assertStatus(403);
        $this->actingAs($reader)->postJson('/api/v1/absensi/qr-check-in', ['session_code' => 'QR-X', 'person_name' => 'X'])->assertStatus(403);
        $this->actingAs($reader)->postJson('/api/v1/absensi/scan-logs', ['source' => 'qr_code', 'person_name' => 'X'])->assertStatus(403);
        $this->actingAs($reader)->postJson('/api/v1/absensi/event-logs', [
            'event_name' => 'X',
            'event_date' => '2026-12-10',
            'total_participants' => 10,
            'present_count' => 10,
        ])->assertStatus(403);
        $this->actingAs($reader)->postJson('/api/v1/absensi/parent-notifications', [
            'student_name' => 'X',
            'attendance_status' => 'alpha',
            'message' => 'X',
        ])->assertStatus(403);
    }

    public function test_absensi_qr_scan_event_notification_and_recap(): void
    {
        $school = School::create(['name' => 'SMP LAB Malang', 'npsn' => '20533001']);
        $admin = $this->createAbsensiAdmin($school);

        // QR session
        $qrRes = $this->actingAs($admin)->postJson('/api/v1/absensi/qr-sessions', [
            'title' => 'Presensi Gerbang Pagi',
            'target_role' => 'siswa',
        ])->assertStatus(201);
        $this->assertStringStartsWith('QR-', $qrRes->json('data.session_code'));

        // Scan log with late minutes -> auto status terlambat
        $scanRes = $this->actingAs($admin)->postJson('/api/v1/absensi/scan-logs', [
            'qr_session_id' => $qrRes->json('data.id'),
            'source' => 'qr_code',
            'person_name' => 'Budi Santoso',
            'late_minutes' => 10,
        ])->assertStatus(201)
            ->assertJsonPath('data.status', 'terlambat');

        // Edit & Search scan log
        $this->actingAs($admin)->patchJson('/api/v1/absensi/scan-logs/'.$scanRes->json('data.id'), [
            'late_minutes' => 0,
        ])->assertStatus(200)->assertJsonPath('data.status', 'hadir');

        $this->actingAs($admin)->patchJson('/api/v1/absensi/scan-logs/'.$scanRes->json('data.id'), [
            'late_minutes' => 10,
        ])->assertStatus(200);

        $this->actingAs($admin)->getJson('/api/v1/absensi/scan-logs?search=Budi')
            ->assertStatus(200)
            ->assertJsonCount(1, 'data');

        // Deactivate QR session -> subsequent scan with same session must return 422
        $this->actingAs($admin)->patchJson('/api/v1/absensi/qr-sessions/'.$qrRes->json('data.id'), [
            'is_active' => false,
        ])->assertStatus(200)->assertJsonPath('data.is_active', false);

        $this->actingAs($admin)->postJson('/api/v1/absensi/qr-check-in', [
            'session_code' => $qrRes->json('data.session_code'),
            'person_name' => 'Siti Aminah',
        ])->assertStatus(422);

        // Event log validation & CRUD
        $this->actingAs($admin)->postJson('/api/v1/absensi/event-logs', [
            'event_name' => 'Salah Hitung',
            'event_date' => '2026-12-07',
            'total_participants' => 10,
            'present_count' => 15,
        ])->assertStatus(422);

        $evRes = $this->actingAs($admin)->postJson('/api/v1/absensi/event-logs', [
            'event_name' => 'Upacara Bendera Senin',
            'event_date' => '2026-12-07',
            'total_participants' => 420,
            'present_count' => 415,
        ])->assertStatus(201)
            ->assertJsonPath('data.absent_count', 5);

        $this->actingAs($admin)->patchJson('/api/v1/absensi/event-logs/'.$evRes->json('data.id'), [
            'present_count' => 418,
        ])->assertStatus(200)->assertJsonPath('data.absent_count', 2);

        // Parent notification
        $notifRes = $this->actingAs($admin)->postJson('/api/v1/absensi/parent-notifications', [
            'student_name' => 'Budi Santoso',
            'guardian_phone' => '081234567890',
            'attendance_status' => 'terlambat',
            'message' => 'Ananda Budi terlambat 10 menit.',
        ])->assertStatus(201)
            ->assertJsonPath('data.status', 'terkirim');

        $this->assertStringContainsString('wa.me/6281234567890', (string) $notifRes->json('data.whatsapp_url'));

        // Recap
        $this->actingAs($admin)->getJson('/api/v1/absensi/recap')
            ->assertStatus(200)
            ->assertJsonPath('data.late_logs_total', 1)
            ->assertJsonPath('data.parent_notifications_sent', 1);
    }

    public function test_absensi_multi_tenant_isolation_monthly_recap_and_real_guardian_dispatch(): void
    {
        $schoolA = School::create(['name' => 'SMP LAB A', 'npsn' => '20533001']);
        $schoolB = School::create(['name' => 'SMP LAB B', 'npsn' => '20533002']);

        $adminA = $this->createAbsensiAdmin($schoolA, 'a');
        $adminB = $this->createAbsensiAdmin($schoolB, 'b');

        $yearA = AcademicYear::create([
            'school_id' => $schoolA->id,
            'name' => '2026/2027',
            'start_date' => '2026-07-01',
            'end_date' => '2027-06-30',
            'is_active' => true,
        ]);
        $grade7 = GradeLevel::create(['code' => '7', 'name' => 'Kelas VII']);
        $class7A = SchoolClass::create([
            'school_id' => $schoolA->id,
            'academic_year_id' => $yearA->id,
            'grade_level_id' => $grade7->id,
            'name' => 'VII-A',
            'capacity' => 32,
        ]);

        $guardianUser = User::create([
            'school_id' => $schoolA->id,
            'username' => 'wali_a',
            'email' => 'wali_a@smplab.sch.id',
            'password_hash' => Hash::make('Password123!'),
            'status' => 'active',
            'must_change_password' => false,
        ]);

        $guardianA = Guardian::create([
            'school_id' => $schoolA->id,
            'user_id' => $guardianUser->id,
            'full_name' => 'Ibu Rina',
            'phone' => '081299988877',
            'whatsapp_number' => '081299988877',
        ]);

        $studentA = Student::create([
            'school_id' => $schoolA->id,
            'nis' => '26001',
            'nisn' => '0099112233',
            'nik_enc' => 'enc_3578010101012601',
            'full_name' => 'Rafi Pratama',
            'gender' => 'L',
            'birth_place' => 'Malang',
            'birth_date' => '2012-03-10',
            'entry_date' => '2026-07-15',
            'status' => 'active',
        ]);
        ClassStudent::create([
            'class_id' => $class7A->id,
            'student_id' => $studentA->id,
            'joined_at' => '2026-07-15',
        ]);
        $studentA->guardians()->attach($guardianA->id, ['relationship' => 'ibu', 'is_primary' => true]);

        $studentB = Student::create([
            'school_id' => $schoolB->id,
            'nis' => '26999',
            'nisn' => '0099887766',
            'nik_enc' => 'enc_3578010101012699',
            'full_name' => 'Siswa Sekolah Lain',
            'gender' => 'P',
            'birth_place' => 'Malang',
            'birth_date' => '2012-04-12',
            'entry_date' => '2026-07-15',
            'status' => 'active',
        ]);
        Attendance::create([
            'student_id' => $studentB->id,
            'att_date' => now()->toDateString(),
            'status' => 'alpa',
            'source' => 'gerbang',
        ]);

        // QR Check-in for Student A -> syncs into attendances table & recap
        $qrA = $this->actingAs($adminA)->postJson('/api/v1/absensi/qr-sessions', [
            'title' => 'Gerbang VII-A',
            'target_role' => 'siswa',
        ])->assertStatus(201);

        $this->actingAs($adminA)->postJson('/api/v1/absensi/qr-check-in', [
            'session_code' => $qrA->json('data.session_code'),
            'student_id' => $studentA->id,
            'late_minutes' => 0,
        ])->assertStatus(201)->assertJsonPath('data.status', 'hadir');

        $this->assertDatabaseHas('attendances', [
            'student_id' => $studentA->id,
            'source' => 'gerbang',
            'status' => 'hadir',
        ]);

        // Recap Sekolah A hanya menghitung presensi Sekolah A (bukan 1 dari Sekolah B)
        $month = now()->format('Y-m');
        $recapA = $this->actingAs($adminA)->getJson("/api/v1/absensi/recap?month={$month}")
            ->assertStatus(200)
            ->assertJsonPath('data.kbm_attendance_records', 1);

        $monthlyUnits = collect($recapA->json('data.monthly_classes'));
        $row7A = $monthlyUnits->firstWhere('unit_name', 'VII-A');
        $this->assertNotNull($row7A);
        $this->assertEquals(1, $row7A['hadir_count']);
        $this->assertEquals(100.0, $row7A['hadir_percentage']);

        // Lookup siswa hanya mengembalikan siswa Sekolah A
        $this->actingAs($adminA)->getJson('/api/v1/absensi/students')
            ->assertStatus(200)
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.guardian_phone', '081299988877');

        // Sekolah B admin tidak boleh mengakses/mengubah QR session atau siswa milik Sekolah A (404)
        $this->actingAs($adminB)->patchJson('/api/v1/absensi/qr-sessions/'.$qrA->json('data.id'), [
            'is_active' => false,
        ])->assertStatus(404);

        $this->actingAs($adminB)->postJson('/api/v1/absensi/parent-notifications', [
            'student_id' => $studentA->id,
            'student_name' => 'Rafi Pratama',
            'attendance_status' => 'alpha',
            'message' => 'Percobaan lintas sekolah',
        ])->assertStatus(404);

        // Push notification ke wali murid Sekolah A membuat Notification in-app nyata
        $this->actingAs($adminA)->postJson('/api/v1/absensi/parent-notifications', [
            'student_id' => $studentA->id,
            'student_name' => 'Rafi Pratama',
            'attendance_status' => 'terlambat',
            'channel' => 'push',
            'message' => 'Ananda Rafi terlambat 5 menit.',
        ])->assertStatus(201)->assertJsonPath('data.status', 'terkirim');

        $this->assertDatabaseHas('notifications', [
            'user_id' => $guardianUser->id,
            'notif_type' => 'attendance_alert',
        ]);

        // Cleanup soft delete QR session
        $this->actingAs($adminA)->deleteJson('/api/v1/absensi/qr-sessions/'.$qrA->json('data.id'))
            ->assertStatus(200);
        $this->assertSoftDeleted('attendance_qr_sessions', ['id' => $qrA->json('data.id')]);

        $this->assertTrue(Notification::where('user_id', $guardianUser->id)->exists());
        $this->assertTrue(Str::isUuid($qrA->json('data.id')));
    }
}
