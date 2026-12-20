<?php

namespace App\Http\Controllers\Api\V1\Teacher;

use App\Http\Controllers\Controller;
use App\Models\Attendance;
use App\Models\Journal;
use App\Models\Schedule;
use App\Models\SchoolClass;
use App\Models\Semester;
use App\Models\Student;
use App\Models\StudentPoint;
use App\Models\Subject;
use App\Models\TeachingAssignment;
use App\Services\Academic\AttendanceAggregator;
use App\Traits\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class TeacherDashboardController extends Controller
{
    use ApiResponse;
    use TeacherPortalContextTrait;

    /**
     * GET /api/v1/me/teacher/dashboard
     */
    public function dashboard(Request $request): JsonResponse
    {
        $teacher = $this->getTeacher($request);
        if (! $teacher) {
            return $this->errorResponse('Akses ditolak: Profil guru tidak ditemukan.', 'FORBIDDEN', 403);
        }

        $today = now()->dayOfWeekIso;
        $todaySchedules = Schedule::with(['class', 'subject', 'timeSlot'])
            ->where('teacher_id', $teacher->id)
            ->where('day_of_week', $today)
            ->get();

        $classesCount = TeachingAssignment::where('teacher_id', $teacher->id)
            ->distinct('class_id')
            ->count('class_id');

        $todayScheduleIds = $todaySchedules->pluck('id')->all();
        $recordedTodayScheduleIds = empty($todayScheduleIds)
            ? []
            : Journal::where('teacher_id', $teacher->id)
                ->whereIn('schedule_id', $todayScheduleIds)
                ->whereDate('session_date', now()->toDateString())
                ->pluck('schedule_id')
                ->all();
        $pendingJournalsCount = $todaySchedules
            ->reject(fn (Schedule $s) => in_array($s->id, $recordedTodayScheduleIds, true))
            ->count();

        return $this->successResponse([
            'teacherName' => $teacher->full_name,
            'nip' => $teacher->nip ?? '',
            'photoFileId' => $teacher->photo_file_id,
            'photoUrl' => $teacher->photoFile?->url,
            'assignedClassesCount' => $classesCount,
            'todaySchedulesCount' => $todaySchedules->count(),
            'pendingJournalsCount' => $pendingJournalsCount,
        ]);
    }

    /**
     * GET /api/v1/me/teacher/classes
     */
    public function classes(Request $request): JsonResponse
    {
        $teacher = $this->getTeacher($request);
        if (! $teacher) {
            return $this->errorResponse('Akses ditolak: Profil guru tidak ditemukan.', 'FORBIDDEN', 403);
        }

        $assignedClassIds = TeachingAssignment::where('teacher_id', $teacher->id)
            ->pluck('class_id')
            ->merge(SchoolClass::where('homeroom_teacher_id', $teacher->id)->pluck('id'))
            ->unique();

        $classes = SchoolClass::withCount(['activeStudents as students_count'])
            ->with('gradeLevel')
            ->whereIn('id', $assignedClassIds)
            ->get();

        $data = $classes->map(fn (SchoolClass $c) => [
            'id' => $c->id,
            'name' => $c->name,
            'gradeLevel' => $c->gradeLevel?->sort_order ?? 7,
            'studentCount' => $c->students_count,
        ]);

        return $this->successResponse($data);
    }

    /**
     * GET /api/v1/me/teacher/schedules
     */
    public function schedules(Request $request): JsonResponse
    {
        $teacher = $this->getTeacher($request);
        if (! $teacher) {
            return $this->errorResponse('Akses ditolak: Profil guru tidak ditemukan.', 'FORBIDDEN', 403);
        }

        $schedules = Schedule::with(['class', 'subject', 'room', 'timeSlot'])
            ->where('teacher_id', $teacher->id)
            ->orderBy('day_of_week')
            ->get();

        $scheduleIds = $schedules->pluck('id')->all();
        $recordedTodayIds = empty($scheduleIds)
            ? []
            : Journal::where('teacher_id', $teacher->id)
                ->whereIn('schedule_id', $scheduleIds)
                ->whereDate('session_date', now()->toDateString())
                ->pluck('schedule_id')
                ->all();

        $data = $schedules->map(fn (Schedule $s) => [
            'id' => $s->id,
            'dayOfWeek' => $s->day_of_week,
            'dayName' => $this->getDayName($s->day_of_week),
            'startTime' => $s->timeSlot?->start_time ? substr($s->timeSlot->start_time, 0, 5) : '07:00',
            'endTime' => $s->timeSlot?->end_time ? substr($s->timeSlot->end_time, 0, 5) : '08:20',
            'classId' => $s->class_id,
            'className' => $s->class?->name ?? 'Kelas',
            'subjectId' => $s->subject_id,
            'subjectName' => $s->subject?->name ?? 'Mata Pelajaran',
            'roomName' => $s->room?->name ?? 'Ruang Kelas',
            'isAttendanceRecorded' => in_array($s->id, $recordedTodayIds, true),
        ]);

        return $this->successResponse($data);
    }

    /**
     * GET /api/v1/me/teacher/classes/{classId}/students
     */
    public function classStudents(Request $request, string $classId): JsonResponse
    {
        $teacher = $this->getTeacher($request);
        if (! $teacher) {
            return $this->errorResponse('Akses ditolak: Profil guru tidak ditemukan.', 'FORBIDDEN', 403);
        }

        if (! $this->verifyClassAccess($teacher, $classId)) {
            return $this->errorResponse('Akses ditolak: Anda tidak ditugaskan di kelas ini.', 'FORBIDDEN', 403);
        }

        $schoolClass = SchoolClass::with(['activeStudents.photoFile', 'activeStudents.guardians', 'academicYear'])->find($classId);
        if (! $schoolClass) {
            return $this->errorResponse('Kelas tidak ditemukan.', 'NOT_FOUND', 404);
        }

        $studentIds = $schoolClass->activeStudents->pluck('id')->all();
        $attendancesByStudent = collect();
        $pointsByStudent = collect();

        if (! empty($studentIds)) {
            $activeSemester = Semester::where('academic_year_id', $schoolClass->academic_year_id)
                ->where('is_active', true)
                ->first()
                ?? Semester::where('is_active', true)->first();

            $attQuery = Attendance::whereIn('student_id', $studentIds);
            if ($activeSemester?->start_date && $activeSemester?->end_date) {
                $attQuery->whereBetween('att_date', [$activeSemester->start_date, $activeSemester->end_date]);
            }
            $attendancesByStudent = $attQuery->get()->groupBy('student_id');

            $pointsByStudent = StudentPoint::with('pointType')
                ->whereIn('student_id', $studentIds)
                ->get()
                ->groupBy('student_id');
        }

        $aggregator = app(AttendanceAggregator::class);

        $data = $schoolClass->activeStudents->map(function (Student $s) use ($schoolClass, $attendancesByStudent, $pointsByStudent, $aggregator) {
            $program = $this->resolveStudentProgram($s, $schoolClass);

            $primaryGuardian = $s->guardians
                ->sortByDesc(fn ($g) => (bool) ($g->pivot?->is_primary ?? false))
                ->first();
            $parentName = $primaryGuardian?->full_name ?: null;
            $parentPhone = $primaryGuardian
                ? ($primaryGuardian->whatsapp_number ?: ($primaryGuardian->phone && $primaryGuardian->phone !== '-' ? $primaryGuardian->phone : null))
                : null;

            $attSummary = $aggregator->summarizeDaily($attendancesByStudent->get($s->id, collect()), 1);
            $attendanceRate = $attSummary['total_recorded'] > 0 ? (float) $attSummary['percentage'] : null;

            $studentPoints = $pointsByStudent->get($s->id, collect());
            $totalPoints = $studentPoints->sum(function (StudentPoint $sp) {
                $pts = (int) ($sp->pointType?->points ?? 0);
                $kind = strtolower((string) ($sp->pointType?->kind ?? ''));

                return $kind === 'pelanggaran' ? -abs($pts) : abs($pts);
            });

            return [
                'studentId' => $s->id,
                'studentName' => $s->full_name,
                'nisn' => $s->nisn ?? '',
                'nis' => $s->nis ?? '',
                'gender' => $s->gender === 'P' ? 'P' : 'L',
                'avatar_url' => $s->photoFile?->url,
                'parentName' => $parentName,
                'parentPhone' => $parentPhone,
                'attendanceRate' => $attendanceRate,
                'totalPoints' => (int) $totalPoints,
                'programType' => $program['type'],
                'programLabel' => $program['label'],
                'status' => $s->status,
                'notes' => null,
            ];
        });

        return $this->successResponse($data);
    }

    /**
     * GET /api/v1/me/teacher/subjects
     * Mengembalikan daftar mata pelajaran yang diampu guru (dari penugasan & jadwal).
     */
    public function subjects(Request $request): JsonResponse
    {
        $teacher = $this->getTeacher($request);
        if (! $teacher) {
            return $this->errorResponse('Akses ditolak: Profil guru tidak ditemukan.', 'FORBIDDEN', 403);
        }

        $subjectIds = TeachingAssignment::where('teacher_id', $teacher->id)
            ->pluck('subject_id')
            ->merge(Schedule::where('teacher_id', $teacher->id)->pluck('subject_id'))
            ->filter()
            ->unique();

        $subjects = Subject::whereIn('id', $subjectIds)->orderBy('name')->get();

        $data = $subjects->map(fn (Subject $s) => [
            'id' => $s->id,
            'name' => $s->name,
            'code' => $s->code,
            'subject_group' => $s->subject_group,
        ]);

        return $this->successResponse($data);
    }
}
