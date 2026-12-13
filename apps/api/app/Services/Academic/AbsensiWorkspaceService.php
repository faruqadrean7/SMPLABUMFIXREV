<?php

namespace App\Services\Academic;

use App\Models\Attendance;
use App\Models\AttendanceEventLog;
use App\Models\AttendanceParentNotification;
use App\Models\AttendanceQrSession;
use App\Models\AttendanceScanLog;
use App\Models\AuditLog;
use App\Models\Notification;
use App\Models\SchoolClass;
use App\Models\StaffAttendance;
use App\Models\Student;
use App\Models\User;
use App\Services\PPDBInitialFlowService;
use Carbon\Carbon;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Symfony\Component\HttpKernel\Exception\HttpException;

class AbsensiWorkspaceService
{
    private function schoolScope(User $user): ?string
    {
        return $user->hasRole('super_admin') ? null : $user->school_id;
    }

    private function assertSameSchool(User $user, ?string $resourceSchoolId): void
    {
        if (! $user->hasRole('super_admin') && $resourceSchoolId !== $user->school_id) {
            throw new HttpException(404, 'Data absensi tidak ditemukan untuk sekolah Anda.');
        }
    }

    public function listStudentsForLookup(User $user, ?string $search = null): array
    {
        $schoolId = $this->schoolScope($user);

        return Student::query()
            ->with([
                'activeClasses:id,name',
                'guardians:id,user_id,full_name,phone,whatsapp_number',
            ])
            ->when($schoolId, fn ($q) => $q->where('school_id', $schoolId))
            ->when($search, function ($q, string $search) {
                $q->where(function ($sub) use ($search) {
                    $sub->where('full_name', 'like', "%{$search}%")
                        ->orWhere('nis', 'like', "%{$search}%")
                        ->orWhere('nisn', 'like', "%{$search}%");
                });
            })
            ->orderBy('full_name')
            ->limit(30)
            ->get()
            ->map(function (Student $student) {
                $primaryGuardian = $student->guardians
                    ->sortByDesc(fn ($g) => (bool) ($g->pivot?->is_primary ?? false))
                    ->first();

                return [
                    'id' => $student->id,
                    'full_name' => $student->full_name,
                    'nis' => $student->nis,
                    'class_name' => $student->activeClasses->first()?->name,
                    'guardian_name' => $primaryGuardian?->full_name,
                    'guardian_phone' => $primaryGuardian?->whatsapp_number ?: $primaryGuardian?->phone,
                    'has_guardian_account' => (bool) $primaryGuardian?->user_id,
                ];
            })
            ->values()
            ->all();
    }

    public function listQrSessions(User $user, ?string $search = null, ?string $validDate = null, ?bool $activeOnly = null)
    {
        $schoolId = $this->schoolScope($user);

        return AttendanceQrSession::query()
            ->when($schoolId, fn ($q) => $q->where('school_id', $schoolId))
            ->when($search, function ($q, string $search) {
                $q->where(function ($sub) use ($search) {
                    $sub->where('title', 'like', "%{$search}%")
                        ->orWhere('session_code', 'like', "%{$search}%");
                });
            })
            ->when($validDate, fn ($q, string $date) => $q->whereDate('valid_date', $date))
            ->when($activeOnly !== null, fn ($q) => $q->where('is_active', $activeOnly))
            ->orderByDesc('valid_date')
            ->orderByDesc('created_at')
            ->get();
    }

    public function createQrSession(User $user, array $data, Request $request): AttendanceQrSession
    {
        $validDate = $data['valid_date'] ?? now()->toDateString();
        $expiresAt = ! empty($data['expires_at'])
            ? Carbon::parse($data['expires_at'])
            : Carbon::parse($validDate)->endOfDay();

        $session = AttendanceQrSession::create([
            'school_id' => $user->school_id,
            'session_code' => 'QR-'.date('Ymd', strtotime($validDate)).'-'.strtoupper(Str::random(6)),
            'title' => $data['title'],
            'target_role' => $data['target_role'] ?? 'semua',
            'valid_date' => $validDate,
            'expires_at' => $expiresAt,
            'is_active' => true,
            'created_by' => $user->id,
        ]);

        $this->logAudit($user->id, 'absensi.qr_session.created', 'AttendanceQrSession', $session->id, null, $session->toArray(), $request);

        return $session;
    }

    public function updateQrSession(User $user, string $id, array $data, Request $request): AttendanceQrSession
    {
        $session = AttendanceQrSession::findOrFail($id);
        $this->assertSameSchool($user, $session->school_id);

        $old = $session->toArray();
        $updates = array_filter([
            'title' => $data['title'] ?? null,
            'target_role' => $data['target_role'] ?? null,
            'valid_date' => $data['valid_date'] ?? null,
        ], fn ($v) => $v !== null);

        if (array_key_exists('is_active', $data)) {
            $updates['is_active'] = (bool) $data['is_active'];
        }
        if (array_key_exists('valid_date', $data) && ! array_key_exists('expires_at', $data)) {
            $updates['expires_at'] = Carbon::parse($data['valid_date'])->endOfDay();
        } elseif (! empty($data['expires_at'])) {
            $updates['expires_at'] = Carbon::parse($data['expires_at']);
        }

        $session->update($updates);
        $fresh = $session->fresh();

        $this->logAudit($user->id, 'absensi.qr_session.updated', 'AttendanceQrSession', $session->id, $old, $fresh?->toArray(), $request);

        return $fresh;
    }

    public function deleteQrSession(User $user, string $id, Request $request): void
    {
        $session = AttendanceQrSession::findOrFail($id);
        $this->assertSameSchool($user, $session->school_id);

        $old = $session->toArray();
        $session->delete();

        $this->logAudit($user->id, 'absensi.qr_session.deleted', 'AttendanceQrSession', $id, $old, null, $request);
    }

    public function checkInWithQr(User $user, array $data, Request $request): AttendanceScanLog
    {
        $schoolId = $this->schoolScope($user);

        $sessionQuery = AttendanceQrSession::query()
            ->when($schoolId, fn ($q) => $q->where('school_id', $schoolId));

        if (! empty($data['qr_session_id'])) {
            $session = $sessionQuery->where('id', $data['qr_session_id'])->first();
        } elseif (! empty($data['session_code'])) {
            $session = $sessionQuery->where('session_code', strtoupper(trim($data['session_code'])))->first();
        } else {
            throw new HttpException(422, 'Kode sesi QR atau ID sesi QR wajib diisi.');
        }

        if (! $session) {
            throw new HttpException(404, 'Sesi QR tidak ditemukan untuk sekolah Anda.');
        }

        $this->assertQrSessionUsable($session);

        $data['qr_session_id'] = $session->id;
        $data['source'] = 'qr_code';

        return $this->recordScan($user, $data, $request);
    }

    public function listScanLogs(User $user, ?string $source = null, bool $lateOnly = false, ?string $search = null, ?string $date = null)
    {
        $schoolId = $this->schoolScope($user);

        return AttendanceScanLog::query()
            ->when($schoolId, fn ($q) => $q->where('school_id', $schoolId))
            ->when($source, fn ($q) => $q->where('source', $source))
            ->when($lateOnly, fn ($q) => $q->where('late_minutes', '>', 0))
            ->when($date, fn ($q) => $q->whereDate('scanned_at', $date))
            ->when($search, function ($q, string $search) {
                $q->where(function ($sub) use ($search) {
                    $sub->where('person_name', 'like', "%{$search}%")
                        ->orWhere('person_identifier', 'like', "%{$search}%")
                        ->orWhere('role_label', 'like', "%{$search}%");
                });
            })
            ->orderByDesc('scanned_at')
            ->paginate(20);
    }

    public function recordScan(User $user, array $data, Request $request): AttendanceScanLog
    {
        $schoolId = $this->schoolScope($user);

        return DB::transaction(function () use ($user, $schoolId, $data, $request) {
            $session = null;
            if (! empty($data['qr_session_id'])) {
                $session = AttendanceQrSession::find($data['qr_session_id']);
                if (! $session) {
                    throw new HttpException(404, 'Sesi QR tidak ditemukan.');
                }
                $this->assertSameSchool($user, $session->school_id);
                $this->assertQrSessionUsable($session);
            }

            $student = null;
            if (! empty($data['student_id'])) {
                $student = Student::query()
                    ->with('activeClasses:id,name')
                    ->when($schoolId, fn ($q) => $q->where('school_id', $schoolId))
                    ->find($data['student_id']);

                if (! $student) {
                    throw new HttpException(404, 'Data siswa tidak ditemukan di sekolah Anda.');
                }
            }

            $lateMinutes = (int) ($data['late_minutes'] ?? 0);
            $status = $lateMinutes > 0 ? 'terlambat' : 'hadir';
            $scannedAt = ! empty($data['scanned_at']) ? Carbon::parse($data['scanned_at']) : now();
            $personName = $data['person_name'] ?? $student?->full_name ?? 'Tanpa Nama';
            $personIdentifier = $data['person_identifier']
                ?? $student?->activeClasses->first()?->name
                ?? $student?->nis
                ?? null;
            $roleLabel = $data['role_label'] ?? ($student ? 'Siswa' : 'Siswa');
            $source = $data['source'] ?? 'qr_code';

            $log = AttendanceScanLog::create([
                'school_id' => $session?->school_id ?? $user->school_id,
                'qr_session_id' => $session?->id,
                'source' => $source,
                'person_name' => $personName,
                'person_identifier' => $personIdentifier,
                'role_label' => $roleLabel,
                'scanned_at' => $scannedAt,
                'late_minutes' => $lateMinutes,
                'status' => $status,
                'created_by' => $user->id,
            ]);

            if ($student) {
                $this->syncStudentGateAttendance($student, $scannedAt->toDateString(), $status, $source, $user->id);
            }

            $this->logAudit($user->id, 'absensi.scan.recorded', 'AttendanceScanLog', $log->id, null, $log->toArray(), $request);

            return $log;
        });
    }

    public function updateScanLog(User $user, string $id, array $data, Request $request): AttendanceScanLog
    {
        $log = AttendanceScanLog::findOrFail($id);
        $this->assertSameSchool($user, $log->school_id);

        $old = $log->toArray();
        $lateMinutes = array_key_exists('late_minutes', $data)
            ? (int) $data['late_minutes']
            : (int) $log->late_minutes;

        $log->update([
            'person_name' => $data['person_name'] ?? $log->person_name,
            'person_identifier' => array_key_exists('person_identifier', $data) ? $data['person_identifier'] : $log->person_identifier,
            'role_label' => $data['role_label'] ?? $log->role_label,
            'scanned_at' => ! empty($data['scanned_at']) ? Carbon::parse($data['scanned_at']) : $log->scanned_at,
            'late_minutes' => $lateMinutes,
            'status' => $lateMinutes > 0 ? 'terlambat' : 'hadir',
        ]);

        $fresh = $log->fresh();
        $this->logAudit($user->id, 'absensi.scan.updated', 'AttendanceScanLog', $log->id, $old, $fresh?->toArray(), $request);

        return $fresh;
    }

    public function deleteScanLog(User $user, string $id, Request $request): void
    {
        $log = AttendanceScanLog::findOrFail($id);
        $this->assertSameSchool($user, $log->school_id);

        $old = $log->toArray();
        $log->delete();

        $this->logAudit($user->id, 'absensi.scan.deleted', 'AttendanceScanLog', $id, $old, null, $request);
    }

    public function listEventLogs(User $user, ?string $search = null, ?string $date = null)
    {
        $schoolId = $this->schoolScope($user);

        return AttendanceEventLog::query()
            ->when($schoolId, fn ($q) => $q->where('school_id', $schoolId))
            ->when($date, fn ($q) => $q->whereDate('event_date', $date))
            ->when($search, fn ($q) => $q->where('event_name', 'like', "%{$search}%"))
            ->orderByDesc('event_date')
            ->paginate(20);
    }

    public function createEventLog(User $user, array $data, Request $request): AttendanceEventLog
    {
        $total = (int) ($data['total_participants'] ?? 0);
        $present = (int) ($data['present_count'] ?? 0);
        if ($present > $total) {
            throw new HttpException(422, 'Jumlah hadir tidak boleh melebihi total peserta.');
        }
        $absent = max(0, $total - $present);

        $event = AttendanceEventLog::create([
            'school_id' => $user->school_id,
            'event_name' => $data['event_name'],
            'event_date' => $data['event_date'],
            'total_participants' => $total,
            'present_count' => $present,
            'absent_count' => $absent,
            'notes' => $data['notes'] ?? null,
            'created_by' => $user->id,
        ]);

        $this->logAudit($user->id, 'absensi.event.created', 'AttendanceEventLog', $event->id, null, $event->toArray(), $request);

        return $event;
    }

    public function updateEventLog(User $user, string $id, array $data, Request $request): AttendanceEventLog
    {
        $event = AttendanceEventLog::findOrFail($id);
        $this->assertSameSchool($user, $event->school_id);

        $total = (int) ($data['total_participants'] ?? $event->total_participants);
        $present = (int) ($data['present_count'] ?? $event->present_count);
        if ($present > $total) {
            throw new HttpException(422, 'Jumlah hadir tidak boleh melebihi total peserta.');
        }

        $old = $event->toArray();
        $event->update([
            'event_name' => $data['event_name'] ?? $event->event_name,
            'event_date' => $data['event_date'] ?? $event->event_date,
            'total_participants' => $total,
            'present_count' => $present,
            'absent_count' => max(0, $total - $present),
            'notes' => array_key_exists('notes', $data) ? $data['notes'] : $event->notes,
        ]);

        $fresh = $event->fresh();
        $this->logAudit($user->id, 'absensi.event.updated', 'AttendanceEventLog', $event->id, $old, $fresh?->toArray(), $request);

        return $fresh;
    }

    public function deleteEventLog(User $user, string $id, Request $request): void
    {
        $event = AttendanceEventLog::findOrFail($id);
        $this->assertSameSchool($user, $event->school_id);

        $old = $event->toArray();
        $event->delete();

        $this->logAudit($user->id, 'absensi.event.deleted', 'AttendanceEventLog', $id, $old, null, $request);
    }

    public function listParentNotifications(User $user, ?string $search = null, ?string $status = null)
    {
        $schoolId = $this->schoolScope($user);

        return AttendanceParentNotification::query()
            ->when($schoolId, fn ($q) => $q->where('school_id', $schoolId))
            ->when($status, fn ($q) => $q->where('attendance_status', $status))
            ->when($search, function ($q, string $search) {
                $q->where(function ($sub) use ($search) {
                    $sub->where('student_name', 'like', "%{$search}%")
                        ->orWhere('guardian_phone', 'like', "%{$search}%");
                });
            })
            ->orderByDesc('sent_at')
            ->paginate(20);
    }

    public function sendParentNotification(User $user, array $data, Request $request): AttendanceParentNotification
    {
        $schoolId = $this->schoolScope($user);

        $student = null;
        if (! empty($data['student_id'])) {
            $student = Student::query()
                ->with(['guardians:id,user_id,full_name,phone,whatsapp_number'])
                ->when($schoolId, fn ($q) => $q->where('school_id', $schoolId))
                ->find($data['student_id']);

            if (! $student) {
                throw new HttpException(404, 'Siswa tidak ditemukan di sekolah Anda.');
            }
        }

        $channel = $data['channel'] ?? 'whatsapp';
        $studentName = $data['student_name'] ?: ($student?->full_name ?? 'Siswa');
        $primaryGuardian = $student?->guardians
            ->sortByDesc(fn ($g) => (bool) ($g->pivot?->is_primary ?? false))
            ->first();
        $guardianPhone = trim((string) ($data['guardian_phone'] ?? ($primaryGuardian?->whatsapp_number ?: $primaryGuardian?->phone ?: '')));

        $deliveryStatus = 'gagal';
        $whatsappUrl = null;
        $waStatus = null;

        if ($channel === 'whatsapp') {
            $waDispatch = PPDBInitialFlowService::dispatchWhatsAppHybrid($guardianPhone, $data['message']);
            $whatsappUrl = $waDispatch['whatsapp_url'];
            $waStatus = $waDispatch['wa_status'];

            $digits = preg_replace('/[^0-9]/', '', $guardianPhone) ?? '';
            $invalidPhone = strlen($digits) < 8 || str_contains(strtolower($guardianPhone), 'fail');

            if (! $invalidPhone) {
                if ($waDispatch['wa_dispatched'] === true) {
                    $deliveryStatus = 'terkirim';
                } elseif (empty(config('services.whatsapp.endpoint')) && ! app()->isProduction()) {
                    $deliveryStatus = 'terkirim';
                }
            }
        }

        // Dispatch in-app notification ke akun Wali Murid apabila tertaut (atau saat channel === 'push')
        $guardianUserIds = collect();
        if ($student) {
            $guardianUserIds = $student->guardians
                ->pluck('user_id')
                ->filter()
                ->unique()
                ->values();
        }

        foreach ($guardianUserIds as $guardianUserId) {
            Notification::create([
                'user_id' => $guardianUserId,
                'notif_type' => 'attendance_alert',
                'title' => sprintf('Info Kehadiran: %s (%s)', $studentName, strtoupper($data['attendance_status'])),
                'body' => $data['message'],
                'data' => [
                    'student_id' => $student?->id,
                    'student_name' => $studentName,
                    'attendance_status' => $data['attendance_status'],
                    'channel' => $channel,
                ],
            ]);
        }

        if ($channel === 'push') {
            $deliveryStatus = $guardianUserIds->isNotEmpty() ? 'terkirim' : 'gagal';
        }

        $notif = AttendanceParentNotification::create([
            'school_id' => $student?->school_id ?? $user->school_id,
            'student_id' => $student?->id,
            'student_name' => $studentName,
            'guardian_phone' => $guardianPhone !== '' ? $guardianPhone : null,
            'attendance_status' => $data['attendance_status'],
            'channel' => $channel,
            'message' => $data['message'],
            'sent_at' => now(),
            'status' => $deliveryStatus,
            'created_by' => $user->id,
        ]);

        if ($whatsappUrl) {
            $notif->setAttribute('whatsapp_url', $whatsappUrl);
        }
        if ($waStatus) {
            $notif->setAttribute('wa_status', $waStatus);
        }

        $this->logAudit($user->id, 'absensi.parent_notified', 'AttendanceParentNotification', $notif->id, null, $notif->toArray(), $request);

        return $notif;
    }

    public function deleteParentNotification(User $user, string $id, Request $request): void
    {
        $notif = AttendanceParentNotification::findOrFail($id);
        $this->assertSameSchool($user, $notif->school_id);

        $old = $notif->toArray();
        $notif->delete();

        $this->logAudit($user->id, 'absensi.parent_notif.deleted', 'AttendanceParentNotification', $id, $old, null, $request);
    }

    public function getRecap(User $user, ?string $month = null): array
    {
        $schoolId = $this->schoolScope($user);
        $period = ($month && preg_match('/^\d{4}-\d{2}$/', $month)) ? $month : now()->format('Y-m');
        $startDate = Carbon::createFromFormat('Y-m', $period)->startOfMonth()->toDateString();
        $endDate = Carbon::createFromFormat('Y-m', $period)->endOfMonth()->toDateString();

        $scanTotal = AttendanceScanLog::query()->when($schoolId, fn ($q) => $q->where('school_id', $schoolId))->count();
        $scanLate = AttendanceScanLog::query()->when($schoolId, fn ($q) => $q->where('school_id', $schoolId))->where('late_minutes', '>', 0)->count();
        $qrActiveTotal = AttendanceQrSession::query()
            ->when($schoolId, fn ($q) => $q->where('school_id', $schoolId))
            ->where('is_active', true)
            ->count();
        $staffTotal = StaffAttendance::query()
            ->when($schoolId, fn ($q) => $q->whereHas('user', fn ($u) => $u->where('school_id', $schoolId)))
            ->count();
        $kbmTotal = Attendance::query()
            ->when($schoolId, fn ($q) => $q->whereHas('student', fn ($sq) => $sq->where('school_id', $schoolId)))
            ->count();
        $eventTotal = AttendanceEventLog::query()->when($schoolId, fn ($q) => $q->where('school_id', $schoolId))->count();
        $notifTotal = AttendanceParentNotification::query()->when($schoolId, fn ($q) => $q->where('school_id', $schoolId))->count();

        $monthlyClasses = $this->buildMonthlyUnitRecap($schoolId, $period, $startDate, $endDate);

        return [
            'month' => $period,
            'kbm_attendance_records' => $kbmTotal,
            'staff_attendance_records' => $staffTotal,
            'qr_active_sessions_count' => $qrActiveTotal,
            'scan_logs_total' => $scanTotal,
            'late_logs_total' => $scanLate,
            'event_logs_total' => $eventTotal,
            'parent_notifications_sent' => $notifTotal,
            'monthly_classes' => $monthlyClasses,
        ];
    }

    private function buildMonthlyUnitRecap(?string $schoolId, string $period, string $startDate, string $endDate): array
    {
        $rows = [];

        $classes = SchoolClass::query()
            ->when($schoolId, fn ($q) => $q->where('school_id', $schoolId))
            ->orderBy('name')
            ->get(['id', 'name']);

        // Agregasi presensi KBM + gerbang per kelas pada bulan terpilih
        $classStats = DB::table('attendances')
            ->join('class_students', function ($join) {
                $join->on('attendances.student_id', '=', 'class_students.student_id')
                    ->whereNull('class_students.left_at');
            })
            ->join('classes', 'class_students.class_id', '=', 'classes.id')
            ->when($schoolId, fn ($q) => $q->where('classes.school_id', $schoolId))
            ->whereBetween('attendances.att_date', [$startDate, $endDate])
            ->select(
                'classes.id as class_id',
                'classes.name as class_name',
                DB::raw("SUM(CASE WHEN attendances.status = 'hadir' THEN 1 ELSE 0 END) as hadir_count"),
                DB::raw("SUM(CASE WHEN attendances.status = 'terlambat' THEN 1 ELSE 0 END) as terlambat_count"),
                DB::raw("SUM(CASE WHEN attendances.status = 'sakit' THEN 1 ELSE 0 END) as sakit_count"),
                DB::raw("SUM(CASE WHEN attendances.status = 'izin' THEN 1 ELSE 0 END) as izin_count"),
                DB::raw("SUM(CASE WHEN attendances.status IN ('alpa', 'alpha') THEN 1 ELSE 0 END) as alpha_count")
            )
            ->groupBy('classes.id', 'classes.name')
            ->get()
            ->keyBy('class_id');

        foreach ($classes as $cls) {
            $stat = $classStats->get($cls->id);
            $hadir = (int) ($stat->hadir_count ?? 0) + (int) ($stat->terlambat_count ?? 0);
            $terlambat = (int) ($stat->terlambat_count ?? 0);
            $sakit = (int) ($stat->sakit_count ?? 0);
            $izin = (int) ($stat->izin_count ?? 0);
            $alpha = (int) ($stat->alpha_count ?? 0);
            $total = $hadir + $sakit + $izin + $alpha;
            $pct = $total > 0 ? round(($hadir / $total) * 100, 1) : 0.0;

            $rows[] = [
                'period' => $period,
                'unit_name' => $cls->name,
                'unit_type' => 'kelas',
                'hadir_count' => $hadir,
                'terlambat_count' => $terlambat,
                'sakit_count' => $sakit,
                'izin_count' => $izin,
                'alpha_count' => $alpha,
                'total_records' => $total,
                'hadir_percentage' => $pct,
            ];
        }

        // Rekap kehadiran Guru & Staf pada bulan terpilih
        $staffMonthly = StaffAttendance::query()
            ->when($schoolId, fn ($q) => $q->whereHas('user', fn ($u) => $u->where('school_id', $schoolId)))
            ->whereBetween('att_date', [$startDate, $endDate])
            ->get(['status']);

        $staffHadir = $staffMonthly->whereIn('status', ['hadir', 'terlambat'])->count();
        $staffTerlambat = $staffMonthly->where('status', 'terlambat')->count();
        $staffSakit = $staffMonthly->where('status', 'sakit')->count();
        $staffIzin = $staffMonthly->where('status', 'izin')->count();
        $staffAlpha = $staffMonthly->whereIn('status', ['alpa', 'alpha'])->count();
        $staffTotal = $staffHadir + $staffSakit + $staffIzin + $staffAlpha;

        $rows[] = [
            'period' => $period,
            'unit_name' => 'Guru & Staf',
            'unit_type' => 'pegawai',
            'hadir_count' => $staffHadir,
            'terlambat_count' => $staffTerlambat,
            'sakit_count' => $staffSakit,
            'izin_count' => $staffIzin,
            'alpha_count' => $staffAlpha,
            'total_records' => $staffTotal,
            'hadir_percentage' => $staffTotal > 0 ? round(($staffHadir / $staffTotal) * 100, 1) : 0.0,
        ];

        return $rows;
    }

    private function assertQrSessionUsable(AttendanceQrSession $session): void
    {
        if (! $session->is_active) {
            throw new HttpException(422, 'Sesi QR sudah dinonaktifkan.');
        }

        if ($session->expires_at && $session->expires_at->isPast()) {
            throw new HttpException(422, 'Sesi QR sudah kedaluwarsa.');
        }
    }

    private function syncStudentGateAttendance(
        Student $student,
        string $attDate,
        string $status,
        string $source,
        string $actorId
    ): void {
        $existing = Attendance::query()
            ->whereNull('journal_id')
            ->where('student_id', $student->id)
            ->whereDate('att_date', $attDate)
            ->where('source', 'gerbang')
            ->first();

        $payload = [
            'status' => $status,
            'note' => 'Presensi via '.$source,
            'recorded_by' => $actorId,
        ];

        if ($existing) {
            $existing->update($payload);
        } else {
            Attendance::create(array_merge($payload, [
                'journal_id' => null,
                'student_id' => $student->id,
                'att_date' => $attDate,
                'source' => 'gerbang',
            ]));
        }
    }

    private function logAudit(?string $actorId, string $action, string $entity, ?string $entityId, ?array $oldValue, ?array $newValue, Request $request): void
    {
        try {
            AuditLog::create([
                'actor_id' => $actorId,
                'action' => $action,
                'entity' => $entity,
                'entity_id' => $entityId,
                'old_value' => $oldValue,
                'new_value' => $newValue,
                'ip' => $request->ip(),
                'user_agent' => $request->userAgent(),
            ]);
        } catch (\Throwable $e) {
            report($e);
        }
    }
}
