<?php

namespace Tests\Feature\Cbt;

use App\Models\Permission;
use App\Models\Role;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Str;
use Tests\TestCase;

class CbtAccessControlTest extends TestCase
{
    use RefreshDatabase;

    public function test_guest_cannot_read_cbt_access_control(): void
    {
        $this->getJson('/api/v1/cbt/access')->assertStatus(401);
    }

    public function test_admin_can_lock_and_unlock_cbt_access_for_its_school(): void
    {
        $schoolId = (string) Str::uuid();
        $admin = $this->createAdmin($schoolId);

        $this->actingAs($admin)->patchJson('/api/v1/cbt/access', [
            'is_locked' => true,
            'reason' => 'Ujian belum dijadwalkan.',
        ])->assertOk()->assertJsonPath('data.is_locked', true);

        $this->actingAs($admin)->getJson('/api/v1/cbt/access')
            ->assertOk()
            ->assertJsonPath('data.reason', 'Ujian belum dijadwalkan.');

        $this->actingAs($admin)->patchJson('/api/v1/cbt/access', [
            'is_locked' => false,
        ])->assertOk()->assertJsonPath('data.is_locked', false);
    }

    public function test_non_manager_cannot_change_cbt_access_control(): void
    {
        $student = User::create([
            'username' => 'student_cbt_access',
            'email' => 'student.cbt.access@example.test',
            'password_hash' => Hash::make('password123'),
            'status' => 'active',
            'school_id' => (string) Str::uuid(),
        ]);
        $role = Role::firstOrCreate(['code' => 'student'], ['name' => 'Siswa', 'is_system' => true]);
        $student->roles()->attach($role->id);

        $this->actingAs($student)->patchJson('/api/v1/cbt/access', [
            'is_locked' => true,
            'reason' => 'Tidak boleh diubah siswa.',
        ])->assertStatus(403);
    }

    private function createAdmin(string $schoolId): User
    {
        $permission = Permission::firstOrCreate(
            ['code' => 'cbt.exam.manage'],
            ['description' => 'Mengelola jadwal dan sesi ujian CBT']
        );
        $role = Role::firstOrCreate(['code' => 'super_admin'], ['name' => 'Super Admin', 'is_system' => true]);
        $role->permissions()->syncWithoutDetaching([$permission->id]);

        $admin = User::create([
            'username' => 'admin_cbt_access',
            'email' => 'admin.cbt.access@example.test',
            'password_hash' => Hash::make('password123'),
            'status' => 'active',
            'school_id' => $schoolId,
        ]);
        $admin->roles()->attach($role->id);

        return $admin;
    }
}
