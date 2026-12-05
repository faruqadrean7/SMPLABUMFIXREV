<?php

namespace App\Services\Academic;

use App\Models\AttendanceEventLog;
use App\Models\AttendanceParentNotification;
use App\Models\AttendanceQrSession;
use App\Models\AttendanceScanLog;
use App\Models\AuditLog;
use App\Models\StaffAttendance;
use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

class AbsensiWorkspaceService
{
    private function schoolScope(User $user): ?string
    {
        return $user->hasRole('super_admin') ? null : $user->school_id;
    }

    public function listQrSessions(User $user)
    {
        $schoolId = $this->schoolScope($user);

        return AttendanceQrSession::query()
            ->when($schoolId, fn ($q) => $q->where('school_id', $schoolId))
            ->orderByDesc('valid_date')
            ->get();
    }

    public function createQrSession(User $user, array $data, Request $request): AttendanceQrSession
    {
        $session = AttendanceQrSession::create([
            'school_id' => $user->school_id,
            'session_code' => 'QR-'.date('Ymd').'-'.strtoupper(Str::random(6)),
            'title' => $data['title'],
            'target_role' => $data['target_role'] ?? 'semua',
            'valid_date' => $data['valid_date'] ?? now()->toDateString(),
            'expires_at' => now()->endOfDay(),
            'is_active' => true,
            'created_by' => $user->id,
        ]);

        $this->logAudit($user->id, 'absensi.qr_session.created', 'AttendanceQrSession', $session->id, null, $session->toArray(), $request);

        return $session;
    }

    public function listScanLogs(User $user, ?string $source = null, bool $lateOnly = false)
    {
        $schoolId = $this->schoolScope($user);

        return AttendanceScanLog::query()
            ->when($schoolId, fn ($q) => $q->where('school_id', $schoolId))
            ->when($source, fn ($q) => $q->where('source', $source))
            ->when($lateOnly, fn ($q) => $q->where('late_minutes', '>', 0))
            ->orderByDesc('scanned_at')
            ->paginate(20);
    }

    public function recordScan(User $user, array $data, Request $request): AttendanceScanLog
    {
        $lateMinutes = (int) ($data['late_minutes'] ?? 0);
        $status = $lateMinutes > 0 ? 'terlambat' : 'hadir';

        $log = AttendanceScanLog::create([
            'school_id' => $user->school_id,
            'qr_session_id' => $data['qr_session_id'] ?? null,
            'source' => $data['source'] ?? 'qr_code',
            'person_name' => $data['person_name'],
            'person_identifier' => $data['person_identifier'] ?? null,
            'role_label' => $data['role_label'] ?? 'Siswa',
            'scanned_at' => $data['scanned_at'] ?? now(),
            'late_minutes' => $lateMinutes,
            'status' => $status,
            'created_by' => $user->id,
        ]);

        $this->logAudit($user->id, 'absensi.scan.recorded', 'AttendanceScanLog', $log->id, null, $log->toArray(), $request);

        return $log;
    }

    public function listEventLogs(User $user)
    {
        $schoolId = $this->schoolScope($user);

        return AttendanceEventLog::query()
            ->when($schoolId, fn ($q) => $q->where('school_id', $schoolId))
            ->orderByDesc('event_date')
            ->paginate(20);
    }

    public function createEventLog(User $user, array $data, Request $request): AttendanceEventLog
    {
        $total = (int) ($data['total_participants'] ?? 0);
        $present = (int) ($data['present_count'] ?? 0);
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

    public function listParentNotifications(User $user)
    {
        $schoolId = $this->schoolScope($user);

        return AttendanceParentNotification::query()
            ->when($schoolId, fn ($q) => $q->where('school_id', $schoolId))
            ->orderByDesc('sent_at')
            ->paginate(20);
    }

    public function sendParentNotification(User $user, array $data, Request $request): AttendanceParentNotification
    {
        $notif = AttendanceParentNotification::create([
            'school_id' => $user->school_id,
            'student_id' => $data['student_id'] ?? null,
            'student_name' => $data['student_name'],
            'guardian_phone' => $data['guardian_phone'] ?? null,
            'attendance_status' => $data['attendance_status'],
            'channel' => $data['channel'] ?? 'whatsapp',
            'message' => $data['message'],
            'sent_at' => now(),
            'status' => 'terkirim',
            'created_by' => $user->id,
        ]);

        $this->logAudit($user->id, 'absensi.parent_notified', 'AttendanceParentNotification', $notif->id, null, $notif->toArray(), $request);

        return $notif;
    }

    public function getRecap(User $user): array
    {
        $schoolId = $this->schoolScope($user);

        $scanTotal = AttendanceScanLog::query()->when($schoolId, fn ($q) => $q->where('school_id', $schoolId))->count();
        $scanLate = AttendanceScanLog::query()->when($schoolId, fn ($q) => $q->where('school_id', $schoolId))->where('late_minutes', '>', 0)->count();
        $staffTotal = StaffAttendance::query()
            ->when($schoolId, fn ($q) => $q->whereHas('user', fn ($u) => $u->where('school_id', $schoolId)))
            ->count();
        $kbmTotal = DB::table('attendances')->count();
        $eventTotal = AttendanceEventLog::query()->when($schoolId, fn ($q) => $q->where('school_id', $schoolId))->count();
        $notifTotal = AttendanceParentNotification::query()->when($schoolId, fn ($q) => $q->where('school_id', $schoolId))->count();

        return [
            'kbm_attendance_records' => $kbmTotal,
            'staff_attendance_records' => $staffTotal,
            'scan_logs_total' => $scanTotal,
            'late_logs_total' => $scanLate,
            'event_logs_total' => $eventTotal,
            'parent_notifications_sent' => $notifTotal,
        ];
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
