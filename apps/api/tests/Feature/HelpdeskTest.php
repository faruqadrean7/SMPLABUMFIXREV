<?php

namespace Tests\Feature;

use App\Models\Permission;
use App\Models\Role;
use App\Models\School;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Tests\TestCase;

class HelpdeskTest extends TestCase
{
    use RefreshDatabase;

    private function makeUser(School $school, string $roleCode, array $perms, string $username): User
    {
        $role = Role::ensureSystemRole($roleCode, ucfirst($roleCode));
        foreach ($perms as $code) {
            $perm = Permission::firstOrCreate(['code' => $code], ['description' => $code]);
            $role->permissions()->syncWithoutDetaching([$perm->id]);
        }
        $user = User::create([
            'school_id' => $school->id,
            'username' => $username,
            'email' => $username.'@example.test',
            'password_hash' => Hash::make('Password123!'),
            'status' => 'active',
            'must_change_password' => false,
        ]);
        $user->roles()->attach($role->id);

        return $user;
    }

    public function test_int_18_sensitive_and_bk_complaints_are_rejected_from_general_queue(): void
    {
        $this->getJson('/api/v1/helpdesk/tickets')->assertStatus(401);

        $school = School::create(['name' => 'SMP Contoh A', 'npsn' => '30000001']);
        $student = $this->makeUser($school, 'student', [], 'siswa_hd1');

        $this->actingAs($student)->postJson('/api/v1/helpdesk/tickets', [
            'unit_code' => 'tu',
            'subject' => 'Aduan pribadi',
            'description' => 'Isi sensitif',
            'is_sensitive' => true,
        ])->assertStatus(422);

        $this->actingAs($student)->postJson('/api/v1/helpdesk/tickets', [
            'unit_code' => 'bk',
            'subject' => 'Konseling',
            'description' => 'Kasus BK',
        ])->assertStatus(422);
    }

    public function test_int_18_same_ticket_number_across_units_and_requester_isolation(): void
    {
        $schoolA = School::create(['name' => 'SMP Contoh A', 'npsn' => '30000011']);
        $schoolB = School::create(['name' => 'SMP Contoh B', 'npsn' => '30000012']);
        $req1 = $this->makeUser($schoolA, 'student', [], 'req_satu');
        $req2 = $this->makeUser($schoolA, 'student', [], 'req_dua');
        $staffA = $this->makeUser($schoolA, 'admin_tu', ['helpdesk.manage'], 'hd_staff_a');
        $staffB = $this->makeUser($schoolB, 'admin_tu', ['helpdesk.manage'], 'hd_staff_b');

        $tuTicket = $this->actingAs($req1)->postJson('/api/v1/helpdesk/tickets', [
            'unit_code' => 'tu',
            'ticket_no' => '001',
            'subject' => 'Permohonan surat TU',
            'description' => 'Butuh surat keterangan aktif.',
        ])->assertStatus(201);

        $sarprasTicket = $this->actingAs($req2)->postJson('/api/v1/helpdesk/tickets', [
            'unit_code' => 'sarpras',
            'ticket_no' => '001',
            'subject' => 'Lampu kelas mati',
            'description' => 'Kelas VII-A lampu depan mati.',
        ])->assertStatus(201);

        $tuId = $tuTicket->json('data.id');
        $sarprasId = $sarprasTicket->json('data.id');
        $this->assertNotSame($tuId, $sarprasId);

        // Duplicate ticket_no within the SAME unit fails
        $this->actingAs($req1)->postJson('/api/v1/helpdesk/tickets', [
            'unit_code' => 'tu',
            'ticket_no' => '001',
            'subject' => 'Duplikat',
            'description' => 'Duplikat dalam unit yang sama.',
        ])->assertStatus(422);

        // Requester isolation: req1 cannot view req2's ticket
        $this->actingAs($req1)->getJson("/api/v1/helpdesk/tickets/{$sarprasId}")->assertStatus(403);

        // School isolation: staffB cannot view schoolA ticket
        $this->actingAs($staffB)->getJson("/api/v1/helpdesk/tickets/{$tuId}")->assertStatus(403);

        foreach ([$staffB, $req1] as $invalidAssignee) {
            $this->actingAs($staffA)->postJson("/api/v1/helpdesk/tickets/{$tuId}/assign", [
                'assignee_id' => $invalidAssignee->id,
            ])->assertStatus(422);
        }

        // Full lifecycle by staffA: assign -> transfer -> return -> resolve
        $this->actingAs($staffA)->postJson("/api/v1/helpdesk/tickets/{$tuId}/assign", [
            'assignee_id' => $staffA->id,
        ])->assertOk()->assertJsonPath('data.status', 'assigned');

        $this->actingAs($staffA)->postJson("/api/v1/helpdesk/tickets/{$tuId}/transfer", [
            'to_unit' => 'it',
            'note' => 'Perlu bantuan akun portal.',
        ])->assertOk()->assertJsonPath('data.unit_code', 'it');

        $this->actingAs($staffA)->postJson("/api/v1/helpdesk/tickets/{$tuId}/return", [
            'note' => 'Mohon lampirkan NIS.',
        ])->assertOk()->assertJsonPath('data.status', 'returned');

        $this->actingAs($staffA)->postJson("/api/v1/helpdesk/tickets/{$tuId}/resolve", [
            'resolution_note' => 'Selesai ditindaklanjuti.',
        ])->assertOk()->assertJsonPath('data.status', 'resolved');

        $this->actingAs($staffA)->getJson('/api/v1/helpdesk/summary')
            ->assertOk()
            ->assertJsonPath('data.total', 2)
            ->assertJsonPath('data.by_unit.it', 1)
            ->assertJsonPath('data.by_unit.sarpras', 1);
    }
}
