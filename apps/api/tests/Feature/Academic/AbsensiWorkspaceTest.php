<?php

namespace Tests\Feature\Academic;

use App\Models\Permission;
use App\Models\Role;
use App\Models\School;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Tests\TestCase;

class AbsensiWorkspaceTest extends TestCase
{
    use RefreshDatabase;

    private function createAbsensiAdmin(School $school): User
    {
        $role = Role::ensureSystemRole('absensi_staff', 'Admin Absensi');
        foreach (['academic.attendance.read', 'academic.attendance.write'] as $code) {
            $perm = Permission::firstOrCreate(['code' => $code], ['description' => $code]);
            $role->permissions()->syncWithoutDetaching([$perm->id]);
        }

        $user = User::create([
            'school_id' => $school->id,
            'username' => 'absensi_test_admin',
            'email' => 'absensi_test@smplab.sch.id',
            'password_hash' => Hash::make('Password123!'),
            'status' => 'active',
            'must_change_password' => false,
        ]);
        $user->roles()->attach($role->id);

        return $user;
    }

    public function test_absensi_requires_auth_and_permission(): void
    {
        $this->getJson('/api/v1/absensi/recap')->assertStatus(401);

        $school = School::create(['name' => 'SMP LAB Malang', 'npsn' => '20533001']);
        $role = Role::ensureSystemRole('guest', 'Tamu');
        $guest = User::create([
            'school_id' => $school->id,
            'username' => 'guest_abs_403',
            'email' => 'guest_abs_403@smplab.sch.id',
            'password_hash' => Hash::make('Password123!'),
            'status' => 'active',
            'must_change_password' => false,
        ]);
        $guest->roles()->attach($role->id);

        $this->actingAs($guest)->getJson('/api/v1/absensi/recap')->assertStatus(403);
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
        $this->actingAs($admin)->postJson('/api/v1/absensi/scan-logs', [
            'qr_session_id' => $qrRes->json('data.id'),
            'source' => 'qr_code',
            'person_name' => 'Budi Santoso',
            'late_minutes' => 10,
        ])->assertStatus(201)
            ->assertJsonPath('data.status', 'terlambat');

        // Event log
        $this->actingAs($admin)->postJson('/api/v1/absensi/event-logs', [
            'event_name' => 'Upacara Bendera Senin',
            'event_date' => '2026-12-07',
            'total_participants' => 420,
            'present_count' => 415,
        ])->assertStatus(201)
            ->assertJsonPath('data.absent_count', 5);

        // Parent notification
        $this->actingAs($admin)->postJson('/api/v1/absensi/parent-notifications', [
            'student_name' => 'Budi Santoso',
            'guardian_phone' => '081234567890',
            'attendance_status' => 'terlambat',
            'message' => 'Ananda Budi terlambat 10 menit.',
        ])->assertStatus(201)
            ->assertJsonPath('data.status', 'terkirim');

        // Recap
        $this->actingAs($admin)->getJson('/api/v1/absensi/recap')
            ->assertStatus(200)
            ->assertJsonPath('data.late_logs_total', 1)
            ->assertJsonPath('data.parent_notifications_sent', 1);
    }
}
