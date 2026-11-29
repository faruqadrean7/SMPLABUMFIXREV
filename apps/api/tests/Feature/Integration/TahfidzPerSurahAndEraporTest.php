<?php

namespace Tests\Feature\Integration;

use App\Models\AcademicYear;
use App\Models\ClassStudent;
use App\Models\Grade;
use App\Models\GradeComponent;
use App\Models\GradeLevel;
use App\Models\GradePeriod;
use App\Models\Guardian;
use App\Models\Permission;
use App\Models\ReportCard;
use App\Models\Role;
use App\Models\SchoolClass;
use App\Models\Semester;
use App\Models\Student;
use App\Models\StudentProgramProfile;
use App\Models\Subject;
use App\Models\TahfidzRecord;
use App\Models\Teacher;
use App\Models\TeachingAssignment;
use App\Models\User;
use Carbon\Carbon;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Hash;
use Tests\TestCase;

class TahfidzPerSurahAndEraporTest extends TestCase
{
    use RefreshDatabase;

    private User $adminUser;

    private User $principalUser;

    private User $tahfidzTeacherUser;

    private User $outsiderTeacherUser;

    private User $tahfidzStudentUser;

    private User $regulerStudentUser;

    private User $guardianUser;

    private Student $tahfidzStudent;

    private Student $regulerStudent;

    private SchoolClass $tahfidzClass;

    private SchoolClass $regulerClass;

    private Semester $semester;

    protected function setUp(): void
    {
        parent::setUp();
        Cache::flush();

        $roleAdmin = Role::firstOrCreate(['code' => 'super_admin'], ['name' => 'Super Admin', 'is_system' => true]);
        $rolePrincipal = Role::firstOrCreate(['code' => 'principal'], ['name' => 'Kepala Sekolah', 'is_system' => true]);
        $roleTeacher = Role::firstOrCreate(['code' => 'teacher'], ['name' => 'Guru', 'is_system' => true]);
        $roleTahfidzTeacher = Role::firstOrCreate(['code' => 'tahfidz_teacher'], ['name' => 'Guru Khusus Tahfidz', 'is_system' => true]);
        $roleStudent = Role::firstOrCreate(['code' => 'student'], ['name' => 'Siswa', 'is_system' => true]);
        $roleGuardian = Role::firstOrCreate(['code' => 'guardian'], ['name' => 'Wali Murid', 'is_system' => true]);

        foreach (['academic.report.generate', 'academic.grade.read', 'academic.grade.write', 'program.manage', 'tahfidz.manage'] as $code) {
            $perm = Permission::firstOrCreate(['code' => $code], ['description' => $code]);
            $roleAdmin->permissions()->syncWithoutDetaching([$perm->id]);
            if (in_array($code, ['academic.report.generate', 'academic.grade.read'], true)) {
                $rolePrincipal->permissions()->syncWithoutDetaching([$perm->id]);
            }
            if ($code === 'program.manage') {
                // Buktikan bahwa permission program.manage milik guru umum TIDAK membuka akses nilai Tahfidz
                $roleTeacher->permissions()->syncWithoutDetaching([$perm->id]);
            }
            if ($code === 'tahfidz.manage') {
                $roleTahfidzTeacher->permissions()->syncWithoutDetaching([$perm->id]);
            }
        }

        $this->adminUser = User::create([
            'username' => 'admin_thf_'.uniqid(),
            'email' => 'admin_thf_'.uniqid().'@test.local',
            'password_hash' => Hash::make('Password123!'),
            'status' => 'active',
        ]);
        $this->adminUser->roles()->attach($roleAdmin->id);

        $this->principalUser = User::create([
            'username' => 'kepsek_thf_'.uniqid(),
            'email' => 'kepsek_thf_'.uniqid().'@test.local',
            'password_hash' => Hash::make('Password123!'),
            'status' => 'active',
        ]);
        $this->principalUser->roles()->attach($rolePrincipal->id);

        $this->tahfidzTeacherUser = User::create([
            'username' => 'ustadz_thf_'.uniqid(),
            'email' => 'ustadz_thf_'.uniqid().'@test.local',
            'password_hash' => Hash::make('Password123!'),
            'status' => 'active',
        ]);
        $this->tahfidzTeacherUser->roles()->attach([$roleTeacher->id, $roleTahfidzTeacher->id]);
        $tahfidzTeacher = Teacher::create([
            'user_id' => $this->tahfidzTeacherUser->id,
            'nip' => '198801012019011001',
            'full_name' => 'Ust. Ahmad Fauzi, Lc',
            'position' => 'Guru Tahfidz',
            'status' => 'active',
        ]);

        $this->outsiderTeacherUser = User::create([
            'username' => 'guru_luar_'.uniqid(),
            'email' => 'guru_luar_'.uniqid().'@test.local',
            'password_hash' => Hash::make('Password123!'),
            'status' => 'active',
        ]);
        $this->outsiderTeacherUser->roles()->attach($roleTeacher->id);
        $outsiderTeacher = Teacher::create([
            'user_id' => $this->outsiderTeacherUser->id,
            'nip' => '198801012019011002',
            'full_name' => 'Guru Matematika Umum',
            'position' => 'Guru Mata Pelajaran',
            'status' => 'active',
        ]);

        $this->tahfidzStudentUser = User::create([
            'username' => 'siswa_thf_'.uniqid(),
            'email' => 'siswa_thf_'.uniqid().'@test.local',
            'password_hash' => Hash::make('Password123!'),
            'status' => 'active',
        ]);
        $this->tahfidzStudentUser->roles()->attach($roleStudent->id);

        $this->regulerStudentUser = User::create([
            'username' => 'siswa_reg_'.uniqid(),
            'email' => 'siswa_reg_'.uniqid().'@test.local',
            'password_hash' => Hash::make('Password123!'),
            'status' => 'active',
        ]);
        $this->regulerStudentUser->roles()->attach($roleStudent->id);

        $this->guardianUser = User::create([
            'username' => 'ortu_thf_'.uniqid(),
            'email' => 'ortu_thf_'.uniqid().'@test.local',
            'password_hash' => Hash::make('Password123!'),
            'status' => 'active',
        ]);
        $this->guardianUser->roles()->attach($roleGuardian->id);

        $ay = AcademicYear::create([
            'name' => '2026/2027',
            'start_date' => '2026-07-01',
            'end_date' => '2027-06-30',
            'status' => 'active',
        ]);

        $this->semester = Semester::create([
            'academic_year_id' => $ay->id,
            'name' => 'Semester Ganjil 2026/2027',
            'start_date' => '2026-07-01',
            'end_date' => '2026-12-31',
            'is_active' => true,
        ]);

        $period = GradePeriod::create([
            'semester_id' => $this->semester->id,
            'month' => 11,
            'status' => 'open',
        ]);

        $gradeLevel = GradeLevel::create([
            'name' => 'Kelas 7',
            'level' => 7,
        ]);

        $this->tahfidzClass = SchoolClass::create([
            'academic_year_id' => $ay->id,
            'grade_level_id' => $gradeLevel->id,
            'homeroom_teacher_id' => $tahfidzTeacher->id,
            'name' => 'VII-Tahfidz',
            'program_type' => 'tahfidz',
            'capacity' => 28,
        ]);

        $this->regulerClass = SchoolClass::create([
            'academic_year_id' => $ay->id,
            'grade_level_id' => $gradeLevel->id,
            'homeroom_teacher_id' => $outsiderTeacher->id,
            'name' => 'VII-Reguler',
            'program_type' => 'reguler',
            'capacity' => 32,
        ]);

        $this->tahfidzStudent = Student::create([
            'user_id' => $this->tahfidzStudentUser->id,
            'nis' => '20267001',
            'nisn' => '0098777001',
            'nik_enc' => 'enc_3578010101077001',
            'full_name' => 'Zaidan Al-Hafiz',
            'gender' => 'L',
            'birth_place' => 'Malang',
            'birth_date' => '2013-02-10',
            'entry_date' => '2026-07-01',
            'status' => 'aktif',
            'program_type' => 'tahfidz',
        ]);

        $this->regulerStudent = Student::create([
            'user_id' => $this->regulerStudentUser->id,
            'nis' => '20267002',
            'nisn' => '0098777002',
            'nik_enc' => 'enc_3578010101077002',
            'full_name' => 'Bima Reguler',
            'gender' => 'L',
            'birth_place' => 'Malang',
            'birth_date' => '2013-04-12',
            'entry_date' => '2026-07-01',
            'status' => 'aktif',
            'program_type' => 'reguler',
        ]);

        ClassStudent::create([
            'class_id' => $this->tahfidzClass->id,
            'student_id' => $this->tahfidzStudent->id,
            'joined_at' => Carbon::now()->subMonths(2),
        ]);
        ClassStudent::create([
            'class_id' => $this->regulerClass->id,
            'student_id' => $this->regulerStudent->id,
            'joined_at' => Carbon::now()->subMonths(2),
        ]);

        $guardian = Guardian::create([
            'user_id' => $this->guardianUser->id,
            'full_name' => 'Bapak Zaidan Senior',
            'phone' => '081234560001',
        ]);
        $guardian->students()->attach($this->tahfidzStudent->id, ['relationship' => 'father', 'is_primary' => true]);

        // Guru Matematika umum walau mengajar PAI/Matematika di kelas Tahfidz DAN punya program.manage
        // tetap BUKAN Guru Khusus Tahfidz
        $mathSubject = Subject::create([
            'code' => 'MTK-07',
            'name' => 'Matematika',
            'subject_group' => 'Kelompok A',
            'kktp' => 75.0,
        ]);
        TeachingAssignment::create([
            'teacher_id' => $outsiderTeacher->id,
            'class_id' => $this->tahfidzClass->id,
            'subject_id' => $mathSubject->id,
            'semester_id' => $this->semester->id,
        ]);

        // Tambah 1 nilai mapel agar E-Rapor Semester dapat digenerate
        $subject = Subject::create([
            'code' => 'PAI-07',
            'name' => 'Pendidikan Agama Islam',
            'subject_group' => 'Kelompok A',
            'kktp' => 75.0,
        ]);
        $comp = GradeComponent::create([
            'subject_id' => $subject->id,
            'semester_id' => $this->semester->id,
            'class_id' => $this->tahfidzClass->id,
            'code' => 'SAS',
            'name' => 'Sumatif Akhir',
            'weight' => 100.0,
        ]);
        Grade::create([
            'student_id' => $this->tahfidzStudent->id,
            'component_id' => $comp->id,
            'period_id' => $period->id,
            'value' => 88.0,
        ]);
        Grade::create([
            'student_id' => $this->regulerStudent->id,
            'component_id' => $comp->id,
            'period_id' => $period->id,
            'value' => 84.0,
        ]);
    }

    public function test_tahfidz_per_surah_crud_predicates_sync_and_idor_guards(): void
    {
        // Siswa isi mutaba'ah harian lebih dulu agar bisa dipastikan tidak tertimpa saat guru input nilai surah
        $this->actingAs($this->tahfidzStudentUser, 'sanctum')
            ->postJson('/api/v1/me/program/mutabaah', [
                'sholat_fardhu' => 5,
                'tilawah_pages' => 4,
                'dhuha' => true,
                'tahajud' => false,
            ])->assertStatus(200);

        // Pembina mengatur target juz semester + catatan progres umum
        $this->actingAs($this->tahfidzTeacherUser, 'sanctum')
            ->patchJson("/api/v1/program/tahfidz/profiles/{$this->tahfidzStudent->id}", [
                'target_juz' => 5,
                'progress_summary' => 'Kelancaran baik, fokus perbaikan mad thabi\'i dan idgham.',
            ])->assertStatus(200);

        // Input setoran An-Naba nilai 84 -> Jayyid Jiddan
        $resSetoran = $this->actingAs($this->tahfidzTeacherUser, 'sanctum')
            ->postJson('/api/v1/program/tahfidz/records', [
                'student_id' => $this->tahfidzStudent->id,
                'semester_id' => $this->semester->id,
                'juz_number' => 30,
                'surah_number' => 78,
                'surah_name' => 'An-Naba',
                'ayah_range' => '1-40',
                'assessment_type' => 'setoran',
                'score' => 84,
                'progress_note' => 'Setoran awal sudah lancar.',
                'assessed_at' => '2026-10-10',
            ]);
        $resSetoran->assertStatus(201);
        $this->assertSame('Jayyid Jiddan', $resSetoran->json('data.predicate'));

        // Input tasmi' An-Naba nilai 90 -> Mumtaz
        $resTasmi = $this->actingAs($this->tahfidzTeacherUser, 'sanctum')
            ->postJson('/api/v1/program/tahfidz/records', [
                'student_id' => $this->tahfidzStudent->id,
                'semester_id' => $this->semester->id,
                'juz_number' => 30,
                'surah_number' => 78,
                'surah_name' => 'An-Naba',
                'ayah_range' => 'Utuh',
                'assessment_type' => 'tasmi',
                'score' => 90,
                'progress_note' => 'Tasmi lancar tanpa jeda, makhraj sangat jelas.',
                'assessed_at' => '2026-11-15',
            ]);
        $resTasmi->assertStatus(201);
        $this->assertSame('Mumtaz', $resTasmi->json('data.predicate'));

        // Input surah lain: Abasa nilai 76 -> Jayyid
        $resAbasa = $this->actingAs($this->tahfidzTeacherUser, 'sanctum')
            ->postJson('/api/v1/program/tahfidz/records', [
                'student_id' => $this->tahfidzStudent->id,
                'semester_id' => $this->semester->id,
                'juz_number' => 30,
                'surah_number' => 80,
                'surah_name' => 'Abasa',
                'assessment_type' => 'setoran',
                'score' => 76,
                'progress_note' => 'Perlu murajaah ayat 24-32.',
                'assessed_at' => '2026-11-20',
            ]);
        $resAbasa->assertStatus(201);
        $this->assertSame('Jayyid', $resAbasa->json('data.predicate'));

        // Verifikasi profil tersinkron otomatis & mutaba'ah tetap terjaga
        $profile = StudentProgramProfile::where('student_id', $this->tahfidzStudent->id)->firstOrFail();
        $this->assertSame('Abasa', $profile->meta_data['current_surah']);
        $this->assertSame('Mumtaz', $profile->meta_data['last_tasmi_grade']);
        $this->assertSame('Ust. Ahmad Fauzi, Lc', $profile->meta_data['tasmi_evaluator']);
        $this->assertEquals(5, $profile->meta_data['mutabaah_today']['sholat_fardhu']);

        // Portal Siswa Tahfidz bisa baca; siswa reguler ditolak 403
        $this->actingAs($this->tahfidzStudentUser, 'sanctum')
            ->getJson('/api/v1/me/program/tahfidz')
            ->assertStatus(200)
            ->assertJsonPath('data.stats.distinct_surahs', 2)
            ->assertJsonPath('data.stats.total_records', 3);

        $this->actingAs($this->regulerStudentUser, 'sanctum')
            ->getJson('/api/v1/me/program/tahfidz')
            ->assertStatus(403);

        // Guru luar kelas ditolak 403
        $this->actingAs($this->outsiderTeacherUser, 'sanctum')
            ->postJson('/api/v1/program/tahfidz/records', [
                'student_id' => $this->tahfidzStudent->id,
                'juz_number' => 30,
                'surah_name' => 'At-Takwir',
                'assessment_type' => 'setoran',
                'score' => 88,
            ])->assertStatus(403);

        // Guardian sah bisa membaca capaian anak; guardian terhadap anak lain ditolak 403
        $this->actingAs($this->guardianUser, 'sanctum')
            ->getJson("/api/v1/me/children/{$this->tahfidzStudent->id}/tahfidz")
            ->assertStatus(200)
            ->assertJsonPath('data.stats.target_juz', 5);

        $this->actingAs($this->guardianUser, 'sanctum')
            ->getJson("/api/v1/me/children/{$this->regulerStudent->id}/tahfidz")
            ->assertStatus(403);
    }

    public function test_tahfidz_per_surah_integrated_into_erapor_snapshot_and_dompdf(): void
    {
        $this->actingAs($this->tahfidzTeacherUser, 'sanctum')
            ->patchJson("/api/v1/program/tahfidz/profiles/{$this->tahfidzStudent->id}", [
                'target_juz' => 5,
                'current_juz' => 2,
                'progress_summary' => 'Progres hafalan sangat konsisten sepanjang semester ganjil.',
            ])->assertStatus(200);

        TahfidzRecord::create([
            'student_id' => $this->tahfidzStudent->id,
            'semester_id' => $this->semester->id,
            'graded_by' => $this->tahfidzTeacherUser->id,
            'juz_number' => 30,
            'surah_number' => 78,
            'surah_name' => 'An-Naba',
            'ayah_range' => 'Utuh',
            'assessment_type' => 'setoran',
            'score' => 82,
            'predicate' => 'Jayyid Jiddan',
            'progress_note' => 'Setoran awal',
            'assessed_at' => '2026-10-05',
        ]);

        TahfidzRecord::create([
            'student_id' => $this->tahfidzStudent->id,
            'semester_id' => $this->semester->id,
            'graded_by' => $this->tahfidzTeacherUser->id,
            'juz_number' => 30,
            'surah_number' => 78,
            'surah_name' => 'An-Naba',
            'ayah_range' => 'Utuh',
            'assessment_type' => 'tasmi',
            'score' => 90,
            'predicate' => 'Mumtaz',
            'progress_note' => 'Tasmi hafalan An-Naba lancar mutqin.',
            'assessed_at' => '2026-11-18',
        ]);

        // Generate rapor untuk siswa Tahfidz & siswa Reguler
        $genTahfidz = $this->actingAs($this->adminUser, 'sanctum')
            ->postJson('/api/v1/report-cards/generate', [
                'class_id' => $this->tahfidzClass->id,
                'semester_id' => $this->semester->id,
            ])->assertStatus(201);
        $rcTahfidzId = $genTahfidz->json('data.id') ?? $genTahfidz->json('data.0.id');

        $rcTahfidz = ReportCard::findOrFail($rcTahfidzId);
        $tahfidzSnap = $rcTahfidz->data_snapshot['tahfidz'] ?? null;
        $this->assertNotNull($tahfidzSnap);
        // Surah An-Naba muncul sekali & memprioritaskan nilai Tasmi' (90 / Mumtaz)
        $this->assertCount(1, $tahfidzSnap['surahs']);
        $this->assertSame('An-Naba', $tahfidzSnap['surahs'][0]['surah_name']);
        $this->assertEquals(90.0, (float) $tahfidzSnap['surahs'][0]['score']);
        $this->assertSame('Mumtaz', $tahfidzSnap['surahs'][0]['predicate']);
        $this->assertSame('Progres hafalan sangat konsisten sepanjang semester ganjil.', $tahfidzSnap['progress_note']);

        // Sahkan & unduh PDF resmi siswa Tahfidz -> harus memuat tabel per surah & catatan progres
        $this->actingAs($this->principalUser, 'sanctum')
            ->patchJson("/api/v1/report-cards/{$rcTahfidzId}/approve", ['status' => 'terbit'])
            ->assertStatus(200);

        $pdfRes = $this->actingAs($this->tahfidzStudentUser, 'sanctum')
            ->get("/api/v1/report-cards/{$rcTahfidzId}/pdf");
        $pdfRes->assertStatus(200);
        $rawPdf = $pdfRes->getContent();
        $this->assertStringContainsString('CAPAIAN TAHFIDZ', $rawPdf);
        $this->assertStringContainsString('An-Naba', $rawPdf);
        $this->assertStringContainsString('Mumtaz', $rawPdf);
        $this->assertStringContainsString('Progres hafalan sangat konsisten', $rawPdf);

        // Siswa Reguler tidak boleh punya seksi Tahfidz di snapshot
        $genReguler = $this->actingAs($this->adminUser, 'sanctum')
            ->postJson('/api/v1/report-cards/generate', [
                'class_id' => $this->regulerClass->id,
                'semester_id' => $this->semester->id,
            ])->assertStatus(201);
        $rcRegId = $genReguler->json('data.id') ?? $genReguler->json('data.0.id');
        $rcReg = ReportCard::findOrFail($rcRegId);
        $this->assertArrayNotHasKey('tahfidz', $rcReg->data_snapshot);
    }
}
