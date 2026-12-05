<?php

namespace Tests\Feature\Health;

use App\Models\AuditLog;
use App\Models\Permission;
use App\Models\Role;
use App\Models\School;
use App\Models\Student;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Tests\TestCase;

class UksWorkspaceTest extends TestCase
{
    use RefreshDatabase;

    private function createUksAdmin(School $school): User
    {
        $role = Role::ensureSystemRole('uks_staff', 'Admin UKS');
        $perm = Permission::firstOrCreate(['code' => 'uks.manage'], ['description' => 'Manage UKS']);
        $role->permissions()->syncWithoutDetaching([$perm->id]);

        $user = User::create([
            'school_id' => $school->id,
            'username' => 'uks_admin_test',
            'email' => 'uks_admin_test@smplab.sch.id',
            'password_hash' => Hash::make('Password123!'),
            'status' => 'active',
            'must_change_password' => false,
        ]);
        $user->roles()->attach($role->id);

        return $user;
    }

    public function test_uks_requires_auth_and_permission(): void
    {
        $this->getJson('/api/v1/uks/health-profiles')->assertStatus(401);
        $this->postJson('/api/v1/uks/medicines', [])->assertStatus(401);

        $school = School::create(['name' => 'SMP LAB Malang', 'npsn' => '20533001']);
        $role = Role::ensureSystemRole('guest', 'Tamu');
        $guest = User::create([
            'school_id' => $school->id,
            'username' => 'guest_uks_403',
            'email' => 'guest_uks_403@smplab.sch.id',
            'password_hash' => Hash::make('Password123!'),
            'status' => 'active',
            'must_change_password' => false,
        ]);
        $guest->roles()->attach($role->id);

        $this->actingAs($guest)->getJson('/api/v1/uks/health-profiles')->assertStatus(403);
    }

    public function test_uks_health_records_encryption_audit_and_crud(): void
    {
        $school = School::create(['name' => 'SMP LAB Malang', 'npsn' => '20533001']);
        $admin = $this->createUksAdmin($school);

        $student = Student::create([
            'school_id' => $school->id,
            'nisn' => '0091234588',
            'nis' => '202612001',
            'full_name' => 'Citra Lestari Fiktif',
            'gender' => 'P',
            'birth_place' => 'Malang',
            'birth_date' => '2013-08-17',
            'religion' => 'Islam',
            'address' => 'Jl. Kesehatan No. 12, Malang',
            'nik_enc' => '3573010101120099',
            'entry_date' => '2026-07-15',
            'status' => 'active',
        ]);

        $secretAllergy = 'Alergi berat kacang tanah dan obat golongan sulfa.';

        $profileRes = $this->actingAs($admin)->postJson('/api/v1/uks/health-profiles', [
            'student_id' => $student->id,
            'blood_type' => 'O',
            'height_cm' => 152.5,
            'weight_kg' => 44.0,
            'allergies' => $secretAllergy,
            'medical_history' => 'Asma ringan masa kanak-kanak.',
            'emergency_contact' => '081200001111',
        ]);
        $profileRes->assertStatus(201);

        $profileId = $profileRes->json('data.id');
        $rawEncrypted = DB::table('uks_health_profiles')->where('id', $profileId)->value('allergies_enc');
        $this->assertNotNull($rawEncrypted);
        $this->assertNotEquals($secretAllergy, $rawEncrypted);

        $audit = AuditLog::where('action', 'uks.health_profile.created')->where('entity_id', $profileId)->first();
        $this->assertNotNull($audit);
        $this->assertStringNotContainsString($secretAllergy, json_encode($audit->new_value));

        $this->actingAs($admin)->postJson('/api/v1/uks/periodic-checks', [
            'student_id' => $student->id,
            'check_date' => '2026-12-05',
            'height_cm' => 153.0,
            'weight_kg' => 44.5,
            'vision_status' => 'Normal',
            'dental_status' => 'Sehat',
        ])->assertStatus(201);

        $this->actingAs($admin)->postJson('/api/v1/uks/visits', [
            'student_id' => $student->id,
            'visit_date' => '2026-12-05',
            'visit_type' => 'darurat',
            'complaint' => 'Pusing mendadak saat upacara.',
            'treatment' => 'Istirahat di ruang UKS dan kompres hangat.',
            'medicine_given' => 'Paracetamol 500mg',
        ])->assertStatus(201)->assertJsonPath('data.visit_type', 'darurat');

        $this->actingAs($admin)->postJson('/api/v1/uks/medicines', [
            'medicine_code' => 'OBT-001',
            'name' => 'Paracetamol 500mg',
            'stock_qty' => 50,
            'unit' => 'tablet',
            'expired_date' => '2027-12-31',
        ])->assertStatus(201);

        $this->actingAs($admin)->postJson('/api/v1/uks/referrals', [
            'student_id' => $student->id,
            'referral_date' => '2026-12-05',
            'destination_facility' => 'Puskesmas Dinoyo',
            'reason' => 'Pemeriksaan lanjutan demam tinggi.',
            'accompanied_by' => 'Petugas UKS',
        ])->assertStatus(201);

        $this->actingAs($admin)->getJson('/api/v1/uks/health-profiles')->assertStatus(200)->assertJsonCount(1, 'data');
        $this->actingAs($admin)->getJson('/api/v1/uks/visits?visit_type=darurat')->assertStatus(200)->assertJsonCount(1, 'data');
        $this->actingAs($admin)->getJson('/api/v1/uks/medicines')->assertStatus(200)->assertJsonCount(1, 'data');
        $this->actingAs($admin)->getJson('/api/v1/uks/referrals')->assertStatus(200)->assertJsonCount(1, 'data');

        $this->assertTrue(AuditLog::where('action', 'uks.health_profiles.viewed')->exists());
    }
}
