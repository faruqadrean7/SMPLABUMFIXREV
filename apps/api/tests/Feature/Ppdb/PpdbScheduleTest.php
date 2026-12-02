<?php

namespace Tests\Feature\Ppdb;

use App\Models\Permission;
use App\Models\Role;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Tests\TestCase;

class PpdbScheduleTest extends TestCase
{
    use RefreshDatabase;

    private User $admin;

    protected function setUp(): void
    {
        parent::setUp();

        $role = Role::ensureSystemRole('super_admin', 'Super Admin');
        $perm = Permission::firstOrCreate(['code' => 'ppdb.wave.manage'], ['description' => 'ppdb.wave.manage']);
        $role->permissions()->syncWithoutDetaching([$perm->id]);

        $this->admin = User::create([
            'username' => 'admin_jadwal_test',
            'email' => 'admin.jadwal@test.local',
            'password_hash' => Hash::make('Secret123!'),
            'status' => 'active',
        ]);
        $this->admin->roles()->attach($role->id);
    }

    public function test_admin_dapat_menyimpan_jadwal_dan_publik_melihat_jadwal_terbit(): void
    {
        $payload = [
            'academic_year' => '2026/2027',
            'registration_start' => '2026-01-05',
            'registration_end' => '2026-02-28',
            'exam_date' => '2026-03-07',
            'exam_time' => '08:00',
            'exam_location' => 'Gedung A SMP Laboratorium UM',
            'interview_date' => '2026-03-09',
            'interview_time' => '09:00',
            'interview_location' => 'Ruang BK',
            'announcement_date' => '2026-03-14',
            're_registration_start' => '2026-03-16',
            're_registration_end' => '2026-03-21',
            'registration_fee_note' => 'Rp 150.000',
            'notes' => 'Hadir 30 menit sebelum ujian.',
            'is_published' => true,
        ];

        $this->actingAs($this->admin, 'sanctum')
            ->putJson('/api/v1/ppdb/schedule', $payload)
            ->assertOk()
            ->assertJsonPath('data.academic_year', '2026/2027')
            ->assertJsonPath('data.exam_time', '08:00')
            ->assertJsonPath('data.is_published', true);

        // Landing page publik membaca jadwal yang sama, tanpa login.
        $this->getJson('/api/v1/public/ppdb/schedule')
            ->assertOk()
            ->assertJsonPath('data.exam_date', '2026-03-07')
            ->assertJsonPath('data.exam_location', 'Gedung A SMP Laboratorium UM')
            ->assertJsonPath('data.has_schedule', true)
            ->assertJsonPath('data.is_published', true);
    }

    public function test_jadwal_default_kosong_dan_belum_terbit(): void
    {
        $this->getJson('/api/v1/public/ppdb/schedule')
            ->assertOk()
            ->assertJsonPath('data.has_schedule', false)
            ->assertJsonPath('data.is_published', false);
    }

    public function test_validasi_urutan_tanggal_ditolak(): void
    {
        $this->actingAs($this->admin, 'sanctum')
            ->putJson('/api/v1/ppdb/schedule', [
                'exam_date' => '2026-03-10',
                'interview_date' => '2026-03-08',
                'is_published' => true,
            ])
            ->assertStatus(422)
            ->assertJsonValidationErrors(['interview_date']);
    }

    public function test_hanya_admin_berizin_yang_boleh_mengubah_jadwal(): void
    {
        $guru = User::create([
            'username' => 'guru_jadwal_test',
            'email' => 'guru.jadwal@test.local',
            'password_hash' => Hash::make('Secret123!'),
            'status' => 'active',
        ]);

        $this->actingAs($guru, 'sanctum')
            ->putJson('/api/v1/ppdb/schedule', ['academic_year' => '2026/2027'])
            ->assertForbidden();
    }
}
