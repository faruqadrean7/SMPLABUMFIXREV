<?php

namespace Tests\Feature\Portal;

use App\Models\AcademicYear;
use App\Models\Assignment;
use App\Models\AssignmentSubmission;
use App\Models\ClassStudent;
use App\Models\Grade;
use App\Models\GradeComponent;
use App\Models\GradeLevel;
use App\Models\GradePeriod;
use App\Models\Guardian;
use App\Models\Journal;
use App\Models\LmsDiscussion;
use App\Models\PortalDirectMessage;
use App\Models\PortalDirectThread;
use App\Models\ProgressReport;
use App\Models\ReportCard;
use App\Models\Role;
use App\Models\Room;
use App\Models\Schedule;
use App\Models\School;
use App\Models\SchoolClass;
use App\Models\Semester;
use App\Models\Student;
use App\Models\Subject;
use App\Models\Teacher;
use App\Models\TeachingAssignment;
use App\Models\TimeSlot;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Str;
use Tests\TestCase;

class PortalThreeRolesHardeningTest extends TestCase
{
    use RefreshDatabase;

    public function test_teacher_self_attendance_guards_and_leave_date_validation(): void
    {
        $school = School::create(['name' => 'SMP LAB Malang', 'npsn' => '20533001']);
        $role = Role::ensureSystemRole('teacher', 'Guru');
        $this->grantPermissionsToRoles([$role], [
            'academic.journal.read', 'academic.journal.write',
            'academic.attendance.read', 'academic.attendance.write',
            'academic.leave.read', 'academic.leave.create', 'academic.leave.decide',
        ]);
        $user = User::create([
            'school_id' => $school->id,
            'username' => 'guru_portal_guard',
            'email' => 'guru_portal_guard@smplab.sch.id',
            'password_hash' => Hash::make('Password123!'),
            'status' => 'active',
        ]);
        $user->roles()->attach($role->id);
        Teacher::create([
            'school_id' => $school->id,
            'user_id' => $user->id,
            'nip' => '198801012015011001',
            'full_name' => 'Guru Uji Portal',
            'gender' => 'L',
            'status' => 'active',
        ]);

        // Belum check-in: persentase hadir harus 0.0 (bukan hardcode 95.0)
        $this->actingAs($user, 'sanctum')
            ->getJson('/api/v1/me/teacher/self-attendance')
            ->assertOk()
            ->assertJsonPath('data.status', 'not_checked_in')
            ->assertJsonPath('data.attendancePercentage', 0);

        // Check-out sebelum check-in ditolak 422
        $this->actingAs($user, 'sanctum')
            ->postJson('/api/v1/me/teacher/self-attendance', ['action' => 'check_out'])
            ->assertStatus(422)
            ->assertJsonPath('error.code', 'CHECK_IN_REQUIRED');

        // Check-in sah -> 200
        $firstCheckIn = $this->actingAs($user, 'sanctum')
            ->postJson('/api/v1/me/teacher/self-attendance', ['action' => 'check_in'])
            ->assertOk()
            ->json('data.timestamp');

        // Check-in ganda di hari yang sama tetap idempoten (tidak menimpa jam masuk awal)
        $this->actingAs($user, 'sanctum')
            ->postJson('/api/v1/me/teacher/self-attendance', ['action' => 'check_in'])
            ->assertOk()
            ->assertJsonPath('data.timestamp', $firstCheckIn);

        // Check-out sah setelah check-in -> 200
        $this->actingAs($user, 'sanctum')
            ->postJson('/api/v1/me/teacher/self-attendance', ['action' => 'check_out'])
            ->assertOk();

        // Pengajuan cuti/izin dengan end_date < start_date ditolak 422
        $this->actingAs($user, 'sanctum')
            ->postJson('/api/v1/me/teacher/leave-requests', [
                'leave_type' => 'izin',
                'start_date' => '2026-12-15',
                'end_date' => '2026-12-10',
                'reason' => 'Tanggal terbalik',
            ])
            ->assertStatus(422);
    }

    public function test_teacher_dashboard_schedules_journals_and_active_students_accuracy(): void
    {
        $school = School::create(['name' => 'SMP LAB Malang', 'npsn' => '20533002']);
        $ay = AcademicYear::create([
            'name' => '2026/2027',
            'start_date' => '2026-07-01',
            'end_date' => '2027-06-30',
            'is_active' => true,
        ]);
        $sem = Semester::create([
            'academic_year_id' => $ay->id,
            'name' => 'Ganjil',
            'semester' => 'ganjil',
            'start_date' => '2026-07-01',
            'end_date' => '2026-12-31',
            'is_active' => true,
        ]);
        $gl = GradeLevel::create(['school_id' => $school->id, 'name' => 'Kelas VII', 'sort_order' => 7]);
        $roleTeacher = Role::ensureSystemRole('teacher', 'Guru');
        $this->grantPermissionsToRoles([$roleTeacher], [
            'academic.journal.read', 'academic.journal.write',
            'academic.attendance.read', 'academic.attendance.write',
            'academic.leave.read', 'academic.leave.create', 'academic.leave.decide',
        ]);
        $teacherUser = User::create([
            'school_id' => $school->id,
            'username' => 'guru_jurnal_real',
            'email' => 'guru_jurnal_real@smplab.sch.id',
            'password_hash' => Hash::make('Password123!'),
            'status' => 'active',
        ]);
        $teacherUser->roles()->attach($roleTeacher->id);
        $teacher = Teacher::create([
            'school_id' => $school->id,
            'user_id' => $teacherUser->id,
            'nip' => '198801012015011002',
            'full_name' => 'Guru Jurnal Real',
            'gender' => 'L',
            'status' => 'active',
        ]);

        $class = SchoolClass::create([
            'school_id' => $school->id,
            'academic_year_id' => $ay->id,
            'grade_level_id' => $gl->id,
            'name' => 'VII-B',
            'capacity' => 30,
        ]);
        $subject = Subject::create([
            'school_id' => $school->id,
            'code' => 'MAT',
            'name' => 'Matematika',
            'subject_group' => 'wajib',
            'kktp' => 75,
        ]);
        TeachingAssignment::create([
            'semester_id' => $sem->id,
            'teacher_id' => $teacher->id,
            'class_id' => $class->id,
            'subject_id' => $subject->id,
        ]);
        $room = Room::create(['school_id' => $school->id, 'name' => 'R. VII-B', 'code' => 'R7B', 'room_type' => 'kelas', 'capacity' => 32]);
        $slot = TimeSlot::create(['name' => 'Jam 3-4', 'start_time' => '08:30:00', 'end_time' => '09:50:00', 'sort_order' => 2]);

        $schedule = Schedule::create([
            'semester_id' => $sem->id,
            'class_id' => $class->id,
            'subject_id' => $subject->id,
            'teacher_id' => $teacher->id,
            'room_id' => $room->id,
            'time_slot_id' => $slot->id,
            'day_of_week' => now()->dayOfWeekIso,
        ]);

        $activeStudent = Student::create([
            'school_id' => $school->id,
            'nis' => '20260701',
            'nisn' => '0091112201',
            'nik_enc' => '3573010101000001',
            'full_name' => 'Siswa Aktif B',
            'gender' => 'L',
            'birth_place' => 'Malang',
            'birth_date' => '2013-01-01',
            'entry_date' => '2026-07-01',
            'status' => 'active',
        ]);
        $leftStudent = Student::create([
            'school_id' => $school->id,
            'nis' => '20260702',
            'nisn' => '0091112202',
            'nik_enc' => '3573010101000002',
            'full_name' => 'Siswa Keluar B',
            'gender' => 'P',
            'birth_place' => 'Malang',
            'birth_date' => '2013-01-02',
            'entry_date' => '2026-07-01',
            'status' => 'active',
        ]);
        ClassStudent::create(['class_id' => $class->id, 'student_id' => $activeStudent->id, 'joined_at' => '2026-07-01']);
        ClassStudent::create(['class_id' => $class->id, 'student_id' => $leftStudent->id, 'joined_at' => '2026-07-01', 'left_at' => '2026-09-01']);

        // Hanya 1 siswa aktif (siswa keluar tidak terhitung)
        $this->actingAs($teacherUser, 'sanctum')
            ->getJson('/api/v1/me/teacher/classes')
            ->assertOk()
            ->assertJsonPath('data.0.studentCount', 1);

        // Sebelum jurnal hari ini dibuat: pendingJournalsCount = 1, isAttendanceRecorded = false
        $this->actingAs($teacherUser, 'sanctum')
            ->getJson('/api/v1/me/teacher/dashboard')
            ->assertOk()
            ->assertJsonPath('data.pendingJournalsCount', 1);

        $this->actingAs($teacherUser, 'sanctum')
            ->getJson('/api/v1/me/teacher/schedules')
            ->assertOk()
            ->assertJsonPath('data.0.isAttendanceRecorded', false);

        // Setelah jurnal hari ini diisi: pendingJournalsCount = 0, isAttendanceRecorded = true, timeSlot nyata
        Journal::create([
            'schedule_id' => $schedule->id,
            'teacher_id' => $teacher->id,
            'session_date' => now()->toDateString(),
            'topic' => 'Persamaan Linear',
            'method' => 'Ceramah & Latihan',
        ]);

        $this->actingAs($teacherUser, 'sanctum')
            ->getJson('/api/v1/me/teacher/dashboard')
            ->assertOk()
            ->assertJsonPath('data.pendingJournalsCount', 0);

        $this->actingAs($teacherUser, 'sanctum')
            ->getJson('/api/v1/me/teacher/schedules')
            ->assertOk()
            ->assertJsonPath('data.0.isAttendanceRecorded', true);

        $this->actingAs($teacherUser, 'sanctum')
            ->getJson('/api/v1/me/teacher/journals')
            ->assertOk()
            ->assertJsonPath('data.0.timeSlot', '08:30 - 09:50');
    }

    public function test_student_portal_filters_out_old_classes_and_inactive_semester_grades(): void
    {
        $school = School::create(['name' => 'SMP LAB Malang', 'npsn' => '20533003']);
        $ayOld = AcademicYear::create(['name' => '2025/2026', 'start_date' => '2025-07-01', 'end_date' => '2026-06-30', 'is_active' => false]);
        $ayNew = AcademicYear::create(['name' => '2026/2027', 'start_date' => '2026-07-01', 'end_date' => '2027-06-30', 'is_active' => true]);
        $semOld = Semester::create(['academic_year_id' => $ayOld->id, 'name' => 'Genap 2025/2026', 'semester' => 'genap', 'start_date' => '2026-01-01', 'end_date' => '2026-06-30', 'is_active' => false]);
        $semNew = Semester::create(['academic_year_id' => $ayNew->id, 'name' => 'Ganjil 2026/2027', 'semester' => 'ganjil', 'start_date' => '2026-07-01', 'end_date' => '2026-12-31', 'is_active' => true]);
        $gl = GradeLevel::create(['school_id' => $school->id, 'name' => 'Kelas VIII', 'sort_order' => 8]);

        $roleStudent = Role::ensureSystemRole('student', 'Siswa');
        $studentUser = User::create([
            'school_id' => $school->id,
            'username' => 'siswa_scope_test',
            'email' => 'siswa_scope_test@smplab.sch.id',
            'password_hash' => Hash::make('Password123!'),
            'status' => 'active',
        ]);
        $studentUser->roles()->attach($roleStudent->id);
        $student = Student::create([
            'school_id' => $school->id,
            'user_id' => $studentUser->id,
            'nis' => '20260801',
            'nisn' => '0092223301',
            'nik_enc' => '3573010101000011',
            'full_name' => 'Siswa Naik Kelas',
            'gender' => 'P',
            'birth_place' => 'Malang',
            'birth_date' => '2012-04-04',
            'entry_date' => '2025-07-01',
            'status' => 'active',
        ]);

        $oldClass = SchoolClass::create(['school_id' => $school->id, 'academic_year_id' => $ayOld->id, 'grade_level_id' => $gl->id, 'name' => 'VII-Lama', 'capacity' => 30]);
        $newClass = SchoolClass::create(['school_id' => $school->id, 'academic_year_id' => $ayNew->id, 'grade_level_id' => $gl->id, 'name' => 'VIII-Baru', 'capacity' => 30]);
        ClassStudent::create(['class_id' => $oldClass->id, 'student_id' => $student->id, 'joined_at' => '2025-07-01', 'left_at' => '2026-06-30']);
        ClassStudent::create(['class_id' => $newClass->id, 'student_id' => $student->id, 'joined_at' => '2026-07-01']);

        $teacher = Teacher::create(['school_id' => $school->id, 'nip' => '198701012015011009', 'full_name' => 'Guru IPA', 'gender' => 'L', 'status' => 'active']);
        $subject = Subject::create(['school_id' => $school->id, 'code' => 'IPA', 'name' => 'Ilmu Pengetahuan Alam', 'subject_group' => 'wajib', 'kktp' => 75]);

        Assignment::create([
            'teacher_id' => $teacher->id,
            'class_id' => $oldClass->id,
            'subject_id' => $subject->id,
            'title' => 'Tugas Kelas Lama',
            'due_at' => now()->addDays(3),
        ]);
        Assignment::create([
            'teacher_id' => $teacher->id,
            'class_id' => $newClass->id,
            'subject_id' => $subject->id,
            'title' => 'Tugas Kelas Baru',
            'due_at' => now()->addDays(3),
        ]);

        // Tugas kelas lama tidak boleh bocor ke portal siswa
        $this->actingAs($studentUser, 'sanctum')
            ->getJson('/api/v1/me/tasks')
            ->assertOk()
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.title', 'Tugas Kelas Baru');

        // Nilai semester lama tidak ikut tercampur ke nilai semester aktif
        $compOld = GradeComponent::create(['subject_id' => $subject->id, 'semester_id' => $semOld->id, 'code' => 'UAS', 'name' => 'UAS Lama', 'weight' => 100]);
        $compNew = GradeComponent::create(['subject_id' => $subject->id, 'semester_id' => $semNew->id, 'code' => 'TGS', 'name' => 'Tugas Baru', 'weight' => 100]);
        $periodOld = GradePeriod::create(['semester_id' => $semOld->id, 'month' => 5, 'status' => 'locked']);
        $periodNew = GradePeriod::create(['semester_id' => $semNew->id, 'month' => 10, 'status' => 'open']);

        Grade::create(['student_id' => $student->id, 'component_id' => $compOld->id, 'period_id' => $periodOld->id, 'value' => 50]);
        Grade::create(['student_id' => $student->id, 'component_id' => $compNew->id, 'period_id' => $periodNew->id, 'value' => 92]);

        $this->actingAs($studentUser, 'sanctum')
            ->getJson('/api/v1/me/grades')
            ->assertOk()
            ->assertJsonPath('data.0.finalScore', 92);
    }

    public function test_guardian_portal_blocks_draft_report_cards_and_draft_progress_reports(): void
    {
        $school = School::create(['name' => 'SMP LAB Malang', 'npsn' => '20533004']);
        $ay = AcademicYear::create(['name' => '2026/2027', 'start_date' => '2026-07-01', 'end_date' => '2027-06-30', 'is_active' => true]);
        $sem = Semester::create(['academic_year_id' => $ay->id, 'name' => 'Ganjil', 'semester' => 'ganjil', 'start_date' => '2026-07-01', 'end_date' => '2026-12-31', 'is_active' => true]);
        $period = GradePeriod::create(['semester_id' => $sem->id, 'month' => 11, 'status' => 'open']);

        $roleGuardian = Role::ensureSystemRole('guardian', 'Wali Murid');
        $guardianUser = User::create([
            'school_id' => $school->id,
            'username' => 'ortu_draft_guard',
            'email' => 'ortu_draft_guard@smplab.sch.id',
            'password_hash' => Hash::make('Password123!'),
            'status' => 'active',
        ]);
        $guardianUser->roles()->attach($roleGuardian->id);
        $guardian = Guardian::create(['school_id' => $school->id, 'user_id' => $guardianUser->id, 'full_name' => 'Ibu Draft Guard', 'phone' => '081200010001']);

        $student = Student::create([
            'school_id' => $school->id,
            'nis' => '20260901',
            'nisn' => '0093334401',
            'nik_enc' => '3573010101000021',
            'full_name' => 'Anak Draft Guard',
            'gender' => 'P',
            'birth_place' => 'Malang',
            'birth_date' => '2012-06-06',
            'entry_date' => '2026-07-01',
            'status' => 'active',
        ]);
        $guardian->students()->attach($student->id, ['relationship' => 'mother', 'is_primary' => true]);

        $draftReportCard = ReportCard::create([
            'student_id' => $student->id,
            'semester_id' => $sem->id,
            'status' => 'draft',
            'verify_token' => Str::random(32),
            'data_snapshot' => [
                'subjects' => [
                    ['subject_id' => (string) Str::uuid(), 'subject_name' => 'Matematika', 'final_score' => 88, 'level' => 'tuntas'],
                ],
                'homeroom_note' => 'Catatan draft internal',
            ],
        ]);
        $draftProgress = ProgressReport::create([
            'student_id' => $student->id,
            'period_id' => $period->id,
            'status' => 'draft',
            'verify_token' => Str::random(32),
            'data_snapshot' => ['title' => 'Laporan Draft November'],
        ]);

        // Status draft tidak boleh terbaca oleh wali murid
        $this->actingAs($guardianUser, 'sanctum')
            ->getJson("/api/v1/me/children/{$student->id}/report-cards")
            ->assertOk()
            ->assertJsonCount(0, 'data.grades');

        $this->actingAs($guardianUser, 'sanctum')
            ->getJson("/api/v1/me/children/{$student->id}/progress-reports")
            ->assertOk()
            ->assertJsonCount(0, 'data');

        // Setelah status menjadi terbit/disetujui, laporan dapat dibaca wali murid
        $draftReportCard->update(['status' => 'terbit']);
        $draftProgress->update(['status' => 'disetujui']);

        $this->actingAs($guardianUser, 'sanctum')
            ->getJson("/api/v1/me/children/{$student->id}/report-cards")
            ->assertOk()
            ->assertJsonCount(1, 'data.grades')
            ->assertJsonPath('data.grades.0.finalScore', 88);

        $this->actingAs($guardianUser, 'sanctum')
            ->getJson("/api/v1/me/children/{$student->id}/progress-reports")
            ->assertOk()
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.title', 'Laporan Draft November');
    }

    public function test_audit_fixes_block_cross_class_discussion_counselor_dm_leak_and_draft_grading(): void
    {
        $school = School::create(['name' => 'SMP LAB Audit', 'npsn' => '20533009']);
        $ay = AcademicYear::create(['name' => '2026/2027', 'start_date' => '2026-07-01', 'end_date' => '2027-06-30', 'is_active' => true]);
        $sem = Semester::create(['academic_year_id' => $ay->id, 'name' => 'Ganjil', 'semester' => 'ganjil', 'start_date' => '2026-07-01', 'end_date' => '2026-12-31', 'is_active' => true]);
        $gl = GradeLevel::create(['school_id' => $school->id, 'name' => 'Kelas VII', 'sort_order' => 7]);
        $subject = Subject::create(['school_id' => $school->id, 'code' => 'MAT', 'name' => 'Matematika', 'subject_group' => 'wajib', 'kktp' => 75]);
        $comp = GradeComponent::create(['subject_id' => $subject->id, 'semester_id' => $sem->id, 'code' => 'TGS', 'name' => 'Tugas', 'weight' => 100]);

        $roleTeacher = Role::ensureSystemRole('teacher', 'Guru');
        $roleCounselor = Role::ensureSystemRole('counselor', 'Guru BK');
        $roleStudent = Role::ensureSystemRole('student', 'Siswa');

        $teacherUser = User::create(['school_id' => $school->id, 'username' => 'guru_audit', 'email' => 'guru.audit@test.local', 'password_hash' => Hash::make('Secret123!'), 'status' => 'active']);
        $teacherUser->roles()->attach($roleTeacher->id);
        $teacher = Teacher::create(['school_id' => $school->id, 'user_id' => $teacherUser->id, 'nip' => '198801012019011001', 'full_name' => 'Guru Audit', 'gender' => 'L', 'status' => 'active']);

        $counselorUser = User::create(['school_id' => $school->id, 'username' => 'bk_audit', 'email' => 'bk.audit@test.local', 'password_hash' => Hash::make('Secret123!'), 'status' => 'active']);
        $counselorUser->roles()->attach($roleCounselor->id);

        $classA = SchoolClass::create(['school_id' => $school->id, 'academic_year_id' => $ay->id, 'grade_level_id' => $gl->id, 'name' => 'VII-A', 'capacity' => 30]);
        $classB = SchoolClass::create(['school_id' => $school->id, 'academic_year_id' => $ay->id, 'grade_level_id' => $gl->id, 'name' => 'VII-B', 'capacity' => 30]);
        TeachingAssignment::create(['teacher_id' => $teacher->id, 'class_id' => $classA->id, 'subject_id' => $subject->id, 'semester_id' => $sem->id]);

        $stuAUser = User::create(['school_id' => $school->id, 'username' => 'siswa_a_audit', 'email' => 'sa@test.local', 'password_hash' => Hash::make('Secret123!'), 'status' => 'active']);
        $stuAUser->roles()->attach($roleStudent->id);
        $stuA = Student::create(['school_id' => $school->id, 'user_id' => $stuAUser->id, 'nis' => '20260701', 'nisn' => '0097770001', 'nik_enc' => '3573010101070001', 'full_name' => 'Siswa A', 'gender' => 'L', 'birth_place' => 'Malang', 'birth_date' => '2013-01-01', 'entry_date' => '2026-07-01', 'status' => 'active']);
        ClassStudent::create(['class_id' => $classA->id, 'student_id' => $stuA->id, 'joined_at' => '2026-07-01']);

        $stuBUser = User::create(['school_id' => $school->id, 'username' => 'siswa_b_audit', 'email' => 'sb@test.local', 'password_hash' => Hash::make('Secret123!'), 'status' => 'active']);
        $stuBUser->roles()->attach($roleStudent->id);
        $stuB = Student::create(['school_id' => $school->id, 'user_id' => $stuBUser->id, 'nis' => '20260702', 'nisn' => '0097770002', 'nik_enc' => '3573010101070002', 'full_name' => 'Siswa B', 'gender' => 'P', 'birth_place' => 'Malang', 'birth_date' => '2013-01-02', 'entry_date' => '2026-07-01', 'status' => 'active']);
        ClassStudent::create(['class_id' => $classB->id, 'student_id' => $stuB->id, 'joined_at' => '2026-07-01']);

        // 1. Class B student blocked from replying/reporting Class A discussion thread
        $discussionA = LmsDiscussion::create([
            'school_id' => $school->id,
            'class_id' => $classA->id,
            'subject_id' => $subject->id,
            'topic' => 'Diskusi Khusus Kelas VII-A',
            'audience_role' => 'siswa',
            'message_body' => 'Materi kelas VII-A',
            'status' => 'aktif',
            'created_by' => $teacherUser->id,
        ]);

        $this->actingAs($stuBUser, 'sanctum')
            ->postJson("/api/v1/me/discussions/{$discussionA->id}/replies", ['body' => 'Menyusup kelas A'])
            ->assertForbidden();
        $this->actingAs($stuBUser, 'sanctum')
            ->postJson("/api/v1/me/discussions/{$discussionA->id}/report", ['reason' => 'Spam lintas kelas'])
            ->assertForbidden();

        // 2. Non-teacher student blocked from /me/teacher/messages, and counselor only sees own threads
        $this->actingAs($stuAUser, 'sanctum')
            ->getJson('/api/v1/me/teacher/messages')
            ->assertForbidden();

        $teacherThread = PortalDirectThread::create([
            'school_id' => $school->id,
            'student_id' => $stuA->id,
            'staff_user_id' => $teacherUser->id,
            'subject' => 'Pesan Privat Guru Matematika',
            'unread_by_staff' => true,
            'unread_by_student' => false,
        ]);
        PortalDirectMessage::create([
            'thread_id' => $teacherThread->id,
            'sender_user_id' => $stuAUser->id,
            'sender_role' => 'student',
            'body' => 'Ini pesan privat ke guru matematika.',
        ]);

        $this->actingAs($counselorUser, 'sanctum')
            ->getJson('/api/v1/me/teacher/messages')
            ->assertOk()
            ->assertJsonCount(0, 'data');

        // 3. Teacher cannot grade an assignment submission that is still a draft
        $assignment = Assignment::create([
            'teacher_id' => $teacher->id,
            'class_id' => $classA->id,
            'subject_id' => $subject->id,
            'grade_component_id' => $comp->id,
            'title' => 'PR Matematika 1',
            'due_at' => now()->addDays(5),
            'max_score' => 100,
        ]);
        $draftSub = AssignmentSubmission::create([
            'assignment_id' => $assignment->id,
            'student_id' => $stuA->id,
            'is_draft' => true,
            'submitted_at' => now(),
        ]);

        $this->actingAs($teacherUser, 'sanctum')
            ->postJson("/api/v1/me/teacher/submissions/{$draftSub->id}/grade", ['score' => 95])
            ->assertStatus(422);
    }
}
