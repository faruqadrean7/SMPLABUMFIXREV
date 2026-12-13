<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Services\Academic\AbsensiWorkspaceService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class AbsensiWorkspaceController extends Controller
{
    public function __construct(private readonly AbsensiWorkspaceService $service) {}

    public function recap(Request $request): JsonResponse
    {
        return response()->json([
            'data' => $this->service->getRecap(
                $request->user(),
                $request->query('month')
            ),
        ]);
    }

    public function indexStudents(Request $request): JsonResponse
    {
        return response()->json([
            'data' => $this->service->listStudentsForLookup(
                $request->user(),
                $request->query('search')
            ),
        ]);
    }

    public function indexQrSessions(Request $request): JsonResponse
    {
        $activeParam = $request->query('active_only');
        $activeOnly = $activeParam === null ? null : filter_var($activeParam, FILTER_VALIDATE_BOOLEAN);

        return response()->json([
            'data' => $this->service->listQrSessions(
                $request->user(),
                $request->query('search'),
                $request->query('valid_date'),
                $activeOnly
            ),
        ]);
    }

    public function storeQrSession(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'title' => ['required', 'string', 'max:200'],
            'target_role' => ['nullable', 'in:siswa,guru_staf,semua'],
            'valid_date' => ['nullable', 'date'],
            'expires_at' => ['nullable', 'date'],
        ]);

        return response()->json([
            'message' => 'Sesi QR Absensi berhasil dibuat.',
            'data' => $this->service->createQrSession($request->user(), $validated, $request),
        ], 201);
    }

    public function updateQrSession(Request $request, string $id): JsonResponse
    {
        $validated = $request->validate([
            'title' => ['sometimes', 'required', 'string', 'max:200'],
            'target_role' => ['sometimes', 'in:siswa,guru_staf,semua'],
            'valid_date' => ['sometimes', 'date'],
            'expires_at' => ['sometimes', 'nullable', 'date'],
            'is_active' => ['sometimes', 'boolean'],
        ]);

        return response()->json([
            'message' => 'Sesi QR Absensi berhasil diperbarui.',
            'data' => $this->service->updateQrSession($request->user(), $id, $validated, $request),
        ]);
    }

    public function destroyQrSession(Request $request, string $id): JsonResponse
    {
        $this->service->deleteQrSession($request->user(), $id, $request);

        return response()->json([
            'message' => 'Sesi QR Absensi berhasil dihapus.',
        ]);
    }

    public function checkInQr(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'qr_session_id' => ['nullable', 'uuid'],
            'session_code' => ['nullable', 'string', 'max:80'],
            'student_id' => ['nullable', 'uuid'],
            'person_name' => ['required_without:student_id', 'nullable', 'string', 'max:200'],
            'person_identifier' => ['nullable', 'string', 'max:100'],
            'role_label' => ['nullable', 'string', 'max:40'],
            'late_minutes' => ['nullable', 'integer', 'min:0', 'max:600'],
        ]);

        return response()->json([
            'message' => 'Check-in QR berhasil dicatat.',
            'data' => $this->service->checkInWithQr($request->user(), $validated, $request),
        ], 201);
    }

    public function indexScanLogs(Request $request): JsonResponse
    {
        return response()->json(
            $this->service->listScanLogs(
                $request->user(),
                $request->query('source'),
                (bool) $request->boolean('late_only'),
                $request->query('search'),
                $request->query('date')
            )
        );
    }

    public function storeScanLog(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'qr_session_id' => ['nullable', 'uuid'],
            'student_id' => ['nullable', 'uuid'],
            'source' => ['required', 'in:qr_code,fingerprint'],
            'person_name' => ['required_without:student_id', 'nullable', 'string', 'max:200'],
            'person_identifier' => ['nullable', 'string', 'max:100'],
            'role_label' => ['nullable', 'string', 'max:40'],
            'scanned_at' => ['nullable', 'date'],
            'late_minutes' => ['nullable', 'integer', 'min:0', 'max:600'],
        ]);

        return response()->json([
            'message' => 'Log absensi berhasil dicatat.',
            'data' => $this->service->recordScan($request->user(), $validated, $request),
        ], 201);
    }

    public function updateScanLog(Request $request, string $id): JsonResponse
    {
        $validated = $request->validate([
            'person_name' => ['sometimes', 'required', 'string', 'max:200'],
            'person_identifier' => ['sometimes', 'nullable', 'string', 'max:100'],
            'role_label' => ['sometimes', 'string', 'max:40'],
            'scanned_at' => ['sometimes', 'date'],
            'late_minutes' => ['sometimes', 'integer', 'min:0', 'max:600'],
        ]);

        return response()->json([
            'message' => 'Log absensi berhasil diperbarui.',
            'data' => $this->service->updateScanLog($request->user(), $id, $validated, $request),
        ]);
    }

    public function destroyScanLog(Request $request, string $id): JsonResponse
    {
        $this->service->deleteScanLog($request->user(), $id, $request);

        return response()->json([
            'message' => 'Log absensi berhasil dihapus.',
        ]);
    }

    public function indexEventLogs(Request $request): JsonResponse
    {
        return response()->json(
            $this->service->listEventLogs(
                $request->user(),
                $request->query('search'),
                $request->query('date')
            )
        );
    }

    public function storeEventLog(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'event_name' => ['required', 'string', 'max:200'],
            'event_date' => ['required', 'date'],
            'total_participants' => ['required', 'integer', 'min:1'],
            'present_count' => ['required', 'integer', 'min:0', 'lte:total_participants'],
            'notes' => ['nullable', 'string', 'max:1000'],
        ]);

        return response()->json([
            'message' => 'Absensi kegiatan berhasil disimpan.',
            'data' => $this->service->createEventLog($request->user(), $validated, $request),
        ], 201);
    }

    public function updateEventLog(Request $request, string $id): JsonResponse
    {
        $validated = $request->validate([
            'event_name' => ['sometimes', 'required', 'string', 'max:200'],
            'event_date' => ['sometimes', 'date'],
            'total_participants' => ['sometimes', 'integer', 'min:1'],
            'present_count' => ['sometimes', 'integer', 'min:0'],
            'notes' => ['sometimes', 'nullable', 'string', 'max:1000'],
        ]);

        return response()->json([
            'message' => 'Absensi kegiatan berhasil diperbarui.',
            'data' => $this->service->updateEventLog($request->user(), $id, $validated, $request),
        ]);
    }

    public function destroyEventLog(Request $request, string $id): JsonResponse
    {
        $this->service->deleteEventLog($request->user(), $id, $request);

        return response()->json([
            'message' => 'Absensi kegiatan berhasil dihapus.',
        ]);
    }

    public function indexParentNotifications(Request $request): JsonResponse
    {
        return response()->json(
            $this->service->listParentNotifications(
                $request->user(),
                $request->query('search'),
                $request->query('attendance_status')
            )
        );
    }

    public function storeParentNotification(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'student_id' => ['nullable', 'uuid'],
            'student_name' => ['required', 'string', 'max:200'],
            'guardian_phone' => ['nullable', 'string', 'max:30'],
            'attendance_status' => ['required', 'in:alpha,terlambat,izin,sakit'],
            'channel' => ['nullable', 'in:whatsapp,push'],
            'message' => ['required', 'string', 'max:1000'],
        ]);

        return response()->json([
            'message' => 'Notifikasi kehadiran orang tua berhasil diproses.',
            'data' => $this->service->sendParentNotification($request->user(), $validated, $request),
        ], 201);
    }

    public function destroyParentNotification(Request $request, string $id): JsonResponse
    {
        $this->service->deleteParentNotification($request->user(), $id, $request);

        return response()->json([
            'message' => 'Riwayat notifikasi orang tua berhasil dihapus.',
        ]);
    }
}
