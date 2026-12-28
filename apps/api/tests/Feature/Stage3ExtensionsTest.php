<?php

namespace Tests\Feature;

use App\Models\AcademicCalendarEvent;
use App\Models\Permission;
use App\Models\Role;
use App\Models\School;
use App\Models\SchoolEvent;
use App\Models\Student;
use App\Models\TuAgenda;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Tests\TestCase;

class Stage3ExtensionsTest extends TestCase
{
    use RefreshDatabase;

    private function makeAdmin(School $school, string $roleCode, array $perms, string $username): User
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

    public function test_ext_02_prevents_duplicate_active_scholarship_for_same_student_program_and_year(): void
    {
        $school = School::create(['name' => 'SMP Contoh A', 'npsn' => '20000001']);
        $admin = $this->makeAdmin($school, 'admin_kesiswaan', ['kesiswaan.manage', 'student.point.write', 'master.student.read'], 'kes_ext02');

        $student = Student::create([
            'school_id' => $school->id,
            'nis' => '260001',
            'nisn' => '0099000001',
            'nik_enc' => '3500000000000001',
            'full_name' => 'Alya Contoh',
            'gender' => 'P',
            'birth_place' => 'Kota Contoh',
            'birth_date' => '2013-01-10',
            'entry_date' => '2026-07-15',
            'status' => 'aktif',
        ]);

        // First active scholarship succeeds
        $first = $this->actingAs($admin)->postJson('/api/v1/kesiswaan/scholarships', [
            'student_id' => $student->id,
            'program_name' => 'Beasiswa Prestasi',
            'provider' => 'Yayasan Contoh',
            'academic_year_label' => '2026/2027',
            'amount' => 1500000,
            'status' => 'aktif',
        ])->assertStatus(201);

        // Duplicate (case-insensitive) for same student/year fails with 422
        $this->actingAs($admin)->postJson('/api/v1/kesiswaan/scholarships', [
            'student_id' => $student->id,
            'program_name' => 'beasiswa prestasi',
            'academic_year_label' => '2026/2027',
            'amount' => 1500000,
            'status' => 'aktif',
        ])->assertStatus(422);

        // Different academic year succeeds
        $this->actingAs($admin)->postJson('/api/v1/kesiswaan/scholarships', [
            'student_id' => $student->id,
            'program_name' => 'Beasiswa Prestasi',
            'academic_year_label' => '2027/2028',
            'amount' => 1500000,
            'status' => 'aktif',
        ])->assertStatus(201);

        // Once finished (selesai), re-creating in 2026/2027 succeeds
        $firstId = $first->json('data.id');
        $this->actingAs($admin)->patchJson("/api/v1/kesiswaan/scholarships/{$firstId}", [
            'status' => 'selesai',
        ])->assertOk();

        $this->actingAs($admin)->postJson('/api/v1/kesiswaan/scholarships', [
            'student_id' => $student->id,
            'program_name' => 'Beasiswa Prestasi',
            'academic_year_label' => '2026/2027',
            'amount' => 1500000,
            'status' => 'aktif',
        ])->assertStatus(201);
    }

    public function test_ext_03_unified_calendar_aggregates_sources_with_school_and_date_filters(): void
    {
        $this->getJson('/api/v1/calendar/unified')->assertStatus(401);

        $schoolA = School::create(['name' => 'SMP Contoh A', 'npsn' => '20000011']);
        $schoolB = School::create(['name' => 'SMP Contoh B', 'npsn' => '20000012']);
        $tuA = $this->makeAdmin($schoolA, 'admin_tu', ['tata_usaha.manage'], 'tu_cal_a');

        AcademicCalendarEvent::create([
            'school_id' => $schoolA->id,
            'title' => 'PAS Ganjil',
            'category' => 'ujian',
            'start_date' => now()->addDays(3)->toDateString(),
            'end_date' => now()->addDays(4)->toDateString(),
        ]);

        SchoolEvent::create([
            'school_id' => $schoolA->id,
            'title' => 'Class Meeting',
            'category' => 'kegiatan',
            'start_at' => now()->addDays(5),
            'end_at' => now()->addDays(5)->addHours(4),
        ]);

        TuAgenda::create([
            'school_id' => $schoolA->id,
            'title' => 'Rapat Dinas TU',
            'category' => 'rapat',
            'event_date' => now()->addDays(2)->toDateString(),
            'status' => 'terjadwal',
            'created_by' => $tuA->id,
        ]);

        // Another school's agenda must not leak
        TuAgenda::create([
            'school_id' => $schoolB->id,
            'title' => 'Agenda Sekolah B',
            'category' => 'rapat',
            'event_date' => now()->addDays(2)->toDateString(),
            'status' => 'terjadwal',
            'created_by' => $tuA->id,
        ]);

        // Past agenda must be excluded by default start_date=today
        TuAgenda::create([
            'school_id' => $schoolA->id,
            'title' => 'Agenda Lama',
            'category' => 'rapat',
            'event_date' => now()->subDays(10)->toDateString(),
            'status' => 'selesai',
            'created_by' => $tuA->id,
        ]);

        $res = $this->actingAs($tuA)->getJson('/api/v1/calendar/unified')->assertOk();
        $data = collect($res->json('data'));

        $this->assertTrue($data->contains(fn ($row) => $row['source_type'] === 'academic_calendar' && $row['title'] === 'PAS Ganjil'));
        $this->assertTrue($data->contains(fn ($row) => $row['source_type'] === 'school_event' && $row['title'] === 'Class Meeting'));
        $this->assertTrue($data->contains(fn ($row) => $row['source_type'] === 'tu_agenda' && $row['title'] === 'Rapat Dinas TU'));
        $this->assertFalse($data->contains(fn ($row) => $row['title'] === 'Agenda Sekolah B'));
        $this->assertFalse($data->contains(fn ($row) => $row['title'] === 'Agenda Lama'));

        // Category filter
        $filtered = $this->actingAs($tuA)->getJson('/api/v1/calendar/unified?category=ujian')->assertOk();
        $this->assertCount(1, $filtered->json('data'));
        $this->assertSame('PAS Ganjil', $filtered->json('data.0.title'));
    }
}
