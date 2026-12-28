<?php

namespace App\Http\Controllers\Api\V1\Student;

use App\Http\Controllers\Controller;
use App\Models\AcademicCalendarEvent;
use App\Models\Assignment;
use App\Models\AssignmentSubmission;
use App\Models\Attendance;
use App\Models\ClassStudent;
use App\Models\ExamParticipant;
use App\Models\LeaveRequest;
use App\Models\ProgressReport;
use App\Models\ReportCard;
use App\Models\SchoolEvent;
use App\Models\Semester;
use App\Models\Student;
use App\Models\TuServiceRequest;
use App\Services\AuditLogService;
use App\Traits\ApiResponse;
use Carbon\Carbon;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Str;

class MeStudentPortalController extends Controller
{
    use ApiResponse;

    /**
     * POST /api/v1/me/tasks/{id}/draft
     */
    public function saveTaskDraft(string $id, Request $request): JsonResponse
    {
        if (! Str::isUuid($id)) {
            return $this->errorResponse('Format ID tugas tidak valid.', 'VALIDATION_ERROR', 422);
        }

        $student = $request->user()?->student;
        if (! $student) {
            return $this->errorResponse('Akses ditolak: Profil siswa tidak ditemukan.', 'FORBIDDEN', 403);
        }

        $assignment = Assignment::find($id);
        if (! $assignment) {
            return $this->errorResponse('Tugas tidak ditemukan.', 'NOT_FOUND', 404);
        }

        $isEnrolled = ClassStudent::where('class_id', $assignment->class_id)
            ->where('student_id', $student->id)
            ->whereNull('left_at')
            ->exists();

        if (! $isEnrolled) {
            return $this->errorResponse('Anda tidak terdaftar di kelas tugas ini.', 'FORBIDDEN', 403);
        }

        if ($assignment->is_locked) {
            return $this->errorResponse('Tugas ini telah dikunci oleh guru.', 'ASSIGNMENT_LOCKED', 422);
        }

        $validated = $request->validate([
            'method' => ['required', 'string', 'in:file,text,link,photo,quiz,project'],
            'content' => ['nullable', 'string', 'max:20000'],
            'notes' => ['nullable', 'string', 'max:1000'],
        ]);

        $existing = AssignmentSubmission::where('assignment_id', $assignment->id)
            ->where('student_id', $student->id)
            ->first();

        if ($existing && $existing->score !== null) {
            return $this->errorResponse('Tugas sudah dinilai dan tidak dapat diubah.', 'ALREADY_GRADED', 422);
        }

        if ($existing && ! $existing->is_draft && ! $assignment->allow_resubmit) {
            return $this->errorResponse('Tugas sudah dikumpulkan final dan tidak mengizinkan pengumpulan ulang.', 'RESUBMIT_DISABLED', 422);
        }

        $savedAt = now()->format('d M Y · H:i').' WIB';
        $draftPayload = [
            'method' => $validated['method'],
            'content' => (string) ($validated['content'] ?? ''),
            'savedAt' => $savedAt,
            'saved_at' => $savedAt,
        ];

        $submission = $existing ?? new AssignmentSubmission([
            'assignment_id' => $assignment->id,
            'student_id' => $student->id,
        ]);

        if (! $existing) {
            $submission->is_draft = true;
            $submission->submitted_at = now();
        }
        $submission->submission_method = $validated['method'];
        $submission->draft_payload = $draftPayload;
        if (! empty($validated['notes'])) {
            $submission->notes = trim($validated['notes']);
        }
        $submission->save();

        return $this->successResponse($draftPayload, 200, ['message' => 'Draf tugas berhasil disimpan.']);
    }

    /**
     * GET /api/v1/me/attendance
     */
    public function attendance(Request $request): JsonResponse
    {
        $student = $request->user()?->student;
        if (! $student) {
            return $this->errorResponse('Akses ditolak: Profil siswa tidak ditemukan.', 'FORBIDDEN', 403);
        }

        $monthParam = (string) $request->input('month', now()->format('Y-m'));
        $monthStart = Carbon::createFromFormat('Y-m', preg_match('/^\d{4}-\d{2}$/', $monthParam) ? $monthParam : now()->format('Y-m'))->startOfMonth();
        $monthEnd = (clone $monthStart)->endOfMonth();

        $allAttendances = Attendance::with('journal.schedule.subject')
            ->where('student_id', $student->id)
            ->orderByDesc('att_date')
            ->get();

        $hadir = $allAttendances->where('status', 'hadir')->count();
        $sakit = $allAttendances->where('status', 'sakit')->count();
        $izin = $allAttendances->where('status', 'izin')->count();
        $alpa = $allAttendances->where('status', 'alpa')->count();
        $terlambat = $allAttendances->where('status', 'terlambat')->count();
        $total = $allAttendances->count();
        $persentase = $total > 0 ? round(($hadir / $total) * 100, 1) : null;

        $byDate = $allAttendances
            ->filter(fn (Attendance $a) => $a->att_date && $a->att_date->between($monthStart, $monthEnd))
            ->groupBy(fn (Attendance $a) => $a->att_date->toDateString());

        $calendarDays = [];
        for ($d = 1; $d <= $monthEnd->day; $d++) {
            $dateObj = (clone $monthStart)->day($d);
            $dateStr = $dateObj->toDateString();
            $rows = $byDate->get($dateStr);
            $statusCode = 'L';
            if ($rows && $rows->isNotEmpty()) {
                $firstStatus = strtolower((string) $rows->first()->status);
                $statusCode = match ($firstStatus) {
                    'hadir' => 'H',
                    'sakit' => 'S',
                    'izin' => 'I',
                    'terlambat' => 'T',
                    'alpa' => 'A',
                    default => 'L',
                };
            } elseif (! $dateObj->isWeekend()) {
                $statusCode = 'L';
            }

            $calendarDays[] = [
                'day' => $d,
                'date' => $dateStr,
                'status' => $statusCode,
            ];
        }

        $dailyLogs = $allAttendances->take(30)->map(fn (Attendance $a) => [
            'id' => (string) $a->id,
            'date' => $a->att_date?->format('d M Y') ?? '-',
            'status' => ucfirst((string) $a->status),
            'checkIn' => $a->created_at ? $a->created_at->format('H:i').' WIB' : '-',
            'subject' => $a->journal?->schedule?->subject?->name ?? 'Presensi Harian',
            'note' => $a->note ?: '-',
        ])->values()->all();

        $permissionRequests = LeaveRequest::where('student_id', $student->id)
            ->orderByDesc('created_at')
            ->limit(20)
            ->get()
            ->map(fn (LeaveRequest $lr) => [
                'id' => (string) $lr->id,
                'type' => ucfirst((string) $lr->leave_type),
                'date' => $lr->start_date?->format('d M Y') ?? '-',
                'reason' => $lr->reason,
                'status' => ucfirst((string) $lr->status),
            ])->values()->all();

        return $this->successResponse([
            'month' => $monthStart->translatedFormat('F Y'),
            'summary' => [
                'hadir' => $hadir,
                'sakit' => $sakit,
                'izin' => $izin,
                'alpa' => $alpa,
                'terlambat' => $terlambat,
                'persentase' => $persentase,
            ],
            'calendarDays' => $calendarDays,
            'dailyLogs' => $dailyLogs,
            'permissionRequests' => $permissionRequests,
        ]);
    }

    /**
     * GET /api/v1/me/calendar
     */
    public function calendar(Request $request): JsonResponse
    {
        $student = $request->user()?->student;
        if (! $student) {
            return $this->errorResponse('Akses ditolak: Profil siswa tidak ditemukan.', 'FORBIDDEN', 403);
        }

        // ERP-06: Filter rentang tanggal SEBELUM membatasi jumlah agar agenda mendatang tidak terpotong data lama.
        $validated = $request->validate([
            'start_date' => ['nullable', 'date'],
            'end_date' => ['nullable', 'date', 'after_or_equal:start_date'],
        ]);
        $rangeStart = ! empty($validated['start_date'])
            ? Carbon::parse($validated['start_date'])->startOfDay()
            : now()->startOfDay();
        $rangeEnd = ! empty($validated['end_date'])
            ? Carbon::parse($validated['end_date'])->endOfDay()
            : null;
        $rangeStartDate = $rangeStart->toDateString();
        $rangeEndDate = $rangeEnd?->toDateString();

        $student->loadMissing('activeClasses');
        $classIds = $student->activeClasses->pluck('id')->all();

        $events = collect();

        $academicCal = AcademicCalendarEvent::query()
            ->when($student->school_id, fn ($q) => $q->where(fn ($sub) => $sub->where('school_id', $student->school_id)->orWhereNull('school_id')))
            ->where(function ($q) use ($rangeStartDate) {
                $q->whereDate('end_date', '>=', $rangeStartDate)
                    ->orWhere(fn ($sub) => $sub->whereNull('end_date')->whereDate('start_date', '>=', $rangeStartDate));
            })
            ->when($rangeEndDate, fn ($q) => $q->whereDate('start_date', '<=', $rangeEndDate))
            ->orderBy('start_date')
            ->limit(30)
            ->get();

        foreach ($academicCal as $ev) {
            $events->push([
                'id' => 'cal-'.$ev->id,
                'date' => $ev->start_date?->format('d M Y') ?? '-',
                'day' => (int) ($ev->start_date?->day ?? 1),
                'title' => $ev->title,
                'category' => ucfirst((string) ($ev->category ?: 'Kegiatan')),
                'detail' => $ev->description ?: 'Agenda kalender akademik sekolah.',
            ]);
        }

        $schoolEvents = SchoolEvent::query()
            ->when($student->school_id, fn ($q) => $q->where(fn ($sub) => $sub->where('school_id', $student->school_id)->orWhereNull('school_id')))
            ->where(function ($q) use ($rangeStart) {
                $q->where('end_at', '>=', $rangeStart)
                    ->orWhere(fn ($sub) => $sub->whereNull('end_at')->where('start_at', '>=', $rangeStart));
            })
            ->when($rangeEnd, fn ($q) => $q->where('start_at', '<=', $rangeEnd))
            ->orderBy('start_at')
            ->limit(20)
            ->get();

        foreach ($schoolEvents as $se) {
            $cat = match ($se->category) {
                'ujian' => 'Ujian',
                'libur' => 'Libur',
                default => 'Kegiatan',
            };
            $events->push([
                'id' => 'se-'.$se->id,
                'date' => $se->start_at?->format('d M Y') ?? '-',
                'day' => (int) ($se->start_at?->day ?? 1),
                'title' => $se->title,
                'category' => $cat,
                'detail' => 'Agenda resmi sekolah.',
            ]);
        }

        if (! empty($classIds)) {
            $assignments = Assignment::with('subject')
                ->whereIn('class_id', $classIds)
                ->where('due_at', '>=', $rangeStart)
                ->when($rangeEnd, fn ($q) => $q->where('due_at', '<=', $rangeEnd))
                ->orderBy('due_at')
                ->limit(20)
                ->get();
            foreach ($assignments as $a) {
                $events->push([
                    'id' => 'tsk-'.$a->id,
                    'date' => $a->due_at?->format('d M Y') ?? '-',
                    'day' => (int) ($a->due_at?->day ?? 1),
                    'title' => 'Deadline: '.$a->title,
                    'category' => 'Tugas',
                    'detail' => ($a->subject?->name ?? 'Mapel').' · Batas pengumpulan '.($a->due_at?->format('H:i') ?? '').' WIB',
                ]);
            }
        }

        $exams = ExamParticipant::with('exam.subject')
            ->where('student_id', $student->id)
            ->whereHas('exam', function ($q) use ($rangeStart, $rangeEnd) {
                $q->where(function ($sub) use ($rangeStart) {
                    $sub->where('end_at', '>=', $rangeStart)
                        ->orWhere(fn ($s) => $s->whereNull('end_at')->where('start_at', '>=', $rangeStart));
                })
                    ->when($rangeEnd, fn ($sub) => $sub->where('start_at', '<=', $rangeEnd));
            })
            ->limit(15)
            ->get();
        foreach ($exams as $ep) {
            if (! $ep->exam) {
                continue;
            }
            $events->push([
                'id' => 'ex-'.$ep->exam->id,
                'date' => $ep->exam->start_at?->format('d M Y') ?? '-',
                'day' => (int) ($ep->exam->start_at?->day ?? 1),
                'title' => $ep->exam->title,
                'category' => 'Ujian',
                'detail' => ($ep->exam->subject?->name ?? 'CBT').' · Durasi '.$ep->exam->duration_min.' menit',
            ]);
        }

        return $this->successResponse($events->values()->all());
    }

    /**
     * GET /api/v1/me/documents
     */
    public function documents(Request $request): JsonResponse
    {
        $student = $request->user()?->student;
        if (! $student) {
            return $this->errorResponse('Akses ditolak: Profil siswa tidak ditemukan.', 'FORBIDDEN', 403);
        }

        $docs = collect();

        $docs->push([
            'id' => 'doc-student-card',
            'name' => 'Kartu Pelajar Digital (QR Verifikasi)',
            'type' => 'Identitas Siswa',
            'issued' => 'Tahun Ajaran Aktif',
            'status' => 'Aktif',
            'restricted' => false,
            'downloadUrl' => null,
            'fileId' => null,
        ]);

        $reportCards = ReportCard::where('student_id', $student->id)
            ->whereIn('status', ['disetujui', 'terbit'])
            ->orderByDesc('updated_at')
            ->get();
        foreach ($reportCards as $rc) {
            $docs->push([
                'id' => 'rc-'.$rc->id,
                'name' => 'E-Rapor Semester Resmi',
                'type' => 'Rapor Semester',
                'issued' => $rc->updated_at?->format('d M Y') ?? '-',
                'status' => 'Sah Ber-QR',
                'restricted' => false,
                'downloadUrl' => "/api/v1/report-cards/{$rc->id}/pdf",
                'fileId' => null,
            ]);
        }

        $progressReports = ProgressReport::where('student_id', $student->id)
            ->whereIn('status', ['disetujui', 'terbit'])
            ->orderByDesc('updated_at')
            ->get();
        foreach ($progressReports as $pr) {
            $docs->push([
                'id' => 'pr-'.$pr->id,
                'name' => 'E-Progress Report Bulanan',
                'type' => 'Laporan Progres',
                'issued' => $pr->updated_at?->format('d M Y') ?? '-',
                'status' => 'Terpublikasi',
                'restricted' => false,
                'downloadUrl' => "/api/v1/progress-reports/{$pr->id}/pdf",
                'fileId' => null,
            ]);
        }

        $tuDocs = TuServiceRequest::where('requested_by', $request->user()->id)
            ->where('status', 'selesai')
            ->orderByDesc('updated_at')
            ->get();
        foreach ($tuDocs as $tu) {
            $docs->push([
                'id' => 'tu-'.$tu->id,
                'name' => trim(($tu->service_type ?? '').($tu->purpose ? ' — '.$tu->purpose : '')) ?: 'Surat Keterangan Tata Usaha',
                'type' => 'Surat Resmi TU',
                'issued' => $tu->updated_at?->format('d M Y') ?? '-',
                'status' => 'Selesai',
                'restricted' => false,
                'downloadUrl' => $tu->file_id ? "/api/v1/files/{$tu->file_id}/download" : "/api/v1/tata-usaha/service-requests/{$tu->id}/pdf",
                'fileId' => $tu->file_id ? (string) $tu->file_id : null,
            ]);
        }

        // Dokumen sensitif keluarga selalu dibatasi dari portal siswa (khusus Portal Ortu & Admin TU)
        $docs->push([
            'id' => 'doc-kk-restricted',
            'name' => 'Kartu Keluarga & Berkas Keuangan Orang Tua',
            'type' => 'Dokumen Sensitif Keluarga',
            'issued' => 'Arsip Sekolah',
            'status' => 'Akses Terbatas (Portal Orang Tua)',
            'restricted' => true,
            'downloadUrl' => null,
            'fileId' => null,
        ]);

        return $this->successResponse($docs->values()->all());
    }

    /**
     * GET /api/v1/me/student-card
     */
    public function studentCard(Request $request): JsonResponse
    {
        $student = $request->user()?->student;
        if (! $student) {
            return $this->errorResponse('Akses ditolak: Profil siswa tidak ditemukan.', 'FORBIDDEN', 403);
        }

        $student->loadMissing(['activeClasses.academicYear', 'photoFile']);
        $currentClass = $student->activeClasses->first();

        app(AuditLogService::class)->record(
            action: 'portal.student_card.viewed',
            entity: 'Student',
            entityId: $student->id,
            newValues: ['nis' => $student->nis],
            request: $request,
            isAuthoritative: false
        );

        return $this->successResponse([
            'name' => $student->full_name,
            'nis' => $student->nis ?? '-',
            'nisn' => $student->nisn ?? '-',
            'className' => $currentClass?->name ?? 'Belum ada kelas',
            'academicYear' => $currentClass?->academicYear?->name ?? '2026/2027',
            'qrCodeToken' => 'SL-'.($student->nis ?: substr((string) $student->id, 0, 8)),
            'schoolName' => 'SMP Laboratorium UM (Malang)',
            'photoUrl' => $student->photoFile?->url,
        ]);
    }

    /**
     * GET /api/v1/me/profile
     */
    public function profile(Request $request): JsonResponse
    {
        $student = $request->user()?->student;
        if (! $student) {
            return $this->errorResponse('Akses ditolak: Profil siswa tidak ditemukan.', 'FORBIDDEN', 403);
        }

        $student->loadMissing([
            'activeClasses.academicYear',
            'activeClasses.gradeLevel',
            'activeClasses.homeroomTeacher',
            'guardians',
            'photoFile',
        ]);
        $currentClass = $student->activeClasses->first();
        $activeSemester = Semester::where('is_active', true)->first();

        $primaryGuardian = $student->guardians->firstWhere('pivot.is_primary', true) ?? $student->guardians->first();
        $father = $student->guardians->firstWhere('pivot.relationship', 'ayah');
        $mother = $student->guardians->firstWhere('pivot.relationship', 'ibu');

        $birthDateStr = $student->birth_date ? Carbon::parse($student->birth_date)->translatedFormat('d F Y') : '-';
        $birthPlaceDate = trim(($student->birth_place ?: '-').', '.$birthDateStr, ', ');

        return $this->successResponse([
            'name' => $student->full_name,
            'nis' => $student->nis ?? '-',
            'nisn' => $student->nisn ?? '-',
            'birthPlaceDate' => $birthPlaceDate,
            'gender' => $student->gender === 'P' ? 'Perempuan' : 'Laki-laki',
            'religion' => $student->religion ?: '-',
            'address' => $student->address ?: '-',
            'phone' => $student->phone ?: '-',
            'email' => $student->email ?: ($request->user()?->email ?? '-'),
            'className' => $currentClass?->name ?? 'Belum ada kelas',
            'gradeLevel' => $currentClass?->gradeLevel?->name ?? '-',
            'entryYear' => $student->entry_year ? (string) $student->entry_year : ($student->created_at?->format('Y') ?? '-'),
            'status' => ucfirst((string) ($student->status ?: 'Aktif')),
            'homeroomTeacher' => $currentClass?->homeroomTeacher?->full_name ?? '-',
            'academicYear' => $currentClass?->academicYear?->name ?? '2026/2027',
            'semester' => $activeSemester?->name ?? 'Semester Aktif',
            'fatherName' => $father?->full_name ?? '-',
            'motherName' => $mother?->full_name ?? '-',
            'guardianName' => $primaryGuardian?->full_name ?? '-',
            'guardianPhone' => $primaryGuardian?->phone ?? '-',
            'guardianAddress' => $primaryGuardian?->address ?? '-',
            'photoUrl' => $student->photoFile?->url,
            'lastUpdated' => $student->updated_at?->format('d M Y') ?? '-',
        ]);
    }
}
