<?php

namespace App\Http\Controllers\Api\V1\Teacher;

use App\Http\Controllers\Controller;
use App\Models\Attendance;
use App\Models\Journal;
use App\Models\Schedule;
use App\Traits\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

class TeacherAttendanceController extends Controller
{
    use ApiResponse;
    use TeacherPortalContextTrait;

    /**
     * GET /api/v1/me/teacher/attendance/sessions
     */
    public function attendanceSessions(Request $request): JsonResponse
    {
        $teacher = $this->getTeacher($request);
        if (! $teacher) {
            return $this->errorResponse('Akses ditolak: Profil guru tidak ditemukan.', 'FORBIDDEN', 403);
        }

        $journals = Journal::with(['schedule.class', 'schedule.subject', 'attendances'])
            ->where('teacher_id', $teacher->id)
            ->latest('session_date')
            ->paginate(15);

        return $this->paginatedResponse($journals);
    }

    /**
     * POST /api/v1/me/teacher/attendance/sessions
     */
    public function recordAttendanceSession(Request $request): JsonResponse
    {
        $teacher = $this->getTeacher($request);
        if (! $teacher) {
            return $this->errorResponse('Akses ditolak: Profil guru tidak ditemukan.', 'FORBIDDEN', 403);
        }

        $input = $request->all();
        $classId = $input['class_id'] ?? $input['classId'] ?? null;
        $subjectId = $input['subject_id'] ?? $input['subjectId'] ?? null;
        $scheduleId = $input['schedule_id'] ?? $input['scheduleId'] ?? null;
        $sessionDate = $input['session_date'] ?? $input['sessionDate'] ?? $input['date'] ?? now()->toDateString();
        $sessionTopic = $input['session_topic'] ?? $input['sessionTopic'] ?? $input['topic'] ?? 'Pembelajaran Tatap Muka';
        $attendeesRaw = $input['attendees'] ?? [];

        // BE-SEC-01: sesi presensi tanpa jadwal harus menyebut kelas & mapel.
        // Dulu permintaan tanpa ID apa pun tetap tersimpan (201) dengan referensi kosong.
        if (! ($scheduleId && Str::isUuid($scheduleId)) && (! $classId || ! $subjectId)) {
            return $this->errorResponse('Kelas dan mata pelajaran wajib diisi.', 'VALIDATION_ERROR', 422);
        }

        foreach (['class_id' => $classId, 'subject_id' => $subjectId] as $field => $value) {
            if (is_string($value) && trim($value) !== '' && ! Str::isUuid($value)) {
                return $this->errorResponse("Format {$field} tidak valid (harus UUID).", 'VALIDATION_ERROR', 422);
            }
        }

        if (is_string($scheduleId) && trim($scheduleId) !== '' && ! Str::isUuid($scheduleId)
            && ! (is_string($classId) && Str::isUuid($classId) && is_string($subjectId) && Str::isUuid($subjectId))) {
            return $this->errorResponse('Format schedule_id tidak valid (harus UUID) atau sertakan kelas & mata pelajaran.', 'VALIDATION_ERROR', 422);
        }

        // FIX-GURU-01 (AC3): Toleransi jika scheduleId bukan UUID, fallback selesaikan via classId & subjectId
        if ($scheduleId && Str::isUuid($scheduleId)) {
            $schedule = Schedule::where('id', $scheduleId)->where('teacher_id', $teacher->id)->first();
            if (! $schedule) {
                return $this->errorResponse('Jadwal mengajar tidak ditemukan atau bukan milik Anda.', 'FORBIDDEN', 403);
            }
            if ($classId && Str::isUuid($classId) && $schedule->class_id !== $classId) {
                return $this->errorResponse('Jadwal tidak sesuai dengan kelas yang dipilih.', 'VALIDATION_ERROR', 422);
            }
            if ($subjectId && Str::isUuid($subjectId) && $schedule->subject_id !== $subjectId) {
                return $this->errorResponse('Jadwal tidak sesuai dengan mata pelajaran yang dipilih.', 'VALIDATION_ERROR', 422);
            }
        } else {
            $schedule = null;
            if ($classId && $subjectId && Str::isUuid($classId) && Str::isUuid($subjectId)) {
                if (! $this->verifyClassAccess($teacher, $classId)) {
                    return $this->errorResponse('Akses ditolak: Anda tidak ditugaskan di kelas ini.', 'FORBIDDEN', 403);
                }

                if (! $this->verifySubjectAccess($teacher, $subjectId, $classId)) {
                    return $this->errorResponse('Akses ditolak: Anda tidak ditugaskan mengampu mata pelajaran ini di kelas terkait.', 'FORBIDDEN', 403);
                }

                $schedule = $this->resolveScheduleForTeacher($teacher, null, $classId, $subjectId);
            }

            if (! $schedule) {
                return $this->errorResponse('Jadwal kelas dan mata pelajaran wajib dipilih.', 'VALIDATION_ERROR', 422);
            }
        }

        $normalizedAttendees = [];
        if (is_array($attendeesRaw)) {
            foreach ($attendeesRaw as $att) {
                $studentId = $att['student_id'] ?? $att['studentId'] ?? null;
                if (! $studentId || ! Str::isUuid($studentId)) {
                    continue;
                }
                $statusRaw = strtolower((string) ($att['status'] ?? 'present'));
                $mappedStatus = match ($statusRaw) {
                    'present', 'hadir' => 'hadir',
                    'sick', 'sakit' => 'sakit',
                    'permission', 'izin' => 'izin',
                    'late', 'terlambat' => 'terlambat',
                    default => 'alpa',
                };
                $notes = $att['notes'] ?? $att['note'] ?? null;

                $normalizedAttendees[] = [
                    'student_id' => $studentId,
                    'status' => $mappedStatus,
                    'notes' => $notes,
                ];
            }
        }

        DB::transaction(function () use ($teacher, $schedule, $sessionDate, $sessionTopic, $normalizedAttendees, $request) {
            $journal = Journal::firstOrCreate(
                [
                    'teacher_id' => $teacher->id,
                    'schedule_id' => $schedule->id,
                    'session_date' => $sessionDate,
                ],
                [
                    'class_id' => $schedule->class_id,
                    'topic' => $sessionTopic ?: 'Pembelajaran Tatap Muka',
                    'method' => 'Tatap Muka',
                ]
            );

            foreach ($normalizedAttendees as $att) {
                Attendance::updateOrCreate(
                    [
                        'journal_id' => $journal->id,
                        'student_id' => $att['student_id'],
                    ],
                    [
                        'att_date' => $sessionDate,
                        'class_id' => $schedule->class_id,
                        'status' => $att['status'],
                        'source' => 'guru',
                        'note' => $att['notes'],
                        'recorded_by' => $request->user()?->id,
                    ]
                );
            }
        });

        return $this->successResponse(['message' => 'Presensi KBM berhasil disimpan.'], 201);
    }

    /**
     * GET /api/v1/me/teacher/journals
     */
    public function journals(Request $request): JsonResponse
    {
        $teacher = $this->getTeacher($request);
        if (! $teacher) {
            return $this->errorResponse('Akses ditolak: Profil guru tidak ditemukan.', 'FORBIDDEN', 403);
        }

        $query = Journal::with(['schedule.class', 'schedule.subject', 'schedule.timeSlot', 'attendances.student'])
            ->where('teacher_id', $teacher->id);

        if ($request->filled('class_id') && Str::isUuid($request->input('class_id'))) {
            $classId = $request->input('class_id');
            $query->whereHas('schedule', function ($q) use ($classId) {
                $q->where('class_id', $classId);
            });
        }

        if ($request->filled('subject_id') && Str::isUuid($request->input('subject_id'))) {
            $subjectId = $request->input('subject_id');
            $query->whereHas('schedule', function ($q) use ($subjectId) {
                $q->where('subject_id', $subjectId);
            });
        }

        $journals = $query->latest('session_date')->get();

        $totalCount = $journals->count();
        $data = $journals->values()->map(function (Journal $j, int $index) use ($totalCount) {
            return [
                'id' => $j->id,
                'scheduleId' => $j->schedule_id,
                'schedule_id' => $j->schedule_id,
                'classId' => $j->schedule?->class_id ?? '',
                'class_id' => $j->schedule?->class_id ?? '',
                'className' => $j->schedule?->class?->name ?? 'Kelas',
                'subjectId' => $j->schedule?->subject_id ?? '',
                'subject_id' => $j->schedule?->subject_id ?? '',
                'subjectName' => $j->schedule?->subject?->name ?? 'Mata Pelajaran',
                'meeting_number' => $totalCount - $index,
                'date' => $j->session_date?->format('Y-m-d') ?? (string) $j->session_date,
                'session_date' => $j->session_date?->format('Y-m-d') ?? (string) $j->session_date,
                'timeSlot' => ($j->schedule?->timeSlot?->start_time && $j->schedule?->timeSlot?->end_time)
                    ? substr($j->schedule->timeSlot->start_time, 0, 5).' - '.substr($j->schedule->timeSlot->end_time, 0, 5)
                    : '07:00 - 08:20',
                'lessonTopic' => $j->topic ?? '',
                'topic' => $j->topic ?? '',
                'method' => $j->method ?? 'Tatap Muka',
                'competenceIndicator' => $j->notes ?? '',
                'notes' => $j->notes ?? '',
                // FIX-GURU-01: rekap presensi nyata dihitung dari relasi attendances.
                'attendance_summary' => $this->summarizeAttendances($j->attendances),
                'studentAbsentees' => $this->extractAbsentees($j->attendances),
                'learningObstacles' => '',
                'isLocked' => false,
                'createdAt' => $j->created_at?->toISOString() ?? now()->toISOString(),
            ];
        });

        return $this->successResponse($data);
    }

    /**
     * POST /api/v1/me/teacher/journals
     */
    public function storeJournal(Request $request): JsonResponse
    {
        $teacher = $this->getTeacher($request);
        if (! $teacher) {
            return $this->errorResponse('Akses ditolak: Profil guru tidak ditemukan.', 'FORBIDDEN', 403);
        }

        // Support both snake_case and camelCase payloads
        $scheduleId = $request->input('schedule_id', $request->input('scheduleId'));
        $classId = $request->input('class_id', $request->input('classId'));
        $subjectId = $request->input('subject_id', $request->input('subjectId'));
        $sessionDate = $request->input('session_date', $request->input('sessionDate', $request->input('date', now()->toDateString())));
        $topic = $request->input('topic', $request->input('lesson_topic', $request->input('lessonTopic', 'Pembelajaran Tatap Muka')));
        $notes = $request->input('notes', $request->input('competence_indicator', $request->input('competenceIndicator', '')));
        $learningObstacles = $request->input('learning_obstacles', $request->input('learningObstacles', ''));
        $method = $request->input('method', 'Tatap Muka');

        if (! empty($learningObstacles)) {
            $notes = trim($notes."\nCatatan Kendala: ".$learningObstacles);
        }

        // BE-SEC-01: ID yang dikirim tapi bukan UUID ditolak 422 — KECUALI
        // schedule_id, yang boleh diabaikan bila kelas & mapel valid (fallback resmi
        // FIX-GURU-01). Tanpa kelas/mapel valid, permintaan tetap ditolak.
        foreach (['class_id' => $classId, 'subject_id' => $subjectId] as $field => $value) {
            if (is_string($value) && trim($value) !== '' && ! Str::isUuid($value)) {
                return $this->errorResponse("Format {$field} tidak valid (harus UUID).", 'VALIDATION_ERROR', 422);
            }
        }

        $kelasMapelValid = is_string($classId) && Str::isUuid($classId)
            && is_string($subjectId) && Str::isUuid($subjectId);

        if (is_string($scheduleId) && trim($scheduleId) !== '' && ! Str::isUuid($scheduleId) && ! $kelasMapelValid) {
            return $this->errorResponse('Format schedule_id tidak valid (harus UUID) atau sertakan kelas & mata pelajaran.', 'VALIDATION_ERROR', 422);
        }

        // FIX-GURU-01 (AC3): Validasi & toleransi bila scheduleId non-UUID, selesaikan via classId & subjectId
        $schedule = null;
        if ($scheduleId && Str::isUuid($scheduleId)) {
            $schedule = Schedule::where('id', $scheduleId)->where('teacher_id', $teacher->id)->first();
            if (! $schedule) {
                return $this->errorResponse('Jadwal pembelajaran tidak ditemukan atau bukan milik Anda.', 'FORBIDDEN', 403);
            }
            if ($classId && Str::isUuid($classId) && $schedule->class_id !== $classId) {
                return $this->errorResponse('Jadwal tidak sesuai dengan kelas yang dipilih.', 'VALIDATION_ERROR', 422);
            }
            if ($subjectId && Str::isUuid($subjectId) && $schedule->subject_id !== $subjectId) {
                return $this->errorResponse('Jadwal tidak sesuai dengan mata pelajaran yang dipilih.', 'VALIDATION_ERROR', 422);
            }
            if (! $this->verifyClassAccess($teacher, $schedule->class_id)) {
                return $this->errorResponse('Akses ditolak: Anda tidak ditugaskan di kelas ini.', 'FORBIDDEN', 403);
            }
            if (! $this->verifySubjectAccess($teacher, $schedule->subject_id, $schedule->class_id)) {
                return $this->errorResponse('Akses ditolak: Anda tidak ditugaskan mengampu mata pelajaran ini di kelas terkait.', 'FORBIDDEN', 403);
            }
        } else {
            if ($classId && $subjectId && Str::isUuid($classId) && Str::isUuid($subjectId)) {
                if (! $this->verifyClassAccess($teacher, $classId)) {
                    return $this->errorResponse('Akses ditolak: Anda tidak ditugaskan di kelas ini.', 'FORBIDDEN', 403);
                }

                if (! $this->verifySubjectAccess($teacher, $subjectId, $classId)) {
                    return $this->errorResponse('Akses ditolak: Anda tidak ditugaskan mengampu mata pelajaran ini di kelas terkait.', 'FORBIDDEN', 403);
                }

                $schedule = $this->resolveScheduleForTeacher($teacher, null, $classId, $subjectId);
            }

            if (! $schedule) {
                return $this->errorResponse('Jadwal pembelajaran dan mata pelajaran wajib dipilih.', 'VALIDATION_ERROR', 422);
            }
        }

        // FIX-GURU-01: jurnal + presensi disimpan dalam satu transaksi agar riwayat konsisten
        // (menghindari duplikasi jurnal dari endpoint presensi terpisah & gating UUID di klien).
        $normalizedAttendees = $this->normalizeAttendees(
            $request->input('attendances', $request->input('attendees', []))
        );

        $journal = DB::transaction(function () use ($teacher, $schedule, $sessionDate, $topic, $method, $notes, $normalizedAttendees, $request) {
            $journal = Journal::firstOrCreate(
                [
                    'teacher_id' => $teacher->id,
                    'schedule_id' => $schedule->id,
                    'session_date' => $sessionDate,
                ],
                [
                    'class_id' => $schedule->class_id,
                    'topic' => $topic ?: 'Topik KBM',
                    'method' => $method ?: 'Tatap Muka',
                    'notes' => $notes ?: null,
                ]
            );

            foreach ($normalizedAttendees as $att) {
                Attendance::updateOrCreate(
                    [
                        'journal_id' => $journal->id,
                        'student_id' => $att['student_id'],
                    ],
                    [
                        'att_date' => $sessionDate,
                        'class_id' => $schedule->class_id,
                        'status' => $att['status'],
                        'source' => 'guru',
                        'note' => $att['notes'],
                        'recorded_by' => $request->user()?->id,
                    ]
                );
            }

            return $journal;
        });

        $journal->load(['schedule.class', 'schedule.subject', 'attendances.student']);

        return $this->successResponse([
            'id' => $journal->id,
            'scheduleId' => $journal->schedule_id,
            'schedule_id' => $journal->schedule_id,
            'classId' => $journal->schedule?->class_id ?? $classId ?? '',
            'class_id' => $journal->schedule?->class_id ?? $classId ?? '',
            'className' => $journal->schedule?->class?->name ?? 'Kelas',
            'subjectId' => $journal->schedule?->subject_id ?? $subjectId ?? '',
            'subject_id' => $journal->schedule?->subject_id ?? $subjectId ?? '',
            'subjectName' => $journal->schedule?->subject?->name ?? 'Mata Pelajaran',
            'date' => $journal->session_date?->format('Y-m-d') ?? (string) $journal->session_date,
            'session_date' => $journal->session_date?->format('Y-m-d') ?? (string) $journal->session_date,
            'meeting_number' => Journal::where('teacher_id', $teacher->id)->where('schedule_id', $schedule->id)->count(),
            'timeSlot' => '07:00 - 08:20',
            'lessonTopic' => $journal->topic,
            'topic' => $journal->topic,
            'method' => $journal->method ?? $method,
            'competenceIndicator' => $journal->notes ?? '',
            'notes' => $journal->notes ?? '',
            'attendance_summary' => $this->summarizeAttendances($journal->attendances),
            'studentAbsentees' => $this->extractAbsentees($journal->attendances),
            'learningObstacles' => $learningObstacles,
            'isLocked' => false,
            'createdAt' => $journal->created_at?->toISOString() ?? now()->toISOString(),
        ], 201);
    }

    /**
     * Normalisasi daftar kehadiran dari payload (snake/camel, status ID/EN) → bentuk kanonis.
     *
     * @param  mixed  $attendeesRaw
     * @return array<int, array{student_id: string, status: string, notes: string|null}>
     */
    private function normalizeAttendees($attendeesRaw): array
    {
        $normalized = [];
        if (! is_array($attendeesRaw)) {
            return $normalized;
        }

        foreach ($attendeesRaw as $att) {
            if (! is_array($att)) {
                continue;
            }
            $studentId = $att['student_id'] ?? $att['studentId'] ?? null;
            if (! $studentId || ! Str::isUuid($studentId)) {
                continue;
            }
            $statusRaw = strtolower((string) ($att['status'] ?? 'present'));
            $mappedStatus = match ($statusRaw) {
                'present', 'hadir' => 'hadir',
                'sick', 'sakit' => 'sakit',
                'permission', 'izin' => 'izin',
                'late', 'terlambat' => 'terlambat',
                default => 'alpa',
            };

            $normalized[] = [
                'student_id' => $studentId,
                'status' => $mappedStatus,
                'notes' => $att['notes'] ?? $att['note'] ?? null,
            ];
        }

        return $normalized;
    }

    /**
     * Hitung rekap presensi dari koleksi Attendance.
     *
     * @param  iterable<Attendance>  $attendances
     * @return array<string, int>
     */
    private function summarizeAttendances($attendances): array
    {
        $counts = ['hadir' => 0, 'sakit' => 0, 'izin' => 0, 'alpa' => 0, 'terlambat' => 0];
        foreach ($attendances as $att) {
            $status = $att->status ?? 'alpa';
            if (array_key_exists($status, $counts)) {
                $counts[$status]++;
            }
        }
        $total = array_sum($counts);

        return [
            'total' => $total,
            'hadir' => $counts['hadir'],
            'sakit' => $counts['sakit'],
            'izin' => $counts['izin'],
            'alpa' => $counts['alpa'],
            'terlambat' => $counts['terlambat'],
            'attendance_rate' => $total > 0
                ? (int) round((($counts['hadir'] + $counts['terlambat']) / $total) * 100)
                : 0,
        ];
    }

    /**
     * Daftar siswa yang tidak hadir (untuk tampilan riwayat).
     *
     * @param  iterable<Attendance>  $attendances
     * @return array<int, array<string, mixed>>
     */
    private function extractAbsentees($attendances): array
    {
        $absentees = [];
        foreach ($attendances as $att) {
            if (($att->status ?? 'hadir') === 'hadir') {
                continue;
            }
            $absentees[] = [
                'student_id' => $att->student_id,
                'name' => $att->student?->full_name ?? '',
                'status' => $att->status,
                'note' => $att->note,
            ];
        }

        return $absentees;
    }
}
