<?php

namespace Tests\Feature\DigitalLearning;

use App\Models\AuditLog;
use App\Models\Permission;
use App\Models\Role;
use App\Models\School;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Tests\TestCase;

class DigitalLearningWorkspaceTest extends TestCase
{
    use RefreshDatabase;

    private function createDigitalLearningAdmin(School $school, bool $withWrite = true): User
    {
        $role = Role::ensureSystemRole($withWrite ? 'digital_learning_staff' : 'dl_viewer', 'Admin Digital Learning');
        $readPerm = Permission::firstOrCreate(['code' => 'academic.schedule.read'], ['description' => 'Read Schedule']);
        $perms = [$readPerm->id];

        if ($withWrite) {
            $writePerm = Permission::firstOrCreate(['code' => 'cbt.bank.write'], ['description' => 'Write CBT Bank']);
            $perms[] = $writePerm->id;
        }

        $role->permissions()->syncWithoutDetaching($perms);

        $user = User::create([
            'school_id' => $school->id,
            'username' => $withWrite ? 'dl_admin_test' : 'dl_viewer_test',
            'email' => $withWrite ? 'dl_admin_test@smplab.sch.id' : 'dl_viewer_test@smplab.sch.id',
            'password_hash' => Hash::make('Password123!'),
            'status' => 'active',
            'must_change_password' => false,
        ]);
        $user->roles()->attach($role->id);

        return $user;
    }

    public function test_digital_learning_requires_auth_and_permission(): void
    {
        $this->getJson('/api/v1/digital-learning/videos')->assertStatus(401);
        $this->postJson('/api/v1/digital-learning/videos', [])->assertStatus(401);

        $school = School::create(['name' => 'SMP LAB Malang', 'npsn' => '20533001']);
        $role = Role::ensureSystemRole('guest', 'Tamu');
        $guest = User::create([
            'school_id' => $school->id,
            'username' => 'guest_dl_403',
            'email' => 'guest_dl_403@smplab.sch.id',
            'password_hash' => Hash::make('Password123!'),
            'status' => 'active',
            'must_change_password' => false,
        ]);
        $guest->roles()->attach($role->id);

        $this->actingAs($guest)->getJson('/api/v1/digital-learning/videos')->assertStatus(403);

        $viewer = $this->createDigitalLearningAdmin($school, false);
        $this->actingAs($viewer)->getJson('/api/v1/digital-learning/videos')->assertStatus(200);
        $this->actingAs($viewer)->postJson('/api/v1/digital-learning/videos', [
            'title' => 'Video Uji',
            'video_url' => 'https://youtube.com/watch?v=test',
        ])->assertStatus(403);
    }

    public function test_digital_learning_videos_discussions_and_portal_summary(): void
    {
        $school = School::create(['name' => 'SMP LAB Malang', 'npsn' => '20533001']);
        $admin = $this->createDigitalLearningAdmin($school, true);

        $this->actingAs($admin)->postJson('/api/v1/digital-learning/videos', [
            'title' => 'Sistem Pernapasan Manusia',
            'subject_name' => 'IPA Terpadu',
            'grade_level' => 'Kelas VIII',
            'video_url' => 'https://youtube.com/watch?v=ipa8',
            'duration_minutes' => 18,
            'description' => 'Video pembelajaran biologi kelas VIII.',
        ])->assertStatus(201)->assertJsonPath('data.title', 'Sistem Pernapasan Manusia');

        $this->actingAs($admin)->postJson('/api/v1/digital-learning/discussions', [
            'topic' => 'Persiapan Asesmen Sumatif Akhir Semester',
            'subject_name' => 'Matematika',
            'audience_role' => 'semua',
            'message_body' => 'Silakan pelajari kisi-kisi materi pada portal LMS.',
        ])->assertStatus(201)->assertJsonPath('data.audience_role', 'semua');

        $this->actingAs($admin)->getJson('/api/v1/digital-learning/videos')->assertStatus(200)->assertJsonCount(1, 'data');
        $this->actingAs($admin)->getJson('/api/v1/digital-learning/discussions')->assertStatus(200)->assertJsonCount(1, 'data');
        $this->actingAs($admin)->getJson('/api/v1/digital-learning/portal-summary')
            ->assertStatus(200)
            ->assertJsonPath('data.videos_count', 1)
            ->assertJsonPath('data.discussions_count', 1);

        $this->assertTrue(AuditLog::where('action', 'lms.video.created')->exists());
    }

    public function test_non_super_admin_without_school_is_rejected_fail_closed(): void
    {
        $school = School::create(['name' => 'SMP LAB Malang', 'npsn' => '20533001']);
        $admin = $this->createDigitalLearningAdmin($school, true);
        $admin->school_id = null;
        $admin->save();

        $this->actingAs($admin)
            ->getJson('/api/v1/digital-learning/videos')
            ->assertStatus(403);
    }
}
