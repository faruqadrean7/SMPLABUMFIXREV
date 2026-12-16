<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Requests\Academic\CheckScheduleConflictRequest;
use App\Http\Requests\Academic\ListScheduleRequest;
use App\Http\Requests\Academic\StoreScheduleRequest;
use App\Http\Requests\Academic\UpdateScheduleRequest;
use App\Models\AuditLog;
use App\Models\Schedule;
use App\Models\ScheduleChangeRequest;
use App\Models\TimeSlot;
use App\Services\AcademicScheduleService;
use App\Traits\ApiResponse;
use Illuminate\Contracts\Pagination\LengthAwarePaginator;
use Illuminate\Database\Eloquent\ModelNotFoundException;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Symfony\Component\HttpKernel\Exception\HttpException;
use Throwable;

class ScheduleController extends Controller
{
    use ApiResponse;

    public function __construct(
        protected AcademicScheduleService $service
    ) {}

    /**
     * BE-ACD-01: List schedules with filters.
     * GET /api/v1/schedules
     */
    public function index(ListScheduleRequest $request): JsonResponse
    {
        try {
            $result = $this->service->listSchedules($request->validated(), $request);

            if ($result instanceof LengthAwarePaginator) {
                return $this->paginatedResponse($result);
            }

            return $this->successResponse($result);
        } catch (Throwable $e) {
            report($e);

            return $this->errorResponse('Terjadi kesalahan saat mengambil jadwal pelajaran', 'INTERNAL_ERROR', 500);
        }
    }

    /**
     * BE-ACD-01: Check schedule conflict.
     * POST /api/v1/schedules/conflicts/check
     */
    public function checkConflicts(CheckScheduleConflictRequest $request): JsonResponse
    {
        try {
            $conflicts = $this->service->checkConflicts($request->validated());

            return $this->successResponse($conflicts);
        } catch (Throwable $e) {
            report($e);

            return $this->errorResponse('Terjadi kesalahan saat memeriksa bentrok jadwal', 'INTERNAL_ERROR', 500);
        }
    }

    /**
     * BE-ACD-01: Store a new schedule with conflict prevention (409).
     * POST /api/v1/schedules
     */
    public function store(StoreScheduleRequest $request): JsonResponse
    {
        try {
            $schedule = $this->service->createSchedule($request->validated(), $request);

            return $this->successResponse($schedule, 201);
        } catch (HttpException $e) {
            $code = match ($e->getStatusCode()) {
                409 => 'SCHEDULE_CONFLICT',
                default => 'BUSINESS_RULE_VIOLATION',
            };

            return $this->errorResponse($e->getMessage(), $code, $e->getStatusCode());
        } catch (Throwable $e) {
            report($e);

            return $this->errorResponse('Terjadi kesalahan saat membuat jadwal pelajaran', 'INTERNAL_ERROR', 500);
        }
    }

    /**
     * BE-ACD-01: Show schedule detail.
     * GET /api/v1/schedules/{id}
     */
    public function show(string $id): JsonResponse
    {
        try {
            $schedule = $this->service->getSchedule($id);

            return $this->successResponse($schedule);
        } catch (ModelNotFoundException) {
            return $this->errorResponse('Jadwal pelajaran tidak ditemukan', 'NOT_FOUND', 404);
        } catch (Throwable $e) {
            report($e);

            return $this->errorResponse('Terjadi kesalahan saat mengambil detail jadwal pelajaran', 'INTERNAL_ERROR', 500);
        }
    }

    /**
     * BE-ACD-01: Update an existing schedule with conflict prevention (409).
     * PUT /api/v1/schedules/{id}
     */
    public function update(string $id, UpdateScheduleRequest $request): JsonResponse
    {
        try {
            $schedule = $this->service->updateSchedule($id, $request->validated(), $request);

            return $this->successResponse($schedule);
        } catch (ModelNotFoundException) {
            return $this->errorResponse('Jadwal pelajaran tidak ditemukan', 'NOT_FOUND', 404);
        } catch (HttpException $e) {
            $code = match ($e->getStatusCode()) {
                409 => 'SCHEDULE_CONFLICT',
                default => 'BUSINESS_RULE_VIOLATION',
            };

            return $this->errorResponse($e->getMessage(), $code, $e->getStatusCode());
        } catch (Throwable $e) {
            report($e);

            return $this->errorResponse('Terjadi kesalahan saat memperbarui jadwal pelajaran', 'INTERNAL_ERROR', 500);
        }
    }

    /**
     * BE-ACD-01: Delete schedule.
     * DELETE /api/v1/schedules/{id}
     */
    public function destroy(string $id, Request $request): JsonResponse
    {
        try {
            $this->service->deleteSchedule($id, $request);

            return $this->successResponse(null, 200);
        } catch (ModelNotFoundException) {
            return $this->errorResponse('Jadwal pelajaran tidak ditemukan', 'NOT_FOUND', 404);
        } catch (HttpException $e) {
            return $this->errorResponse($e->getMessage(), 'BUSINESS_RULE_VIOLATION', $e->getStatusCode());
        } catch (Throwable $e) {
            report($e);

            return $this->errorResponse('Terjadi kesalahan saat menghapus jadwal pelajaran', 'INTERNAL_ERROR', 500);
        }
    }

    /**
     * GET /api/v1/schedule-change-requests
     */
    public function scheduleChangeRequests(Request $request): JsonResponse
    {
        $user = $request->user();
        $query = ScheduleChangeRequest::with(['teacher', 'schedule.timeSlot'])
            ->orderByDesc('created_at');

        if (! $user->hasRole('super_admin') && $user->school_id) {
            $query->where('school_id', $user->school_id);
        }

        if ($request->filled('status')) {
            $query->where('status', (string) $request->input('status'));
        }

        $rows = $query->get()->map(fn (ScheduleChangeRequest $r) => [
            'id' => $r->id,
            'schedule_id' => $r->schedule_id,
            'teacher_id' => $r->teacher_id,
            'teacher_name' => $r->teacher?->full_name ?? 'Guru',
            'subject_name' => $r->subject_name,
            'class_name' => $r->class_name,
            'current_day' => $r->schedule?->day_of_week,
            'current_time' => $r->schedule?->timeSlot
                ? substr($r->schedule->timeSlot->start_time, 0, 5).' - '.substr($r->schedule->timeSlot->end_time, 0, 5)
                : null,
            'requested_day' => (int) $r->requested_day,
            'requested_start_time' => $r->requested_start_time,
            'requested_end_time' => $r->requested_end_time,
            'reason' => $r->reason,
            'status' => $r->status,
            'review_note' => $r->review_note,
            'created_at' => $r->created_at?->toISOString(),
        ])->values();

        return $this->successResponse($rows);
    }

    /**
     * PATCH /api/v1/schedule-change-requests/{id}/decision
     */
    public function decideScheduleChangeRequest(string $id, Request $request): JsonResponse
    {
        $validated = $request->validate([
            'decision' => 'required|in:disetujui,ditolak',
            'review_note' => 'nullable|string|max:1000',
            'time_slot_id' => 'nullable|uuid|exists:time_slots,id',
        ]);

        $changeRequest = ScheduleChangeRequest::with('schedule')->find($id);
        if (! $changeRequest) {
            return $this->errorResponse('Ajuan perubahan jadwal tidak ditemukan.', 'NOT_FOUND', 404);
        }

        $user = $request->user();
        if (! $user->hasRole('super_admin') && $user->school_id && (string) $changeRequest->school_id !== (string) $user->school_id) {
            return $this->errorResponse('Akses ditolak: Ajuan berada di luar sekolah Anda.', 'FORBIDDEN', 403);
        }

        try {
            DB::transaction(function () use ($changeRequest, $validated, $user, $request) {
                $oldStatus = $changeRequest->status;

                if ($validated['decision'] === 'disetujui' && $changeRequest->schedule) {
                    $schedule = $changeRequest->schedule;
                    $targetSlotId = $validated['time_slot_id'] ?? null;

                    if (! $targetSlotId) {
                        $matchedSlot = TimeSlot::where('school_id', $changeRequest->school_id)
                            ->where('start_time', 'like', $changeRequest->requested_start_time.'%')
                            ->first();

                        if (! $matchedSlot) {
                            $matchedSlot = TimeSlot::create([
                                'school_id' => $changeRequest->school_id,
                                'name' => 'Penyesuaian '.$changeRequest->requested_start_time,
                                'start_time' => strlen($changeRequest->requested_start_time) === 5
                                    ? $changeRequest->requested_start_time.':00'
                                    : $changeRequest->requested_start_time,
                                'end_time' => strlen($changeRequest->requested_end_time) === 5
                                    ? $changeRequest->requested_end_time.':00'
                                    : $changeRequest->requested_end_time,
                                'day_type' => 'regular',
                            ]);
                        }
                        $targetSlotId = $matchedSlot->id;
                    }

                    $conflict = Schedule::where('id', '!=', $schedule->id)
                        ->where('semester_id', $schedule->semester_id)
                        ->where('day_of_week', $changeRequest->requested_day)
                        ->where('time_slot_id', $targetSlotId)
                        ->where(function ($q) use ($schedule) {
                            $q->where('class_id', $schedule->class_id)
                                ->orWhere('teacher_id', $schedule->teacher_id);
                        })
                        ->exists();

                    if ($conflict) {
                        throw new HttpException(409, 'Bentrok jadwal kelas atau guru pada slot waktu yang diajukan.');
                    }

                    $schedule->update([
                        'day_of_week' => $changeRequest->requested_day,
                        'time_slot_id' => $targetSlotId,
                    ]);
                }

                $changeRequest->update([
                    'status' => $validated['decision'],
                    'review_note' => $validated['review_note'] ?? null,
                    'reviewed_by' => $user->id,
                    'reviewed_at' => now(),
                ]);

                AuditLog::create([
                    'school_id' => $changeRequest->school_id,
                    'actor_id' => $user->id,
                    'actor_role' => $user->roles()->first()?->name ?? 'admin_kurikulum',
                    'action' => 'schedule_change_decision',
                    'entity' => 'schedule_change_requests',
                    'entity_id' => $changeRequest->id,
                    'old_value' => ['status' => $oldStatus],
                    'new_value' => [
                        'status' => $changeRequest->status,
                        'review_note' => $changeRequest->review_note,
                    ],
                    'ip' => $request->ip(),
                    'user_agent' => $request->userAgent(),
                    'created_at' => now(),
                ]);
            });
        } catch (HttpException $e) {
            return $this->errorResponse($e->getMessage(), $e->getStatusCode() === 409 ? 'SCHEDULE_CONFLICT' : 'BUSINESS_RULE_VIOLATION', $e->getStatusCode());
        }

        return $this->successResponse([
            'id' => $changeRequest->id,
            'status' => $changeRequest->status,
            'review_note' => $changeRequest->review_note,
        ]);
    }
}
