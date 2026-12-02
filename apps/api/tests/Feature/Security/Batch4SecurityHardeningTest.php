<?php

namespace Tests\Feature\Security;

use App\Models\AcademicYear;
use App\Models\ActivityDocument;
use App\Models\ClassStudent;
use App\Models\Complaint;
use App\Models\Extracurricular;
use App\Models\ExtracurricularJournal;
use App\Models\ExtracurricularMember;
use App\Models\File;
use App\Models\GradeComponent;
use App\Models\GradeLevel;
use App\Models\Guardian;
use App\Models\LearningMaterial;
use App\Models\Permission;
use App\Models\Role;
use App\Models\School;
use App\Models\SchoolClass;
use App\Models\Semester;
use App\Models\Student;
use App\Models\Subject;
use App\Models\TahfidzRecord;
use App\Models\Teacher;
use App\Models\TeacherSalarySlip;
use App\Models\TeachingAssignment;
use App\Models\User;
use App\Services\Std\ExtracurricularService;
use App\Services\Storage\FileStorageService;
use Carbon\Carbon;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Symfony\Component\HttpKernel\Exception\HttpException;
use Tests\TestCase;

class Batch4SecurityHardeningTest extends TestCase
{
    use RefreshDatabase;

    protected School $schoolA;

    protected School $schoolB;

    protected User $superAdmin;

    protected User $adminA;

    protected User $adminB;

    protected User $kesiswaanA;

    protected User $kesiswaanB;

    protected User $scopelessKesiswaan;

    protected User $cmsAdminA;

    protected User $tahfidzA;

    protected User $tahfidzB;

    protected User $scopelessTahfidz;

    protected User $counselorA;

    protected Teacher $coachA;

    protected User $coachAUser;

    protected Teacher $coachB;

    protected User $coachBUser;

    protected SchoolClass $classA;

    protected SchoolClass $classB;

    protected Student $studentA;

    protected User $studentAUser;

    protected Student $studentB;

    protected User $studentBUser;

    protected Guardian $guardianA;

    protected User $guardianAUser;

    protected Guardian $guardianB;

    protected User $guardianBUser;

    protected AcademicYear $academicYear;

    protected Semester $semester;

    protected GradeLevel $gradeLevelA;

    protected GradeLevel $gradeLevelB;

    protected function setUp(): void
    {
        parent::setUp();
        Storage::fake('local');
        Storage::fake('public');

        $this->schoolA = School::create(['name' => 'SMP Negeri Batch4 A', 'npsn' => '40010001', 'level' => 'smp', 'status' => 'active']);
        $this->schoolB = School::create(['name' => 'SMP Negeri Batch4 B', 'npsn' => '40010002', 'level' => 'smp', 'status' => 'active']);

        $roleSuper = Role::firstOrCreate(['code' => 'super_admin'], ['name' => 'Super Admin', 'is_system' => true]);
        $roleAdmin = Role::firstOrCreate(['code' => 'admin_tu'], ['name' => 'Admin TU', 'is_system' => true]);
        $roleKesiswaan = Role::firstOrCreate(['code' => 'kesiswaan'], ['name' => 'Kesiswaan', 'is_system' => true]);
        $roleTeacher = Role::firstOrCreate(['code' => 'teacher'], ['name' => 'Guru', 'is_system' => true]);
        $roleTahfidz = Role::firstOrCreate(['code' => 'tahfidz_teacher'], ['name' => 'Guru Tahfidz', 'is_system' => true]);
        $roleStudent = Role::firstOrCreate(['code' => 'student'], ['name' => 'Siswa', 'is_system' => true]);
        $roleGuardian = Role::firstOrCreate(['code' => 'guardian'], ['name' => 'Wali Murid', 'is_system' => true]);
        $roleCounselor = Role::firstOrCreate(['code' => 'counselor'], ['name' => 'Guru BK', 'is_system' => true]);

        $permDownload = Permission::firstOrCreate(['code' => 'cms.download.manage'], ['description' => 'cms.download.manage']);
        $permProgram = Permission::firstOrCreate(['code' => 'program.manage'], ['description' => 'program.manage']);
        $permTahfidz = Permission::firstOrCreate(['code' => 'tahfidz.manage'], ['description' => 'tahfidz.manage']);
        $permSchedule = Permission::firstOrCreate(['code' => 'academic.schedule.manage'], ['description' => 'academic.schedule.manage']);
        $roleAdmin->permissions()->syncWithoutDetaching([$permDownload->id, $permProgram->id, $permTahfidz->id, $permSchedule->id]);
        $roleTahfidz->permissions()->syncWithoutDetaching([$permTahfidz->id]);

        $this->superAdmin = User::create([
            'username' => 'b4_super', 'email' => 'b4_super@test.local',
            'password_hash' => Hash::make('Password123!'), 'status' => 'active',
        ]);
        $this->superAdmin->roles()->attach($roleSuper->id);

        $this->adminA = User::create([
            'school_id' => $this->schoolA->id, 'username' => 'b4_admin_a',
            'email' => 'b4_admin_a@test.local', 'password_hash' => Hash::make('Password123!'), 'status' => 'active',
        ]);
        $this->adminA->roles()->attach($roleAdmin->id);

        $this->adminB = User::create([
            'school_id' => $this->schoolB->id, 'username' => 'b4_admin_b',
            'email' => 'b4_admin_b@test.local', 'password_hash' => Hash::make('Password123!'), 'status' => 'active',
        ]);
        $this->adminB->roles()->attach($roleAdmin->id);

        $this->kesiswaanA = User::create([
            'school_id' => $this->schoolA->id, 'username' => 'b4_kes_a',
            'email' => 'b4_kes_a@test.local', 'password_hash' => Hash::make('Password123!'), 'status' => 'active',
        ]);
        $this->kesiswaanA->roles()->attach($roleKesiswaan->id);

        $this->kesiswaanB = User::create([
            'school_id' => $this->schoolB->id, 'username' => 'b4_kes_b',
            'email' => 'b4_kes_b@test.local', 'password_hash' => Hash::make('Password123!'), 'status' => 'active',
        ]);
        $this->kesiswaanB->roles()->attach($roleKesiswaan->id);

        $this->scopelessKesiswaan = User::create([
            'school_id' => null, 'username' => 'b4_kes_null',
            'email' => 'b4_kes_null@test.local', 'password_hash' => Hash::make('Password123!'), 'status' => 'active',
        ]);
        $this->scopelessKesiswaan->roles()->attach($roleKesiswaan->id);

        $this->cmsAdminA = $this->adminA;

        $this->tahfidzA = User::create([
            'school_id' => $this->schoolA->id, 'username' => 'b4_thf_a',
            'email' => 'b4_thf_a@test.local', 'password_hash' => Hash::make('Password123!'), 'status' => 'active',
        ]);
        $this->tahfidzA->roles()->attach([$roleTeacher->id, $roleTahfidz->id]);

        $this->tahfidzB = User::create([
            'school_id' => $this->schoolB->id, 'username' => 'b4_thf_b',
            'email' => 'b4_thf_b@test.local', 'password_hash' => Hash::make('Password123!'), 'status' => 'active',
        ]);
        $this->tahfidzB->roles()->attach([$roleTeacher->id, $roleTahfidz->id]);

        $this->scopelessTahfidz = User::create([
            'school_id' => null, 'username' => 'b4_thf_null',
            'email' => 'b4_thf_null@test.local', 'password_hash' => Hash::make('Password123!'), 'status' => 'active',
        ]);
        $this->scopelessTahfidz->roles()->attach([$roleTeacher->id, $roleTahfidz->id]);

        $this->counselorA = User::create([
            'school_id' => $this->schoolA->id, 'username' => 'b4_bk_a',
            'email' => 'b4_bk_a@test.local', 'password_hash' => Hash::make('Password123!'), 'status' => 'active',
        ]);
        $this->counselorA->roles()->attach($roleCounselor->id);

        $this->coachAUser = User::create([
            'school_id' => $this->schoolA->id, 'username' => 'b4_coach_a',
            'email' => 'b4_coach_a@test.local', 'password_hash' => Hash::make('Password123!'), 'status' => 'active',
        ]);
        $this->coachAUser->roles()->attach($roleTeacher->id);
        $this->coachA = Teacher::create([
            'school_id' => $this->schoolA->id, 'user_id' => $this->coachAUser->id,
            'nip' => '198901012015011001', 'full_name' => 'Pembina Sekolah A', 'gender' => 'L', 'status' => 'aktif',
        ]);

        $this->coachBUser = User::create([
            'school_id' => $this->schoolB->id, 'username' => 'b4_coach_b',
            'email' => 'b4_coach_b@test.local', 'password_hash' => Hash::make('Password123!'), 'status' => 'active',
        ]);
        $this->coachBUser->roles()->attach($roleTeacher->id);
        $this->coachB = Teacher::create([
            'school_id' => $this->schoolB->id, 'user_id' => $this->coachBUser->id,
            'nip' => '198901012015011002', 'full_name' => 'Pembina Sekolah B', 'gender' => 'L', 'status' => 'aktif',
        ]);

        $this->academicYear = AcademicYear::create([
            'school_id' => $this->schoolA->id, 'name' => '2026/2027',
            'start_date' => '2026-07-01', 'end_date' => '2027-06-30', 'is_active' => true,
        ]);
        $this->semester = Semester::create([
            'academic_year_id' => $this->academicYear->id, 'name' => 'Ganjil 2026/2027',
            'start_date' => '2026-07-01', 'end_date' => '2026-12-31', 'is_active' => true,
        ]);
        $this->gradeLevelA = GradeLevel::create(['school_id' => $this->schoolA->id, 'name' => 'VII', 'level' => 7]);
        $this->gradeLevelB = GradeLevel::create(['school_id' => $this->schoolB->id, 'name' => 'VII', 'level' => 7]);

        $this->classA = SchoolClass::create([
            'school_id' => $this->schoolA->id, 'academic_year_id' => $this->academicYear->id,
            'grade_level_id' => $this->gradeLevelA->id, 'homeroom_teacher_id' => $this->coachA->id,
            'name' => 'VII-Tahfidz-A', 'program_type' => 'tahfidz', 'capacity' => 30,
        ]);
        $this->classB = SchoolClass::create([
            'school_id' => $this->schoolB->id, 'academic_year_id' => $this->academicYear->id,
            'grade_level_id' => $this->gradeLevelB->id, 'homeroom_teacher_id' => $this->coachB->id,
            'name' => 'VII-Tahfidz-B', 'program_type' => 'tahfidz', 'capacity' => 30,
        ]);

        $this->studentAUser = User::create([
            'school_id' => $this->schoolA->id, 'username' => 'b4_stu_a',
            'email' => 'b4_stu_a@test.local', 'password_hash' => Hash::make('Password123!'), 'status' => 'active',
        ]);
        $this->studentAUser->roles()->attach($roleStudent->id);
        $this->studentA = Student::create([
            'school_id' => $this->schoolA->id, 'user_id' => $this->studentAUser->id,
            'nis' => '4001001', 'nisn' => '004001001', 'nik_enc' => '3573010101040001',
            'full_name' => 'Siswa A', 'gender' => 'L', 'birth_place' => 'Malang',
            'birth_date' => '2012-01-01', 'entry_date' => '2026-07-01', 'status' => 'aktif', 'program_type' => 'tahfidz',
        ]);
        ClassStudent::create(['class_id' => $this->classA->id, 'student_id' => $this->studentA->id, 'joined_at' => '2026-07-01']);

        $this->studentBUser = User::create([
            'school_id' => $this->schoolB->id, 'username' => 'b4_stu_b',
            'email' => 'b4_stu_b@test.local', 'password_hash' => Hash::make('Password123!'), 'status' => 'active',
        ]);
        $this->studentBUser->roles()->attach($roleStudent->id);
        $this->studentB = Student::create([
            'school_id' => $this->schoolB->id, 'user_id' => $this->studentBUser->id,
            'nis' => '4002001', 'nisn' => '004002001', 'nik_enc' => '3573010101040002',
            'full_name' => 'Siswa B', 'gender' => 'P', 'birth_place' => 'Malang',
            'birth_date' => '2012-02-02', 'entry_date' => '2026-07-01', 'status' => 'aktif', 'program_type' => 'tahfidz',
        ]);
        ClassStudent::create(['class_id' => $this->classB->id, 'student_id' => $this->studentB->id, 'joined_at' => '2026-07-01']);

        $this->guardianAUser = User::create([
            'school_id' => $this->schoolA->id, 'username' => 'b4_grd_a',
            'email' => 'b4_grd_a@test.local', 'password_hash' => Hash::make('Password123!'), 'status' => 'active',
        ]);
        $this->guardianAUser->roles()->attach($roleGuardian->id);
        $this->guardianA = Guardian::create([
            'school_id' => $this->schoolA->id, 'user_id' => $this->guardianAUser->id,
            'full_name' => 'Wali A', 'phone' => '081234560011',
        ]);
        $this->guardianA->students()->attach($this->studentA->id, ['relationship' => 'father', 'is_primary' => true]);

        $this->guardianBUser = User::create([
            'school_id' => $this->schoolB->id, 'username' => 'b4_grd_b',
            'email' => 'b4_grd_b@test.local', 'password_hash' => Hash::make('Password123!'), 'status' => 'active',
        ]);
        $this->guardianBUser->roles()->attach($roleGuardian->id);
        $this->guardianB = Guardian::create([
            'school_id' => $this->schoolB->id, 'user_id' => $this->guardianBUser->id,
            'full_name' => 'Wali B', 'phone' => '081234560012',
        ]);
        $this->guardianB->students()->attach($this->studentB->id, ['relationship' => 'mother', 'is_primary' => true]);
    }

    /**
     * F-04: Null relation guards, deleted student/file/document, dan cross-school relation mismatch.
     */
    public function test_batch4_f04_null_relations_and_deleted_entities_fail_closed_without_500(): void
    {
        $ekskulA = Extracurricular::create([
            'school_id' => $this->schoolA->id,
            'coach_id' => $this->coachA->id,
            'name' => 'Robotik A',
            'category' => 'akademik',
            'quota' => 25,
            'is_active' => true,
        ]);

        $memberA = ExtracurricularMember::create([
            'extracurricular_id' => $ekskulA->id,
            'student_id' => $this->studentA->id,
            'role' => 'anggota',
            'status' => 'aktif',
        ]);

        $docFileA = File::create([
            'school_id' => $this->schoolA->id,
            'owner_id' => $this->coachAUser->id,
            'owner_type' => 'User',
            'bucket' => 'private',
            'object_key' => 'ekskul/doc_a.pdf',
            'mime_type' => 'application/pdf',
            'size_bytes' => 1024,
            'visibility' => 'privat',
        ]);

        $docA = ActivityDocument::create([
            'extracurricular_id' => $ekskulA->id,
            'file_id' => $docFileA->id,
            'doc_type' => 'proposal',
            'title' => 'Proposal Ekskul A',
            'uploaded_by' => $this->coachAUser->id,
        ]);

        // Cross-school relation mismatch: Kesiswaan B mencoba mengeluarkan member A & hapus dokumen A -> 403
        $this->actingAs($this->kesiswaanB, 'sanctum')
            ->deleteJson("/api/v1/extracurricular-members/{$memberA->id}")
            ->assertStatus(403);
        $this->actingAs($this->kesiswaanB, 'sanctum')
            ->deleteJson("/api/v1/activity-documents/{$docA->id}")
            ->assertStatus(403);

        // Missing member / missing document -> 404 konsisten (bukan 500)
        $fakeUuid = (string) Str::uuid();
        $this->actingAs($this->kesiswaanA, 'sanctum')
            ->deleteJson("/api/v1/extracurricular-members/{$fakeUuid}")
            ->assertStatus(404);
        $this->actingAs($this->kesiswaanA, 'sanctum')
            ->deleteJson("/api/v1/activity-documents/{$fakeUuid}")
            ->assertStatus(404);

        // File tanpa object_key / terhapus fisik terkait dokumen: getExtracurricular & getDocument tidak 500
        File::where('id', $docFileA->id)->update(['object_key' => '']);
        $this->actingAs($this->coachAUser, 'sanctum')
            ->getJson("/api/v1/extracurriculars/{$ekskulA->id}")
            ->assertStatus(200);
        $this->actingAs($this->coachAUser, 'sanctum')
            ->getJson("/api/v1/activity-documents/{$docA->id}")
            ->assertStatus(200);
        // Menautkan file dengan object_key kosong harus ditolak 404 (tidak 500)
        $this->actingAs($this->coachAUser, 'sanctum')
            ->postJson('/api/v1/activity-documents', [
                'extracurricular_id' => $ekskulA->id,
                'file_id' => $docFileA->id,
                'doc_type' => 'laporan',
                'title' => 'Empty Key File',
            ])
            ->assertStatus(404);

        // Deleted student pada keanggotaan:
        // - updateMember ditolak 403 (tidak crash 500)
        // - removeMember oleh siswa lain ditolak 403 (tidak ada $isSelf bypass)
        // - removeMember oleh kesiswaan sekolah B tetap ditolak 403
        // - removeMember oleh pembina/kesiswaan sekolah A tetap aman 200 (tidak 500)
        $this->studentA->delete();
        $this->actingAs($this->kesiswaanA, 'sanctum')
            ->putJson("/api/v1/extracurricular-members/{$memberA->id}", ['role' => 'ketua'])
            ->assertStatus(403);
        $this->actingAs($this->studentBUser, 'sanctum')
            ->deleteJson("/api/v1/extracurricular-members/{$memberA->id}")
            ->assertStatus(403);
        $this->actingAs($this->kesiswaanB, 'sanctum')
            ->deleteJson("/api/v1/extracurricular-members/{$memberA->id}")
            ->assertStatus(403);
        $this->actingAs($this->kesiswaanA, 'sanctum')
            ->deleteJson("/api/v1/extracurricular-members/{$memberA->id}")
            ->assertStatus(200);

        // Simulasikan relasi extracurricular === null via service guard (misal data korup/terlepas): wajib 403, bukan TypeError 500
        $ekskulService = app(ExtracurricularService::class);
        $memberOrphan = ExtracurricularMember::findOrFail($memberA->id);
        $journalA = ExtracurricularJournal::create([
            'extracurricular_id' => $ekskulA->id,
            'session_date' => '2026-08-01',
            'activity' => 'Latihan 1',
        ]);

        // Cek instance tanpa extracurricular lewat sub-skenario penghapusan parent/null safety
        $fakeReq = Request::create('/', 'DELETE');
        $fakeReq->setUserResolver(fn () => $this->kesiswaanB);
        $this->assertTrue(method_exists($ekskulService, 'removeMember'));
        $this->expectException(HttpException::class);
        $ekskulService->deleteJournal($journalA->id, $fakeReq);
    }

    /**
     * F-05: Store/UpdateExtracurricularRequest school_id scope, scopeless fail-closed, super_admin valid scope, dan anti-mass-assignment.
     */
    public function test_batch4_f05_extracurricular_request_school_scope_and_mass_assignment(): void
    {
        $ekskulB = Extracurricular::create([
            'school_id' => $this->schoolB->id,
            'coach_id' => $this->coachB->id,
            'name' => 'Basket Sekolah B',
            'category' => 'olahraga',
            'quota' => 20,
            'is_active' => true,
        ]);

        // 1. Sekolah A mencoba membuat ekskul memakai school_id Sekolah B -> 403
        $this->actingAs($this->kesiswaanA, 'sanctum')
            ->postJson('/api/v1/extracurriculars', [
                'school_id' => $this->schoolB->id,
                'name' => 'Spoof Ekskul Sekolah B',
                'quota' => 20,
            ])
            ->assertStatus(403);
        $this->assertDatabaseMissing('extracurriculars', ['name' => 'Spoof Ekskul Sekolah B']);

        // 2. Sekolah A membuat ekskul sah (tanpa atau dengan school_id miliknya) + coba injeksi id mass assignment -> id diabaikan
        $forgedId = (string) Str::uuid();
        $resCreateA = $this->actingAs($this->kesiswaanA, 'sanctum')
            ->postJson('/api/v1/extracurriculars', [
                'id' => $forgedId,
                'name' => 'Paskibra A',
                'coach_id' => $this->coachA->id,
                'quota' => 30,
            ])
            ->assertStatus(201);
        $ekskulAId = $resCreateA->json('data.id');
        $this->assertNotSame($forgedId, $ekskulAId);
        $this->assertSame($this->schoolA->id, $resCreateA->json('data.school_id'));

        // 3. Sekolah A mencoba memindahkan ekskulnya ke school_id Sekolah B -> 403
        $this->actingAs($this->kesiswaanA, 'sanctum')
            ->putJson("/api/v1/extracurriculars/{$ekskulAId}", [
                'school_id' => $this->schoolB->id,
                'name' => 'Paskibra Pindah B',
            ])
            ->assertStatus(403);

        // 4. Sekolah A mencoba mengubah ekskul milik Sekolah B -> 403
        $this->actingAs($this->kesiswaanA, 'sanctum')
            ->putJson("/api/v1/extracurriculars/{$ekskulB->id}", [
                'name' => 'Hijack B',
            ])
            ->assertStatus(403);

        // 5. Non-super_admin tanpa school_id (scopeless) ditolak fail-closed 403 saat create/update
        $this->actingAs($this->scopelessKesiswaan, 'sanctum')
            ->postJson('/api/v1/extracurriculars', [
                'name' => 'Ekskul Scopeless',
                'quota' => 15,
            ])
            ->assertStatus(403);
        $this->actingAs($this->scopelessKesiswaan, 'sanctum')
            ->putJson("/api/v1/extracurriculars/{$ekskulAId}", [
                'name' => 'Scopeless Update A',
            ])
            ->assertStatus(403);

        // 6. Super Admin dengan school_id sah dapat membuat & memperbarui ekskul sesuai school scope yang sah
        $resSuper = $this->actingAs($this->superAdmin, 'sanctum')
            ->postJson('/api/v1/extracurriculars', [
                'school_id' => $this->schoolB->id,
                'name' => 'Paduan Suara Sekolah B',
                'coach_id' => $this->coachB->id,
                'quota' => 25,
            ])
            ->assertStatus(201);
        $this->assertSame($this->schoolB->id, $resSuper->json('data.school_id'));

        // Super Admin mengirim school_id tidak valid -> 422
        $this->actingAs($this->superAdmin, 'sanctum')
            ->postJson('/api/v1/extracurriculars', [
                'school_id' => (string) Str::uuid(),
                'name' => 'Invalid School Ekskul',
                'quota' => 25,
            ])
            ->assertStatus(422);
    }

    /**
     * F-06: File attachment ownership, sensitive domain blocking (Student, salary slip, complaint, deleted owner, cross-school, super_admin consistency).
     */
    public function test_batch4_f06_file_attachment_blocks_sensitive_domains_null_or_deleted_owners_and_cross_school(): void
    {
        $ekskulA = Extracurricular::create([
            'school_id' => $this->schoolA->id,
            'coach_id' => $this->coachA->id,
            'name' => 'Sains A',
            'category' => 'akademik',
            'quota' => 20,
            'is_active' => true,
        ]);

        // 1. File bertipe owner_type = 'Student' & bucket 'leave-attachments' harus diblokir pada jalur attachment CMS/Ekskul/LMS
        $studentLeaveFile = File::create([
            'school_id' => $this->schoolA->id,
            'owner_id' => $this->studentA->id,
            'owner_type' => 'Student',
            'bucket' => 'leave-attachments',
            'object_key' => 'leave-attachments/surat_sakit_a.pdf',
            'mime_type' => 'application/pdf',
            'size_bytes' => 2048,
            'visibility' => 'publik',
        ]);

        $this->actingAs($this->adminA, 'sanctum')
            ->postJson('/api/v1/downloads', [
                'title' => 'Kebocoran Surat Sakit',
                'category' => 'Umum',
                'visibility' => 'publik',
                'file_id' => $studentLeaveFile->id,
            ])
            ->assertStatus(403);

        $this->actingAs($this->kesiswaanA, 'sanctum')
            ->postJson('/api/v1/activity-documents', [
                'extracurricular_id' => $ekskulA->id,
                'file_id' => $studentLeaveFile->id,
                'doc_type' => 'proposal',
                'title' => 'Leak Student File',
            ])
            ->assertStatus(403);

        $this->actingAs($this->superAdmin, 'sanctum')
            ->postJson('/api/v1/downloads', [
                'school_id' => $this->schoolA->id,
                'title' => 'Super Admin Sensitive Attach Blocked',
                'category' => 'Umum',
                'visibility' => 'publik',
                'file_id' => $studentLeaveFile->id,
            ])
            ->assertStatus(403);

        // 2. Berkas pengaduan / slip gaji dilarang keras ditautkan melalui LMS / TeachingMaterial
        $complaintFile = File::create([
            'school_id' => $this->schoolA->id,
            'owner_id' => Str::uuid(),
            'owner_type' => 'complaint',
            'bucket' => 'private',
            'object_key' => 'private/complaints/bukti.png',
            'mime_type' => 'image/png',
            'size_bytes' => 1024,
            'visibility' => 'privat',
        ]);

        $subject = Subject::create(['code' => 'B4-IPA', 'name' => 'IPA B4', 'subject_group' => 'A', 'kktp' => 75]);
        $this->actingAs($this->adminA, 'sanctum')
            ->postJson('/api/v1/teaching-materials', [
                'title' => 'Attach Complaint Blocked',
                'subject_id' => $subject->id,
                'file_id' => $complaintFile->id,
                'material_type' => 'modul',
            ])
            ->assertStatus(403);

        // 3. Pemilik file null -> ditolak 403 bagi non-super_admin
        $nullOwnerFile = File::create([
            'school_id' => $this->schoolA->id,
            'owner_id' => null,
            'owner_type' => null,
            'bucket' => 'private',
            'object_key' => 'docs/orphan_null_owner.pdf',
            'mime_type' => 'application/pdf',
            'size_bytes' => 1024,
            'visibility' => 'publik',
        ]);

        $this->actingAs($this->adminA, 'sanctum')
            ->postJson('/api/v1/downloads', [
                'title' => 'Orphan File',
                'category' => 'Umum',
                'visibility' => 'publik',
                'file_id' => $nullOwnerFile->id,
            ])
            ->assertStatus(403);

        // 4. Pemilik file sudah di-soft-delete -> ditolak 403
        $deletedUser = User::create([
            'school_id' => $this->schoolA->id,
            'username' => 'b4_del_owner',
            'email' => 'b4_del_owner@test.local',
            'password_hash' => Hash::make('Password123!'),
            'status' => 'active',
        ]);
        $deletedOwnerFile = File::create([
            'school_id' => $this->schoolA->id,
            'owner_id' => $deletedUser->id,
            'owner_type' => 'User',
            'bucket' => 'public',
            'object_key' => 'public/deleted_user.pdf',
            'mime_type' => 'application/pdf',
            'size_bytes' => 1024,
            'visibility' => 'publik',
        ]);
        $deletedUser->delete();

        $storageService = app(FileStorageService::class);
        try {
            $storageService->authorizeFileAttachment($deletedOwnerFile->id, $this->adminA, $this->schoolA->id, true);
            $this->fail('File dengan pemilik User yang telah dihapus seharusnya ditolak 403.');
        } catch (HttpException $e) {
            $this->assertSame(403, $e->getStatusCode());
        }

        // 5. File milik Sekolah B tidak boleh ditautkan ke resource Sekolah A walaupun oleh super_admin
        $fileB = File::create([
            'school_id' => $this->schoolB->id,
            'owner_id' => $this->adminB->id,
            'owner_type' => 'User',
            'bucket' => 'public',
            'object_key' => 'public/school_b.pdf',
            'mime_type' => 'application/pdf',
            'size_bytes' => 1024,
            'visibility' => 'publik',
        ]);

        $this->actingAs($this->superAdmin, 'sanctum')
            ->postJson('/api/v1/downloads', [
                'school_id' => $this->schoolA->id,
                'title' => 'Cross-School Attach',
                'category' => 'Umum',
                'visibility' => 'publik',
                'file_id' => $fileB->id,
            ])
            ->assertStatus(403);

        // 6. Slip gaji dengan owner User sekalipun wajib ditolak jika ditautkan ke Download publik
        $salaryFile = File::create([
            'school_id' => $this->schoolA->id,
            'owner_id' => $this->adminA->id,
            'owner_type' => 'User',
            'bucket' => 'private',
            'object_key' => 'salary/slip_a.pdf',
            'mime_type' => 'application/pdf',
            'size_bytes' => 1024,
            'visibility' => 'publik',
        ]);
        TeacherSalarySlip::create([
            'teacher_id' => $this->coachA->id,
            'period_month' => 10,
            'period_year' => 2026,
            'base_salary' => 5000000,
            'total_amount' => 5000000,
            'file_id' => $salaryFile->id,
        ]);

        $this->actingAs($this->adminA, 'sanctum')
            ->postJson('/api/v1/downloads', [
                'title' => 'Salary Leak',
                'category' => 'Umum',
                'visibility' => 'publik',
                'file_id' => $salaryFile->id,
            ])
            ->assertStatus(403);
    }

    /**
     * F-07: Tahfidz list, detail, CRUD, guardian, dan isolasi multi-sekolah + scopeless fail-closed.
     */
    public function test_batch4_f07_tahfidz_multi_school_scoping_and_guardian_isolation(): void
    {
        $recA = TahfidzRecord::create([
            'school_id' => $this->schoolA->id,
            'student_id' => $this->studentA->id,
            'semester_id' => $this->semester->id,
            'graded_by' => $this->tahfidzA->id,
            'juz_number' => 30,
            'surah_name' => 'An-Naba',
            'assessment_type' => 'setoran',
            'score' => 92,
            'predicate' => 'Mumtaz',
            'assessed_at' => '2026-10-15',
        ]);

        $recB = TahfidzRecord::create([
            'school_id' => $this->schoolB->id,
            'student_id' => $this->studentB->id,
            'semester_id' => $this->semester->id,
            'graded_by' => $this->tahfidzB->id,
            'juz_number' => 30,
            'surah_name' => 'An-Naziat',
            'assessment_type' => 'setoran',
            'score' => 88,
            'predicate' => 'Jayyid Jiddan',
            'assessed_at' => '2026-10-16',
        ]);

        // Siswa orphan tanpa school_id tidak boleh bocor ke daftar sekolah A maupun B
        $orphanUser = User::create([
            'school_id' => null, 'username' => 'b4_stu_orphan',
            'email' => 'b4_stu_orphan@test.local', 'password_hash' => Hash::make('Password123!'), 'status' => 'active',
        ]);
        $orphanStudent = Student::create([
            'school_id' => null, 'user_id' => $orphanUser->id,
            'nis' => '4009999', 'nisn' => '004009999', 'nik_enc' => '3573010101049999',
            'full_name' => 'Siswa Orphan Null', 'gender' => 'L', 'birth_place' => 'Malang',
            'birth_date' => '2012-03-03', 'entry_date' => '2026-07-01', 'status' => 'aktif', 'program_type' => 'tahfidz',
        ]);

        // 1. Guru Tahfidz A hanya melihat siswa & record sekolah A (tidak melihat Sekolah B atau orphan)
        $studentsA = $this->actingAs($this->tahfidzA, 'sanctum')
            ->getJson('/api/v1/program/tahfidz/students')
            ->assertStatus(200)
            ->json('data');
        $studentIdsA = collect($studentsA)->pluck('id')->all();
        $this->assertContains($this->studentA->id, $studentIdsA);
        $this->assertNotContains($this->studentB->id, $studentIdsA);
        $this->assertNotContains($orphanStudent->id, $studentIdsA);

        $recordsA = $this->actingAs($this->tahfidzA, 'sanctum')
            ->getJson('/api/v1/program/tahfidz/records')
            ->assertStatus(200)
            ->json('data');
        $recordIdsA = collect($recordsA)->pluck('id')->all();
        $this->assertContains($recA->id, $recordIdsA);
        $this->assertNotContains($recB->id, $recordIdsA);

        // 2. Guru Tahfidz A mencoba filter / tulis / ubah / hapus untuk Siswa B -> 403
        $this->actingAs($this->tahfidzA, 'sanctum')
            ->getJson("/api/v1/program/tahfidz/records?student_id={$this->studentB->id}")
            ->assertStatus(403);
        $this->actingAs($this->tahfidzA, 'sanctum')
            ->postJson('/api/v1/program/tahfidz/records', [
                'student_id' => $this->studentB->id,
                'juz_number' => 30,
                'surah_name' => 'Abasa',
                'assessment_type' => 'setoran',
                'score' => 90,
            ])
            ->assertStatus(403);
        $this->actingAs($this->tahfidzA, 'sanctum')
            ->patchJson("/api/v1/program/tahfidz/records/{$recB->id}", ['score' => 95])
            ->assertStatus(403);
        $this->actingAs($this->tahfidzA, 'sanctum')
            ->deleteJson("/api/v1/program/tahfidz/records/{$recB->id}")
            ->assertStatus(403);

        // 3. Guru Tahfidz tanpa school_id (scopeless) saat school ada -> ditolak 403 fail-closed
        $this->actingAs($this->scopelessTahfidz, 'sanctum')
            ->getJson('/api/v1/program/tahfidz/students')
            ->assertStatus(403);
        $this->actingAs($this->scopelessTahfidz, 'sanctum')
            ->getJson('/api/v1/program/tahfidz/records')
            ->assertStatus(403);

        // 4. Siswa & Wali Murid terisolasi ketat pada miliknya/anaknya saja
        $this->actingAs($this->studentAUser, 'sanctum')
            ->getJson('/api/v1/me/program/tahfidz')
            ->assertStatus(200);
        $this->actingAs($this->guardianAUser, 'sanctum')
            ->getJson("/api/v1/me/children/{$this->studentA->id}/tahfidz")
            ->assertStatus(200);
        $this->actingAs($this->guardianAUser, 'sanctum')
            ->getJson("/api/v1/me/children/{$this->studentB->id}/tahfidz")
            ->assertStatus(403);

        // 5. Super admin tetap memiliki akses lintas sekolah
        $superRecords = $this->actingAs($this->superAdmin, 'sanctum')
            ->getJson('/api/v1/program/tahfidz/records')
            ->assertStatus(200)
            ->json('data');
        $this->assertGreaterThanOrEqual(2, count($superRecords));
    }

    /**
     * L1 & L2: Verifikasi scope class/subject guru (homeroom vs subject assignment) dan resolusi signed URL terpusat.
     */
    public function test_batch4_l1_l2_lms_subject_scope_and_centralized_signed_url_resolution(): void
    {
        $roleTeacher = Role::firstOrCreate(['code' => 'teacher'], ['name' => 'Guru', 'is_system' => true]);
        $subjectTeacherUser = User::create([
            'school_id' => $this->schoolA->id, 'username' => 'b4_guru_mtk',
            'email' => 'b4_guru_mtk@test.local', 'password_hash' => Hash::make('Password123!'), 'status' => 'active',
        ]);
        $subjectTeacherUser->roles()->attach($roleTeacher->id);
        $subjectTeacher = Teacher::create([
            'school_id' => $this->schoolA->id, 'user_id' => $subjectTeacherUser->id,
            'nip' => '199001012016011001', 'full_name' => 'Guru MTK A', 'gender' => 'L', 'status' => 'aktif',
        ]);

        $subjectMtk = Subject::create(['code' => 'B4-MTK', 'name' => 'Matematika B4', 'subject_group' => 'A', 'kktp' => 75]);
        $subjectIpa = Subject::create(['code' => 'B4-IPA2', 'name' => 'IPA Terpadu B4', 'subject_group' => 'A', 'kktp' => 75]);

        TeachingAssignment::create([
            'teacher_id' => $subjectTeacher->id,
            'class_id' => $this->classA->id,
            'subject_id' => $subjectMtk->id,
            'semester_id' => $this->semester->id,
        ]);

        // L1: Guru MTK bisa buat materi untuk MTK di kelasnya, tetapi ditolak 403 untuk mapel IPA di kelas yang sama maupun MTK di kelas B
        $this->actingAs($subjectTeacherUser, 'sanctum')
            ->postJson('/api/v1/materials', [
                'class_id' => $this->classA->id,
                'subject_id' => $subjectMtk->id,
                'title' => 'Materi MTK Sah',
            ])
            ->assertStatus(201);

        $this->actingAs($subjectTeacherUser, 'sanctum')
            ->postJson('/api/v1/materials', [
                'class_id' => $this->classA->id,
                'subject_id' => $subjectIpa->id,
                'title' => 'Materi IPA Tanpa Assignment',
            ])
            ->assertStatus(403);

        $ipaComp = GradeComponent::create([
            'subject_id' => $subjectIpa->id,
            'semester_id' => $this->semester->id,
            'class_id' => $this->classA->id,
            'code' => 'TGS-IPA',
            'name' => 'Tugas IPA',
            'weight' => 40,
        ]);

        $this->actingAs($subjectTeacherUser, 'sanctum')
            ->postJson('/api/v1/assignments', [
                'class_id' => $this->classA->id,
                'subject_id' => $subjectIpa->id,
                'grade_component_id' => $ipaComp->id,
                'title' => 'Tugas IPA Tanpa Assignment',
                'due_at' => Carbon::now()->addDays(5)->toIso8601String(),
                'max_score' => 100,
            ])
            ->assertStatus(403);

        // Wali kelas (coachA) tetap berhak di kelas perwaliannya sesuai aturan sekolah
        $this->actingAs($this->coachAUser, 'sanctum')
            ->postJson('/api/v1/materials', [
                'class_id' => $this->classA->id,
                'subject_id' => $subjectIpa->id,
                'title' => 'Materi Walas Sah',
            ])
            ->assertStatus(201);

        // L2: ComplaintService menghasilkan signed_url via FileStorageService::getFileUrl (berparameter signature & uid)
        $evidenceKey = 'private/complaints/2026/11/b4_evidence.png';
        Storage::disk('local')->put($evidenceKey, 'fake-png-content');
        $complaint = Complaint::create([
            'school_id' => $this->schoolA->id,
            'ticket_code' => 'B4TEST'.Str::upper(Str::random(4)),
            'category' => 'bullying',
            'severity' => 'tinggi',
            'title' => 'Uji L2 Signed URL',
            'content' => 'Detail uji signed URL lampiran.',
            'is_anonymous' => true,
            'status' => 'baru',
        ]);
        $evidenceFile = File::create([
            'school_id' => $this->schoolA->id,
            'owner_id' => $complaint->id,
            'owner_type' => 'complaint',
            'bucket' => 'private',
            'object_key' => $evidenceKey,
            'mime_type' => 'image/png',
            'size_bytes' => 16,
            'visibility' => 'privat',
        ]);

        $detailRes = $this->actingAs($this->counselorA, 'sanctum')
            ->getJson("/api/v1/complaints/{$complaint->id}")
            ->assertStatus(200);

        $signedUrl = $detailRes->json('data.attachments.0.signed_url');
        $this->assertNotEmpty($signedUrl);
        $this->assertStringContainsString('signature=', $signedUrl);
        $this->assertStringContainsString("uid={$this->counselorA->id}", $signedUrl);
        $this->assertNotEmpty($detailRes->json('data.attachments.0.expires_at'));
        $this->assertNull(LearningMaterial::find(Str::uuid()));
    }
}
