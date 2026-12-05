<?php

namespace Tests\Feature\Facilities;

use App\Models\Permission;
use App\Models\Role;
use App\Models\School;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Tests\TestCase;

class SarprasWorkspaceTest extends TestCase
{
    use RefreshDatabase;

    private function createSarprasAdmin(School $school): User
    {
        $role = Role::ensureSystemRole('facility_staff', 'Admin Sarpras');
        foreach (['facility.asset.manage', 'facility.booking.manage'] as $code) {
            $perm = Permission::firstOrCreate(['code' => $code], ['description' => $code]);
            $role->permissions()->syncWithoutDetaching([$perm->id]);
        }

        $user = User::create([
            'school_id' => $school->id,
            'username' => 'sarpras_test_admin',
            'email' => 'sarpras_test@smplab.sch.id',
            'password_hash' => Hash::make('Password123!'),
            'status' => 'active',
            'must_change_password' => false,
        ]);
        $user->roles()->attach($role->id);

        return $user;
    }

    public function test_sarpras_requires_auth_and_permission(): void
    {
        $this->getJson('/api/v1/sarpras/condition-report')->assertStatus(401);

        $school = School::create(['name' => 'SMP LAB Malang', 'npsn' => '20533001']);
        $role = Role::ensureSystemRole('guest', 'Tamu');
        $guest = User::create([
            'school_id' => $school->id,
            'username' => 'guest_srp_403',
            'email' => 'guest_srp_403@smplab.sch.id',
            'password_hash' => Hash::make('Password123!'),
            'status' => 'active',
            'must_change_password' => false,
        ]);
        $guest->roles()->attach($role->id);

        $this->actingAs($guest)->getJson('/api/v1/sarpras/condition-report')->assertStatus(403);
    }

    public function test_sarpras_rooms_loans_movements_procurements_disposals_and_report(): void
    {
        $school = School::create(['name' => 'SMP LAB Malang', 'npsn' => '20533001']);
        $admin = $this->createSarprasAdmin($school);

        // Room
        $this->actingAs($admin)->postJson('/api/v1/sarpras/rooms', [
            'code' => 'LAB-KOM-01',
            'name' => 'Lab Komputer 1',
            'room_type' => 'laboratorium',
            'capacity' => 36,
        ])->assertStatus(201);

        // Loan & return
        $loanRes = $this->actingAs($admin)->postJson('/api/v1/sarpras/loans', [
            'asset_name' => 'Proyektor Epson EB-X06',
            'borrower_name' => 'Pak Hendra',
            'quantity' => 1,
            'loan_date' => '2026-12-05',
        ])->assertStatus(201);
        $this->actingAs($admin)->patchJson('/api/v1/sarpras/loans/'.$loanRes->json('data.id').'/return')
            ->assertStatus(200)
            ->assertJsonPath('data.status', 'dikembalikan');

        // Movement
        $this->actingAs($admin)->postJson('/api/v1/sarpras/movements', [
            'asset_name' => 'Meja Guru',
            'from_location' => 'Gudang',
            'to_location' => 'Kelas 7A',
            'moved_date' => '2026-12-05',
        ])->assertStatus(201);

        // Procurement
        $this->actingAs($admin)->postJson('/api/v1/sarpras/procurements', [
            'item_name' => 'Kursi Siswa',
            'category' => 'Perabot',
            'quantity' => 40,
            'estimated_cost' => 12000000,
        ])->assertStatus(201);

        // Disposal
        $this->actingAs($admin)->postJson('/api/v1/sarpras/disposals', [
            'asset_name' => 'Printer Lama',
            'action_type' => 'penghapusan',
            'effective_date' => '2026-12-05',
            'book_value' => 0,
        ])->assertStatus(201);

        // Condition report
        $this->actingAs($admin)->getJson('/api/v1/sarpras/condition-report')
            ->assertStatus(200)
            ->assertJsonPath('data.rooms_total', 1);
    }
}
