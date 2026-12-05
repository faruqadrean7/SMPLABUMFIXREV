<?php

namespace Tests\Feature\Facilities;

use App\Models\Permission;
use App\Models\Role;
use App\Models\School;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Tests\TestCase;

class LibraryWorkspaceTest extends TestCase
{
    use RefreshDatabase;

    private function createLibrarian(School $school): User
    {
        $role = Role::ensureSystemRole('librarian', 'Admin Perpustakaan');
        $perm = Permission::firstOrCreate(['code' => 'library.book.manage'], ['description' => 'Manage Library']);
        $role->permissions()->syncWithoutDetaching([$perm->id]);

        $user = User::create([
            'school_id' => $school->id,
            'username' => 'librarian_test',
            'email' => 'librarian_test@smplab.sch.id',
            'password_hash' => Hash::make('Password123!'),
            'status' => 'active',
            'must_change_password' => false,
        ]);
        $user->roles()->attach($role->id);

        return $user;
    }

    public function test_library_requires_auth_and_permission(): void
    {
        $this->getJson('/api/v1/perpustakaan/literacy-report')->assertStatus(401);

        $school = School::create(['name' => 'SMP LAB Malang', 'npsn' => '20533001']);
        $role = Role::ensureSystemRole('guest', 'Tamu');
        $guest = User::create([
            'school_id' => $school->id,
            'username' => 'guest_lib_403',
            'email' => 'guest_lib_403@smplab.sch.id',
            'password_hash' => Hash::make('Password123!'),
            'status' => 'active',
            'must_change_password' => false,
        ]);
        $guest->roles()->attach($role->id);

        $this->actingAs($guest)->getJson('/api/v1/perpustakaan/literacy-report')->assertStatus(403);
    }

    public function test_library_categories_members_ebooks_and_literacy_report(): void
    {
        $school = School::create(['name' => 'SMP LAB Malang', 'npsn' => '20533001']);
        $admin = $this->createLibrarian($school);

        $this->actingAs($admin)->postJson('/api/v1/perpustakaan/categories', [
            'ddc_code' => '500',
            'name' => 'Ilmu Pengetahuan Alam',
        ])->assertStatus(201);

        $memRes = $this->actingAs($admin)->postJson('/api/v1/perpustakaan/members', [
            'full_name' => 'Citra Dewi',
            'member_type' => 'siswa',
        ])->assertStatus(201);
        $this->assertStringStartsWith('LIB-', $memRes->json('data.member_no'));

        $this->actingAs($admin)->postJson('/api/v1/perpustakaan/ebooks', [
            'title' => 'Panduan Literasi Digital SMP',
            'author' => 'Tim Literasi UM',
            'category' => 'Teknologi',
        ])->assertStatus(201);

        $this->actingAs($admin)->getJson('/api/v1/perpustakaan/literacy-report')
            ->assertStatus(200)
            ->assertJsonPath('data.categories_total', 1)
            ->assertJsonPath('data.members_total', 1)
            ->assertJsonPath('data.ebooks_total', 1);
    }
}
