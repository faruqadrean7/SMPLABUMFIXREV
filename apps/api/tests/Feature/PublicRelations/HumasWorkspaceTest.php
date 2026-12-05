<?php

namespace Tests\Feature\PublicRelations;

use App\Models\AuditLog;
use App\Models\Permission;
use App\Models\Role;
use App\Models\School;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Tests\TestCase;

class HumasWorkspaceTest extends TestCase
{
    use RefreshDatabase;

    private function createHumasAdmin(School $school, bool $withWrite = true): User
    {
        $role = Role::ensureSystemRole($withWrite ? 'public_relations' : 'humas_viewer', 'Admin Humas');
        $readPerm = Permission::firstOrCreate(['code' => 'guest.book.read'], ['description' => 'Read Guest Book']);
        $perms = [$readPerm->id];

        if ($withWrite) {
            $writePerm = Permission::firstOrCreate(['code' => 'cms.post.manage'], ['description' => 'Manage CMS Posts']);
            $perms[] = $writePerm->id;
        }

        $role->permissions()->syncWithoutDetaching($perms);

        $user = User::create([
            'school_id' => $school->id,
            'username' => $withWrite ? 'humas_admin_test' : 'humas_viewer_test',
            'email' => $withWrite ? 'humas_admin_test@smplab.sch.id' : 'humas_viewer_test@smplab.sch.id',
            'password_hash' => Hash::make('Password123!'),
            'status' => 'active',
            'must_change_password' => false,
        ]);
        $user->roles()->attach($role->id);

        return $user;
    }

    public function test_humas_requires_auth_and_permission(): void
    {
        $this->getJson('/api/v1/humas/social-posts')->assertStatus(401);
        $this->postJson('/api/v1/humas/social-posts', [])->assertStatus(401);

        $school = School::create(['name' => 'SMP LAB Malang', 'npsn' => '20533001']);
        $role = Role::ensureSystemRole('guest', 'Tamu');
        $guest = User::create([
            'school_id' => $school->id,
            'username' => 'guest_humas_403',
            'email' => 'guest_humas_403@smplab.sch.id',
            'password_hash' => Hash::make('Password123!'),
            'status' => 'active',
            'must_change_password' => false,
        ]);
        $guest->roles()->attach($role->id);

        $this->actingAs($guest)->getJson('/api/v1/humas/social-posts')->assertStatus(403);

        $viewer = $this->createHumasAdmin($school, false);
        $this->actingAs($viewer)->getJson('/api/v1/humas/social-posts')->assertStatus(200);
        $this->actingAs($viewer)->postJson('/api/v1/humas/social-posts', [
            'title' => 'Konten Uji',
            'scheduled_date' => '2026-12-05',
        ])->assertStatus(403);
    }

    public function test_humas_social_posts_activity_docs_broadcasts_and_partnerships(): void
    {
        $school = School::create(['name' => 'SMP LAB Malang', 'npsn' => '20533001']);
        $admin = $this->createHumasAdmin($school, true);

        $this->actingAs($admin)->postJson('/api/v1/humas/social-posts', [
            'platform' => 'instagram',
            'title' => 'Open House SMP Lab Malang',
            'caption' => 'Mari kunjungi kegiatan Open House.',
            'scheduled_date' => '2026-12-10',
        ])->assertStatus(201)->assertJsonPath('data.platform', 'instagram');

        $this->actingAs($admin)->postJson('/api/v1/humas/activity-docs', [
            'activity_name' => 'Pentas Seni Akhir Semester',
            'category' => 'seni_budaya',
            'activity_date' => '2026-12-12',
            'location' => 'Aula Utama',
            'summary' => 'Dokumentasi kegiatan pentas seni.',
        ])->assertStatus(201)->assertJsonPath('data.activity_name', 'Pentas Seni Akhir Semester');

        $this->actingAs($admin)->postJson('/api/v1/humas/parent-broadcasts', [
            'title' => 'Edaran Pembagian Rapor',
            'channel' => 'portal_wali',
            'target_audience' => 'Semua Orang Tua',
            'message_body' => 'Pembagian rapor dilaksanakan hari Sabtu pukul 08.00 WIB.',
            'sent_date' => '2026-12-15',
        ])->assertStatus(201)->assertJsonPath('data.channel', 'portal_wali');

        $this->actingAs($admin)->postJson('/api/v1/humas/partnerships', [
            'partner_name' => 'PT Edukasi Nusantara',
            'mou_number' => 'MOU/011/2026',
            'partner_type' => 'industri',
            'contact_person' => 'Bapak Andi (Fiktif)',
            'scope' => 'Pelatihan literasi digital siswa.',
            'valid_from' => '2026-12-01',
        ])->assertStatus(201)->assertJsonPath('data.partner_name', 'PT Edukasi Nusantara');

        $this->actingAs($admin)->getJson('/api/v1/humas/social-posts')->assertStatus(200)->assertJsonCount(1, 'data');
        $this->actingAs($admin)->getJson('/api/v1/humas/activity-docs')->assertStatus(200)->assertJsonCount(1, 'data');
        $this->actingAs($admin)->getJson('/api/v1/humas/parent-broadcasts')->assertStatus(200)->assertJsonCount(1, 'data');
        $this->actingAs($admin)->getJson('/api/v1/humas/partnerships')->assertStatus(200)->assertJsonCount(1, 'data');

        $this->assertTrue(AuditLog::where('action', 'humas.partnership.created')->exists());
    }
}
