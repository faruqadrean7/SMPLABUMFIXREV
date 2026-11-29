<?php

namespace Tests\Feature\Security;

use App\Models\AcademicYear;
use App\Models\ClassStudent;
use App\Models\Download;
use App\Models\Extracurricular;
use App\Models\ExtracurricularJournal;
use App\Models\ExtracurricularMember;
use App\Models\File;
use App\Models\GradeLevel;
use App\Models\Guardian;
use App\Models\Permission;
use App\Models\Role;
use App\Models\School;
use App\Models\SchoolClass;
use App\Models\Student;
use App\Models\StudentProgramProfile;
use App\Models\Teacher;
use App\Models\User;
use App\Services\DownloadService;
use App\Services\Std\ExtracurricularService;
use Carbon\Carbon;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Str;
use Symfony\Component\HttpKernel\Exception\HttpException;
use Tests\TestCase;

class Batch3SecurityHardeningTest extends TestCase
{
    use RefreshDatabase;

    protected School $schoolA;

    protected School $schoolB;

    protected Role $superAdminRole;

    protected Role $adminRole;

    protected Role $kesiswaanRole;

    protected Role $teacherRole;

    protected Role $studentRole;

    protected Role $guestRole;

    protected Permission $permDownloadManage;

    protected Permission $permProgramManage;

    protected User $superAdmin;

    protected User $kesiswaanA;

    protected User $kesiswaanB;

    protected User $cmsAdminA;

    protected User $cmsAdminB;

    protected User $coachAUser;

    protected Teacher $coachA;

    protected User $otherTeacherAUser;

    protected Teacher $otherTeacherA;

    protected User $coachBUser;

    protected Teacher $coachB;

    protected User $memberStudentAUser;

    protected Student $memberStudentA;

    protected User $nonMemberStudentAUser;

    protected Student $nonMemberStudentA;

    protected User $studentBUser;

    protected Student $studentB;

    protected User $scopelessUser;

    protected User $guestUser;

    protected Extracurricular $ekskulA;

    protected Extracurricular $ekskulB;

    protected ExtracurricularJournal $journalA;

    protected ExtracurricularJournal $journalB;

    protected AcademicYear $academicYearA;

    protected GradeLevel $gradeLevelA;

    protected function setUp(): void
    {
        parent::setUp();

        $this->schoolA = School::create(['name' => 'SMP Labschool A', 'code' => 'SMP-B3-A']);
        $this->schoolB = School::create(['name' => 'SMP Labschool B', 'code' => 'SMP-B3-B']);

        $this->superAdminRole = Role::firstOrCreate(['code' => 'super_admin'], ['name' => 'Super Admin', 'is_system' => true]);
        $this->adminRole = Role::firstOrCreate(['code' => 'admin'], ['name' => 'Admin', 'is_system' => true]);
        $this->kesiswaanRole = Role::firstOrCreate(['code' => 'kesiswaan'], ['name' => 'Kesiswaan', 'is_system' => true]);
        $this->teacherRole = Role::firstOrCreate(['code' => 'teacher'], ['name' => 'Guru', 'is_system' => true]);
        $this->studentRole = Role::firstOrCreate(['code' => 'student'], ['name' => 'Siswa', 'is_system' => true]);
        $this->guestRole = Role::firstOrCreate(['code' => 'guest'], ['name' => 'Tamu', 'is_system' => true]);

        $this->permDownloadManage = Permission::firstOrCreate(['code' => 'cms.download.manage'], ['description' => 'Manage CMS downloads']);
        $this->permProgramManage = Permission::firstOrCreate(['code' => 'program.manage'], ['description' => 'Manage special programs']);

        $cmsRole = Role::firstOrCreate(['code' => 'admin_cms_b3'], ['name' => 'Admin CMS B3', 'is_system' => false]);
        $cmsRole->permissions()->syncWithoutDetaching([$this->permDownloadManage->id]);

        $programMgrRole = Role::firstOrCreate(['code' => 'admin_prog_b3'], ['name' => 'Admin Prog B3', 'is_system' => false]);
        $programMgrRole->permissions()->syncWithoutDetaching([$this->permProgramManage->id]);

        $this->superAdmin = $this->makeUser('superadmin_b3', null, [$this->superAdminRole->id]);
        $this->kesiswaanA = $this->makeUser('kesiswaan_b3_a', $this->schoolA->id, [$this->kesiswaanRole->id]);
        $this->kesiswaanB = $this->makeUser('kesiswaan_b3_b', $this->schoolB->id, [$this->kesiswaanRole->id]);

        $this->cmsAdminA = $this->makeUser('cms_b3_a', $this->schoolA->id, [$this->adminRole->id, $cmsRole->id]);
        $this->cmsAdminB = $this->makeUser('cms_b3_b', $this->schoolB->id, [$this->adminRole->id, $cmsRole->id]);

        $this->coachAUser = $this->makeUser('coach_b3_a', $this->schoolA->id, [$this->teacherRole->id]);
        $this->coachA = Teacher::create([
            'school_id' => $this->schoolA->id,
            'user_id' => $this->coachAUser->id,
            'nip' => '19860101001',
            'full_name' => 'Pembina Ekskul A',
            'gender' => 'L',
        ]);

        $this->otherTeacherAUser = $this->makeUser('other_teacher_b3_a', $this->schoolA->id, [$this->teacherRole->id]);
        $this->otherTeacherA = Teacher::create([
            'school_id' => $this->schoolA->id,
            'user_id' => $this->otherTeacherAUser->id,
            'nip' => '19860101002',
            'full_name' => 'Guru Lain A',
            'gender' => 'P',
        ]);

        $this->coachBUser = $this->makeUser('coach_b3_b', $this->schoolB->id, [$this->teacherRole->id]);
        $this->coachB = Teacher::create([
            'school_id' => $this->schoolB->id,
            'user_id' => $this->coachBUser->id,
            'nip' => '19860101003',
            'full_name' => 'Pembina Ekskul B',
            'gender' => 'L',
        ]);

        $this->memberStudentAUser = $this->makeUser('student_member_b3_a', $this->schoolA->id, [$this->studentRole->id]);
        $this->memberStudentA = $this->makeStudent($this->memberStudentAUser, $this->schoolA->id, '20263001', '0030000001');

        $this->nonMemberStudentAUser = $this->makeUser('student_nonmember_b3_a', $this->schoolA->id, [$this->studentRole->id]);
        $this->nonMemberStudentA = $this->makeStudent($this->nonMemberStudentAUser, $this->schoolA->id, '20263002', '0030000002');

        $this->studentBUser = $this->makeUser('student_b3_b', $this->schoolB->id, [$this->studentRole->id]);
        $this->studentB = $this->makeStudent($this->studentBUser, $this->schoolB->id, '20263003', '0030000003');

        $this->scopelessUser = $this->makeUser('scopeless_b3', null, [$this->adminRole->id, $cmsRole->id, $programMgrRole->id]);

        $this->guestUser = $this->makeUser('guest_b3', $this->schoolA->id, [$this->guestRole->id]);

        $this->ekskulA = Extracurricular::create([
            'school_id' => $this->schoolA->id,
            'coach_id' => $this->coachA->id,
            'name' => 'Pramuka A',
            'category' => 'kepanduan',
            'quota' => 20,
            'is_active' => true,
        ]);

        $this->ekskulB = Extracurricular::create([
            'school_id' => $this->schoolB->id,
            'coach_id' => $this->coachB->id,
            'name' => 'Basket B',
            'category' => 'olahraga',
            'quota' => 20,
            'is_active' => true,
        ]);

        ExtracurricularMember::create([
            'extracurricular_id' => $this->ekskulA->id,
            'student_id' => $this->memberStudentA->id,
            'status' => 'aktif',
            'role' => 'anggota',
        ]);

        $this->journalA = ExtracurricularJournal::create([
            'extracurricular_id' => $this->ekskulA->id,
            'session_date' => Carbon::now()->toDateString(),
            'activity' => 'Latihan Tali Temali Sekolah A',
            'attendance' => [['student_id' => $this->memberStudentA->id, 'status' => 'hadir']],
            'notes' => 'Catatan internal pembina A',
        ]);

        $this->journalB = ExtracurricularJournal::create([
            'extracurricular_id' => $this->ekskulB->id,
            'session_date' => Carbon::now()->toDateString(),
            'activity' => 'Latihan Basket Sekolah B',
            'notes' => 'Catatan internal pembina B',
        ]);

        $this->academicYearA = AcademicYear::create([
            'school_id' => $this->schoolA->id,
            'name' => '2026/2027-B3',
            'start_date' => '2026-07-01',
            'end_date' => '2027-06-30',
            'is_active' => true,
        ]);

        $this->gradeLevelA = GradeLevel::create([
            'school_id' => $this->schoolA->id,
            'name' => 'VII-B3',
            'sort_order' => 1,
        ]);
    }

    private function makeUser(string $username, ?string $schoolId, array $roleIds): User
    {
        $user = User::create([
            'school_id' => $schoolId,
            'username' => $username,
            'email' => "{$username}@labschool.test",
            'password_hash' => Hash::make('Password123!'),
            'status' => 'active',
        ]);
        $user->roles()->attach($roleIds);

        return $user;
    }

    private function makeStudent(User $user, ?string $schoolId, string $nis, string $nisn, string $programType = 'reguler', string $status = 'aktif'): Student
    {
        return Student::create([
            'school_id' => $schoolId,
            'user_id' => $user->id,
            'nis' => $nis,
            'nisn' => $nisn,
            'nik_enc' => '320101'.str_pad($nis, 10, '0', STR_PAD_LEFT),
            'full_name' => 'Siswa '.$nis,
            'gender' => 'L',
            'birth_place' => 'Malang',
            'birth_date' => '2012-01-10',
            'status' => $status,
            'entry_date' => '2026-07-15',
            'program_type' => $programType,
        ]);
    }

    private function makeFile(?string $ownerId, ?string $schoolId, string $visibility = 'privat', string $ownerType = 'User'): File
    {
        return File::create([
            'school_id' => $schoolId,
            'owner_id' => $ownerId,
            'owner_type' => $ownerType,
            'bucket' => $visibility === 'publik' ? 'public-docs' : 'local',
            'object_key' => 'b3/'.Str::uuid().'.pdf',
            'mime_type' => 'application/pdf',
            'size_bytes' => 2048,
            'visibility' => $visibility,
            'checksum' => hash('sha256', (string) Str::uuid()),
        ]);
    }

    // =========================================================================
    // PHASE 3A: EXTRACURRICULAR JOURNAL & SCHOOL ISOLATION TESTS
    // =========================================================================

    public function test_batch3_3a_authorized_actors_and_active_members_can_read_extracurricular_journal(): void
    {
        // Active member student A
        $this->actingAs($this->memberStudentAUser, 'sanctum')
            ->getJson("/api/v1/extracurricular-journals/{$this->journalA->id}")
            ->assertOk()
            ->assertJsonPath('data.id', $this->journalA->id);

        $this->actingAs($this->memberStudentAUser, 'sanctum')
            ->getJson("/api/v1/extracurricular-journals?extracurricular_id={$this->ekskulA->id}")
            ->assertOk()
            ->assertJsonPath('meta.total', 1);

        // Assigned coach A
        $this->actingAs($this->coachAUser, 'sanctum')
            ->getJson("/api/v1/extracurricular-journals/{$this->journalA->id}")
            ->assertOk();

        // Kesiswaan same school A
        $this->actingAs($this->kesiswaanA, 'sanctum')
            ->getJson("/api/v1/extracurricular-journals/{$this->journalA->id}")
            ->assertOk();

        // super_admin retains cross-school access
        $this->actingAs($this->superAdmin, 'sanctum')
            ->getJson("/api/v1/extracurricular-journals/{$this->journalA->id}")
            ->assertOk();

        $this->actingAs($this->superAdmin, 'sanctum')
            ->getJson("/api/v1/extracurricular-journals/{$this->journalB->id}")
            ->assertOk();
    }

    public function test_batch3_3a_unauthorized_students_teachers_and_cross_school_actors_are_rejected(): void
    {
        // Non-member student same school -> 403
        $this->actingAs($this->nonMemberStudentAUser, 'sanctum')
            ->getJson("/api/v1/extracurricular-journals/{$this->journalA->id}")
            ->assertStatus(403);

        $this->actingAs($this->nonMemberStudentAUser, 'sanctum')
            ->getJson("/api/v1/extracurricular-journals?extracurricular_id={$this->ekskulA->id}")
            ->assertStatus(403);

        // Ex-member (status = keluar) -> 403
        $exUser = $this->makeUser('ex_member_b3', $this->schoolA->id, [$this->studentRole->id]);
        $exStudent = $this->makeStudent($exUser, $this->schoolA->id, '20263004', '0030000004');
        ExtracurricularMember::create([
            'extracurricular_id' => $this->ekskulA->id,
            'student_id' => $exStudent->id,
            'status' => 'keluar',
        ]);
        $this->actingAs($exUser, 'sanctum')
            ->getJson("/api/v1/extracurricular-journals/{$this->journalA->id}")
            ->assertStatus(403);

        // Unassigned teacher same school -> 403
        $this->actingAs($this->otherTeacherAUser, 'sanctum')
            ->getJson("/api/v1/extracurricular-journals/{$this->journalA->id}")
            ->assertStatus(403);

        // Cross-school student, coach, and kesiswaan -> 403
        $this->actingAs($this->studentBUser, 'sanctum')
            ->getJson("/api/v1/extracurricular-journals/{$this->journalA->id}")
            ->assertStatus(403);

        $this->actingAs($this->coachBUser, 'sanctum')
            ->getJson("/api/v1/extracurricular-journals/{$this->journalA->id}")
            ->assertStatus(403);

        $this->actingAs($this->kesiswaanB, 'sanctum')
            ->getJson("/api/v1/extracurricular-journals/{$this->journalA->id}")
            ->assertStatus(403);

        // Non-super_admin without school_id on tenanted ekskul -> 403
        $this->actingAs($this->scopelessUser, 'sanctum')
            ->getJson("/api/v1/extracurricular-journals/{$this->journalA->id}")
            ->assertStatus(403);
    }

    public function test_batch3_3a_inconsistent_parent_child_school_id_fails_closed(): void
    {
        // Case 1: Extracurricular in School A, Coach in School B
        $inconsistentEkskul = Extracurricular::create([
            'school_id' => $this->schoolA->id,
            'coach_id' => $this->coachB->id,
            'name' => 'Ekskul Inkonsisten',
            'quota' => 10,
            'is_active' => true,
        ]);
        $inconsistentJournal = ExtracurricularJournal::create([
            'extracurricular_id' => $inconsistentEkskul->id,
            'session_date' => Carbon::now()->toDateString(),
            'activity' => 'Aktivitas Inkonsisten',
        ]);

        // Even kesiswaanA (School A) or coachB must fail-closed because parent-child school_id conflicts
        $this->actingAs($this->kesiswaanA, 'sanctum')
            ->getJson("/api/v1/extracurricular-journals/{$inconsistentJournal->id}")
            ->assertStatus(403);

        $this->actingAs($this->coachBUser, 'sanctum')
            ->getJson("/api/v1/extracurricular-journals/{$inconsistentJournal->id}")
            ->assertStatus(403);

        // Case 2: Student record has School B while user/ekskul has School A
        $mixedUser = $this->makeUser('mixed_student_b3', $this->schoolA->id, [$this->studentRole->id]);
        $mixedStudent = $this->makeStudent($mixedUser, $this->schoolB->id, '20263005', '0030000005');
        ExtracurricularMember::create([
            'extracurricular_id' => $this->ekskulA->id,
            'student_id' => $mixedStudent->id,
            'status' => 'aktif',
        ]);

        $this->actingAs($mixedUser, 'sanctum')
            ->getJson("/api/v1/extracurricular-journals/{$this->journalA->id}")
            ->assertStatus(403);
    }

    // =========================================================================
    // PHASE 3B: FILE OWNERSHIP & ALTERNATIVE DOWNLOAD SECURITY TESTS
    // =========================================================================

    public function test_batch3_3b_file_owner_can_attach_to_activity_document_and_download_and_authorized_members_can_access(): void
    {
        $coachFile = $this->makeFile($this->coachAUser->id, $this->schoolA->id, 'privat');

        $docRes = $this->actingAs($this->coachAUser, 'sanctum')
            ->postJson('/api/v1/activity-documents', [
                'extracurricular_id' => $this->ekskulA->id,
                'file_id' => $coachFile->id,
                'doc_type' => 'proposal',
                'title' => 'Proposal Kemah A',
            ]);
        $docRes->assertStatus(201);
        $this->assertDatabaseHas('activity_documents', [
            'id' => $docRes->json('data.id'),
            'file_id' => $coachFile->id,
        ]);

        // Active member student A can obtain signed URL for private activity document
        $this->actingAs($this->memberStudentAUser, 'sanctum')
            ->getJson("/api/v1/files/{$coachFile->id}/url")
            ->assertOk();

        // Non-member student A and Student B cannot access private activity document URL
        $this->actingAs($this->nonMemberStudentAUser, 'sanctum')
            ->getJson("/api/v1/files/{$coachFile->id}/url")
            ->assertStatus(403);

        $this->actingAs($this->studentBUser, 'sanctum')
            ->getJson("/api/v1/files/{$coachFile->id}/url")
            ->assertStatus(403);

        // Owner CMS admin A can attach own public file to publik download & own private file to internal download
        $pubFile = $this->makeFile($this->cmsAdminA->id, $this->schoolA->id, 'publik');
        $this->actingAs($this->cmsAdminA, 'sanctum')
            ->postJson('/api/v1/downloads', [
                'title' => 'Panduan Publik A',
                'category' => 'Panduan',
                'visibility' => 'publik',
                'file_id' => $pubFile->id,
            ])
            ->assertStatus(201);

        $intFile = $this->makeFile($this->cmsAdminA->id, $this->schoolA->id, 'privat');
        $this->actingAs($this->cmsAdminA, 'sanctum')
            ->postJson('/api/v1/downloads', [
                'title' => 'Dokumen Internal A',
                'category' => 'Internal',
                'visibility' => 'internal',
                'file_id' => $intFile->id,
            ])
            ->assertStatus(201);

        // Internal civitas member A can access internal download file URL, while guest & School B cannot
        $this->actingAs($this->memberStudentAUser, 'sanctum')
            ->getJson("/api/v1/files/{$intFile->id}/url")
            ->assertOk();

        $this->actingAs($this->guestUser, 'sanctum')
            ->getJson("/api/v1/files/{$intFile->id}/url")
            ->assertStatus(403);

        $this->actingAs($this->studentBUser, 'sanctum')
            ->getJson("/api/v1/files/{$intFile->id}/url")
            ->assertStatus(403);
    }

    public function test_batch3_3b_foreign_owner_cross_school_unowned_and_sensitive_files_are_rejected(): void
    {
        $otherTeacherFileA = $this->makeFile($this->otherTeacherAUser->id, $this->schoolA->id, 'privat');
        $fileSchoolB = $this->makeFile($this->coachAUser->id, $this->schoolB->id, 'privat');
        $unownedFile = $this->makeFile(null, $this->schoolA->id, 'privat');
        $complaintFile = $this->makeFile($this->coachAUser->id, $this->schoolA->id, 'privat', 'complaint');

        // Coach A tries to attach another user's file -> 403
        $this->actingAs($this->coachAUser, 'sanctum')
            ->postJson('/api/v1/activity-documents', [
                'extracurricular_id' => $this->ekskulA->id,
                'file_id' => $otherTeacherFileA->id,
                'doc_type' => 'proposal',
                'title' => 'Curi File Guru Lain',
            ])
            ->assertStatus(403);

        // Coach A tries to attach file from School B -> 403
        $this->actingAs($this->coachAUser, 'sanctum')
            ->postJson('/api/v1/activity-documents', [
                'extracurricular_id' => $this->ekskulA->id,
                'file_id' => $fileSchoolB->id,
                'doc_type' => 'proposal',
                'title' => 'File Sekolah Lain',
            ])
            ->assertStatus(403);

        // Unowned file (owner_id = null) rejected for non-super_admin -> 403
        $this->actingAs($this->coachAUser, 'sanctum')
            ->postJson('/api/v1/activity-documents', [
                'extracurricular_id' => $this->ekskulA->id,
                'file_id' => $unownedFile->id,
                'doc_type' => 'laporan',
                'title' => 'File Tanpa Pemilik',
            ])
            ->assertStatus(403);

        // Sensitive complaint file rejected even if owner_id matches -> 403
        $this->actingAs($this->coachAUser, 'sanctum')
            ->postJson('/api/v1/activity-documents', [
                'extracurricular_id' => $this->ekskulA->id,
                'file_id' => $complaintFile->id,
                'doc_type' => 'laporan',
                'title' => 'Bukti Aduan Bocor',
            ])
            ->assertStatus(403);

        // CMS Admin A tries DownloadService with foreign file, school B file, unowned file, and complaint file -> 403
        foreach ([$otherTeacherFileA, $fileSchoolB, $unownedFile, $complaintFile] as $badFile) {
            $this->actingAs($this->cmsAdminA, 'sanctum')
                ->postJson('/api/v1/downloads', [
                    'title' => 'Download Ilegal',
                    'category' => 'Internal',
                    'visibility' => 'internal',
                    'file_id' => $badFile->id,
                ])
                ->assertStatus(403);
        }

        // CMS Admin A cannot spoof school_id to School B -> 403
        $ownPubFile = $this->makeFile($this->cmsAdminA->id, $this->schoolA->id, 'publik');
        $this->actingAs($this->cmsAdminA, 'sanctum')
            ->postJson('/api/v1/downloads', [
                'school_id' => $this->schoolB->id,
                'title' => 'Spoof School B',
                'category' => 'Akademik',
                'visibility' => 'publik',
                'file_id' => $ownPubFile->id,
            ])
            ->assertStatus(403);

        // Direct service invocation with deleted/missing file -> HttpException 404
        $deletedFile = $this->makeFile($this->coachAUser->id, $this->schoolA->id, 'privat');
        $deletedId = $deletedFile->id;
        $deletedFile->delete();

        $ekskulService = app(ExtracurricularService::class);
        $req = Request::create('/api/v1/activity-documents', 'POST');
        $req->setUserResolver(fn () => $this->coachAUser);

        try {
            $ekskulService->createDocument([
                'extracurricular_id' => $this->ekskulA->id,
                'file_id' => $deletedId,
                'doc_type' => 'proposal',
                'title' => 'File Dihapus',
            ], $req);
            $this->fail('Expected HttpException for deleted file in ExtracurricularService::createDocument');
        } catch (HttpException $e) {
            $this->assertEquals(404, $e->getStatusCode());
        }

        $downloadService = app(DownloadService::class);
        $dlReq = Request::create('/api/v1/downloads', 'POST');
        $dlReq->setUserResolver(fn () => $this->cmsAdminA);

        try {
            $downloadService->createDownload([
                'title' => 'File Dihapus',
                'category' => 'Umum',
                'visibility' => 'internal',
                'file_id' => $deletedId,
            ], $dlReq);
            $this->fail('Expected HttpException for deleted file in DownloadService::createDownload');
        } catch (HttpException $e) {
            $this->assertEquals(404, $e->getStatusCode());
        }
    }

    public function test_batch3_3b_private_files_cannot_be_exposed_through_public_downloads_and_super_admin_follows_policy(): void
    {
        $privateFile = $this->makeFile($this->cmsAdminA->id, $this->schoolA->id, 'privat');

        // Cannot create publik download pointing to private file -> 422
        $this->actingAs($this->cmsAdminA, 'sanctum')
            ->postJson('/api/v1/downloads', [
                'title' => 'Privat Dibocorkan Publik',
                'category' => 'Umum',
                'visibility' => 'publik',
                'file_id' => $privateFile->id,
            ])
            ->assertStatus(422);

        // Even super_admin cannot mark a private file as publik download -> 422
        $this->actingAs($this->superAdmin, 'sanctum')
            ->postJson('/api/v1/downloads', [
                'school_id' => $this->schoolA->id,
                'title' => 'Super Admin Private To Publik Blocked',
                'category' => 'Umum',
                'visibility' => 'publik',
                'file_id' => $privateFile->id,
            ])
            ->assertStatus(422);

        // Even if DB row directly binds a private file to a publik Download, public endpoints & FileStorage hide/deny it
        $misconfigured = Download::create([
            'school_id' => $this->schoolA->id,
            'title' => 'Legacy Misconfigured Publik Download',
            'category' => 'Umum',
            'visibility' => 'publik',
            'file_id' => $privateFile->id,
        ]);

        $this->getJson('/api/v1/public/downloads')
            ->assertOk()
            ->assertJsonPath('meta.total', 0);

        $this->getJson("/api/v1/public/downloads/{$misconfigured->id}")
            ->assertStatus(404);

        $this->actingAs($this->guestUser, 'sanctum')
            ->getJson("/api/v1/files/{$privateFile->id}/url")
            ->assertStatus(403);

        // super_admin can attach unowned public file or cross-school internal file per policy
        $unownedPublicFile = $this->makeFile(null, $this->schoolB->id, 'publik');
        $this->actingAs($this->superAdmin, 'sanctum')
            ->postJson('/api/v1/downloads', [
                'school_id' => $this->schoolB->id,
                'title' => 'Publik Resmi Super Admin',
                'category' => 'Akademik',
                'visibility' => 'publik',
                'file_id' => $unownedPublicFile->id,
            ])
            ->assertStatus(201);
    }

    // =========================================================================
    // PHASE 3C: PROGRAM KHUSUS DATA INTEGRITY TESTS
    // =========================================================================

    public function test_batch3_3c_program_report_enforces_student_effective_program_and_rejects_manipulation(): void
    {
        $teacherTahfidzUser = $this->makeUser('guru_tahfidz_b3', $this->schoolA->id, [$this->teacherRole->id]);
        $teacherTahfidz = Teacher::create([
            'school_id' => $this->schoolA->id,
            'user_id' => $teacherTahfidzUser->id,
            'nip' => '19870101001',
            'full_name' => 'Guru Tahfidz B3',
            'gender' => 'L',
        ]);

        $classTahfidz = SchoolClass::create([
            'school_id' => $this->schoolA->id,
            'academic_year_id' => $this->academicYearA->id,
            'grade_level_id' => $this->gradeLevelA->id,
            'name' => 'VII-Tahfidz-B3',
            'capacity' => 30,
            'program_type' => 'tahfidz',
            'homeroom_teacher_id' => $teacherTahfidz->id,
        ]);

        $classReguler = SchoolClass::create([
            'school_id' => $this->schoolA->id,
            'academic_year_id' => $this->academicYearA->id,
            'grade_level_id' => $this->gradeLevelA->id,
            'name' => 'VII-Reguler-B3',
            'capacity' => 30,
            'program_type' => 'reguler',
            'homeroom_teacher_id' => $teacherTahfidz->id,
        ]);

        $studentTahfidzUser = $this->makeUser('stu_tahfidz_b3', $this->schoolA->id, [$this->studentRole->id]);
        $studentTahfidz = $this->makeStudent($studentTahfidzUser, $this->schoolA->id, '20263010', '0030000010', 'tahfidz');
        ClassStudent::create([
            'class_id' => $classTahfidz->id,
            'student_id' => $studentTahfidz->id,
            'academic_year_id' => $this->academicYearA->id,
            'status' => 'active',
            'joined_at' => '2026-07-15',
        ]);

        $studentRegulerUser = $this->makeUser('stu_reguler_b3', $this->schoolA->id, [$this->studentRole->id]);
        $studentReguler = $this->makeStudent($studentRegulerUser, $this->schoolA->id, '20263011', '0030000011', 'reguler');
        ClassStudent::create([
            'class_id' => $classReguler->id,
            'student_id' => $studentReguler->id,
            'academic_year_id' => $this->academicYearA->id,
            'status' => 'active',
            'joined_at' => '2026-07-15',
        ]);

        // 1. Valid upsert matching student's effective program (tahfidz) -> 200
        $this->actingAs($teacherTahfidzUser, 'sanctum')
            ->putJson("/api/v1/program/students/{$studentTahfidz->id}/report", [
                'program_type' => 'tahfidz',
                'report_kind' => 'monthly',
                'period' => 'November 2026',
                'juz_achieved' => 2,
                'score' => 92,
            ])
            ->assertOk();

        // 2. Update existing report for same valid program -> 200 and keeps single entry updated
        $this->actingAs($teacherTahfidzUser, 'sanctum')
            ->putJson("/api/v1/program/students/{$studentTahfidz->id}/report", [
                'program_type' => 'tahfidz',
                'report_kind' => 'monthly',
                'period' => 'November 2026',
                'juz_achieved' => 3,
                'score' => 95,
            ])
            ->assertOk()
            ->assertJsonPath('data.program_type', 'tahfidz');

        // 3. Manipulate program_type to 'inklusi' for tahfidz student -> 422 and DB program_type stays 'tahfidz'
        $this->actingAs($teacherTahfidzUser, 'sanctum')
            ->putJson("/api/v1/program/students/{$studentTahfidz->id}/report", [
                'program_type' => 'inklusi',
                'report_kind' => 'special',
                'period' => 'Semester Ganjil 2026/2027',
                'summary' => 'Manipulasi jenis program',
            ])
            ->assertStatus(422);

        $this->assertDatabaseHas('student_program_profiles', [
            'student_id' => $studentTahfidz->id,
            'program_type' => 'tahfidz',
        ]);

        // 4. Student without special program (reguler) -> 422 even if request sends 'tahfidz'
        $this->actingAs($teacherTahfidzUser, 'sanctum')
            ->putJson("/api/v1/program/students/{$studentReguler->id}/report", [
                'program_type' => 'tahfidz',
                'report_kind' => 'monthly',
                'period' => 'November 2026',
            ])
            ->assertStatus(422);

        // 5. Inactive student (lulus) -> 422
        $graduatedUser = $this->makeUser('stu_grad_b3', $this->schoolA->id, [$this->studentRole->id]);
        $graduatedStudent = $this->makeStudent($graduatedUser, $this->schoolA->id, '20263012', '0030000012', 'tahfidz', 'lulus');
        ClassStudent::create([
            'class_id' => $classTahfidz->id,
            'student_id' => $graduatedStudent->id,
            'academic_year_id' => $this->academicYearA->id,
            'status' => 'active',
            'joined_at' => '2026-07-15',
        ]);
        $this->actingAs($teacherTahfidzUser, 'sanctum')
            ->putJson("/api/v1/program/students/{$graduatedStudent->id}/report", [
                'program_type' => 'tahfidz',
                'report_kind' => 'monthly',
                'period' => 'November 2026',
            ])
            ->assertStatus(422);

        // 6. Inconsistent student.program_type ('icp') vs active class ('tahfidz') -> 422
        $inconsistentProgUser = $this->makeUser('stu_inc_prog_b3', $this->schoolA->id, [$this->studentRole->id]);
        $inconsistentProgStudent = $this->makeStudent($inconsistentProgUser, $this->schoolA->id, '20263013', '0030000013', 'icp');
        ClassStudent::create([
            'class_id' => $classTahfidz->id,
            'student_id' => $inconsistentProgStudent->id,
            'academic_year_id' => $this->academicYearA->id,
            'status' => 'active',
            'joined_at' => '2026-07-15',
        ]);
        $this->actingAs($teacherTahfidzUser, 'sanctum')
            ->putJson("/api/v1/program/students/{$inconsistentProgStudent->id}/report", [
                'program_type' => 'tahfidz',
                'report_kind' => 'monthly',
                'period' => 'November 2026',
            ])
            ->assertStatus(422);

        // 7. Existing profile with mismatched program_type cannot be silently updated -> 422
        $legacyConflictUser = $this->makeUser('stu_legacy_b3', $this->schoolA->id, [$this->studentRole->id]);
        $legacyConflictStudent = $this->makeStudent($legacyConflictUser, $this->schoolA->id, '20263014', '0030000014', 'tahfidz');
        ClassStudent::create([
            'class_id' => $classTahfidz->id,
            'student_id' => $legacyConflictStudent->id,
            'academic_year_id' => $this->academicYearA->id,
            'status' => 'active',
            'joined_at' => '2026-07-15',
        ]);
        StudentProgramProfile::create([
            'student_id' => $legacyConflictStudent->id,
            'program_type' => 'inklusi',
            'meta_data' => ['special_reports' => []],
        ]);
        $this->actingAs($teacherTahfidzUser, 'sanctum')
            ->putJson("/api/v1/program/students/{$legacyConflictStudent->id}/report", [
                'program_type' => 'tahfidz',
                'report_kind' => 'monthly',
                'period' => 'November 2026',
            ])
            ->assertStatus(422);
    }

    public function test_batch3_3c_program_report_enforces_school_isolation_scopeless_guard_and_super_admin_policy(): void
    {
        $programMgrRole = Role::firstOrCreate(['code' => 'admin_prog_b3'], ['name' => 'Admin Prog B3', 'is_system' => false]);
        $programMgrRole->permissions()->syncWithoutDetaching([$this->permProgramManage->id]);

        $progManagerA = $this->makeUser('prog_mgr_a', $this->schoolA->id, [$this->adminRole->id, $programMgrRole->id]);
        $progManagerB = $this->makeUser('prog_mgr_b', $this->schoolB->id, [$this->adminRole->id, $programMgrRole->id]);

        $academicYearB = AcademicYear::create([
            'school_id' => $this->schoolB->id,
            'name' => '2026/2027-B3-B',
            'start_date' => '2026-07-01',
            'end_date' => '2027-06-30',
            'is_active' => true,
        ]);
        $gradeLevelB = GradeLevel::create([
            'school_id' => $this->schoolB->id,
            'name' => 'VII-B3-B',
            'sort_order' => 1,
        ]);
        $classInklusiB = SchoolClass::create([
            'school_id' => $this->schoolB->id,
            'academic_year_id' => $academicYearB->id,
            'grade_level_id' => $gradeLevelB->id,
            'name' => 'VII-Inklusi-B3-B',
            'capacity' => 20,
            'program_type' => 'inklusi',
        ]);
        $stuInklusiBUser = $this->makeUser('stu_inklusi_b3_b', $this->schoolB->id, [$this->studentRole->id]);
        $stuInklusiB = $this->makeStudent($stuInklusiBUser, $this->schoolB->id, '20263020', '0030000020', 'inklusi');
        ClassStudent::create([
            'class_id' => $classInklusiB->id,
            'student_id' => $stuInklusiB->id,
            'academic_year_id' => $academicYearB->id,
            'status' => 'active',
            'joined_at' => '2026-07-15',
        ]);

        // Cross-school program.manage (School A) -> 403 on School B student
        $this->actingAs($progManagerA, 'sanctum')
            ->putJson("/api/v1/program/students/{$stuInklusiB->id}/report", [
                'program_type' => 'inklusi',
                'report_kind' => 'special',
                'period' => 'Semester Ganjil 2026/2027',
                'summary' => 'Akses Lintas Sekolah',
            ])
            ->assertStatus(403);

        // Scopeless user with program.manage (school_id = null) -> 403 on tenanted School B student
        $this->actingAs($this->scopelessUser, 'sanctum')
            ->putJson("/api/v1/program/students/{$stuInklusiB->id}/report", [
                'program_type' => 'inklusi',
                'report_kind' => 'special',
                'period' => 'Semester Ganjil 2026/2027',
            ])
            ->assertStatus(403);

        // Same-school program.manage (School B) -> 200
        $this->actingAs($progManagerB, 'sanctum')
            ->putJson("/api/v1/program/students/{$stuInklusiB->id}/report", [
                'program_type' => 'inklusi',
                'report_kind' => 'special',
                'period' => 'Semester Ganjil 2026/2027',
                'summary' => 'Laporan Inklusi Sah',
            ])
            ->assertOk();

        // super_admin retains cross-school upsert (for matching effective program) & still rejects mismatched program_type
        $this->actingAs($this->superAdmin, 'sanctum')
            ->putJson("/api/v1/program/students/{$stuInklusiB->id}/report", [
                'program_type' => 'inklusi',
                'report_kind' => 'special',
                'period' => 'Semester Genap 2026/2027',
                'summary' => 'Super Admin Sah',
            ])
            ->assertOk();

        $this->actingAs($this->superAdmin, 'sanctum')
            ->putJson("/api/v1/program/students/{$stuInklusiB->id}/report", [
                'program_type' => 'tahfidz',
                'report_kind' => 'monthly',
                'period' => 'Mei 2027',
            ])
            ->assertStatus(422);
    }

    // =========================================================================
    // F-01 & F-02: EXTRACURRICULAR DETAIL & MEMBER LIST AUTHORIZATION TESTS
    // =========================================================================

    public function test_batch3_f01_extracurricular_detail_enforces_identity_guardian_and_relation_redaction(): void
    {
        // Tambahkan siswa anggota kedua agar kebocoran anggota/nilai/attendance antar-siswa dapat diuji
        $secondMemberUser = $this->makeUser('student_member2_b3_a', $this->schoolA->id, [$this->studentRole->id]);
        $secondMemberStudent = $this->makeStudent($secondMemberUser, $this->schoolA->id, '20263091', '0030000091');
        ExtracurricularMember::create([
            'extracurricular_id' => $this->ekskulA->id,
            'student_id' => $secondMemberStudent->id,
            'status' => 'aktif',
            'role' => 'ketua',
            'final_grade' => 'A',
        ]);

        // Set final_grade & attendance kedua siswa pada journalA
        ExtracurricularMember::where('extracurricular_id', $this->ekskulA->id)
            ->where('student_id', $this->memberStudentA->id)
            ->update(['final_grade' => 'B']);
        $this->journalA->update([
            'attendance' => [
                ['student_id' => $this->memberStudentA->id, 'status' => 'hadir'],
                ['student_id' => $secondMemberStudent->id, 'status' => 'alpa'],
            ],
            'notes' => 'Catatan pembina rahasia F01',
        ]);

        // Lampirkan dokumen privat ke ekskulA
        $privateDocFile = $this->makeFile($this->coachAUser->id, $this->schoolA->id, 'privat');
        $this->actingAs($this->coachAUser, 'sanctum')
            ->postJson('/api/v1/activity-documents', [
                'extracurricular_id' => $this->ekskulA->id,
                'file_id' => $privateDocFile->id,
                'doc_type' => 'proposal',
                'title' => 'Proposal Rahasia F01',
            ])
            ->assertStatus(201);

        // Siapkan wali dari siswa anggota, wali dari non-anggota (satu sekolah), dan wali sekolah B
        $guardianRole = Role::firstOrCreate(['code' => 'guardian'], ['name' => 'Wali Murid', 'is_system' => true]);
        $guardianMemberUser = $this->makeUser('guardian_member_b3_a', $this->schoolA->id, [$guardianRole->id]);
        $guardianMember = Guardian::create([
            'school_id' => $this->schoolA->id,
            'user_id' => $guardianMemberUser->id,
            'full_name' => 'Wali Anggota A',
            'phone' => '081200000001',
        ]);
        $guardianMember->students()->attach($this->memberStudentA->id, ['relationship' => 'ayah', 'is_primary' => true]);

        $guardianNonMemberUser = $this->makeUser('guardian_nonmember_b3_a', $this->schoolA->id, [$guardianRole->id]);
        $guardianNonMember = Guardian::create([
            'school_id' => $this->schoolA->id,
            'user_id' => $guardianNonMemberUser->id,
            'full_name' => 'Wali Non Anggota A',
            'phone' => '081200000002',
        ]);
        $guardianNonMember->students()->attach($this->nonMemberStudentA->id, ['relationship' => 'ibu', 'is_primary' => true]);

        // 1. Siswa anggota -> 200, hanya melihat membership & attendance miliknya sendiri, tanpa notes pembina maupun nilai siswa lain
        $memberRes = $this->actingAs($this->memberStudentAUser, 'sanctum')
            ->getJson("/api/v1/extracurriculars/{$this->ekskulA->id}")
            ->assertOk();
        $this->assertCount(1, $memberRes->json('data.members'));
        $this->assertSame($this->memberStudentA->id, $memberRes->json('data.members.0.student_id'));
        $this->assertSame('B', $memberRes->json('data.members.0.final_grade'));
        $this->assertNull($memberRes->json('data.journals.0.notes'));
        $this->assertCount(1, $memberRes->json('data.journals.0.attendance'));
        $this->assertSame($this->memberStudentA->id, $memberRes->json('data.journals.0.attendance.0.student_id'));
        $this->assertNull($memberRes->json('data.documents.0.file.url'));

        // 2. Siswa non-anggota satu sekolah -> 403
        $this->actingAs($this->nonMemberStudentAUser, 'sanctum')
            ->getJson("/api/v1/extracurriculars/{$this->ekskulA->id}")
            ->assertStatus(403);

        // 3. Siswa sekolah lain -> 403
        $this->actingAs($this->studentBUser, 'sanctum')
            ->getJson("/api/v1/extracurriculars/{$this->ekskulA->id}")
            ->assertStatus(403);

        // 4. Guru pembina -> 200 penuh (seluruh anggota, notes, attendance semua siswa, dan dokumen)
        $coachRes = $this->actingAs($this->coachAUser, 'sanctum')
            ->getJson("/api/v1/extracurriculars/{$this->ekskulA->id}")
            ->assertOk();
        $this->assertCount(2, $coachRes->json('data.members'));
        $this->assertSame('Catatan pembina rahasia F01', $coachRes->json('data.journals.0.notes'));
        $this->assertCount(2, $coachRes->json('data.journals.0.attendance'));

        // 5. Guru bukan pembina satu sekolah & pembina sekolah B -> 403
        $this->actingAs($this->otherTeacherAUser, 'sanctum')
            ->getJson("/api/v1/extracurriculars/{$this->ekskulA->id}")
            ->assertStatus(403);
        $this->actingAs($this->coachBUser, 'sanctum')
            ->getJson("/api/v1/extracurriculars/{$this->ekskulA->id}")
            ->assertStatus(403);

        // 6. Wali dari siswa anggota -> 200, hanya keanggotaan & attendance anaknya, tanpa notes maupun anak lain
        $guardianOkRes = $this->actingAs($guardianMemberUser, 'sanctum')
            ->getJson("/api/v1/extracurriculars/{$this->ekskulA->id}")
            ->assertOk();
        $this->assertCount(1, $guardianOkRes->json('data.members'));
        $this->assertSame($this->memberStudentA->id, $guardianOkRes->json('data.members.0.student_id'));
        $this->assertNull($guardianOkRes->json('data.journals.0.notes'));
        $this->assertCount(1, $guardianOkRes->json('data.journals.0.attendance'));
        $this->assertSame($this->memberStudentA->id, $guardianOkRes->json('data.journals.0.attendance.0.student_id'));

        // 7. Wali dari siswa bukan anggota satu sekolah -> 403
        $this->actingAs($guardianNonMemberUser, 'sanctum')
            ->getJson("/api/v1/extracurriculars/{$this->ekskulA->id}")
            ->assertStatus(403);

        // 8. Scopeless non-super_admin & super_admin
        $this->actingAs($this->scopelessUser, 'sanctum')
            ->getJson("/api/v1/extracurriculars/{$this->ekskulA->id}")
            ->assertStatus(403);

        $this->actingAs($this->superAdmin, 'sanctum')
            ->getJson("/api/v1/extracurriculars/{$this->ekskulA->id}")
            ->assertOk()
            ->assertJsonCount(2, 'data.members');
        $this->actingAs($this->superAdmin, 'sanctum')
            ->getJson("/api/v1/extracurriculars/{$this->ekskulB->id}")
            ->assertOk();

        // 9. Pastikan private file attachment tidak bisa dibuka oleh non-member/guru lain via FileStorage
        $this->actingAs($this->nonMemberStudentAUser, 'sanctum')
            ->getJson("/api/v1/files/{$privateDocFile->id}/url")
            ->assertStatus(403);
        $this->actingAs($this->otherTeacherAUser, 'sanctum')
            ->getJson("/api/v1/files/{$privateDocFile->id}/url")
            ->assertStatus(403);
        $this->actingAs($this->memberStudentAUser, 'sanctum')
            ->getJson("/api/v1/files/{$privateDocFile->id}/url")
            ->assertOk();
    }

    public function test_batch3_f02_extracurricular_member_list_enforces_scope_and_rejects_parameter_tampering(): void
    {
        $secondMemberUser = $this->makeUser('student_f02_2', $this->schoolA->id, [$this->studentRole->id]);
        $secondMemberStudent = $this->makeStudent($secondMemberUser, $this->schoolA->id, '20263092', '0030000092');
        ExtracurricularMember::create([
            'extracurricular_id' => $this->ekskulA->id,
            'student_id' => $secondMemberStudent->id,
            'status' => 'aktif',
            'role' => 'ketua',
            'final_grade' => 'A',
        ]);

        // Ekskul kedua di sekolah A yang dibina guru lain (bukan coachA, dan memberStudentA bukan anggotanya)
        $otherEkskulA = Extracurricular::create([
            'school_id' => $this->schoolA->id,
            'coach_id' => $this->otherTeacherA->id,
            'name' => 'Paduan Suara A',
            'quota' => 20,
            'is_active' => true,
        ]);
        ExtracurricularMember::create([
            'extracurricular_id' => $otherEkskulA->id,
            'student_id' => $this->memberStudentA->id,
            'status' => 'keluar',
            'final_grade' => 'B',
        ]);

        // 1. Siswa mengirim student_id miliknya sendiri -> 200 hanya miliknya
        $this->actingAs($this->memberStudentAUser, 'sanctum')
            ->getJson("/api/v1/extracurricular-members?student_id={$this->memberStudentA->id}")
            ->assertOk()
            ->assertJsonPath('data.0.student_id', $this->memberStudentA->id);

        // 2. Siswa mengirim student_id milik siswa lain -> 403
        $this->actingAs($this->memberStudentAUser, 'sanctum')
            ->getJson("/api/v1/extracurricular-members?student_id={$secondMemberStudent->id}")
            ->assertStatus(403);

        // 3. Siswa mengirim extracurricular_id yang diikutinya -> 200 tetapi tetap disaring hanya keanggotaan dirinya sendiri
        $resMemberOwnEkskul = $this->actingAs($this->memberStudentAUser, 'sanctum')
            ->getJson("/api/v1/extracurricular-members?extracurricular_id={$this->ekskulA->id}")
            ->assertOk()
            ->assertJsonPath('meta.total', 1);
        $this->assertSame($this->memberStudentA->id, $resMemberOwnEkskul->json('data.0.student_id'));

        // 4. Siswa mengirim extracurricular_id yang bukan anggota aktifnya (non-anggota / keluar) -> 403
        $this->actingAs($this->nonMemberStudentAUser, 'sanctum')
            ->getJson("/api/v1/extracurricular-members?extracurricular_id={$this->ekskulA->id}")
            ->assertStatus(403);
        $this->actingAs($this->memberStudentAUser, 'sanctum')
            ->getJson("/api/v1/extracurricular-members?extracurricular_id={$otherEkskulA->id}")
            ->assertStatus(403);

        // 5. Kombinasi kedua parameter yang saling bertentangan -> 403
        $this->actingAs($this->memberStudentAUser, 'sanctum')
            ->getJson("/api/v1/extracurricular-members?extracurricular_id={$this->ekskulA->id}&student_id={$secondMemberStudent->id}")
            ->assertStatus(403);
        $this->actingAs($this->memberStudentAUser, 'sanctum')
            ->getJson("/api/v1/extracurricular-members?extracurricular_id={$otherEkskulA->id}&student_id={$this->memberStudentA->id}")
            ->assertStatus(403);

        // 6. Cross-school ID -> 403
        $this->actingAs($this->studentBUser, 'sanctum')
            ->getJson("/api/v1/extracurricular-members?extracurricular_id={$this->ekskulA->id}")
            ->assertStatus(403);
        $this->actingAs($this->kesiswaanB, 'sanctum')
            ->getJson("/api/v1/extracurricular-members?extracurricular_id={$this->ekskulA->id}")
            ->assertStatus(403);
        $this->actingAs($this->kesiswaanA, 'sanctum')
            ->getJson("/api/v1/extracurricular-members?student_id={$this->studentB->id}")
            ->assertStatus(403);

        // 7. Guru pembina vs Guru bukan pembina
        $this->actingAs($this->coachAUser, 'sanctum')
            ->getJson("/api/v1/extracurricular-members?extracurricular_id={$this->ekskulA->id}")
            ->assertOk()
            ->assertJsonPath('meta.total', 2);

        // Guru pembina A querying student_id hanya melihat keanggotaan di ekskul binaannya (ekskulA), bukan otherEkskulA
        $this->actingAs($this->coachAUser, 'sanctum')
            ->getJson("/api/v1/extracurricular-members?student_id={$this->memberStudentA->id}")
            ->assertOk()
            ->assertJsonPath('meta.total', 1)
            ->assertJsonPath('data.0.extracurricular_id', $this->ekskulA->id);

        // Guru bukan pembina -> 403 untuk kedua bentuk query
        $this->actingAs($this->otherTeacherAUser, 'sanctum')
            ->getJson("/api/v1/extracurricular-members?extracurricular_id={$this->ekskulA->id}")
            ->assertStatus(403);
        $this->actingAs($this->coachBUser, 'sanctum')
            ->getJson("/api/v1/extracurricular-members?student_id={$this->memberStudentA->id}")
            ->assertStatus(403);

        // 8. Wali murid di level service: hanya bisa melihat keanggotaan anak asuh aktifnya, ditolak untuk siswa lain
        $guardianRole = Role::firstOrCreate(['code' => 'guardian'], ['name' => 'Wali Murid', 'is_system' => true]);
        $guardianUser = $this->makeUser('guardian_f02_a', $this->schoolA->id, [$guardianRole->id]);
        $guardian = Guardian::create([
            'school_id' => $this->schoolA->id,
            'user_id' => $guardianUser->id,
            'full_name' => 'Wali Uji F02',
            'phone' => '081200000003',
        ]);
        $guardian->students()->attach($this->memberStudentA->id, ['relationship' => 'ayah', 'is_primary' => true]);

        $service = app(ExtracurricularService::class);
        $guardianOwn = $service->listMembers($this->ekskulA->id, [], $guardianUser);
        $this->assertSame(1, $guardianOwn->total());
        $this->assertSame($this->memberStudentA->id, $guardianOwn->items()[0]->student_id);

        try {
            $service->listMembers(null, ['student_id' => $secondMemberStudent->id], $guardianUser);
            $this->fail('Expected HttpException when guardian queries non-child student_id');
        } catch (HttpException $e) {
            $this->assertSame(403, $e->getStatusCode());
        }

        // 9. Super admin tetap memiliki akses penuh lintas sekolah
        $this->actingAs($this->superAdmin, 'sanctum')
            ->getJson("/api/v1/extracurricular-members?extracurricular_id={$this->ekskulA->id}")
            ->assertOk()
            ->assertJsonPath('meta.total', 2);
    }
}
