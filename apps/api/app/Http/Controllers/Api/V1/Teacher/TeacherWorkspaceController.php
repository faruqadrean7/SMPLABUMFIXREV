<?php

namespace App\Http\Controllers\Api\V1\Teacher;

use App\Http\Controllers\Controller;
use App\Models\Assignment;
use App\Models\AssignmentSubmission;
use App\Models\Attendance;
use App\Models\Exam;
use App\Models\ExamQuestionReport;
use App\Models\Grade;
use App\Models\LearningMaterial;
use App\Models\LmsDiscussion;
use App\Models\PortalDirectThread;
use App\Models\Schedule;
use App\Models\ScheduleChangeRequest;
use App\Models\SchoolClass;
use App\Models\Semester;
use App\Models\StudentPoint;
use App\Models\Subject;
use App\Models\TeacherCurriculumPlan;
use App\Models\TeachingAssignment;
use App\Services\Academic\AttendanceAggregator;
use App\Services\LmsService;
use App\Traits\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Symfony\Component\HttpKernel\Exception\HttpException;

class TeacherWorkspaceController extends Controller
{
    use ApiResponse, TeacherPortalContextTrait;

    /**
     * GET /api/v1/me/teacher/reminders
     */
    public function reminders(Request $request): JsonResponse
    {
        $teacher = $this->getTeacher($request);
        if (! $teacher) {
            return $this->errorResponse('Akses ditolak: Profil guru tidak ditemukan.', 'FORBIDDEN', 403);
        }

        $user = $request->user();

        $activeAssignments = Assignment::where('teacher_id', $teacher->id)->count();
        $assignmentIds = Assignment::where('teacher_id', $teacher->id)->pluck('id');
        $pendingGrading = AssignmentSubmission::whereIn('assignment_id', $assignmentIds)
            ->where(function ($q) {
                $q->where('is_draft', false)->orWhereNull('is_draft');
            })
            ->whereNull('score')
            ->count();

        $subjectIds = TeachingAssignment::where('teacher_id', $teacher->id)
            ->pluck('subject_id')
            ->merge(Schedule::where('teacher_id', $teacher->id)->pluck('subject_id'))
            ->unique()
            ->values();

        $classIds = TeachingAssignment::where('teacher_id', $teacher->id)
            ->pluck('class_id')
            ->merge(Schedule::where('teacher_id', $teacher->id)->pluck('class_id'))
            ->merge(SchoolClass::where('homeroom_teacher_id', $teacher->id)->pluck('id'))
            ->unique()
            ->values();

        $teacherSchoolId = $teacher->school_id ?? $user->school_id;

        $examsCount = Exam::when($teacherSchoolId, fn ($q) => $q->where('school_id', $teacherSchoolId))
            ->where(function ($q) use ($user, $subjectIds) {
                $q->where('created_by', $user->id);
                if ($subjectIds->isNotEmpty()) {
                    $q->orWhereIn('subject_id', $subjectIds);
                }
            })
            ->count();

        $publishedMaterials = LearningMaterial::where('teacher_id', $teacher->id)
            ->where(function ($q) {
                $q->whereNull('publish_at')->orWhere('publish_at', '<=', now());
            })
            ->count();

        $draftMaterials = LearningMaterial::where('teacher_id', $teacher->id)
            ->where('publish_at', '>', now())
            ->count();

        $unansweredDiscussions = LmsDiscussion::when($teacherSchoolId, fn ($q) => $q->where('school_id', $teacherSchoolId))
            ->where(function ($q) use ($classIds, $user) {
                $q->where('created_by', $user->id);
                if ($classIds->isNotEmpty()) {
                    $q->orWhereIn('class_id', $classIds);
                }
            })
            ->whereDoesntHave('replies', fn ($q) => $q->where('is_official', true))
            ->count();

        $unreadMessages = PortalDirectThread::where('staff_user_id', $user->id)
            ->where('unread_by_staff', true)
            ->count();

        $openQuestionReports = ExamQuestionReport::whereHas('exam', function ($q) use ($user, $subjectIds, $teacherSchoolId) {
            if ($teacherSchoolId) {
                $q->where('school_id', $teacherSchoolId);
            }
            $q->where(function ($inner) use ($user, $subjectIds) {
                $inner->where('created_by', $user->id);
                if ($subjectIds->isNotEmpty()) {
                    $inner->orWhereIn('subject_id', $subjectIds);
                }
            });
        })
            ->whereIn('status', ['terbuka', 'open'])
            ->count();

        $reminders = [];

        if ($pendingGrading > 0) {
            $reminders[] = [
                'id' => 'rem-grading',
                'level' => 'urgent',
                'category' => 'nilai',
                'badge' => 'Koreksi Tugas',
                'title' => "{$pendingGrading} pengumpulan tugas menunggu penilaian",
                'detail' => 'Buka halaman Tugas LMS atau Penilaian Massal untuk memperbarui nilai & buku nilai siswa.',
                'href' => '/portal/guru/tugas',
                'ctaLabel' => 'Nilai Sekarang',
            ];
        }

        if ($openQuestionReports > 0) {
            $reminders[] = [
                'id' => 'rem-cbt-reports',
                'level' => 'urgent',
                'category' => 'cbt',
                'badge' => 'Kendala Soal CBT',
                'title' => "{$openQuestionReports} laporan soal ujian dari peserta perlu dicek",
                'detail' => 'Tinjau tab Monitoring & Kendala Soal di menu Ujian CBT.',
                'href' => '/portal/guru/ujian',
                'ctaLabel' => 'Buka Monitoring CBT',
            ];
        }

        if ($unreadMessages > 0 || $unansweredDiscussions > 0) {
            $totalForum = $unreadMessages + $unansweredDiscussions;
            $reminders[] = [
                'id' => 'rem-forum',
                'level' => 'warning',
                'category' => 'forum',
                'badge' => 'Komunikasi Siswa',
                'title' => "{$totalForum} diskusi/pesan siswa menunggu balasan guru",
                'detail' => "Terdapat {$unansweredDiscussions} topik forum tanpa balasan resmi dan {$unreadMessages} pesan pribadi baru.",
                'href' => '/portal/guru/komunikasi',
                'ctaLabel' => 'Balas di Komunikasi',
            ];
        }

        if ($draftMaterials > 0) {
            $reminders[] = [
                'id' => 'rem-materials-draft',
                'level' => 'info',
                'category' => 'jurnal',
                'badge' => 'Materi Terjadwal',
                'title' => "{$draftMaterials} materi pembelajaran terjadwal belum terbit",
                'detail' => 'Periksa jadwal publikasi materi agar tersedia tepat waktu bagi siswa.',
                'href' => '/portal/guru/materi',
                'ctaLabel' => 'Kelola Materi',
            ];
        }

        return $this->successResponse([
            'reminders' => $reminders,
            'counts' => [
                'active_assignments' => $activeAssignments,
                'pending_grading' => $pendingGrading,
                'exams_count' => $examsCount,
                'published_materials' => $publishedMaterials,
                'draft_materials' => $draftMaterials,
                'unanswered_discussions' => $unansweredDiscussions,
                'unread_messages' => $unreadMessages,
                'open_question_reports' => $openQuestionReports,
            ],
        ]);
    }

    /**
     * GET /api/v1/me/teacher/classes/{classId}/workspace
     */
    public function classWorkspace(Request $request, string $classId): JsonResponse
    {
        $teacher = $this->getTeacher($request);
        if (! $teacher) {
            return $this->errorResponse('Akses ditolak: Profil guru tidak ditemukan.', 'FORBIDDEN', 403);
        }

        if (! $this->verifyClassAccess($teacher, $classId)) {
            return $this->errorResponse('Akses ditolak: Anda tidak ditugaskan pada kelas ini.', 'FORBIDDEN', 403);
        }

        $schoolClass = SchoolClass::with(['gradeLevel', 'academicYear', 'activeStudents'])
            ->find($classId);

        if (! $schoolClass) {
            return $this->errorResponse('Kelas tidak ditemukan.', 'NOT_FOUND', 404);
        }

        $user = $request->user();
        if (! $user->hasRole('super_admin') && (string) $schoolClass->school_id !== (string) $user->school_id) {
            return $this->errorResponse('Akses ditolak: Kelas berada di luar sekolah Anda.', 'FORBIDDEN', 403);
        }

        $activeSemester = Semester::where('academic_year_id', $schoolClass->academic_year_id)
            ->where('is_active', true)
            ->first() ?? Semester::where('is_active', true)->first();

        $subjectIds = TeachingAssignment::where('teacher_id', $teacher->id)
            ->where('class_id', $classId)
            ->pluck('subject_id')
            ->merge(
                Schedule::where('teacher_id', $teacher->id)
                    ->where('class_id', $classId)
                    ->pluck('subject_id')
            )
            ->unique()
            ->values();

        $subjects = Subject::whereIn('id', $subjectIds)
            ->orderBy('name')
            ->get()
            ->map(fn (Subject $s) => [
                'id' => $s->id,
                'name' => $s->name,
                'code' => $s->code,
            ])
            ->values();

        $studentsCollection = $schoolClass->activeStudents;
        $studentIds = $studentsCollection->pluck('id')->all();

        $attendancesByStudent = collect();
        $gradesByStudent = collect();
        $pointsByStudent = collect();

        if (! empty($studentIds)) {
            $attQuery = Attendance::whereIn('student_id', $studentIds);
            if ($activeSemester?->start_date && $activeSemester?->end_date) {
                $attQuery->whereBetween('att_date', [$activeSemester->start_date, $activeSemester->end_date]);
            }
            $attendancesByStudent = $attQuery->get()->groupBy('student_id');

            $gradesByStudent = Grade::whereIn('student_id', $studentIds)
                ->whereNotNull('value')
                ->get()
                ->groupBy('student_id');

            $pointsByStudent = StudentPoint::with('pointType')
                ->whereIn('student_id', $studentIds)
                ->get()
                ->groupBy('student_id');
        }

        $aggregator = app(AttendanceAggregator::class);
        $gradeSum = 0.0;
        $gradeCount = 0;
        $attSum = 0.0;
        $attCount = 0;

        $students = $studentsCollection->map(function ($student) use (
            $schoolClass,
            $attendancesByStudent,
            $gradesByStudent,
            $pointsByStudent,
            $aggregator,
            &$gradeSum,
            &$gradeCount,
            &$attSum,
            &$attCount
        ) {
            $program = $this->resolveStudentProgram($student, $schoolClass);

            $attSummary = $aggregator->summarizeDaily($attendancesByStudent->get($student->id, collect()), 1);
            $attendanceRate = $attSummary['total_recorded'] > 0 ? round((float) $attSummary['percentage'], 1) : null;
            if ($attendanceRate !== null) {
                $attSum += $attendanceRate;
                $attCount++;
            }

            $studentGrades = $gradesByStudent->get($student->id, collect());
            $avgGrade = $studentGrades->isNotEmpty() ? round((float) $studentGrades->avg('value'), 1) : null;
            if ($avgGrade !== null) {
                $gradeSum += $avgGrade;
                $gradeCount++;
            }

            $studentPoints = $pointsByStudent->get($student->id, collect());
            $pointsTotal = (int) $studentPoints->sum(function (StudentPoint $sp) {
                $pts = (int) ($sp->pointType?->points ?? 0);
                $kind = strtolower((string) ($sp->pointType?->kind ?? ''));

                return $kind === 'pelanggaran' ? -abs($pts) : abs($pts);
            });

            $risk = 'Rendah';
            if (($attendanceRate !== null && $attendanceRate < 75) || ($avgGrade !== null && $avgGrade < 65)) {
                $risk = 'Tinggi';
            } elseif (($attendanceRate !== null && $attendanceRate < 85) || ($avgGrade !== null && $avgGrade < 75)) {
                $risk = 'Sedang';
            }

            return [
                'id' => $student->id,
                'nis' => $student->nis ?? '-',
                'name' => $student->full_name,
                'program' => $program['label'] ?? 'Reguler',
                'attendance_rate' => $attendanceRate,
                'avg_grade' => $avgGrade,
                'points_total' => $pointsTotal,
                'risk' => $risk,
            ];
        })->values();

        $materials = LearningMaterial::where('class_id', $classId)
            ->where(function ($q) use ($teacher, $subjectIds) {
                $q->where('teacher_id', $teacher->id);
                if ($subjectIds->isNotEmpty()) {
                    $q->orWhereIn('subject_id', $subjectIds);
                }
            })
            ->orderByDesc('created_at')
            ->get()
            ->map(fn (LearningMaterial $m) => [
                'id' => $m->id,
                'title' => $m->title,
                'chapter_title' => $m->chapter_title,
                'material_type' => $m->material_type ?? 'document',
                'status' => $m->publish_at && $m->publish_at->isFuture() ? 'Terjadwal' : 'Published',
                'publish_at' => $m->publish_at?->toDateTimeString(),
            ])
            ->values();

        $assignmentsQuery = Assignment::where('class_id', $classId)
            ->where('teacher_id', $teacher->id)
            ->withCount([
                'submissions',
                'submissions as graded_count' => fn ($q) => $q->whereNotNull('score'),
            ])
            ->orderByDesc('created_at')
            ->get();

        $totalExpectedSubmissions = max(1, $students->count() * max(1, $assignmentsQuery->count()));
        $totalActualSubmissions = $assignmentsQuery->sum('submissions_count');
        $completionRate = $assignmentsQuery->isEmpty()
            ? 0
            : (int) round(($totalActualSubmissions / $totalExpectedSubmissions) * 100);

        $assignments = $assignmentsQuery->map(fn (Assignment $a) => [
            'id' => $a->id,
            'title' => $a->title,
            'due_at' => $a->due_at?->toISOString(),
            'max_score' => (float) ($a->max_score ?? 100),
            'submissions_count' => (int) ($a->submissions_count ?? 0),
            'graded_count' => (int) ($a->graded_count ?? 0),
        ])->values();

        $exams = Exam::when($teacher->school_id ?? $user->school_id, fn ($q, $sid) => $q->where('school_id', $sid))
            ->where(function ($q) use ($user, $subjectIds) {
                $q->where('created_by', $user->id);
                if ($subjectIds->isNotEmpty()) {
                    $q->orWhereIn('subject_id', $subjectIds);
                }
            })
            ->orderByDesc('start_at')
            ->limit(15)
            ->get()
            ->map(fn (Exam $e) => [
                'id' => $e->id,
                'title' => $e->title,
                'status' => $e->status,
                'start_at' => $e->start_at?->toISOString(),
            ])
            ->values();

        $discussions = LmsDiscussion::with(['creator', 'replies'])
            ->where('class_id', $classId)
            ->orderByDesc('is_pinned')
            ->orderByDesc('created_at')
            ->limit(15)
            ->get()
            ->map(fn (LmsDiscussion $d) => [
                'id' => $d->id,
                'title' => $d->topic,
                'author' => $d->creator?->name ?? 'Pengguna',
                'replies_count' => $d->replies->count(),
                'is_locked' => (bool) $d->is_locked,
            ])
            ->values();

        return $this->successResponse([
            'class_id' => $schoolClass->id,
            'class_name' => $schoolClass->name,
            'grade_level' => $schoolClass->gradeLevel?->name ?? '-',
            'academic_year' => $schoolClass->academicYear?->name ?? '-',
            'semester' => $activeSemester?->semester_type ?? 'ganjil',
            'subjects' => $subjects,
            'summary' => [
                'student_count' => $students->count(),
                'avg_score' => $gradeCount > 0 ? round($gradeSum / $gradeCount, 1) : null,
                'attendance_rate' => $attCount > 0 ? round($attSum / $attCount, 1) : null,
                'assignment_completion_rate' => $completionRate,
            ],
            'students' => $students,
            'materials' => $materials,
            'assignments' => $assignments,
            'exams' => $exams,
            'discussions' => $discussions,
        ]);
    }

    /**
     * GET /api/v1/me/teacher/learning-materials
     */
    public function learningMaterials(Request $request): JsonResponse
    {
        $teacher = $this->getTeacher($request);
        if (! $teacher) {
            return $this->errorResponse('Akses ditolak: Profil guru tidak ditemukan.', 'FORBIDDEN', 403);
        }

        $materials = LearningMaterial::with([
            'class' => fn ($q) => $q->withCount('activeStudents'),
            'subject',
            'progress',
        ])
            ->where('teacher_id', $teacher->id)
            ->orderByDesc('created_at')
            ->get()
            ->map(function (LearningMaterial $m) {
                $meta = is_array($m->content_meta) ? $m->content_meta : [];
                $isScheduled = $m->publish_at && $m->publish_at->isFuture();

                return [
                    'id' => $m->id,
                    'class_id' => $m->class_id,
                    'class_name' => $m->class?->name ?? 'Kelas',
                    'subject_id' => $m->subject_id,
                    'subject_name' => $m->subject?->name ?? 'Mata Pelajaran',
                    'title' => $m->title,
                    'chapter_title' => $m->chapter_title,
                    'material_type' => $m->material_type ?? 'document',
                    'description' => $m->description,
                    'publish_at' => $m->publish_at?->toISOString(),
                    'downloadable' => (bool) $m->downloadable,
                    'video_url' => $meta['video_url'] ?? null,
                    'content_body' => $meta['content_body'] ?? null,
                    'status' => $isScheduled ? 'Terjadwal' : 'Published',
                    'completed_students_count' => $m->progress->whereNotNull('completed_at')->count(),
                    'total_students_count' => (int) ($m->class?->active_students_count ?? 0),
                ];
            })
            ->values();

        return $this->successResponse($materials);
    }

    /**
     * GET /api/v1/me/teacher/learning-materials/{id}/progress
     */
    public function learningMaterialProgress(Request $request, string $id): JsonResponse
    {
        $teacher = $this->getTeacher($request);
        if (! $teacher) {
            return $this->errorResponse('Akses ditolak: Profil guru tidak ditemukan.', 'FORBIDDEN', 403);
        }

        if (! Str::isUuid($id)) {
            return $this->errorResponse('ID materi tidak valid.', 'VALIDATION_ERROR', 422);
        }

        $material = LearningMaterial::with(['class.activeStudents', 'progress'])->find($id);
        if (! $material) {
            return $this->errorResponse('Materi pembelajaran tidak ditemukan.', 'NOT_FOUND', 404);
        }

        if ((string) $material->teacher_id !== (string) $teacher->id && ! $this->verifyClassAccess($teacher, (string) $material->class_id)) {
            return $this->errorResponse('Akses ditolak: Anda tidak berhak melihat progres materi ini.', 'FORBIDDEN', 403);
        }

        $progressByStudent = $material->progress->keyBy('student_id');
        $studentsCollection = $material->class?->activeStudents ?? collect();

        $students = $studentsCollection->map(function ($student) use ($progressByStudent) {
            $prog = $progressByStudent->get($student->id);

            return [
                'student_id' => $student->id,
                'nis' => $student->nis ?? '-',
                'name' => $student->full_name,
                'completed' => $prog !== null && $prog->completed_at !== null,
                'completed_at' => $prog?->completed_at?->toISOString(),
            ];
        })->values();

        return $this->successResponse([
            'material_id' => $material->id,
            'title' => $material->title,
            'completed_count' => $students->where('completed', true)->count(),
            'total_students' => $students->count(),
            'students' => $students,
        ]);
    }

    /**
     * GET /api/v1/me/teacher/curriculum-plans
     */
    public function curriculumPlans(Request $request): JsonResponse
    {
        $teacher = $this->getTeacher($request);
        if (! $teacher) {
            return $this->errorResponse('Akses ditolak: Profil guru tidak ditemukan.', 'FORBIDDEN', 403);
        }

        $assignments = TeachingAssignment::with(['subject', 'schoolClass'])
            ->where('teacher_id', $teacher->id)
            ->get();

        $schedules = Schedule::with(['subject', 'schoolClass'])
            ->where('teacher_id', $teacher->id)
            ->get();

        $subjectClassesMap = [];
        $subjectsById = [];

        foreach ($assignments as $ta) {
            if ($ta->subject) {
                $subjectsById[$ta->subject_id] = $ta->subject;
            }
            if ($ta->schoolClass) {
                $subjectClassesMap[$ta->subject_id][$ta->class_id] = [
                    'id' => $ta->class_id,
                    'name' => $ta->schoolClass->name,
                ];
            }
        }

        foreach ($schedules as $sch) {
            if ($sch->subject) {
                $subjectsById[$sch->subject_id] = $sch->subject;
            }
            if ($sch->schoolClass) {
                $subjectClassesMap[$sch->subject_id][$sch->class_id] = [
                    'id' => $sch->class_id,
                    'name' => $sch->schoolClass->name,
                ];
            }
        }

        $plans = TeacherCurriculumPlan::where('teacher_id', $teacher->id)
            ->get()
            ->keyBy('subject_id');

        $result = collect($subjectsById)->map(function (Subject $subject) use ($plans, $subjectClassesMap) {
            $plan = $plans->get($subject->id);

            return [
                'id' => $plan?->id,
                'subject_id' => $subject->id,
                'subject_name' => $subject->name,
                'subject_code' => $subject->code,
                'classes' => array_values($subjectClassesMap[$subject->id] ?? []),
                'cp_summary' => $plan?->cp_summary ?? '',
                'tp_items' => is_array($plan?->tp_items) ? $plan->tp_items : [],
                'plan_summary' => $plan?->plan_summary ?? '',
            ];
        })->values();

        return $this->successResponse($result);
    }

    /**
     * PUT /api/v1/me/teacher/curriculum-plans
     */
    public function upsertCurriculumPlan(Request $request): JsonResponse
    {
        $teacher = $this->getTeacher($request);
        if (! $teacher) {
            return $this->errorResponse('Akses ditolak: Profil guru tidak ditemukan.', 'FORBIDDEN', 403);
        }

        $validated = $request->validate([
            'subject_id' => 'required|uuid|exists:subjects,id',
            'cp_summary' => 'nullable|string|max:5000',
            'tp_items' => 'nullable|array|max:30',
            'tp_items.*' => 'string|max:500',
            'plan_summary' => 'nullable|string|max:5000',
        ]);

        if (! $this->verifySubjectAccess($teacher, $validated['subject_id'])) {
            return $this->errorResponse('Akses ditolak: Anda tidak mengampu mata pelajaran ini.', 'FORBIDDEN', 403);
        }

        $plan = TeacherCurriculumPlan::updateOrCreate(
            [
                'teacher_id' => $teacher->id,
                'subject_id' => $validated['subject_id'],
            ],
            [
                'school_id' => $teacher->school_id ?? $request->user()->school_id,
                'cp_summary' => $validated['cp_summary'] ?? '',
                'tp_items' => array_values(array_filter(array_map('trim', $validated['tp_items'] ?? []))),
                'plan_summary' => $validated['plan_summary'] ?? '',
            ]
        );

        $plan->load('subject');

        return $this->successResponse([
            'id' => $plan->id,
            'subject_id' => $plan->subject_id,
            'subject_name' => $plan->subject?->name ?? 'Mata Pelajaran',
            'subject_code' => $plan->subject?->code,
            'classes' => [],
            'cp_summary' => $plan->cp_summary ?? '',
            'tp_items' => $plan->tp_items ?? [],
            'plan_summary' => $plan->plan_summary ?? '',
        ]);
    }

    /**
     * GET /api/v1/me/teacher/schedule-change-requests
     */
    public function scheduleChangeRequests(Request $request): JsonResponse
    {
        $teacher = $this->getTeacher($request);
        if (! $teacher) {
            return $this->errorResponse('Akses ditolak: Profil guru tidak ditemukan.', 'FORBIDDEN', 403);
        }

        $rows = ScheduleChangeRequest::where('teacher_id', $teacher->id)
            ->orderByDesc('created_at')
            ->get()
            ->map(fn (ScheduleChangeRequest $r) => [
                'id' => $r->id,
                'schedule_id' => $r->schedule_id,
                'subject_name' => $r->subject_name,
                'class_name' => $r->class_name,
                'requested_day' => (int) $r->requested_day,
                'requested_start_time' => $r->requested_start_time,
                'requested_end_time' => $r->requested_end_time,
                'reason' => $r->reason,
                'status' => $r->status,
                'review_note' => $r->review_note,
                'created_at' => $r->created_at?->toISOString(),
            ])
            ->values();

        return $this->successResponse($rows);
    }

    /**
     * POST /api/v1/me/teacher/schedule-change-requests
     */
    public function submitScheduleChangeRequest(Request $request): JsonResponse
    {
        $teacher = $this->getTeacher($request);
        if (! $teacher) {
            return $this->errorResponse('Akses ditolak: Profil guru tidak ditemukan.', 'FORBIDDEN', 403);
        }

        $validated = $request->validate([
            'schedule_id' => 'required|uuid|exists:schedules,id',
            'requested_day' => 'required|integer|min:1|max:7',
            'requested_start_time' => 'required|string|max:10',
            'requested_end_time' => 'required|string|max:10',
            'reason' => 'required|string|min:5|max:2000',
        ]);

        $schedule = Schedule::with(['subject', 'schoolClass'])->find($validated['schedule_id']);
        if (! $schedule || (string) $schedule->teacher_id !== (string) $teacher->id) {
            return $this->errorResponse('Akses ditolak: Jadwal tersebut bukan jadwal mengajar Anda.', 'FORBIDDEN', 403);
        }

        $reqItem = ScheduleChangeRequest::create([
            'school_id' => $teacher->school_id ?? $request->user()->school_id,
            'teacher_id' => $teacher->id,
            'schedule_id' => $schedule->id,
            'subject_name' => $schedule->subject?->name ?? 'Mata Pelajaran',
            'class_name' => $schedule->schoolClass?->name ?? 'Kelas',
            'requested_day' => $validated['requested_day'],
            'requested_start_time' => $validated['requested_start_time'],
            'requested_end_time' => $validated['requested_end_time'],
            'reason' => trim($validated['reason']),
            'status' => 'menunggu',
        ]);

        return $this->successResponse([
            'id' => $reqItem->id,
            'schedule_id' => $reqItem->schedule_id,
            'subject_name' => $reqItem->subject_name,
            'class_name' => $reqItem->class_name,
            'requested_day' => (int) $reqItem->requested_day,
            'requested_start_time' => $reqItem->requested_start_time,
            'requested_end_time' => $reqItem->requested_end_time,
            'reason' => $reqItem->reason,
            'status' => $reqItem->status,
            'review_note' => $reqItem->review_note,
            'created_at' => $reqItem->created_at?->toISOString(),
        ], 201);
    }

    /**
     * GET /api/v1/me/teacher/profile
     */
    public function profile(Request $request): JsonResponse
    {
        $teacher = $this->getTeacher($request);
        if (! $teacher) {
            return $this->errorResponse('Akses ditolak: Profil guru tidak ditemukan.', 'FORBIDDEN', 403);
        }

        $user = $request->user();
        $teacher->load([
            'employeeProfile',
            'homeroomClasses',
            'teachingAssignments.schoolClass.activeStudents',
            'teachingAssignments.subject',
        ]);

        $emp = $teacher->employeeProfile;
        $homeroomClass = $teacher->homeroomClasses->first()?->name ?? '-';

        $assignedClassesMap = [];
        $subjectNames = [];
        $totalHours = 0;

        foreach ($teacher->teachingAssignments as $ta) {
            $totalHours += (int) ($ta->hours_per_week ?? 0);
            if ($ta->subject) {
                $subjectNames[$ta->subject_id] = $ta->subject->name;
            }
            if ($ta->schoolClass) {
                $assignedClassesMap[$ta->class_id] = [
                    'id' => $ta->class_id,
                    'name' => $ta->schoolClass->name,
                    'studentCount' => $ta->schoolClass->activeStudents->count(),
                ];
            }
        }

        foreach ($teacher->homeroomClasses as $hc) {
            if (! isset($assignedClassesMap[$hc->id])) {
                $hc->loadCount('activeStudents');
                $assignedClassesMap[$hc->id] = [
                    'id' => $hc->id,
                    'name' => $hc->name,
                    'studentCount' => (int) ($hc->active_students_count ?? 0),
                ];
            }
        }

        $activeSemester = Semester::with('academicYear')
            ->where('is_active', true)
            ->first() ?? Semester::with('academicYear')->first();

        $birthInfo = '-';
        if ($emp?->birth_place || $emp?->birth_date) {
            $place = $emp->birth_place ?: '-';
            $date = $emp->birth_date ? $emp->birth_date->translatedFormat('d M Y') : '-';
            $birthInfo = "{$place}, {$date}";
        }

        $address = $emp?->domicile_address ?: $emp?->ktp_address ?: '-';

        return $this->successResponse([
            'name' => $teacher->full_name ?? $user->name,
            'nip' => $teacher->nip ?? $emp?->nip ?? '-',
            'nuptk' => $teacher->nuptk ?? $emp?->nuptk ?? '-',
            'birthPlaceDate' => $birthInfo,
            'gender' => $emp?->gender === 'P' ? 'Perempuan' : ($emp?->gender === 'L' ? 'Laki-laki' : '-'),
            'religion' => $emp?->religion ?? '-',
            'address' => $address,
            'phone' => $emp?->phone ?? '-',
            'email' => $emp?->email ?? $user->email ?? '-',
            'employmentStatus' => $emp?->status_dapodik ?? $teacher->status ?? 'Aktif',
            'education' => $emp?->latest_education ?? '-',
            'certification' => $emp?->is_certified ? 'Tersertifikasi Pendidik' : 'Belum Sertifikasi',
            'entryYear' => $emp?->tmt_entry ? $emp->tmt_entry->format('Y') : '-',
            'homeroomClass' => $homeroomClass,
            'subjectsLabel' => ! empty($subjectNames) ? implode(', ', array_values($subjectNames)) : '-',
            'teachingLoad' => "{$totalHours} JP / pekan",
            'academicYear' => $activeSemester?->academicYear?->name ?? '-',
            'semester' => ucfirst((string) ($activeSemester?->semester_type ?? 'Ganjil')),
            'assignedClasses' => array_values($assignedClassesMap),
            'stats' => [
                'classesCount' => count($assignedClassesMap),
                'materialsCount' => LearningMaterial::where('teacher_id', $teacher->id)->count(),
                'assignmentsCount' => Assignment::where('teacher_id', $teacher->id)->count(),
                'examsCount' => Exam::where('created_by', $user->id)->count(),
            ],
            'twoFactorEnabled' => false,
            'lastUpdated' => ($teacher->updated_at ?? now())->translatedFormat('d M Y'),
        ]);
    }

    /**
     * POST /api/v1/me/teacher/assignments/{id}/bulk-grade
     */
    public function bulkGradeAssignment(Request $request, string $id): JsonResponse
    {
        $teacher = $this->getTeacher($request);
        if (! $teacher) {
            return $this->errorResponse('Akses ditolak: Profil guru tidak ditemukan.', 'FORBIDDEN', 403);
        }

        $assignment = Assignment::where('id', $id)
            ->where('teacher_id', $teacher->id)
            ->first();

        if (! $assignment) {
            return $this->errorResponse('Akses ditolak: Tugas tidak ditemukan atau bukan milik Anda.', 'FORBIDDEN', 403);
        }

        $maxScore = (float) ($assignment->max_score ?? 100);

        $validated = $request->validate([
            'period_id' => 'nullable|uuid|exists:grade_periods,id',
            'grades' => 'required|array|min:1',
            'grades.*.submission_id' => 'required|uuid|exists:assignment_submissions,id',
            'grades.*.score' => "required|numeric|min:0|max:{$maxScore}",
            'grades.*.feedback' => 'nullable|string|max:2000',
        ]);

        $lmsService = app(LmsService::class);
        $updatedCount = 0;

        try {
            DB::transaction(function () use ($assignment, $validated, $request, $lmsService, &$updatedCount) {
                foreach ($validated['grades'] as $entry) {
                    $submission = AssignmentSubmission::where('id', $entry['submission_id'])
                        ->where('assignment_id', $assignment->id)
                        ->first();

                    if (! $submission) {
                        throw new HttpException(403, 'Pengumpulan tidak termasuk dalam tugas ini.');
                    }

                    $lmsService->gradeSubmission(
                        $assignment->id,
                        $submission->id,
                        [
                            'score' => $entry['score'],
                            'feedback' => $entry['feedback'] ?? null,
                            'period_id' => $validated['period_id'] ?? null,
                        ],
                        $request
                    );

                    $updatedCount++;
                }
            });
        } catch (HttpException $e) {
            return $this->errorResponse($e->getMessage(), 'BUSINESS_RULE_VIOLATION', $e->getStatusCode());
        }

        return $this->successResponse([
            'updated_count' => $updatedCount,
            'message' => "{$updatedCount} nilai tugas berhasil disimpan.",
        ]);
    }
}
