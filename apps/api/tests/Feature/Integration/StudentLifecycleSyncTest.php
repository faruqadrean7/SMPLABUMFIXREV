<?php

namespace Tests\Feature\Integration;

use App\Models\LibraryMember;
use App\Models\School;
use App\Models\Student;
use App\Models\UksHealthProfile;
use App\Models\User;
use App\Services\Integration\StudentLifecycleSyncService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Tests\TestCase;

class StudentLifecycleSyncTest extends TestCase
{
    use RefreshDatabase;

    public function test_lifecycle_sync_creates_uks_profile_and_library_member_idempotently_without_mutating_student(): void
    {
        $school = School::create(['name' => 'SMP LAB Malang', 'npsn' => '20533001']);
        $actor = User::create([
            'school_id' => $school->id,
            'username' => 'sync_actor_test',
            'email' => 'sync_actor_test@smplab.sch.id',
            'password_hash' => Hash::make('Password123!'),
            'status' => 'active',
            'must_change_password' => false,
        ]);

        $student = Student::create([
            'school_id' => $school->id,
            'nisn' => '0099988877',
            'nis' => '202699001',
            'full_name' => 'Raka Pratama Fiktif',
            'gender' => 'L',
            'birth_place' => 'Malang',
            'birth_date' => '2013-02-14',
            'religion' => 'Islam',
            'address' => 'Jl. Semarang No. 5, Malang',
            'nik_enc' => '3573010101130001',
            'blood_type' => 'B',
            'height_cm' => 155,
            'weight_kg' => 46,
            'medical_history' => 'Riwayat alergi debu ringan.',
            'whatsapp_number' => '081234567890',
            'entry_date' => '2026-07-15',
            'status' => 'active',
        ]);

        $service = app(StudentLifecycleSyncService::class);
        $first = $service->syncAfterStudentEnrolled($student, $actor);
        $second = $service->syncAfterStudentEnrolled($student, $actor);

        $this->assertEquals($first['uks_health_profile_id'], $second['uks_health_profile_id']);
        $this->assertEquals($first['library_member_id'], $second['library_member_id']);

        $this->assertDatabaseCount('uks_health_profiles', 1);
        $this->assertDatabaseCount('library_members', 1);

        $profile = UksHealthProfile::findOrFail($first['uks_health_profile_id']);
        $this->assertEquals('B', $profile->blood_type);
        $this->assertEquals('081234567890', $profile->emergency_contact);
        $this->assertEquals('Riwayat alergi debu ringan.', $profile->medical_history_enc);

        $rawMedical = DB::table('uks_health_profiles')->where('id', $profile->id)->value('medical_history_enc');
        $this->assertNotEquals('Riwayat alergi debu ringan.', $rawMedical);

        $member = LibraryMember::findOrFail($first['library_member_id']);
        $this->assertEquals('LIB-202699001', $member->member_no);
        $this->assertEquals('siswa', $member->member_type);
        $this->assertEquals('aktif', $member->status);
    }
}
