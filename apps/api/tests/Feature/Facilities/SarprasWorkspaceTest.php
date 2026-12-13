<?php

namespace Tests\Feature\Facilities;

use App\Models\Asset;
use App\Models\Permission;
use App\Models\Role;
use App\Models\Room;
use App\Models\SarprasAssetLoan;
use App\Models\School;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Tests\TestCase;

class SarprasWorkspaceTest extends TestCase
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

    private function createSarprasAdmin(School $school, string $suffix = '1'): User
    {
        return $this->createUserWithPermissions(
            $school,
            'facility_staff',
            ['facility.asset.manage', 'facility.booking.manage'],
            'sarpras_admin_'.$suffix
        );
    }

    public function test_sarpras_requires_auth_and_blocks_booking_only_from_asset_mutations(): void
    {
        $this->getJson('/api/v1/sarpras/condition-report')->assertStatus(401);

        $school = School::create(['name' => 'SMP LAB Malang', 'npsn' => '20533001']);
        $guest = $this->createUserWithPermissions($school, 'guest', [], 'guest_srp_403');
        $this->actingAs($guest)->getJson('/api/v1/sarpras/condition-report')->assertStatus(403);

        // User dengan hanya facility.booking.manage TIDAK boleh memanggil endpoint tulis aset/ruang/pengadaan/penghapusan
        $bookingOnly = $this->createUserWithPermissions(
            $school,
            'booking_viewer',
            ['facility.booking.manage'],
            'booking_only_srp'
        );

        $this->actingAs($bookingOnly)->getJson('/api/v1/sarpras/condition-report')->assertStatus(200);
        $this->actingAs($bookingOnly)->postJson('/api/v1/sarpras/rooms', [
            'code' => 'R-1', 'name' => 'Ruang', 'room_type' => 'ruangan',
        ])->assertStatus(403);
        $this->actingAs($bookingOnly)->postJson('/api/v1/sarpras/assets', [
            'name' => 'Laptop', 'category' => 'Perangkat IT',
        ])->assertStatus(403);
        $this->actingAs($bookingOnly)->postJson('/api/v1/sarpras/procurements', [
            'item_name' => 'Kursi',
        ])->assertStatus(403);
        $this->actingAs($bookingOnly)->postJson('/api/v1/sarpras/disposals', [
            'asset_name' => 'Printer', 'action_type' => 'penghapusan', 'effective_date' => '2026-12-10',
        ])->assertStatus(403);
    }

    public function test_sarpras_rooms_assets_loans_movements_procurements_disposals_and_report(): void
    {
        $school = School::create(['name' => 'SMP LAB Malang', 'npsn' => '20533001']);
        $admin = $this->createSarprasAdmin($school);

        $masterRoom = Room::create([
            'school_id' => $school->id,
            'code' => 'LAB-01',
            'name' => 'Lab Komputer',
            'room_type' => 'laboratorium',
            'capacity' => 36,
        ]);

        // Sarpras Room CRUD
        $roomRes = $this->actingAs($admin)->postJson('/api/v1/sarpras/rooms', [
            'code' => 'LAB-KOM-01',
            'name' => 'Lab Komputer 1',
            'room_type' => 'laboratorium',
            'capacity' => 36,
        ])->assertStatus(201);

        $this->actingAs($admin)->patchJson('/api/v1/sarpras/rooms/'.$roomRes->json('data.id'), [
            'condition' => 'rusak_ringan',
            'pic_name' => 'Pak Adi',
        ])->assertStatus(200)->assertJsonPath('data.condition', 'rusak_ringan');

        // Assets by Category CRUD & Filtering
        $itAsset = $this->actingAs($admin)->postJson('/api/v1/sarpras/assets', [
            'asset_code' => 'IT-PC-001',
            'name' => 'PC Lab CBT',
            'category' => 'Perangkat IT',
            'brand' => 'Lenovo',
            'asset_condition' => 'baik',
        ])->assertStatus(201);

        $this->actingAs($admin)->postJson('/api/v1/sarpras/assets', [
            'asset_code' => 'MBL-001',
            'name' => 'Meja Siswa Kayu',
            'category' => 'Meja & Kursi',
            'asset_condition' => 'rusak_ringan',
        ])->assertStatus(201);

        $this->actingAs($admin)->getJson('/api/v1/sarpras/assets?category=perangkat-it')
            ->assertStatus(200)
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.asset_code', 'IT-PC-001');

        // Loan & return (+ block duplicate return)
        $loanRes = $this->actingAs($admin)->postJson('/api/v1/sarpras/loans', [
            'asset_name' => 'Proyektor Epson EB-X06',
            'borrower_name' => 'Pak Hendra',
            'quantity' => 1,
            'loan_date' => '2026-12-05',
        ])->assertStatus(201);
        $this->actingAs($admin)->patchJson('/api/v1/sarpras/loans/'.$loanRes->json('data.id').'/return')
            ->assertStatus(200)
            ->assertJsonPath('data.status', 'dikembalikan');
        $this->actingAs($admin)->patchJson('/api/v1/sarpras/loans/'.$loanRes->json('data.id').'/return')
            ->assertStatus(422);

        // Movement linked to asset_code & master room -> syncs asset.room_id
        $this->actingAs($admin)->postJson('/api/v1/sarpras/movements', [
            'asset_code' => 'IT-PC-001',
            'asset_name' => 'PC Lab CBT',
            'from_location' => 'Gudang',
            'to_location' => 'Lab Komputer',
            'to_room_id' => $masterRoom->id,
            'moved_date' => '2026-12-05',
        ])->assertStatus(201);

        $this->assertEquals($masterRoom->id, Asset::find($itAsset->json('data.id'))?->room_id);

        // Procurement workflow (status forced to diajukan initially, then updated via PATCH)
        $procRes = $this->actingAs($admin)->postJson('/api/v1/sarpras/procurements', [
            'item_name' => 'Kursi Siswa',
            'category' => 'Meja & Kursi',
            'quantity' => 40,
            'estimated_cost' => 12000000,
            'status' => 'selesai',
        ])->assertStatus(201)->assertJsonPath('data.status', 'diajukan');

        $this->actingAs($admin)->patchJson('/api/v1/sarpras/procurements/'.$procRes->json('data.id'), [
            'status' => 'disetujui',
        ])->assertStatus(200)->assertJsonPath('data.status', 'disetujui');

        // Disposal validation (book_value > acquisition_value -> 422) & asset condition sync
        $this->actingAs($admin)->postJson('/api/v1/sarpras/disposals', [
            'asset_name' => 'Printer Lama',
            'action_type' => 'penyusutan',
            'acquisition_value' => 1000000,
            'book_value' => 2000000,
            'effective_date' => '2026-12-05',
        ])->assertStatus(422);

        $this->actingAs($admin)->postJson('/api/v1/sarpras/disposals', [
            'asset_code' => 'IT-PC-001',
            'asset_name' => 'PC Lab CBT',
            'action_type' => 'penghapusan',
            'acquisition_value' => 7000000,
            'book_value' => 0,
            'effective_date' => '2026-12-05',
        ])->assertStatus(201);

        $this->assertEquals('rusak_berat', Asset::find($itAsset->json('data.id'))?->asset_condition);

        // Condition report with per-category breakdown
        $reportRes = $this->actingAs($admin)->getJson('/api/v1/sarpras/condition-report')
            ->assertStatus(200)
            ->assertJsonPath('data.rooms_total', 1)
            ->assertJsonPath('data.assets_total', 2)
            ->assertJsonPath('data.assets_minor_damaged', 1)
            ->assertJsonPath('data.assets_heavy_damaged', 1);

        $this->assertCount(2, $reportRes->json('data.by_category'));
    }

    public function test_sarpras_multi_tenant_isolation_and_null_school_guard(): void
    {
        $schoolA = School::create(['name' => 'SMP LAB A', 'npsn' => '20533001']);
        $schoolB = School::create(['name' => 'SMP LAB B', 'npsn' => '20533002']);

        $adminA = $this->createSarprasAdmin($schoolA, 'a');
        $adminB = $this->createSarprasAdmin($schoolB, 'b');

        $assetA = Asset::create([
            'school_id' => $schoolA->id,
            'asset_code' => 'SA-001',
            'name' => 'Proyektor Sekolah A',
            'category' => 'Perangkat IT',
            'asset_condition' => 'baik',
        ]);

        $loanNullSchool = SarprasAssetLoan::create([
            'school_id' => null,
            'loan_no' => 'SRP-PJM-NULL-01',
            'asset_name' => 'Kabel Roll Global',
            'borrower_name' => 'Tamu',
            'quantity' => 1,
            'loan_date' => '2026-12-01',
            'status' => 'dipinjam',
        ]);

        $loanA = $this->actingAs($adminA)->postJson('/api/v1/sarpras/loans', [
            'asset_name' => 'Mic Wireless',
            'borrower_name' => 'Bu Dewi',
            'loan_date' => '2026-12-05',
        ])->assertStatus(201);

        // Admin B tidak boleh melihat aset atau memanipulasi resource Sekolah A maupun record school_id=null
        $this->actingAs($adminB)->getJson('/api/v1/sarpras/assets')
            ->assertStatus(200)
            ->assertJsonCount(0, 'data');

        $this->actingAs($adminB)->patchJson('/api/v1/sarpras/loans/'.$loanA->json('data.id').'/return')
            ->assertStatus(404);
        $this->actingAs($adminB)->patchJson('/api/v1/sarpras/loans/'.$loanNullSchool->id.'/return')
            ->assertStatus(404);
        $this->actingAs($adminB)->deleteJson('/api/v1/sarpras/assets/'.$assetA->id)
            ->assertStatus(404);
        $this->actingAs($adminB)->postJson('/api/v1/sarpras/disposals', [
            'asset_code' => 'SA-001',
            'asset_name' => 'Proyektor Sekolah A',
            'action_type' => 'penghapusan',
            'effective_date' => '2026-12-05',
        ])->assertStatus(404);
    }
}
