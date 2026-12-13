<?php

namespace Tests\Feature\Health;

use App\Models\AuditLog;
use App\Models\Guardian;
use App\Models\Notification;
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

    private function createUksAdmin(School $school, string $suffix = 'test'): User
    {
        $role = Role::ensureSystemRole('uks_staff', 'Admin UKS');
        $perm = Permission::firstOrCreate(['code' => 'uks.manage'], ['description' => 'Manage UKS']);
        $role->permissions()->syncWithoutDetaching([$perm->id]);

        $user = User::create([
            'school_id' => $school->id,
            'username' => "uks_admin_{$suffix}",
            'email' => "uks_admin_{$suffix}@smplab.sch.id",
            'password_hash' => Hash::make('Password123!'),
            'status' => 'active',
            'must_change_password' => false,
        ]);
        $user->roles()->attach($role->id);

        return $user;
    }

    private function createSampleStudent(School $school, string $nis = '202612001', string $name = 'Citra Lestari Fiktif'): Student
    {
        return Student::create([
            'school_id' => $school->id,
            'nisn' => '009'.substr(preg_replace('/\D/', '', $nis).'1234567', 0, 7),
            'nis' => $nis,
            'full_name' => $name,
            'gender' => 'P',
            'birth_place' => 'Malang',
            'birth_date' => '2013-08-17',
            'religion' => 'Islam',
            'address' => 'Jl. Kesehatan No. 12, Malang',
            'nik_enc' => '3573010101'.substr(preg_replace('/\D/', '', $nis).'123456', 0, 6),
            'entry_date' => '2026-07-15',
            'status' => 'active',
        ]);
    }

    public function test_uks_requires_auth_and_permission(): void
    {
        $this->getJson('/api/v1/uks/health-profiles')->assertStatus(401);
        $this->getJson('/api/v1/uks/summary')->assertStatus(401);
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
        $this->actingAs($guest)->getJson('/api/v1/uks/summary')->assertStatus(403);
    }

    public function test_uks_health_records_encryption_audit_and_crud(): void
    {
        $school = School::create(['name' => 'SMP LAB Malang', 'npsn' => '20533001']);
        $admin = $this->createUksAdmin($school);
        $student = $this->createSampleStudent($school);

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

        $checkRes = $this->actingAs($admin)->postJson('/api/v1/uks/periodic-checks', [
            'student_id' => $student->id,
            'check_date' => '2026-12-05',
            'height_cm' => 153.0,
            'weight_kg' => 44.5,
            'vision_status' => 'Normal',
            'dental_status' => 'Sehat',
        ])->assertStatus(201);
        $this->assertSame('uks_admin_test', $checkRes->json('data.examiner_name'));

        $visitRes = $this->actingAs($admin)->postJson('/api/v1/uks/visits', [
            'student_id' => $student->id,
            'visit_date' => '2026-12-05',
            'visit_type' => 'darurat',
            'complaint' => 'Pusing mendadak saat upacara.',
            'treatment' => 'Istirahat di ruang UKS dan kompres hangat.',
            'medicine_given' => 'Paracetamol 500mg',
        ])->assertStatus(201)->assertJsonPath('data.visit_type', 'darurat');
        $this->assertSame('uks_admin_test', $visitRes->json('data.officer_name'));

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

    public function test_uks_profile_upsert_prevents_duplicates_and_supports_patch_delete(): void
    {
        $school = School::create(['name' => 'SMP LAB Malang', 'npsn' => '20533002']);
        $admin = $this->createUksAdmin($school, 'upsert');
        $student = $this->createSampleStudent($school, '202612002', 'Dimas Pratama Fiktif');

        $first = $this->actingAs($admin)->postJson('/api/v1/uks/health-profiles', [
            'student_id' => $student->id,
            'blood_type' => 'A',
            'height_cm' => 158,
            'weight_kg' => 48,
        ])->assertStatus(201);

        $second = $this->actingAs($admin)->postJson('/api/v1/uks/health-profiles', [
            'student_id' => $student->id,
            'blood_type' => 'B',
            'height_cm' => 160,
            'weight_kg' => 50,
            'allergies' => 'Tidak ada',
        ])->assertStatus(201);

        $this->assertSame($first->json('data.id'), $second->json('data.id'));
        $this->assertSame('B', $second->json('data.blood_type'));
        $this->actingAs($admin)->getJson('/api/v1/uks/health-profiles')->assertStatus(200)->assertJsonCount(1, 'data');

        $profileId = $first->json('data.id');
        $this->actingAs($admin)->patchJson("/api/v1/uks/health-profiles/{$profileId}", [
            'emergency_contact' => '081234567890',
        ])->assertStatus(200)->assertJsonPath('data.emergency_contact', '081234567890');

        $this->actingAs($admin)->deleteJson("/api/v1/uks/health-profiles/{$profileId}")->assertStatus(200);
        $this->actingAs($admin)->getJson('/api/v1/uks/health-profiles')->assertStatus(200)->assertJsonCount(0, 'data');
    }

    public function test_uks_medicine_stock_decrement_expiry_guard_guardian_notifications_and_summary(): void
    {
        $school = School::create(['name' => 'SMP LAB Malang', 'npsn' => '20533003']);
        $admin = $this->createUksAdmin($school, 'ops');
        $student = $this->createSampleStudent($school, '202612003', 'Nadia Putri Fiktif');

        $guardianRole = Role::ensureSystemRole('guardian', 'Wali Siswa');
        $guardianUser = User::create([
            'school_id' => $school->id,
            'username' => 'wali_uks_test',
            'email' => 'wali_uks_test@smplab.sch.id',
            'password_hash' => Hash::make('Password123!'),
            'status' => 'active',
            'must_change_password' => false,
        ]);
        $guardianUser->roles()->attach($guardianRole->id);

        $guardian = Guardian::create([
            'school_id' => $school->id,
            'user_id' => $guardianUser->id,
            'full_name' => 'Ibu Ratna Fiktif',
            'phone' => '081299998888',
        ]);
        $guardian->students()->attach($student->id, [
            'relationship' => 'mother',
            'is_primary' => true,
        ]);

        // Lookup exposes emergency contact & guardian name
        $this->actingAs($admin)->getJson('/api/v1/uks/students-lookup')
            ->assertStatus(200)
            ->assertJsonPath('data.0.guardian_name', 'Ibu Ratna Fiktif')
            ->assertJsonPath('data.0.emergency_contact', '081299998888');

        $validMed = $this->actingAs($admin)->postJson('/api/v1/uks/medicines', [
            'medicine_code' => 'OBT-STOCK-01',
            'name' => 'Betadine Cair',
            'stock_qty' => 6,
            'unit' => 'botol',
            'expired_date' => '2027-12-31',
        ])->assertStatus(201)->assertJsonPath('data.status', 'tersedia');

        $expiredMed = $this->actingAs($admin)->postJson('/api/v1/uks/medicines', [
            'medicine_code' => 'OBT-EXP-01',
            'name' => 'Obat Lama',
            'stock_qty' => 12,
            'unit' => 'strip',
            'expired_date' => '2020-01-01',
        ])->assertStatus(201)->assertJsonPath('data.status', 'kedaluwarsa');

        // Expired medicine cannot be dispensed
        $this->actingAs($admin)->postJson('/api/v1/uks/visits', [
            'student_id' => $student->id,
            'visit_date' => '2026-12-10',
            'visit_type' => 'kunjungan_biasa',
            'medicine_id' => $expiredMed->json('data.id'),
        ])->assertStatus(422);

        // Dispensing valid medicine decrements stock from 6 -> 5 (auto 'menipis') and emergency triggers guardian alert
        $visitRes = $this->actingAs($admin)->postJson('/api/v1/uks/visits', [
            'student_id' => $student->id,
            'visit_date' => '2026-12-10',
            'visit_type' => 'darurat',
            'complaint' => 'Terjatuh saat olahraga.',
            'treatment' => 'Pembersihan luka luar.',
            'medicine_id' => $validMed->json('data.id'),
            'status' => 'dirujuk',
        ])->assertStatus(201);
        $this->assertSame('Betadine Cair', $visitRes->json('data.medicine_given'));

        $this->actingAs($admin)->getJson('/api/v1/uks/medicines?status=menipis')
            ->assertStatus(200)
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.stock_qty', 5);

        $this->assertDatabaseHas('notifications', [
            'user_id' => $guardianUser->id,
            'notif_type' => 'uks_alert',
        ]);

        // Referral sends notification and can be marked complete via PATCH
        $refRes = $this->actingAs($admin)->postJson('/api/v1/uks/referrals', [
            'student_id' => $student->id,
            'referral_date' => '2026-12-10',
            'destination_facility' => 'RSUD Saiful Anwar',
            'reason' => 'Perlu observasi dokter.',
            'accompanied_by' => 'Pembina UKS',
        ])->assertStatus(201);

        $this->assertTrue(
            Notification::where('user_id', $guardianUser->id)
                ->where('notif_type', 'uks_referral')
                ->exists()
        );

        $this->actingAs($admin)->getJson('/api/v1/uks/summary')
            ->assertStatus(200)
            ->assertJsonPath('data.medicines_total', 2)
            ->assertJsonPath('data.medicines_low_stock', 1)
            ->assertJsonPath('data.medicines_expired_or_soon', 1)
            ->assertJsonPath('data.emergency_visits_total', 1)
            ->assertJsonPath('data.active_referrals_total', 1);

        $refId = $refRes->json('data.id');
        $this->actingAs($admin)->patchJson("/api/v1/uks/referrals/{$refId}", [
            'status' => 'selesai',
        ])->assertStatus(200)->assertJsonPath('data.status', 'selesai');

        $this->actingAs($admin)->getJson('/api/v1/uks/summary')
            ->assertStatus(200)
            ->assertJsonPath('data.active_referrals_total', 0);
    }

    public function test_uks_multi_tenant_school_isolation_returns_404(): void
    {
        $schoolA = School::create(['name' => 'SMP LAB A', 'npsn' => '20533011']);
        $schoolB = School::create(['name' => 'SMP LAB B', 'npsn' => '20533012']);
        $adminA = $this->createUksAdmin($schoolA, 'school_a');
        $adminB = $this->createUksAdmin($schoolB, 'school_b');
        $studentA = $this->createSampleStudent($schoolA, '202612011', 'Siswa Sekolah A');

        $profileA = $this->actingAs($adminA)->postJson('/api/v1/uks/health-profiles', [
            'student_id' => $studentA->id,
            'blood_type' => 'AB',
        ])->assertStatus(201)->json('data.id');

        $medA = $this->actingAs($adminA)->postJson('/api/v1/uks/medicines', [
            'medicine_code' => 'OBT-A1',
            'name' => 'Kasa Steril',
            'stock_qty' => 20,
        ])->assertStatus(201)->json('data.id');

        $this->actingAs($adminB)->getJson('/api/v1/uks/health-profiles')->assertStatus(200)->assertJsonCount(0, 'data');
        $this->actingAs($adminB)->patchJson("/api/v1/uks/health-profiles/{$profileA}", ['blood_type' => 'O'])->assertStatus(404);
        $this->actingAs($adminB)->deleteJson("/api/v1/uks/health-profiles/{$profileA}")->assertStatus(404);
        $this->actingAs($adminB)->patchJson("/api/v1/uks/medicines/{$medA}", ['stock_qty' => 0])->assertStatus(404);
        $this->actingAs($adminB)->deleteJson("/api/v1/uks/medicines/{$medA}")->assertStatus(404);
    }
}
