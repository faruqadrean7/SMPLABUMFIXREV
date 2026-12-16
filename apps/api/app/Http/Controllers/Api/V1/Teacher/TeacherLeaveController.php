<?php

namespace App\Http\Controllers\Api\V1\Teacher;

use App\Http\Controllers\Controller;
use App\Models\LeaveRequest;
use App\Models\StaffAttendance;
use App\Traits\ApiResponse;
use Carbon\Carbon;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class TeacherLeaveController extends Controller
{
    use ApiResponse;
    use TeacherPortalContextTrait;

    /**
     * GET /api/v1/me/teacher/leave-requests
     */
    public function leaveRequests(Request $request): JsonResponse
    {
        $teacher = $this->getTeacher($request);
        if (! $teacher) {
            return $this->errorResponse('Akses ditolak: Profil guru tidak ditemukan.', 'FORBIDDEN', 403);
        }

        $leaves = LeaveRequest::where('requested_by', $request->user()->id)
            ->latest()
            ->get();

        $data = $leaves->map(fn (LeaveRequest $l) => [
            'id' => $l->id,
            'leaveType' => $l->leave_type,
            'startDate' => $l->start_date?->format('Y-m-d') ?? (string) $l->start_date,
            'endDate' => $l->end_date?->format('Y-m-d') ?? (string) $l->end_date,
            'daysCount' => Carbon::parse($l->start_date)->diffInDays(Carbon::parse($l->end_date)) + 1,
            'reason' => $l->reason,
            'status' => match ($l->status) {
                'disetujui' => 'approved',
                'ditolak' => 'rejected',
                default => 'pending',
            },
            'reviewNote' => $l->decision_notes,
            'createdAt' => $l->created_at?->toISOString() ?? now()->toISOString(),
        ]);

        return $this->successResponse($data);
    }

    /**
     * POST /api/v1/me/teacher/leave-requests
     */
    public function storeLeaveRequest(Request $request): JsonResponse
    {
        $teacher = $this->getTeacher($request);
        if (! $teacher) {
            return $this->errorResponse('Akses ditolak: Profil guru tidak ditemukan.', 'FORBIDDEN', 403);
        }

        $validated = $request->validate([
            'leave_type' => 'nullable|string|max:50',
            'leaveType' => 'nullable|string|max:50',
            'start_date' => 'nullable|date',
            'startDate' => 'nullable|date',
            'end_date' => 'nullable|date',
            'endDate' => 'nullable|date',
            'reason' => 'required|string|max:1000',
        ]);

        $rawType = $validated['leave_type'] ?? ($validated['leaveType'] ?? 'izin');
        $leaveType = match ($rawType) {
            'sick', 'Sakit' => 'sakit',
            'duty', 'Dispensasi', 'dispen' => 'dispen',
            'annual', 'family', 'Izin', 'izin' => 'izin',
            default => strtolower(trim((string) $rawType)),
        };
        if (! in_array($leaveType, ['sakit', 'izin', 'dispen', 'cuti'], true)) {
            $leaveType = 'izin';
        }
        $startDate = $validated['start_date'] ?? ($validated['startDate'] ?? now()->toDateString());
        $endDate = $validated['end_date'] ?? ($validated['endDate'] ?? $startDate);

        if (Carbon::parse($endDate)->lt(Carbon::parse($startDate))) {
            return $this->errorResponse('Tanggal selesai izin tidak boleh lebih awal dari tanggal mulai.', 'VALIDATION_ERROR', 422);
        }

        $leave = LeaveRequest::create([
            'student_id' => null,
            'requested_by' => $request->user()->id,
            'leave_type' => $leaveType,
            'start_date' => $startDate,
            'end_date' => $endDate,
            'reason' => $validated['reason'],
            'status' => 'menunggu',
        ]);

        return $this->successResponse($leave, 201);
    }

    /**
     * GET /api/v1/me/teacher/self-attendance
     */
    public function selfAttendance(Request $request): JsonResponse
    {
        $teacher = $this->getTeacher($request);
        if (! $teacher) {
            return $this->errorResponse('Akses ditolak: Profil guru tidak ditemukan.', 'FORBIDDEN', 403);
        }

        $today = now()->toDateString();
        $record = StaffAttendance::where('user_id', $request->user()->id)
            ->whereDate('att_date', $today)
            ->first();

        $presentDaysThisMonth = StaffAttendance::where('user_id', $request->user()->id)
            ->whereMonth('att_date', now()->month)
            ->whereYear('att_date', now()->year)
            ->whereIn('status', ['hadir', 'terlambat', 'present'])
            ->count();

        $workHours = $presentDaysThisMonth * 8;
        $workingDaysElapsed = 0;
        $cursor = now()->startOfMonth();
        while ($cursor->lte(now())) {
            if ($cursor->dayOfWeekIso <= 5) {
                $workingDaysElapsed++;
            }
            $cursor->addDay();
        }
        $attendancePercentage = $workingDaysElapsed > 0
            ? min(100.0, round(($presentDaysThisMonth / $workingDaysElapsed) * 100, 1))
            : ($presentDaysThisMonth > 0 ? 100.0 : 0.0);

        return $this->successResponse([
            'todayDate' => $today,
            'checkInTime' => $record?->check_in?->format('H:i:s'),
            'checkOutTime' => $record?->check_out?->format('H:i:s'),
            'status' => $record ? ($record->status ?? 'present') : 'not_checked_in',
            'workHoursThisMonth' => $workHours,
            'targetWorkHours' => 160,
            'attendancePercentage' => $attendancePercentage,
        ]);
    }

    /**
     * POST /api/v1/me/teacher/self-attendance
     */
    public function recordSelfAttendance(Request $request): JsonResponse
    {
        $teacher = $this->getTeacher($request);
        if (! $teacher) {
            return $this->errorResponse('Akses ditolak: Profil guru tidak ditemukan.', 'FORBIDDEN', 403);
        }

        $validated = $request->validate([
            'action' => 'required|in:check_in,check_out',
        ]);

        $today = now()->toDateString();
        $record = StaffAttendance::where('user_id', $request->user()->id)
            ->whereDate('att_date', $today)
            ->first();

        if ($validated['action'] === 'check_in') {
            if (! $record) {
                $record = new StaffAttendance([
                    'user_id' => $request->user()->id,
                    'att_date' => $today,
                ]);
            }
            if ($record->check_in === null) {
                $record->check_in = now();
            }
            $record->status = $record->status ?: 'hadir';
        } else {
            if (! $record || $record->check_in === null) {
                return $this->errorResponse('Anda harus melakukan check-in terlebih dahulu sebelum check-out.', 'CHECK_IN_REQUIRED', 422);
            }
            $record->check_out = now();
        }
        $record->save();

        return $this->successResponse([
            'success' => true,
            'message' => 'Presensi berhasil dicatat.',
            'timestamp' => ($validated['action'] === 'check_in' ? $record->check_in : $record->check_out)?->format('H:i:s') ?? now()->format('H:i:s'),
        ]);
    }
}
