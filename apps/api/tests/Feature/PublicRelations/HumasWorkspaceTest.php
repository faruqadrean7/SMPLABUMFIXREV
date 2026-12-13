<?php

namespace Tests\Feature\PublicRelations;

use App\Models\AuditLog;
use App\Models\Guardian;
use App\Models\Notification;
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

    private function createHumasAdmin(School $school, string $suffix = '1'): User
    {
        return $this->createUserWithPermissions(
            $school,
            'public_relations',
            ['guest.book.read', 'cms.site.manage', 'cms.post.manage'],
            'humas_admin_'.$suffix
        );
    }

    public function test_humas_requires_auth_and_blocks_guest_book_manage_only_from_publishing(): void
    {
        $this->getJson('/api/v1/humas/social-posts')->assertStatus(401);
        $this->postJson('/api/v1/humas/social-posts', [])->assertStatus(401);

        $school = School::create(['name' => 'SMP LAB Malang', 'npsn' => '20533001']);
        $guest = $this->createUserWithPermissions($school, 'guest', [], 'guest_humas_403');
        $this->actingAs($guest)->getJson('/api/v1/humas/social-posts')->assertStatus(403);

        // User resepsionis (hanya guest.book.read + guest.book.manage) TIDAK boleh mempublikasikan Humas / MoU
        $receptionist = $this->createUserWithPermissions(
            $school,
            'humas_receptionist',
            ['guest.book.read', 'guest.book.manage'],
            'receptionist_humas'
        );

        $this->actingAs($receptionist)->getJson('/api/v1/humas/social-posts')->assertStatus(200);
        $this->actingAs($receptionist)->postJson('/api/v1/humas/social-posts', [
            'title' => 'Konten Uji',
            'scheduled_date' => '2026-12-05',
        ])->assertStatus(403);
        $this->actingAs($receptionist)->postJson('/api/v1/humas/parent-broadcasts', [
            'title' => 'Broadcast Uji',
            'message_body' => 'Pesan',
            'sent_date' => '2026-12-05',
        ])->assertStatus(403);
        $this->actingAs($receptionist)->postJson('/api/v1/humas/partnerships', [
            'partner_name' => 'Mitra Uji',
        ])->assertStatus(403);
    }

    public function test_humas_crud_url_validation_mou_expiry_and_guardian_broadcast_dispatch(): void
    {
        $schoolA = School::create(['name' => 'SMP LAB A', 'npsn' => '20533001']);
        $schoolB = School::create(['name' => 'SMP LAB B', 'npsn' => '20533002']);

        $adminA = $this->createHumasAdmin($schoolA, 'a');
        $adminB = $this->createHumasAdmin($schoolB, 'b');

        // Active guardian user in School A & School B to verify scoped portal_wali dispatch
        $guardianUserA = User::create([
            'school_id' => $schoolA->id,
            'username' => 'wali_humas_a',
            'email' => 'wali_humas_a@smplab.sch.id',
            'password_hash' => Hash::make('Password123!'),
            'status' => 'active',
            'must_change_password' => false,
        ]);
        Guardian::create([
            'school_id' => $schoolA->id,
            'user_id' => $guardianUserA->id,
            'full_name' => 'Wali Sekolah A',
            'phone' => '081211110001',
        ]);

        $guardianUserB = User::create([
            'school_id' => $schoolB->id,
            'username' => 'wali_humas_b',
            'email' => 'wali_humas_b@smplab.sch.id',
            'password_hash' => Hash::make('Password123!'),
            'status' => 'active',
            'must_change_password' => false,
        ]);
        Guardian::create([
            'school_id' => $schoolB->id,
            'user_id' => $guardianUserB->id,
            'full_name' => 'Wali Sekolah B',
            'phone' => '081211110002',
        ]);

        // Reject unsafe javascript: post_url & media_url (422)
        $this->actingAs($adminA)->postJson('/api/v1/humas/social-posts', [
            'title' => 'Unsafe URL',
            'post_url' => 'javascript:alert(1)',
            'scheduled_date' => '2026-12-10',
        ])->assertStatus(422);

        $this->actingAs($adminA)->postJson('/api/v1/humas/activity-docs', [
            'activity_name' => 'Unsafe Media',
            'activity_date' => '2026-12-10',
            'media_url' => 'data:text/html,<script>',
        ])->assertStatus(422);

        // Social Post CRUD
        $postRes = $this->actingAs($adminA)->postJson('/api/v1/humas/social-posts', [
            'platform' => 'instagram',
            'title' => 'Open House SMP Lab Malang',
            'caption' => 'Mari kunjungi kegiatan Open House.',
            'post_url' => 'https://instagram.com/p/openhouse',
            'scheduled_date' => '2026-12-10',
        ])->assertStatus(201)->assertJsonPath('data.platform', 'instagram');

        $this->actingAs($adminA)->patchJson('/api/v1/humas/social-posts/'.$postRes->json('data.id'), [
            'status' => 'dipublikasikan',
        ])->assertStatus(200)->assertJsonPath('data.status', 'dipublikasikan');

        // Activity doc
        $this->actingAs($adminA)->postJson('/api/v1/humas/activity-docs', [
            'activity_name' => 'Pentas Seni Akhir Semester',
            'category' => 'seni_budaya',
            'activity_date' => '2026-12-12',
            'location' => 'Aula Utama',
            'summary' => 'Dokumentasi kegiatan pentas seni.',
        ])->assertStatus(201)->assertJsonPath('data.activity_name', 'Pentas Seni Akhir Semester');

        // Parent Broadcast -> dispatches in-app Notification ONLY to School A guardian
        $this->actingAs($adminA)->postJson('/api/v1/humas/parent-broadcasts', [
            'title' => 'Edaran Pembagian Rapor',
            'channel' => 'portal_wali',
            'target_audience' => 'Semua Orang Tua',
            'message_body' => 'Pembagian rapor dilaksanakan hari Sabtu pukul 08.00 WIB.',
            'sent_date' => '2026-12-15',
            'status' => 'terkirim',
        ])->assertStatus(201)
            ->assertJsonPath('data.channel', 'portal_wali')
            ->assertJsonPath('data.dispatched_recipients_count', 1);

        $this->assertDatabaseHas('notifications', [
            'user_id' => $guardianUserA->id,
            'notif_type' => 'humas_broadcast',
            'title' => 'Edaran Pembagian Rapor',
        ]);
        $this->assertEquals(0, Notification::where('user_id', $guardianUserB->id)->count());

        // Partnership invalid date range -> 422
        $this->actingAs($adminA)->postJson('/api/v1/humas/partnerships', [
            'partner_name' => 'Salah Tanggal',
            'valid_from' => '2026-12-20',
            'valid_until' => '2026-12-01',
        ])->assertStatus(422);

        // Expiring soon partnership (valid_until within 25 days)
        $partnerRes = $this->actingAs($adminA)->postJson('/api/v1/humas/partnerships', [
            'partner_name' => 'PT Edukasi Nusantara',
            'mou_number' => 'MOU/011/2026',
            'partner_type' => 'industri',
            'contact_person' => 'Bapak Andi (Fiktif)',
            'scope' => 'Pelatihan literasi digital siswa.',
            'valid_from' => now()->subMonths(11)->toDateString(),
            'valid_until' => now()->addDays(25)->toDateString(),
        ])->assertStatus(201)->assertJsonPath('data.partner_name', 'PT Edukasi Nusantara');

        // Summary reflects expiring_soon & published post
        $this->actingAs($adminA)->getJson('/api/v1/humas/summary')
            ->assertStatus(200)
            ->assertJsonPath('data.social_posts_published', 1)
            ->assertJsonPath('data.broadcasts_sent', 1)
            ->assertJsonPath('data.partnerships_expiring_soon', 1);

        // Multi-tenant isolation: School B gets 404 when trying to edit/delete School A records
        $this->actingAs($adminB)->patchJson('/api/v1/humas/partnerships/'.$partnerRes->json('data.id'), [
            'status' => 'terminated',
        ])->assertStatus(404);
        $this->actingAs($adminB)->deleteJson('/api/v1/humas/social-posts/'.$postRes->json('data.id'))
            ->assertStatus(404);

        $this->assertTrue(AuditLog::where('action', 'humas.partnership.created')->exists());
    }
}
