<?php

namespace App\Services\Rpt;

use App\Models\AcademicYear;
use App\Models\Achievement;
use App\Models\Applicant;
use App\Models\Asset;
use App\Models\Attendance;
use App\Models\AuditLog;
use App\Models\Booking;
use App\Models\CharacterNote;
use App\Models\CounselingCase;
use App\Models\Exam;
use App\Models\ExamAnswer;
use App\Models\ExamParticipant;
use App\Models\ExamSession;
use App\Models\Grade;
use App\Models\GradeComponent;
use App\Models\Guardian;
use App\Models\LeaveRequest;
use App\Models\Loan;
use App\Models\PPDBTrack;
use App\Models\PPDBWave;
use App\Models\ReportCard;
use App\Models\Schedule;
use App\Models\School;
use App\Models\SchoolClass;
use App\Models\Semester;
use App\Models\StaffAttendance;
use App\Models\Student;
use App\Models\StudentPoint;
use App\Models\Teacher;
use App\Models\TeacherSalarySlip;
use App\Models\TeachingAssignment;
use App\Models\Ticket;
use App\Models\User;
use Carbon\Carbon;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Symfony\Component\HttpKernel\Exception\HttpException;

class DashboardService
{
    /**
     * Resolve explicit tenant & academic period context for executive dashboard.
     * Non-super_admin users are strictly bound to their own school_id.
     */
    protected function resolveExecutiveContext(Request $request): array
    {
        $user = $request->user();
        $this->authorizeExecutive($user);

        $isSuperAdmin = $user->hasRole('super_admin');
        $schoolId = $isSuperAdmin
            ? ($request->query('school_id') ?: $user->school_id)
            : $user->school_id;

        if (! $isSuperAdmin && ! $schoolId) {
            throw new HttpException(403, 'Konteks sekolah tidak ditemukan untuk pengguna ini.');
        }

        $now = Carbon::now('Asia/Jakarta');
        $today = $now->copy()->startOfDay();

        $academicYearId = $request->query('academic_year_id');
        if (! $academicYearId) {
            $ayQuery = AcademicYear::where('is_active', true);
            if ($schoolId) {
                $ayQuery->where('school_id', $schoolId);
            }
            $academicYearId = $ayQuery->value('id');
        }

        // Validasi kepemilikan periode: tahun ajaran yang diminta harus milik sekolah pengguna.
        if ($academicYearId && $schoolId) {
            $owned = AcademicYear::where('id', $academicYearId)
                ->where(function ($q) use ($schoolId) {
                    $q->where('school_id', $schoolId)->orWhereNull('school_id');
                })->exists();

            if (! $owned) {
                throw new HttpException(422, 'Tahun ajaran tidak valid untuk konteks sekolah Anda.');
            }
        }

        $semesterId = $request->query('semester_id');
        if (! $semesterId && $academicYearId) {
            $semesterId = Semester::where('academic_year_id', $academicYearId)
                ->where('is_active', true)
                ->value('id');
        }

        if ($semesterId) {
            $semesterQuery = Semester::where('id', $semesterId);
            if ($academicYearId) {
                $semesterQuery->where('academic_year_id', $academicYearId);
            }
            if (! $semesterQuery->exists()) {
                throw new HttpException(422, 'Semester tidak valid untuk tahun ajaran yang dipilih.');
            }
        }

        return [
            'user' => $user,
            'school_id' => $schoolId,
            'academic_year_id' => $academicYearId,
            'semester_id' => $semesterId,
            'now' => $now,
            'today' => $today,
            'cache_suffix' => sprintf(
                '%s_ay%s_sem%s_%s',
                $schoolId ?? 'global',
                $academicYearId ?? 'none',
                $semesterId ?? 'none',
                $today->toDateString()
            ),
        ];
    }

    /**
     * BE-RPT-02: Dashboard Eksekutif (Backward-compatible facade with graceful degradation).
     */
    public function getExecutiveDashboard(Request $request): array
    {
        $ctx = $this->resolveExecutiveContext($request);
        $errors = [];

        $safeCall = function (string $key, callable $fn, mixed $fallback) use (&$errors) {
            try {
                return $fn();
            } catch (\Throwable $e) {
                report($e);
                $errors[$key] = 'Gagal memuat data '.$key;

                return $fallback;
            }
        };

        $cbtLive = $safeCall('cbt_live', fn () => $this->computeCbtLive($ctx), [
            'active_students_count' => 0,
            'ongoing_exams_count' => 0,
            'active_rooms_count' => 0,
        ]);

        $attendanceToday = $safeCall('attendance_today', fn () => $this->computeAttendanceToday($ctx), [
            'date' => $ctx['today']->toDateString(),
            'students' => ['total_expected' => 0, 'total_recorded' => 0, 'unrecorded_count' => 0, 'hadir' => 0, 'izin' => 0, 'sakit' => 0, 'alpa' => 0, 'terlambat' => 0, 'rate' => 0, 'attendance_rate' => 0, 'recording_completeness' => 0],
            'staff' => ['total_recorded' => 0, 'hadir' => 0, 'terlambat' => 0, 'izin' => 0, 'rate' => 0],
        ]);

        $academic = $safeCall('academic', fn () => $this->computeAcademicProgress($ctx), [
            'syllabus_completion' => ['total_schedules' => 0, 'active_with_journals' => 0, 'completion_rate' => 0, 'period_configured' => false],
            'teacher_grading_completion' => ['total_components' => 0, 'completed_components' => 0, 'completion_rate' => 0, 'period_configured' => false],
            'grades_by_grade_level' => [],
        ]);

        $alerts = $safeCall('alerts', fn () => $this->computeOperationalAlerts($ctx), [
            'student_affairs_follow_up' => ['active_counseling_cases' => 0, 'recent_violations_count' => 0],
            'infrastructure_status' => ['critical_tickets_count' => 0, 'heavily_damaged_assets' => 0],
        ]);

        $overview = $safeCall('overview', fn () => $this->computeExecutiveOverview($ctx), [
            'total_students' => 0,
            'total_teachers' => 0,
            'total_classes' => 0,
            'pending_verifications' => ['achievements' => 0, 'facility_bookings' => 0, 'total' => 0],
        ]);

        $result = [
            'cbt_live' => $cbtLive,
            'attendance_today' => $attendanceToday,
            'syllabus_completion' => $academic['syllabus_completion'],
            'teacher_grading_completion' => $academic['teacher_grading_completion'],
            'grades_by_grade_level' => $academic['grades_by_grade_level'],
            'student_affairs_follow_up' => $alerts['student_affairs_follow_up'],
            'infrastructure_status' => $alerts['infrastructure_status'],
            'master_summary' => $overview,
            // Antrean persetujuan, ringkasan PPDB/SPMB, dan kejadian terkini dikembalikan
            // lagi setelah hilang pada merge 486d8b3 (kontrak dipakai executive-api & Rpt DashboardTest).
            'pending_approvals' => $safeCall('pending_approvals', fn () => $this->computePendingApprovals($ctx), [
                'leave_requests' => 0,
                'facility_bookings' => 0,
                'report_cards' => 0,
                'total' => 0,
            ]),
            'ppdb_summary' => $safeCall('ppdb_summary', fn () => $this->computePpdbSummary($ctx), [
                'target_quota' => 0,
                'total_applicants' => 0,
                'verified_count' => 0,
                'accepted_count' => 0,
                'enrolled_count' => 0,
            ]),
            'recent_incidents' => $safeCall('recent_incidents', fn () => $this->computeRecentIncidents($ctx), []),
            'cached_at' => $ctx['now']->toIso8601String(),
        ];

        if (! empty($errors)) {
            $result['_errors'] = $errors;
        }

        return $result;
    }

    public function getExecutiveOverview(Request $request): array
    {
        $ctx = $this->resolveExecutiveContext($request);

        return [
            'cbt_live' => $this->computeCbtLive($ctx),
            'master_summary' => $this->computeExecutiveOverview($ctx),
            'cached_at' => $ctx['now']->toIso8601String(),
        ];
    }

    public function getExecutiveAttendance(Request $request): array
    {
        $ctx = $this->resolveExecutiveContext($request);

        return $this->computeAttendanceToday($ctx);
    }

    public function getExecutiveAcademic(Request $request): array
    {
        $ctx = $this->resolveExecutiveContext($request);

        return $this->computeAcademicProgress($ctx);
    }

    public function getExecutiveApprovals(Request $request): array
    {
        $ctx = $this->resolveExecutiveContext($request);
        $schoolId = $ctx['school_id'];
        $perPage = min(50, max(1, (int) $request->query('per_page', 10)));

        $counts = Cache::remember('dashboard_exec_approvals_'.$ctx['cache_suffix'], 120, function () use ($schoolId) {
            // Status kanonik WAJIB identik dengan ApprovalService::getPendingApprovals(),
            // jika tidak, angka KPI tidak akan pernah sama dengan isi antrean.
            $pendingLeaves = LeaveRequest::whereIn('status', ['menunggu', 'diajukan', 'pending']);
            $pendingBookings = Booking::whereIn('status', ['diajukan', 'pending']);
            $pendingReports = ReportCard::whereIn('status', ['terkunci', 'dikunci'])->whereNull('approved_by');
            // Verifikasi prestasi dikelola modul Kesiswaan (PATCH /achievements/{id}/verify),
            // jadi hanya dilaporkan sebagai informasi — bukan bagian antrean yang bisa dieksekusi di sini.
            $pendingAchievements = Achievement::where('verification_status', 'pending');

            if ($schoolId) {
                // leave_requests TIDAK memiliki kolom school_id (lihat migration 2026_10_07_000005).
                $pendingLeaves->where(function ($q) use ($schoolId) {
                    $q->whereHas('student', fn ($st) => $st->where('school_id', $schoolId))
                        ->orWhereHas('requester', fn ($rq) => $rq->where('school_id', $schoolId));
                });
                $pendingBookings->where(function ($q) use ($schoolId) {
                    $q->where('school_id', $schoolId)
                        ->orWhereHas('facility', fn ($f) => $f->where('school_id', $schoolId));
                });
                $pendingReports->whereHas('student', fn ($q) => $q->where('school_id', $schoolId));
                $pendingAchievements->whereHas('student', fn ($q) => $q->where('school_id', $schoolId));
            }

            $leaveCount = $pendingLeaves->count();
            $bookCount = $pendingBookings->count();
            $reportCount = $pendingReports->count();
            $achCount = $pendingAchievements->count();

            return [
                'leave_requests' => $leaveCount,
                'facility_bookings' => $bookCount,
                'report_cards' => $reportCount,
                'achievements' => $achCount,
                // Total = jumlah item yang benar-benar bisa diputuskan dari antrean ini.
                'total' => $leaveCount + $bookCount + $reportCount,
            ];
        });

        $items = [];
        if ($this->userCanSeeApprovalQueue($request->user())) {
            // Teruskan konteks sekolah aktif agar super admin yang memilih sekolah
            // pada filter global mendapat antrean sekolah tersebut (bukan seluruh tenant).
            $items = app(ApprovalService::class)->getPendingApprovals($request, $schoolId);
            if (is_array($items)) {
                $items = array_slice($items, 0, $perPage);
            }
        }

        return [
            'counts' => $counts,
            // Kompatibilitas dengan kontrak Batch 8A (angka di root).
            'achievements' => $counts['achievements'],
            'facility_bookings' => $counts['facility_bookings'],
            'leave_requests' => $counts['leave_requests'],
            'report_cards' => $counts['report_cards'],
            'total' => $counts['total'],
            'items' => $items,
            'can_manage' => $this->userCanManageApprovals($request->user()),
            'cached_at' => $ctx['now']->toIso8601String(),
        ];
    }

    protected function userCanSeeApprovalQueue(?User $user): bool
    {
        if (! $user) {
            return false;
        }

        return $user->hasRole(['super_admin', 'admin', 'principal', 'admin_tu', 'kurikulum', 'kesiswaan', 'student_affairs'])
            || $user->hasPermission('executive.approval.manage')
            || $user->hasPermission('dashboard.executive')
            || $user->hasPermission('executive.dashboard.view');
    }

    protected function userCanManageApprovals(?User $user): bool
    {
        if (! $user) {
            return false;
        }

        return $user->hasRole(['super_admin', 'admin', 'principal'])
            || $user->hasPermission('executive.approval.manage');
    }

    /**
     * Tren historis nyata untuk dashboard analytics (tidak ada data dummy).
     * GET /dashboard/executive/trends?days=14
     */
    public function getExecutiveTrends(Request $request): array
    {
        $ctx = $this->resolveExecutiveContext($request);
        $schoolId = $ctx['school_id'];
        $days = (int) $request->query('days', 14);
        $days = max(7, min(90, $days));

        $to = $ctx['today']->copy();
        $from = $to->copy()->subDays($days - 1);

        $cacheKey = sprintf('dashboard_exec_trends_%s_%dd', $ctx['cache_suffix'], $days);

        $academicYearId = $ctx['academic_year_id'];

        return Cache::remember($cacheKey, 180, function () use ($schoolId, $academicYearId, $from, $to, $days) {
            // 1. Tren kehadiran siswa per hari (distinct siswa).
            $attRows = Attendance::query()
                ->whereBetween('att_date', [$from->toDateString(), $to->toDateString()])
                ->whereHas('student', function ($q) use ($schoolId) {
                    $q->whereIn('status', ['aktif', 'active']);
                    if ($schoolId) {
                        $q->where('school_id', $schoolId);
                    }
                })
                ->selectRaw('att_date, status, count(distinct student_id) as total')
                ->groupBy('att_date', 'status')
                ->get();

            $byDate = [];
            foreach ($attRows as $row) {
                $date = Carbon::parse($row->att_date)->toDateString();
                $byDate[$date][$row->status] = (int) $row->total;
            }

            $attendanceDaily = [];
            for ($d = $from->copy(); $d->lte($to); $d->addDay()) {
                $key = $d->toDateString();
                $bucket = $byDate[$key] ?? [];
                $recorded = array_sum($bucket);
                $hadir = (int) ($bucket['hadir'] ?? 0);

                $attendanceDaily[] = [
                    'date' => $key,
                    'hadir' => $hadir,
                    'izin' => (int) ($bucket['izin'] ?? 0),
                    'sakit' => (int) ($bucket['sakit'] ?? 0),
                    'alpa' => (int) ($bucket['alpa'] ?? 0),
                    'terlambat' => (int) ($bucket['terlambat'] ?? 0),
                    'recorded' => $recorded,
                    'rate' => $recorded > 0 ? round(($hadir / $recorded) * 100, 2) : null,
                ];
            }

            // 2. Tren pengajuan (izin + peminjaman) per hari.
            $leaveQuery = LeaveRequest::query()
                ->whereBetween('created_at', [$from->copy()->startOfDay(), $to->copy()->endOfDay()]);
            $bookingQuery = Booking::query()
                ->whereBetween('created_at', [$from->copy()->startOfDay(), $to->copy()->endOfDay()]);

            if ($schoolId) {
                $leaveQuery->whereHas('student', fn ($q) => $q->where('school_id', $schoolId));
                $bookingQuery->where('school_id', $schoolId);
            }

            $leaveByDate = $leaveQuery->selectRaw('date(created_at) as d, count(*) as total')
                ->groupBy('d')->pluck('total', 'd')->toArray();
            $bookingByDate = $bookingQuery->selectRaw('date(created_at) as d, count(*) as total')
                ->groupBy('d')->pluck('total', 'd')->toArray();

            $approvalsDaily = [];
            for ($d = $from->copy(); $d->lte($to); $d->addDay()) {
                $key = $d->toDateString();
                $leaves = (int) ($leaveByDate[$key] ?? 0);
                $bookings = (int) ($bookingByDate[$key] ?? 0);
                $approvalsDaily[] = [
                    'date' => $key,
                    'leaves' => $leaves,
                    'bookings' => $bookings,
                    'total' => $leaves + $bookings,
                ];
            }

            // 3. Distribusi siswa per kelas (kelas pada tahun ajaran terpilih / aktif).
            $classQuery = SchoolClass::query()
                ->when($schoolId, fn ($q) => $q->where('school_id', $schoolId))
                ->when($academicYearId, fn ($q) => $q->where('academic_year_id', $academicYearId));

            $distribution = (clone $classQuery)
                ->withCount(['students as total_students'])
                ->orderBy('name')
                ->limit(24)
                ->get()
                ->map(fn (SchoolClass $c) => [
                    'class_id' => $c->id,
                    'class_name' => $c->name,
                    'total_students' => (int) $c->total_students,
                ])->values()->all();

            // 4. Tren akademik: rata-rata nilai & jumlah nilai yang masuk per hari.
            $gradeRows = DB::table('grades')
                ->join('students', 'grades.student_id', '=', 'students.id')
                ->whereBetween('grades.created_at', [$from->copy()->startOfDay(), $to->copy()->endOfDay()])
                ->when($schoolId, fn ($q) => $q->where('students.school_id', $schoolId))
                ->selectRaw('date(grades.created_at) as d, avg(grades.value) as avg_value, count(*) as total')
                ->groupBy('d')
                ->get()
                ->keyBy('d');

            $gradesDaily = [];
            for ($d = $from->copy(); $d->lte($to); $d->addDay()) {
                $key = $d->toDateString();
                $row = $gradeRows->get($key);
                $gradesDaily[] = [
                    'date' => $key,
                    'average' => $row ? round((float) $row->avg_value, 2) : null,
                    'count' => $row ? (int) $row->total : 0,
                ];
            }

            // 5. Penyelesaian pembelajaran: jurnal mengajar yang tercatat per hari.
            $journalByDate = DB::table('journals')
                ->join('schedules', 'journals.schedule_id', '=', 'schedules.id')
                ->join('classes', 'schedules.class_id', '=', 'classes.id')
                ->whereBetween('journals.session_date', [$from->toDateString(), $to->toDateString()])
                ->when($schoolId, fn ($q) => $q->where('classes.school_id', $schoolId))
                ->when($academicYearId, fn ($q) => $q->where('classes.academic_year_id', $academicYearId))
                ->selectRaw('journals.session_date as d, count(*) as total')
                ->groupBy('d')
                ->pluck('total', 'd')
                ->toArray();

            $journalsDaily = [];
            for ($d = $from->copy(); $d->lte($to); $d->addDay()) {
                $key = $d->toDateString();
                $journalsDaily[] = [
                    'date' => $key,
                    'journals' => (int) ($journalByDate[$key] ?? 0),
                ];
            }

            return [
                'range' => [
                    'from' => $from->toDateString(),
                    'to' => $to->toDateString(),
                    'days' => $days,
                ],
                'attendance_daily' => $attendanceDaily,
                'approvals_daily' => $approvalsDaily,
                'grades_daily' => $gradesDaily,
                'journals_daily' => $journalsDaily,
                'student_distribution' => $distribution,
                'generated_at' => Carbon::now('Asia/Jakarta')->toIso8601String(),
            ];
        });
    }

    /**
     * Opsi filter global (tahun ajaran & semester) sesuai konteks sekolah pengguna.
     * GET /dashboard/executive/filters
     */
    public function getExecutiveFilters(Request $request): array
    {
        $ctx = $this->resolveExecutiveContext($request);
        $schoolId = $ctx['school_id'];
        $isSuperAdmin = $request->user()->hasRole('super_admin');

        $years = AcademicYear::query()
            ->when($schoolId, fn ($q) => $q->where('school_id', $schoolId))
            ->orderByDesc('start_date')
            ->get(['id', 'school_id', 'name', 'start_date', 'end_date', 'is_active'])
            ->map(fn (AcademicYear $y) => [
                'id' => $y->id,
                'name' => $y->name,
                'start_date' => $y->start_date?->toDateString(),
                'end_date' => $y->end_date?->toDateString(),
                'is_active' => (bool) $y->is_active,
            ])->values()->all();

        $semesters = Semester::query()
            ->when($years, fn ($q) => $q->whereIn('academic_year_id', array_column($years, 'id')))
            ->orderBy('name')
            ->get(['id', 'academic_year_id', 'name', 'is_active'])
            ->map(fn (Semester $s) => [
                'id' => $s->id,
                'academic_year_id' => $s->academic_year_id,
                'name' => $s->name,
                'is_active' => (bool) $s->is_active,
            ])->values()->all();

        $schools = [];
        if ($isSuperAdmin) {
            $schools = School::query()->orderBy('name')->get(['id', 'name'])
                ->map(fn (School $s) => ['id' => $s->id, 'name' => $s->name])->values()->all();
        }

        return [
            'schools' => $schools,
            'academic_years' => $years,
            'semesters' => $semesters,
            'active' => [
                'school_id' => $schoolId,
                'academic_year_id' => $ctx['academic_year_id'],
                'semester_id' => $ctx['semester_id'],
            ],
            'can_switch_school' => $isSuperAdmin,
        ];
    }

    public function getExecutiveActivity(Request $request): array
    {
        $ctx = $this->resolveExecutiveContext($request);
        $schoolId = $ctx['school_id'];
        $perPage = min(50, max(1, (int) $request->query('per_page', 10)));

        $query = AuditLog::with('actor:id,username')
            ->select(['id', 'school_id', 'actor_id', 'actor_role', 'action', 'entity', 'entity_id', 'created_at'])
            ->orderByDesc('created_at');

        if ($schoolId) {
            $query->where('school_id', $schoolId);
        }

        // Filter opsional (hanya kolom aman yang boleh difilter/ditampilkan).
        $action = $request->query('action');
        if (is_string($action) && $action !== '') {
            $query->where('action', 'like', $action.'%');
        }

        $entity = $request->query('entity');
        if (is_string($entity) && $entity !== '') {
            $query->where('entity', $entity);
        }

        $paginator = $query->paginate($perPage);

        return [
            'items' => collect($paginator->items())->map(fn (AuditLog $log) => [
                'id' => $log->id,
                'action' => $log->action,
                'entity' => $log->entity,
                'entity_id' => $log->entity_id,
                'actor_role' => $log->actor_role,
                'actor_name' => $log->actor?->username ?? 'Sistem',
                'created_at' => $log->created_at?->toIso8601String(),
            ])->values()->all(),
            'meta' => [
                'current_page' => $paginator->currentPage(),
                'last_page' => $paginator->lastPage(),
                'per_page' => $paginator->perPage(),
                'total' => $paginator->total(),
            ],
        ];
    }

    /**
     * Drill-down terpusat: setiap KPI/chart membuka daftar baris nyata di balik angkanya.
     * GET /dashboard/executive/drilldown?metric=students|attendance-unrecorded|syllabus-incomplete|grading-incomplete
     *
     * Keamanan: seluruh query memakai konteks dari resolveExecutiveContext() sehingga
     * school_id/academic_year_id/semester_id dari URL tidak bisa dipakai membaca tenant lain.
     */
    public function getExecutiveDrilldown(Request $request): array
    {
        $ctx = $this->resolveExecutiveContext($request);
        $schoolId = $ctx['school_id'];
        $academicYearId = $ctx['academic_year_id'];
        $semesterId = $ctx['semester_id'];
        $metric = (string) $request->query('metric', '');
        $perPage = min(50, max(1, (int) $request->query('per_page', 10)));
        $page = max(1, (int) $request->query('page', 1));

        $scopedStudents = function () use ($schoolId, $academicYearId) {
            $q = Student::query()
                ->whereIn('status', ['aktif', 'active'])
                ->when($schoolId, fn ($sq) => $sq->where('school_id', $schoolId))
                ->when($academicYearId, fn ($sq) => $sq->whereHas(
                    'classes',
                    fn ($cq) => $cq->where('academic_year_id', $academicYearId)
                ));

            return $q;
        };

        switch ($metric) {
            case 'students':
                $title = 'Siswa aktif';
                $columns = [
                    ['key' => 'nis', 'label' => 'NIS'],
                    ['key' => 'name', 'label' => 'Nama'],
                    ['key' => 'class_name', 'label' => 'Kelas'],
                    ['key' => 'status', 'label' => 'Status'],
                ];
                $paginator = $scopedStudents()
                    ->orderBy('full_name')
                    ->paginate($perPage, ['id', 'nis', 'full_name', 'status'], 'page', $page);
                $classNames = $this->classNamesFor(collect($paginator->items())->pluck('id')->all());
                $rows = collect($paginator->items())->map(fn (Student $s) => [
                    'id' => $s->id,
                    'nis' => $s->nis,
                    'name' => $s->full_name,
                    'class_name' => $classNames[$s->id] ?? '—',
                    'status' => $s->status,
                ])->all();
                break;

            case 'attendance-unrecorded':
                $title = 'Siswa belum tercatat presensi hari ini';
                $columns = [
                    ['key' => 'nis', 'label' => 'NIS'],
                    ['key' => 'name', 'label' => 'Nama'],
                    ['key' => 'class_name', 'label' => 'Kelas'],
                ];
                $today = $ctx['today']->toDateString();
                $paginator = $scopedStudents()
                    ->whereNotExists(function ($sub) use ($today) {
                        $sub->select(DB::raw(1))
                            ->from('attendances')
                            ->whereColumn('attendances.student_id', 'students.id')
                            ->whereDate('attendances.att_date', $today);
                    })
                    ->orderBy('full_name')
                    ->paginate($perPage, ['id', 'nis', 'full_name'], 'page', $page);
                $classNames = $this->classNamesFor(collect($paginator->items())->pluck('id')->all());
                $rows = collect($paginator->items())->map(fn (Student $s) => [
                    'id' => $s->id,
                    'nis' => $s->nis,
                    'name' => $s->full_name,
                    'class_name' => $classNames[$s->id] ?? '—',
                ])->all();
                break;

            case 'syllabus-incomplete':
                $title = 'Jadwal tanpa jurnal mengajar';
                $columns = [
                    ['key' => 'class_name', 'label' => 'Kelas'],
                    ['key' => 'subject_name', 'label' => 'Mata pelajaran'],
                    ['key' => 'teacher_name', 'label' => 'Guru'],
                    ['key' => 'day', 'label' => 'Hari'],
                ];
                $dayNames = [1 => 'Senin', 2 => 'Selasa', 3 => 'Rabu', 4 => 'Kamis', 5 => 'Jumat', 6 => 'Sabtu', 7 => 'Minggu'];
                $paginator = Schedule::query()
                    ->whereHas('schoolClass', function ($q) use ($schoolId, $academicYearId) {
                        $q->when($schoolId, fn ($cq) => $cq->where('school_id', $schoolId))
                            ->when($academicYearId, fn ($cq) => $cq->where('academic_year_id', $academicYearId));
                    })
                    ->when($semesterId, fn ($q) => $q->where('semester_id', $semesterId))
                    ->whereDoesntHave('journals')
                    ->with(['schoolClass:id,name', 'subject:id,name', 'teacher:id,full_name'])
                    ->orderBy('class_id')
                    ->paginate($perPage, ['id', 'class_id', 'subject_id', 'teacher_id', 'day_of_week'], 'page', $page);
                $rows = collect($paginator->items())->map(fn (Schedule $s) => [
                    'id' => $s->id,
                    'class_name' => $s->schoolClass?->name ?? '—',
                    'subject_name' => $s->subject?->name ?? '—',
                    'teacher_name' => $s->teacher?->full_name ?? '—',
                    'day' => $dayNames[(int) $s->day_of_week] ?? '-',
                ])->all();
                break;

            case 'grading-incomplete':
                $title = 'Komponen penilaian tanpa nilai';
                $columns = [
                    ['key' => 'subject_name', 'label' => 'Mata pelajaran'],
                    ['key' => 'component', 'label' => 'Komponen'],
                    ['key' => 'class_name', 'label' => 'Kelas'],
                    ['key' => 'semester_name', 'label' => 'Semester'],
                ];
                $paginator = GradeComponent::query()
                    ->when($semesterId, fn ($q) => $q->where('semester_id', $semesterId))
                    ->when($schoolId, fn ($q) => $q->whereHas('subject', fn ($sq) => $sq->where('school_id', $schoolId)))
                    ->whereDoesntHave('grades')
                    ->with(['subject:id,name', 'semester:id,name', 'class:id,name'])
                    ->orderBy('subject_id')
                    ->paginate($perPage, ['id', 'subject_id', 'semester_id', 'class_id', 'code', 'name'], 'page', $page);
                $rows = collect($paginator->items())->map(fn (GradeComponent $c) => [
                    'id' => $c->id,
                    'subject_name' => $c->subject?->name ?? '—',
                    'component' => trim(($c->code ? $c->code.' · ' : '').$c->name),
                    'class_name' => $c->class?->name ?? 'Semua kelas',
                    'semester_name' => $c->semester?->name ?? '—',
                ])->all();
                break;

            case 'pending-approvals':
                $title = 'Pengajuan menunggu keputusan';
                $columns = [
                    ['key' => 'code', 'label' => 'Kode'],
                    ['key' => 'title', 'label' => 'Pengajuan'],
                    ['key' => 'requesterName', 'label' => 'Pemohon'],
                    ['key' => 'submittedAt', 'label' => 'Diajukan'],
                ];
                $queue = app(ApprovalService::class)->getPendingApprovals($request, $schoolId);
                $total = is_array($queue) ? count($queue) : 0;
                $rows = array_slice(is_array($queue) ? $queue : [], ($page - 1) * $perPage, $perPage);

                return [
                    'metric' => $metric,
                    'title' => $title,
                    'columns' => $columns,
                    'rows' => array_values($rows),
                    'meta' => [
                        'current_page' => $page,
                        'last_page' => max(1, (int) ceil($total / $perPage)),
                        'per_page' => $perPage,
                        'total' => $total,
                    ],
                    'context' => [
                        'school_id' => $schoolId,
                        'academic_year_id' => $academicYearId,
                        'semester_id' => $semesterId,
                    ],
                    'generated_at' => $ctx['now']->toIso8601String(),
                ];

            default:
                throw new HttpException(422, 'Metrik drill-down tidak dikenali.');
        }

        return [
            'metric' => $metric,
            'title' => $title,
            'columns' => $columns,
            'rows' => array_values($rows),
            'meta' => [
                'current_page' => $paginator->currentPage(),
                'last_page' => $paginator->lastPage(),
                'per_page' => $paginator->perPage(),
                'total' => $paginator->total(),
            ],
            'context' => [
                'school_id' => $schoolId,
                'academic_year_id' => $academicYearId,
                'semester_id' => $semesterId,
            ],
            'generated_at' => $ctx['now']->toIso8601String(),
        ];
    }

    /**
     * Nama kelas aktif untuk sekumpulan siswa (satu query, tanpa N+1).
     *
     * @param  array<int, string>  $studentIds
     * @return array<string, string>
     */
    protected function classNamesFor(array $studentIds): array
    {
        if ($studentIds === []) {
            return [];
        }

        return DB::table('class_students')
            ->join('classes', 'class_students.class_id', '=', 'classes.id')
            ->whereIn('class_students.student_id', $studentIds)
            ->whereNull('class_students.left_at')
            ->select('class_students.student_id', 'classes.name')
            ->get()
            ->mapWithKeys(fn ($row) => [(string) $row->student_id => (string) $row->name])
            ->all();
    }

    public function getExecutiveAlerts(Request $request): array
    {
        $ctx = $this->resolveExecutiveContext($request);
        $base = $this->computeOperationalAlerts($ctx);

        $affairs = $base['student_affairs_follow_up'];
        $infra = $base['infrastructure_status'];
        $attendance = $this->computeAttendanceToday($ctx);

        $items = [];
        $now = $ctx['now']->toIso8601String();

        if (($attendance['students']['unrecorded_count'] ?? 0) > 0) {
            $items[] = [
                'id' => 'attendance-unrecorded',
                'severity' => ($attendance['students']['recording_completeness'] ?? 100) < 50 ? 'high' : 'medium',
                'title' => 'Presensi siswa belum lengkap',
                'description' => sprintf(
                    '%d siswa aktif belum memiliki catatan presensi hari ini (%s%% tercatat).',
                    $attendance['students']['unrecorded_count'],
                    number_format((float) ($attendance['students']['recording_completeness'] ?? 0), 1, ',', '.')
                ),
                'link' => '/admin/academic/attendance',
                'created_at' => $now,
                'count' => (int) $attendance['students']['unrecorded_count'],
            ];
        }

        if (($affairs['active_counseling_cases'] ?? 0) > 0) {
            $items[] = [
                'id' => 'counseling-active',
                'severity' => 'high',
                'title' => 'Kasus konseling aktif',
                'description' => sprintf('%d kasus konseling belum ditutup dan perlu tindak lanjut BK.', $affairs['active_counseling_cases']),
                'link' => '/admin/counseling',
                'created_at' => $now,
                'count' => (int) $affairs['active_counseling_cases'],
            ];
        }

        if (($affairs['recent_violations_count'] ?? 0) > 0) {
            $items[] = [
                'id' => 'violations-30d',
                'severity' => 'medium',
                'title' => 'Pelanggaran kedisiplinan 30 hari terakhir',
                'description' => sprintf('%d catatan poin pelanggaran tercatat dalam 30 hari terakhir.', $affairs['recent_violations_count']),
                'link' => '/admin/student-affairs/points',
                'created_at' => $now,
                'count' => (int) $affairs['recent_violations_count'],
            ];
        }

        if (($infra['critical_tickets_count'] ?? 0) > 0) {
            $items[] = [
                'id' => 'critical-tickets',
                'severity' => 'high',
                'title' => 'Tiket sarpras darurat',
                'description' => sprintf('%d tiket berprioritas darurat/tinggi belum selesai.', $infra['critical_tickets_count']),
                'link' => '/admin/tickets',
                'created_at' => $now,
                'count' => (int) $infra['critical_tickets_count'],
            ];
        }

        if (($infra['heavily_damaged_assets'] ?? 0) > 0) {
            $items[] = [
                'id' => 'damaged-assets',
                'severity' => 'medium',
                'title' => 'Aset rusak berat',
                'description' => sprintf('%d aset tercatat rusak berat dan menunggu perbaikan/penggantian.', $infra['heavily_damaged_assets']),
                'link' => '/admin/assets',
                'created_at' => $now,
                'count' => (int) $infra['heavily_damaged_assets'],
            ];
        }

        $academic = $this->computeAcademicProgress($ctx);
        if (($academic['teacher_grading_completion']['period_configured'] ?? false)
            && ($academic['teacher_grading_completion']['completion_rate'] ?? 100) < 100) {
            $items[] = [
                'id' => 'grading-incomplete',
                'severity' => 'medium',
                'title' => 'Penilaian guru belum tuntas',
                'description' => sprintf(
                    '%d dari %d komponen penilaian belum memiliki nilai.',
                    max(0, ($academic['teacher_grading_completion']['total_components'] ?? 0) - ($academic['teacher_grading_completion']['completed_components'] ?? 0)),
                    $academic['teacher_grading_completion']['total_components'] ?? 0
                ),
                'link' => '/admin/academic/grades',
                'created_at' => $now,
                'count' => max(0, ($academic['teacher_grading_completion']['total_components'] ?? 0) - ($academic['teacher_grading_completion']['completed_components'] ?? 0)),
            ];
        }

        if (($academic['syllabus_completion']['period_configured'] ?? true) === false) {
            $items[] = [
                'id' => 'period-not-configured',
                'severity' => 'low',
                'title' => 'Periode akademik belum dikonfigurasi',
                'description' => 'Tahun ajaran aktif atau semester aktif belum tersedia, sehingga KPI akademik tidak dapat dihitung.',
                'link' => '/admin/master/academic-years',
                'created_at' => $now,
                'count' => 1,
            ];
        }

        $order = ['high' => 0, 'medium' => 1, 'low' => 2];
        usort($items, fn ($a, $b) => ($order[$a['severity']] ?? 9) <=> ($order[$b['severity']] ?? 9));

        return array_merge($base, [
            'items' => $items,
            'total' => count($items),
            'generated_at' => $now,
        ]);
    }

    protected function computeCbtLive(array $ctx): array
    {
        $schoolId = $ctx['school_id'];
        $now = $ctx['now'];

        $activeSessionQuery = ExamSession::whereIn('status', ['mengerjakan', 'in_progress']);
        $ongoingExamsQuery = Exam::whereIn('status', ['berlangsung', 'dijadwalkan', 'published'])
            ->where('start_at', '<=', $now)
            ->where('end_at', '>=', $now);

        if ($schoolId) {
            $activeSessionQuery->whereHas('exam', fn ($q) => $q->where('school_id', $schoolId));
            $ongoingExamsQuery->where('school_id', $schoolId);
        }

        $activeRoomsQuery = ExamSession::whereIn('exam_sessions.status', ['mengerjakan', 'in_progress'])
            ->join('exams', 'exam_sessions.exam_id', '=', 'exams.id');
        if ($schoolId) {
            $activeRoomsQuery->where('exams.school_id', $schoolId);
        }

        return [
            'active_students_count' => $activeSessionQuery->count(),
            'ongoing_exams_count' => $ongoingExamsQuery->count(),
            'active_rooms_count' => $activeRoomsQuery->distinct('exams.id')->count('exams.id'),
        ];
    }

    protected function computeAttendanceToday(array $ctx): array
    {
        $schoolId = $ctx['school_id'];
        $today = $ctx['today'];

        return Cache::remember('dashboard_exec_att_'.$ctx['cache_suffix'], 120, function () use ($schoolId, $today) {
            // Denominator: siswa aktif yang terdaftar di kelas aktif (bukan sekadar baris presensi tercatat)
            $expectedStudentsQuery = DB::table('students')
                ->join('class_students', function ($join) {
                    $join->on('students.id', '=', 'class_students.student_id')
                        ->whereNull('class_students.left_at');
                })
                ->whereIn('students.status', ['aktif', 'active']);
            if ($schoolId) {
                $expectedStudentsQuery->where('students.school_id', $schoolId);
            }
            $totalExpectedStudents = $expectedStudentsQuery->distinct('students.id')->count('students.id');

            // Distinct per student_id untuk mencegah double counting
            $studentAttsQuery = Attendance::whereDate('att_date', $today)
                ->whereHas('student', function ($q) use ($schoolId) {
                    $q->whereIn('status', ['aktif', 'active']);
                    if ($schoolId) {
                        $q->where('school_id', $schoolId);
                    }
                });

            $studentAtts = $studentAttsQuery
                ->select('status', DB::raw('count(distinct student_id) as count'))
                ->groupBy('status')
                ->pluck('count', 'status')
                ->toArray();

            $totalRecorded = array_sum($studentAtts);
            $studentHadir = $studentAtts['hadir'] ?? 0;
            $unrecordedCount = max(0, $totalExpectedStudents - $totalRecorded);
            $attendanceRate = $totalExpectedStudents > 0 ? round(($studentHadir / $totalExpectedStudents) * 100, 2) : 0;
            $recordingCompleteness = $totalExpectedStudents > 0 ? round(($totalRecorded / $totalExpectedStudents) * 100, 2) : 0;

            $staffAttsQuery = StaffAttendance::whereDate('att_date', $today);
            if ($schoolId) {
                $staffAttsQuery->whereHas('user', fn ($q) => $q->where('school_id', $schoolId));
            }
            $staffAtts = $staffAttsQuery
                ->select('status', DB::raw('count(distinct user_id) as count'))
                ->groupBy('status')
                ->pluck('count', 'status')
                ->toArray();

            $totalStaffAtt = array_sum($staffAtts);
            $staffHadir = $staffAtts['hadir'] ?? 0;

            return [
                'date' => $today->toDateString(),
                'students' => [
                    'total_expected' => $totalExpectedStudents,
                    'total_recorded' => $totalRecorded,
                    'unrecorded_count' => $unrecordedCount,
                    'hadir' => $studentHadir,
                    'izin' => $studentAtts['izin'] ?? 0,
                    'sakit' => $studentAtts['sakit'] ?? 0,
                    'alpa' => $studentAtts['alpa'] ?? 0,
                    'terlambat' => $studentAtts['terlambat'] ?? 0,
                    'rate' => $attendanceRate,
                    'attendance_rate' => $attendanceRate,
                    'recording_completeness' => $recordingCompleteness,
                ],
                'staff' => [
                    'total_recorded' => $totalStaffAtt,
                    'hadir' => $staffHadir,
                    'terlambat' => $staffAtts['terlambat'] ?? 0,
                    'izin' => $staffAtts['izin'] ?? 0,
                    'rate' => $totalStaffAtt > 0 ? round(($staffHadir / $totalStaffAtt) * 100, 2) : 0,
                ],
            ];
        });
    }

    protected function computeAcademicProgress(array $ctx): array
    {
        $schoolId = $ctx['school_id'];
        $academicYearId = $ctx['academic_year_id'];
        $semesterId = $ctx['semester_id'];

        return Cache::remember('dashboard_exec_acad_'.$ctx['cache_suffix'], 120, function () use ($schoolId, $academicYearId, $semesterId) {
            $periodConfigured = (bool) $academicYearId;

            if (! $periodConfigured) {
                $syllabusCompletion = [
                    'total_schedules' => 0,
                    'active_with_journals' => 0,
                    'completion_rate' => 0,
                    'period_configured' => false,
                ];
                $teacherGradingCompletion = [
                    'total_components' => 0,
                    'completed_components' => 0,
                    'completion_rate' => 0,
                    'period_configured' => false,
                ];
            } else {
                $schedulesQuery = Schedule::query()->whereHas('schoolClass', function ($q) use ($academicYearId, $schoolId) {
                    $q->where('academic_year_id', $academicYearId);
                    if ($schoolId) {
                        $q->where('school_id', $schoolId);
                    }
                });
                $totalSchedules = (clone $schedulesQuery)->count();
                $schedulesWithJournals = (clone $schedulesQuery)->has('journals')->count();
                $syllabusCompletion = [
                    'total_schedules' => $totalSchedules,
                    'active_with_journals' => $schedulesWithJournals,
                    'completion_rate' => $totalSchedules > 0 ? round(($schedulesWithJournals / $totalSchedules) * 100, 2) : 0,
                    'period_configured' => true,
                ];

                $componentsQuery = GradeComponent::query();
                if ($semesterId) {
                    $componentsQuery->where('semester_id', $semesterId);
                }
                if ($schoolId) {
                    $componentsQuery->whereHas('subject', fn ($q) => $q->where('school_id', $schoolId));
                }
                $totalComponents = (clone $componentsQuery)->count();
                $componentsWithGrades = (clone $componentsQuery)->whereHas('grades')->count();
                $teacherGradingCompletion = [
                    'total_components' => $totalComponents,
                    'completed_components' => $componentsWithGrades,
                    'completion_rate' => $totalComponents > 0 ? round(($componentsWithGrades / $totalComponents) * 100, 2) : 0,
                    'period_configured' => true,
                ];
            }

            $gradesByLevelQuery = DB::table('grades')
                ->join('students', 'grades.student_id', '=', 'students.id')
                ->join('class_students', function ($join) {
                    $join->on('students.id', '=', 'class_students.student_id')
                        ->whereNull('class_students.left_at');
                })
                ->join('classes', 'class_students.class_id', '=', 'classes.id')
                ->join('grade_levels', 'classes.grade_level_id', '=', 'grade_levels.id')
                ->select('grade_levels.id as grade_level_id', 'grade_levels.name', 'grade_levels.sort_order', DB::raw('avg(grades.value) as avg_value'), DB::raw('count(grades.id) as count'));
            if ($schoolId) {
                $gradesByLevelQuery->where('students.school_id', $schoolId);
            }
            // Hanya siswa aktif pada kelas aktif yang masuk KPI; siswa mutasi/naik
            // kelas tidak boleh menggandakan agregasi antar periode.
            $gradesByLevelQuery->whereIn('students.status', ['aktif', 'active']);
            if ($academicYearId) {
                $gradesByLevelQuery->where('classes.academic_year_id', $academicYearId);
            }
            $gradesByLevel = $gradesByLevelQuery
                ->groupBy('grade_levels.id', 'grade_levels.name', 'grade_levels.sort_order')
                ->orderBy('grade_levels.sort_order')
                ->get()
                ->map(fn ($row) => [
                    'grade_level_id' => $row->grade_level_id,
                    'level_name' => $row->name,
                    'sort_order' => (int) $row->sort_order,
                    'average_score' => round((float) $row->avg_value, 2),
                    'grades_count' => (int) $row->count,
                ])
                ->values()
                ->all();

            return [
                'syllabus_completion' => $syllabusCompletion,
                'teacher_grading_completion' => $teacherGradingCompletion,
                'grades_by_grade_level' => $gradesByLevel,
            ];
        });
    }

    /**
     * Antrean persetujuan eksekutif (real-time, selaras dengan ApprovalService::getPendingApprovals).
     */
    protected function computePendingApprovals(array $ctx): array
    {
        $schoolId = $ctx['school_id'];

        $leaveQuery = LeaveRequest::whereIn('status', ['menunggu', 'diajukan', 'pending']);
        $bookingQuery = Booking::whereIn('status', ['diajukan', 'pending']);
        $reportCardQuery = ReportCard::whereIn('status', ['terkunci', 'dikunci'])->whereNull('approved_by');

        if ($schoolId) {
            $leaveQuery->where(function ($q) use ($schoolId) {
                $q->whereHas('student', fn ($s) => $s->where('school_id', $schoolId))
                    ->orWhereHas('requester', fn ($r) => $r->where('school_id', $schoolId));
            });
            $bookingQuery->where(function ($q) use ($schoolId) {
                $q->where('school_id', $schoolId)
                    ->orWhereHas('facility', fn ($f) => $f->where('school_id', $schoolId));
            });
            $reportCardQuery->whereHas('student', fn ($s) => $s->where('school_id', $schoolId));
        }

        $leaveRequests = $leaveQuery->count();
        $facilityBookings = $bookingQuery->count();
        $reportCards = $reportCardQuery->count();

        return [
            'leave_requests' => $leaveRequests,
            'facility_bookings' => $facilityBookings,
            'report_cards' => $reportCards,
            'total' => $leaveRequests + $facilityBookings + $reportCards,
        ];
    }

    /**
     * Ringkasan PPDB/SPMB gelombang aktif: kuota jalur, pendaftar, diterima, dan sudah menjadi siswa.
     */
    protected function computePpdbSummary(array $ctx): array
    {
        $schoolId = $ctx['school_id'];

        $waveQuery = PPDBWave::where('status', 'aktif');
        if ($schoolId) {
            $waveQuery->where('school_id', $schoolId);
        }
        $activeWaveIds = $waveQuery->pluck('id');

        $targetQuota = $activeWaveIds->isNotEmpty()
            ? (int) PPDBTrack::whereIn('wave_id', $activeWaveIds)->sum('quota')
            : 0;

        $applicantQuery = Applicant::query();
        if ($activeWaveIds->isNotEmpty()) {
            $applicantQuery->whereIn('wave_id', $activeWaveIds);
        } elseif ($schoolId) {
            $applicantQuery->whereHas('wave', fn ($q) => $q->where('school_id', $schoolId));
        }

        return [
            'target_quota' => $targetQuota,
            'total_applicants' => (clone $applicantQuery)->where('status', '!=', 'draft')->count(),
            'verified_count' => (clone $applicantQuery)->whereIn('status', ['verified', 'selected', 'waitlist', 'enrolled'])->count(),
            'accepted_count' => (clone $applicantQuery)->where('decision', 'diterima')->count(),
            'enrolled_count' => (clone $applicantQuery)->where('status', 'enrolled')->count(),
        ];
    }

    /**
     * Kejadian terkini untuk pimpinan.
     *
     * Privasi (dokumen 09): isi catatan BK, pelapor anonim, dan kronik konseling TIDAK pernah
     * dimasukkan ke daftar ini — hanya hitungan kasus aktif.
     */
    protected function computeRecentIncidents(array $ctx): array
    {
        $schoolId = $ctx['school_id'];
        $now = $ctx['now'];
        $rows = [];

        $ticketsQuery = Ticket::whereNotIn('status', ['selesai', 'ditolak', 'closed', 'resolved'])
            ->whereIn('priority', ['darurat', 'tinggi'])
            ->orderByDesc('created_at');
        if ($schoolId) {
            $ticketsQuery->where('school_id', $schoolId);
        }
        foreach ($ticketsQuery->take(3)->get() as $ticket) {
            $label = $ticket->title ?: Str::limit((string) $ticket->description, 60);
            $codePrefix = $ticket->ticket_number ? " ({$ticket->ticket_number})" : '';
            $rows[] = [
                'id' => 'ticket-'.$ticket->id,
                'title' => "Tiket Sarpras{$codePrefix}: {$label}",
                'severity' => $ticket->priority === 'darurat' ? 'high' : 'medium',
                'timestamp' => $ticket->created_at?->format('d M Y H:i') ?? '-',
                '_sort' => $ticket->created_at?->timestamp ?? 0,
            ];
        }

        $violationsQuery = StudentPoint::with(['pointType', 'student'])
            ->whereHas('pointType', fn ($q) => $q->where('kind', 'pelanggaran'))
            ->where('point_date', '>=', $now->copy()->subDays(30)->toDateString())
            ->orderByDesc('point_date')
            ->orderByDesc('created_at');
        if ($schoolId) {
            $violationsQuery->whereHas('student', fn ($q) => $q->where('school_id', $schoolId));
        }
        foreach ($violationsQuery->take(3)->get() as $point) {
            $typeName = $point->pointType?->name ?? 'Pelanggaran Disiplin';
            $studentName = $point->student?->full_name;
            $severity = match (strtolower((string) ($point->pointType?->severity ?? ''))) {
                'berat', 'tinggi', 'high' => 'high',
                'sedang', 'medium' => 'medium',
                default => 'low',
            };
            $rows[] = [
                'id' => 'point-'.$point->id,
                'title' => $studentName ? "Kedisiplinan: {$typeName} ({$studentName})" : "Kedisiplinan: {$typeName}",
                'severity' => $severity,
                'timestamp' => $point->point_date ? Carbon::parse($point->point_date)->format('d M Y') : ($point->created_at?->format('d M Y') ?? '-'),
                '_sort' => $point->created_at?->timestamp ?? ($point->point_date ? Carbon::parse($point->point_date)->timestamp : 0),
            ];
        }

        $counselingQuery = CounselingCase::where('status', '!=', 'selesai');
        if ($schoolId) {
            $counselingQuery->whereHas('student', fn ($q) => $q->where('school_id', $schoolId));
        }
        $activeCounselingCases = $counselingQuery->count();
        if ($activeCounselingCases > 0) {
            $rows[] = [
                'id' => 'bk-active-summary',
                'title' => "Tindak Lanjut BK: {$activeCounselingCases} kasus aktif memerlukan pemantauan",
                'severity' => 'medium',
                'timestamp' => 'Aktif saat ini',
                '_sort' => $now->timestamp - 1,
            ];
        }

        usort($rows, fn ($a, $b) => $b['_sort'] <=> $a['_sort']);

        return array_map(
            fn ($row) => [
                'id' => $row['id'],
                'title' => $row['title'],
                'severity' => $row['severity'],
                'timestamp' => $row['timestamp'],
            ],
            array_slice($rows, 0, 5)
        );
    }

    protected function computeOperationalAlerts(array $ctx): array
    {
        $schoolId = $ctx['school_id'];
        $now = $ctx['now'];

        return Cache::remember('dashboard_exec_alerts_'.$ctx['cache_suffix'], 120, function () use ($schoolId, $now) {
            $counselingQuery = CounselingCase::where('status', '!=', 'selesai');
            $violationsQuery = StudentPoint::whereHas('pointType', fn ($q) => $q->where('kind', 'pelanggaran'))
                ->where('point_date', '>=', $now->copy()->subDays(30)->toDateString());
            if ($schoolId) {
                $counselingQuery->whereHas('student', fn ($q) => $q->where('school_id', $schoolId));
                $violationsQuery->whereHas('student', fn ($q) => $q->where('school_id', $schoolId));
            }

            $ticketsQuery = Ticket::whereNotIn('status', ['selesai', 'ditolak', 'closed', 'resolved'])
                ->where(function ($q) {
                    $q->where('priority', 'darurat')
                        ->orWhere(fn ($sub) => $sub->where('priority', 'tinggi')->where('status', 'pending'));
                });
            $assetsQuery = Asset::where('asset_condition', 'rusak_berat');
            if ($schoolId) {
                $ticketsQuery->where('school_id', $schoolId);
                $assetsQuery->where('school_id', $schoolId);
            }

            return [
                'student_affairs_follow_up' => [
                    'active_counseling_cases' => $counselingQuery->count(),
                    'recent_violations_count' => $violationsQuery->count(),
                ],
                'infrastructure_status' => [
                    'critical_tickets_count' => $ticketsQuery->count(),
                    'heavily_damaged_assets' => $assetsQuery->count(),
                ],
            ];
        });
    }

    protected function computeExecutiveOverview(array $ctx): array
    {
        $schoolId = $ctx['school_id'];
        $academicYearId = $ctx['academic_year_id'];

        return Cache::remember('dashboard_exec_overview_'.$ctx['cache_suffix'], 120, function () use ($schoolId, $academicYearId) {
            $studentsQuery = Student::query()->whereIn('status', ['aktif', 'active']);
            $teachersQuery = Teacher::query();
            $classesQuery = SchoolClass::query();
            if ($schoolId) {
                $studentsQuery->where('school_id', $schoolId);
                $teachersQuery->where('school_id', $schoolId);
                $classesQuery->where('school_id', $schoolId);
            }
            if ($academicYearId) {
                $classesQuery->where('academic_year_id', $academicYearId);
            }

            $pendingAchievements = Achievement::where('verification_status', 'pending');
            $pendingBookings = Booking::where('status', 'diajukan');
            if ($schoolId) {
                $pendingAchievements->whereHas('student', fn ($q) => $q->where('school_id', $schoolId));
                $pendingBookings->whereHas('facility', fn ($q) => $q->where('school_id', $schoolId));
            }

            $achCount = $pendingAchievements->count();
            $bookCount = $pendingBookings->count();

            return [
                'total_students' => $studentsQuery->count(),
                'total_teachers' => $teachersQuery->count(),
                'total_classes' => $classesQuery->count(),
                'pending_verifications' => [
                    'achievements' => $achCount,
                    'facility_bookings' => $bookCount,
                    'total' => $achCount + $bookCount,
                ],
            ];
        });
    }

    /**
     * BE-RPT-02 / GAP-E: Dashboard Guru.
     */
    public function getTeacherDashboard(Request $request): array
    {
        $user = $request->user();
        if (! $user) {
            throw new HttpException(401, 'Unauthenticated');
        }

        $teacher = Teacher::where('user_id', $user->id)->first();
        if (! $teacher && ! $user->hasRole(['super_admin', 'admin'])) {
            throw new HttpException(403, 'Akses ditolak: Profil guru tidak ditemukan.');
        }

        $teacherId = $teacher?->id;
        $cacheKey = "rpt:teacher-dashboard:{$user->id}:".($teacherId ?? 'admin').':'.Carbon::today()->toDateString();

        return Cache::remember($cacheKey, 45, function () use ($user, $teacher, $teacherId) {
            $dayNames = [
                1 => 'Senin', 2 => 'Selasa', 3 => 'Rabu', 4 => 'Kamis',
                5 => 'Jumat', 6 => 'Sabtu', 7 => 'Minggu',
            ];
            $todayDayIso = Carbon::now()->dayOfWeekIso;
            $todayDay = $dayNames[$todayDayIso] ?? 'Senin';

            $assignments = $teacherId
                ? TeachingAssignment::where('teacher_id', $teacherId)
                    ->with(['schoolClass' => fn ($q) => $q->withCount('students'), 'schoolClass.students', 'subject'])
                    ->get()
                : collect([]);

            $todaySchedules = $teacherId
                ? Schedule::where('teacher_id', $teacherId)
                    ->where('day_of_week', $todayDayIso)
                    ->with(['schoolClass', 'subject', 'timeSlot'])
                    ->get()
                : collect([]);

            $pendingJournals = $teacherId
                ? Schedule::where('teacher_id', $teacherId)
                    ->whereDoesntHave('journals', fn ($q) => $q->whereDate('session_date', Carbon::today()))
                    ->count()
                : 0;

            // GAP-E: Esai CBT menunggu koreksi (uraian) untuk ujian yang dibuat oleh guru atau mapel yang diampunya
            $teacherSubjectIds = $assignments->pluck('subject_id')->unique()->filter()->values()->all();
            $teacherExamIds = Exam::where(function ($q) use ($user, $teacherSubjectIds) {
                $q->where('created_by', $user->id);
                if (! empty($teacherSubjectIds)) {
                    $q->orWhereIn('subject_id', $teacherSubjectIds);
                }
            })->pluck('id')->all();

            $pendingEssayGradingCount = ! empty($teacherExamIds)
                ? ExamAnswer::whereHas('session', function ($sq) use ($teacherExamIds) {
                    $sq->whereIn('exam_id', $teacherExamIds)->where('status', 'selesai');
                })
                    ->whereHas('question', function ($qq) {
                        $qq->where('question_type', 'uraian');
                    })
                    ->whereNull('score')
                    ->count()
                : 0;

            // GAP-E: Ringkasan progres penilaian per kelas & mata pelajaran (Preload tanpa N+1)
            $classIds = $assignments->pluck('class_id')->unique()->filter()->values()->all();
            $allComponents = (! empty($classIds) && ! empty($teacherSubjectIds))
                ? GradeComponent::whereIn('class_id', $classIds)
                    ->whereIn('subject_id', $teacherSubjectIds)
                    ->withCount('grades')
                    ->get()
                    ->groupBy(fn ($c) => $c->class_id.'_'.$c->subject_id)
                : collect([]);

            $gradingProgress = $assignments->map(function ($ta) use ($allComponents) {
                $classId = $ta->class_id;
                $subjectId = $ta->subject_id;
                $studentCount = $ta->schoolClass?->students_count ?? $ta->schoolClass?->students?->count() ?? 0;

                $components = $allComponents->get($classId.'_'.$subjectId) ?? collect([]);

                $totalComponents = $components->count();
                $completedComponents = 0;
                $componentList = [];

                foreach ($components as $comp) {
                    $actualCount = $comp->grades_count;
                    $isComplete = $studentCount > 0 ? ($actualCount >= $studentCount) : ($actualCount > 0);
                    if ($isComplete) {
                        $completedComponents++;
                    }
                    $componentList[] = [
                        'id' => $comp->id,
                        'name' => $comp->name,
                        'code' => $comp->code,
                        'grades_count' => $actualCount,
                        'expected_count' => $studentCount,
                        'is_completed' => $isComplete,
                    ];
                }

                return [
                    'class_id' => $classId,
                    'class_name' => $ta->schoolClass?->name,
                    'subject_id' => $subjectId,
                    'subject_name' => $ta->subject?->name,
                    'student_count' => $studentCount,
                    'total_components' => $totalComponents,
                    'completed_components' => $completedComponents,
                    'completion_rate' => $totalComponents > 0 ? round(($completedComponents / $totalComponents) * 100, 2) : 0,
                    'components' => $componentList,
                ];
            })->values()->all();

            $totalHours = (int) $assignments->sum('hours_per_week');
            $targetHours = 24;

            $latestSalarySlip = $teacherId ? TeacherSalarySlip::where('teacher_id', $teacherId)
                ->where('status', '!=', 'draft')
                ->orderBy('period_year', 'desc')
                ->orderBy('period_month', 'desc')
                ->with('file')
                ->first() : null;

            $salarySlipsCount = $teacherId ? TeacherSalarySlip::where('teacher_id', $teacherId)->count() : 0;

            return [
                'teacher' => [
                    'id' => $teacher?->id,
                    'name' => $teacher?->full_name ?? $user->username,
                    'nip' => $teacher?->nip,
                ],
                'teaching_classes_count' => $assignments->count(),
                'teaching_hours_recap' => [
                    'total_hours' => $totalHours,
                    'target_hours' => $targetHours,
                    'is_target_met' => $totalHours >= $targetHours,
                    'difference' => $totalHours - $targetHours,
                ],
                'latest_salary_slip' => $latestSalarySlip,
                'salary_slips_count' => $salarySlipsCount,
                'today_day' => $todayDay,
                'today_schedules' => $todaySchedules,
                'pending_journals_count' => $pendingJournals,
                'pending_essay_grading_count' => $pendingEssayGradingCount,
                'grading_progress' => $gradingProgress,
                'quick_actions' => [
                    'submit_journal' => '/api/v1/journals',
                    'grade_essay' => '/api/v1/exams',
                    'facility_booking' => '/api/v1/bookings',
                    'ticket_helpdesk' => '/api/v1/tickets',
                ],
            ];
        });
    }

    /**
     * BE-RPT-02 / GAP-C: Dashboard Siswa.
     */
    public function getStudentDashboard(Request $request): array
    {
        $user = $request->user();
        if (! $user) {
            throw new HttpException(401, 'Unauthenticated');
        }

        $student = Student::where('user_id', $user->id)->first();
        if (! $student && ! $user->hasRole(['super_admin', 'admin'])) {
            throw new HttpException(403, 'Akses ditolak: Profil siswa tidak ditemukan.');
        }

        $studentId = $student?->id;
        $cacheKey = "rpt:student-dashboard:{$user->id}:".($studentId ?? 'admin').':'.Carbon::today()->toDateString();

        return Cache::remember($cacheKey, 45, function () use ($user, $student, $studentId) {
            $activeClass = $student?->classes()
                ->wherePivotNull('left_at')
                ->whereHas('academicYear', fn ($q) => $q->where('is_active', true))
                ->first() ?? $student?->classes()->wherePivotNull('left_at')->first() ?? $student?->classes()->first();

            // 1. Presensi Hari Ini
            $todayAttendance = $studentId
                ? Attendance::where('student_id', $studentId)
                    ->whereDate('att_date', Carbon::today())
                    ->orderBy('created_at', 'desc')
                    ->first()
                : null;

            $allAtts = $studentId
                ? Attendance::where('student_id', $studentId)
                    ->orderBy('created_at', 'desc')
                    ->get()
                    ->unique('att_date')
                : collect([]);
            $totalAtt = $allAtts->count();
            $hadirAtt = $allAtts->where('status', 'hadir')->count();
            $attendanceRate = $totalAtt > 0 ? round(($hadirAtt / $totalAtt) * 100, 2) : 100.0;

            // GAP-C: Rekap Kehadiran Bulan Berjalan (Deduplikasi per tanggal unik)
            $startOfMonth = Carbon::now()->startOfMonth()->toDateString();
            $endOfMonth = Carbon::now()->endOfMonth()->toDateString();

            $monthAttsRecords = $studentId
                ? Attendance::where('student_id', $studentId)
                    ->whereBetween('att_date', [$startOfMonth, $endOfMonth])
                    ->orderBy('created_at', 'desc')
                    ->get()
                    ->unique('att_date')
                : collect([]);

            $monthAtts = $monthAttsRecords->groupBy('status')->map->count()->toArray();

            $monthTotal = $monthAttsRecords->count();
            $monthHadir = ($monthAtts['hadir'] ?? 0) + ($monthAtts['terlambat'] ?? 0);
            $monthRate = $monthTotal > 0 ? round(($monthHadir / $monthTotal) * 100, 2) : 100.0;

            $currentMonthAttendance = [
                'month' => Carbon::now()->translatedFormat('F Y'),
                'start_date' => $startOfMonth,
                'end_date' => $endOfMonth,
                'total_recorded' => $monthTotal,
                'hadir' => $monthAtts['hadir'] ?? 0,
                'izin' => $monthAtts['izin'] ?? 0,
                'sakit' => $monthAtts['sakit'] ?? 0,
                'alpa' => $monthAtts['alpa'] ?? 0,
                'terlambat' => $monthAtts['terlambat'] ?? 0,
                'rate' => $monthRate,
            ];

            // GAP-C: Jadwal Pelajaran Besok
            $dayNames = [
                1 => 'Senin', 2 => 'Selasa', 3 => 'Rabu', 4 => 'Kamis',
                5 => 'Jumat', 6 => 'Sabtu', 7 => 'Minggu',
            ];
            $tomorrowDayIso = Carbon::now()->addDay()->dayOfWeekIso;
            $tomorrowDay = $dayNames[$tomorrowDayIso] ?? 'Senin';

            $tomorrowSchedules = ($activeClass)
                ? Schedule::where('class_id', $activeClass->id)
                    ->where('day_of_week', $tomorrowDayIso)
                    ->with(['subject', 'teacher', 'room', 'timeSlot'])
                    ->get()
                : collect([]);

            // Poin Prestasi & Pelanggaran
            $prestasiPoints = $studentId
                ? (int) StudentPoint::where('student_id', $studentId)
                    ->whereHas('pointType', fn ($q) => $q->where('kind', 'prestasi'))
                    ->join('point_types', 'student_points.point_type_id', '=', 'point_types.id')
                    ->sum('point_types.points')
                : 0;

            $pelanggaranPoints = $studentId
                ? (int) StudentPoint::where('student_id', $studentId)
                    ->whereHas('pointType', fn ($q) => $q->where('kind', 'pelanggaran'))
                    ->join('point_types', 'student_points.point_type_id', '=', 'point_types.id')
                    ->sum('point_types.points')
                : 0;

            $unreturnedLoans = Loan::where('borrower_id', $user->id)
                ->whereNull('returned_at')
                ->count();

            // GAP-C: Ujian Hari Ini & Ujian Mendatang (dengan indikasi kebutuhan token)
            $now = Carbon::now();
            $studentExamIds = $studentId
                ? ExamParticipant::where('student_id', $studentId)->pluck('exam_id')->toArray()
                : [];

            $examsQuery = Exam::whereIn('id', $studentExamIds)
                ->whereIn('status', ['dijadwalkan', 'berlangsung', 'published'])
                ->where('end_at', '>=', $now)
                ->with(['subject', 'rooms'])
                ->orderBy('start_at', 'asc')
                ->get();

            $todayExams = [];

            $studentSessions = $studentId && ! empty($studentExamIds)
                ? ExamSession::whereIn('exam_id', $studentExamIds)
                    ->where('student_id', $studentId)
                    ->orderBy('created_at', 'desc')
                    ->get()
                    ->keyBy('exam_id')
                : collect([]);

            foreach ($examsQuery as $ex) {
                $start = $ex->start_at ? Carbon::parse($ex->start_at) : null;
                $end = $ex->end_at ? Carbon::parse($ex->end_at) : null;
                $isToday = $start ? $start->isToday() : false;
                $isOngoing = ($start && $end && $now->between($start, $end)) || ($ex->status === 'berlangsung');

                $requiresToken = $ex->rooms->contains(fn ($r) => ! empty($r->token));

                $session = $studentSessions->get($ex->id);
                $sessionStatus = $session?->status ?? 'belum_mulai';

                $examData = [
                    'id' => $ex->id,
                    'title' => $ex->title,
                    'exam_type' => $ex->exam_type,
                    'subject_name' => $ex->subject?->name,
                    'start_at' => $ex->start_at?->toIso8601String(),
                    'end_at' => $ex->end_at?->toIso8601String(),
                    'duration_min' => $ex->duration_min,
                    'is_today' => $isToday,
                    'is_ongoing' => $isOngoing,
                    'requires_token' => $requiresToken,
                    'session_status' => $sessionStatus,
                ];

                if ($isToday || $isOngoing) {
                    $todayExams[] = $examData;
                }
            }

            return [
                'student' => [
                    'id' => $student?->id,
                    'name' => $student?->full_name ?? $user->username,
                    'nis' => $student?->nis,
                    'class' => $activeClass?->name,
                ],
                'attendance' => [
                    'today_status' => $todayAttendance?->status ?? 'belum_tercatat',
                    'today_note' => $todayAttendance?->note,
                    'rate' => $attendanceRate,
                    'total_recorded' => $totalAtt,
                ],
                'current_month_attendance' => $currentMonthAttendance,
                'tomorrow_day' => $tomorrowDay,
                'tomorrow_schedules' => $tomorrowSchedules,
                'points' => [
                    'prestasi' => $prestasiPoints,
                    'pelanggaran' => $pelanggaranPoints,
                    'balance' => $prestasiPoints - $pelanggaranPoints,
                ],
                'library' => [
                    'unreturned_loans_count' => $unreturnedLoans,
                ],
                'today_exams' => $todayExams,
                'upcoming_exams' => $examsQuery->take(5)->map(function ($ex) {
                    $item = clone $ex;
                    $item->unsetRelation('rooms');
                    $item->makeHidden(['sync_node_token']);

                    return $item;
                })->values(),
                'quick_menus' => [
                    'download_progress_report' => '/api/v1/progress-reports',
                    'exam_cards' => '/api/v1/exams',
                    'points_history' => '/api/v1/student-points',
                ],
            ];
        });
    }

    /**
     * BE-RPT-02 / GAP-D: Dashboard Wali Murid / Orang Tua (Anti-IDOR Check).
     */
    public function getGuardianDashboard(?string $studentId, Request $request): array
    {
        $user = $request->user();
        if (! $user) {
            throw new HttpException(401, 'Unauthenticated');
        }

        if (empty($studentId)) {
            $studentId = $request->query('student_id');
        }

        $isAdmin = $user->hasRole(['super_admin', 'admin', 'principal']);
        if (empty($studentId)) {
            if ($isAdmin) {
                $student = Student::with(['classes.homeroomTeacher.user'])->firstOrFail();
                $studentId = $student->id;
            } else {
                $guardian = Guardian::where('user_id', $user->id)->first();
                if (! $guardian) {
                    throw new HttpException(403, 'Akses ditolak: Akun Anda tidak terdaftar sebagai wali murid.');
                }
                $firstChild = $guardian->students()->first();
                if (! $firstChild) {
                    throw new HttpException(404, 'Tidak ada data siswa yang terhubung dengan akun wali murid ini.');
                }
                $studentId = $firstChild->id;
            }
        }

        $student = Student::with(['classes.homeroomTeacher.user'])->findOrFail($studentId);

        // Anti-IDOR: Periksa relasi kepemilikan anak asuh
        if (! $isAdmin) {
            $guardian = Guardian::where('user_id', $user->id)->first();
            if (! $guardian) {
                throw new HttpException(403, 'Akses ditolak: Akun Anda tidak terdaftar sebagai wali murid.');
            }

            $isChild = $guardian->students()->where('students.id', $studentId)->exists();
            if (! $isChild) {
                throw new HttpException(403, 'Akses ditolak: Anda tidak memiliki wewenang mengakses data siswa ini.');
            }
        }

        $cacheKey = "rpt:guardian-dashboard:{$user->id}:{$studentId}:".Carbon::today()->toDateString();

        return Cache::remember($cacheKey, 45, function () use ($studentId, $student) {
            $todayAttendance = Attendance::where('student_id', $studentId)->whereDate('att_date', Carbon::today())->first();

            $attCounts = Attendance::where('student_id', $studentId)
                ->select('status', DB::raw('count(*) as count'))
                ->groupBy('status')
                ->pluck('count', 'status')
                ->toArray();

            $latestGrades = Grade::where('student_id', $studentId)
                ->with(['component'])
                ->orderBy('created_at', 'desc')
                ->limit(5)
                ->get();

            $prestasiPoints = (int) StudentPoint::where('student_id', $studentId)
                ->whereHas('pointType', fn ($q) => $q->where('kind', 'prestasi'))
                ->join('point_types', 'student_points.point_type_id', '=', 'point_types.id')
                ->sum('point_types.points');

            $pelanggaranPoints = (int) StudentPoint::where('student_id', $studentId)
                ->whereHas('pointType', fn ($q) => $q->where('kind', 'pelanggaran'))
                ->join('point_types', 'student_points.point_type_id', '=', 'point_types.id')
                ->sum('point_types.points');

            // GAP-D: Catatan Karakter Terbaru dari Wali Kelas (Bukan konseling privat!)
            $latestCharacterNote = CharacterNote::with(['period', 'author'])
                ->where('student_id', $studentId)
                ->orderBy('created_at', 'desc')
                ->orderBy('id', 'desc')
                ->first();

            $characterNoteData = $latestCharacterNote ? [
                'id' => $latestCharacterNote->id,
                'period_name' => $latestCharacterNote->period?->month ? 'Bulan ke-'.$latestCharacterNote->period?->month : 'Periode Penilaian',
                'homeroom_note' => $latestCharacterNote->homeroom_note,
                'scale_data' => $latestCharacterNote->scale_data,
                'author_name' => $latestCharacterNote->author?->username,
                'created_at' => $latestCharacterNote->created_at?->toIso8601String(),
            ] : null;

            // GAP-D: Kontak Wali Kelas
            $activeClass = $student->classes()
                ->wherePivotNull('left_at')
                ->whereHas('academicYear', fn ($q) => $q->where('is_active', true))
                ->first() ?? $student->classes()->wherePivotNull('left_at')->first() ?? $student->classes()->first();
            $homeroomTeacher = $activeClass?->homeroomTeacher;
            $homeroomUser = $homeroomTeacher?->user;
            $homeroomPhone = $homeroomTeacher?->phone ?? $homeroomUser?->phone;

            $homeroomTeacherContact = $homeroomTeacher ? [
                'teacher_id' => $homeroomTeacher->id,
                'name' => $homeroomTeacher->full_name,
                'nip' => $homeroomTeacher->nip,
                'phone' => $homeroomPhone,
                'email' => $homeroomUser?->email,
            ] : null;

            // GAP-D: Kontak Guru BK (Ditugaskan pada kasus anak atau konselor sekolah)
            $activeCase = CounselingCase::where('student_id', $studentId)
                ->with('counselor.teacher')
                ->whereNotNull('counselor_id')
                ->first();

            $counselorUser = $activeCase?->counselor
                ?? User::whereHas('roles', function ($q) {
                    $q->whereIn('code', ['counselor', 'guru_bk', 'bk']);
                })->with('teacher')->first();
            $counselorPhone = $counselorUser?->teacher?->phone ?? $counselorUser?->phone;

            $counselorContact = $counselorUser ? [
                'user_id' => $counselorUser->id,
                'name' => $counselorUser->teacher?->full_name ?? $counselorUser->username,
                'phone' => $counselorPhone,
                'email' => $counselorUser->email,
            ] : null;

            return [
                'student' => [
                    'id' => $student->id,
                    'name' => $student->full_name,
                    'nis' => $student->nis,
                    'class' => $activeClass?->name,
                ],
                'attendance_today' => [
                    'status' => $todayAttendance?->status ?? 'belum_tercatat',
                    'note' => $todayAttendance?->note,
                ],
                'attendance_summary' => [
                    'hadir' => $attCounts['hadir'] ?? 0,
                    'izin' => $attCounts['izin'] ?? 0,
                    'sakit' => $attCounts['sakit'] ?? 0,
                    'alpa' => $attCounts['alpa'] ?? 0,
                    'terlambat' => $attCounts['terlambat'] ?? 0,
                ],
                'latest_grades' => $latestGrades,
                'character_points' => [
                    'prestasi' => $prestasiPoints,
                    'pelanggaran' => $pelanggaranPoints,
                    'balance' => $prestasiPoints - $pelanggaranPoints,
                ],
                'latest_character_note' => $characterNoteData,
                'homeroom_teacher_contact' => $homeroomTeacherContact,
                'counselor_contact' => $counselorContact,
                'payment_administration' => [
                    'status' => 'not_available',
                    'notes' => 'Modul pembayaran/administrasi keuangan saat ini berstatus out-of-scope (menunggu kebijakan sekolah).',
                ],
                'quick_actions' => [
                    'download_progress_report_pdf' => '/api/v1/progress-reports',
                    'contact_homeroom_url' => $this->formatWhatsAppUrl($homeroomPhone),
                    'contact_counselor_url' => $this->formatWhatsAppUrl($counselorPhone),
                ],
            ];
        });
    }

    protected function authorizeExecutive(?User $user): void
    {
        if (! $user) {
            throw new HttpException(401, 'Unauthenticated');
        }

        $allowed = $user->hasRole(['super_admin', 'admin', 'principal', 'admin_tu', 'kurikulum', 'kesiswaan', 'student_affairs']) ||
            $user->hasPermission('dashboard.executive') ||
            $user->hasPermission('executive.dashboard.view');

        if (! $allowed) {
            throw new HttpException(403, 'Akses ditolak: Anda tidak memiliki wewenang mengakses Dashboard Eksekutif.');
        }
    }

    /**
     * Normalisasi nomor telepon dan buat tautan resmi WhatsApp dengan kode negara Indonesia (62).
     */
    protected function formatWhatsAppUrl(?string $phone): ?string
    {
        if (! $phone) {
            return null;
        }

        $digits = preg_replace('/[^0-9]/', '', $phone);
        if (empty($digits)) {
            return null;
        }

        if (str_starts_with($digits, '0')) {
            $digits = '62'.substr($digits, 1);
        } elseif (str_starts_with($digits, '8')) {
            $digits = '62'.$digits;
        }

        return 'https://wa.me/'.$digits;
    }
}
