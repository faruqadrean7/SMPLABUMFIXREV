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
        return response()->json(['data' => $this->service->getRecap($request->user())]);
    }

    public function indexQrSessions(Request $request): JsonResponse
    {
        return response()->json(['data' => $this->service->listQrSessions($request->user())]);
    }

    public function storeQrSession(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'title' => ['required', 'string', 'max:200'],
            'target_role' => ['nullable', 'in:siswa,guru_staf,semua'],
            'valid_date' => ['nullable', 'date'],
        ]);

        return response()->json([
            'message' => 'Sesi QR Absensi berhasil dibuat.',
            'data' => $this->service->createQrSession($request->user(), $validated, $request),
        ], 201);
    }

    public function indexScanLogs(Request $request): JsonResponse
    {
        return response()->json(
            $this->service->listScanLogs(
                $request->user(),
                $request->query('source'),
                (bool) $request->boolean('late_only')
            )
        );
    }

    public function storeScanLog(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'qr_session_id' => ['nullable', 'uuid'],
            'source' => ['required', 'in:qr_code,fingerprint'],
            'person_name' => ['required', 'string', 'max:200'],
            'person_identifier' => ['nullable', 'string', 'max:100'],
            'role_label' => ['nullable', 'string', 'max:40'],
            'late_minutes' => ['nullable', 'integer', 'min:0', 'max:600'],
        ]);

        return response()->json([
            'message' => 'Log absensi berhasil dicatat.',
            'data' => $this->service->recordScan($request->user(), $validated, $request),
        ], 201);
    }

    public function indexEventLogs(Request $request): JsonResponse
    {
        return response()->json($this->service->listEventLogs($request->user()));
    }

    public function storeEventLog(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'event_name' => ['required', 'string', 'max:200'],
            'event_date' => ['required', 'date'],
            'total_participants' => ['required', 'integer', 'min:1'],
            'present_count' => ['required', 'integer', 'min:0'],
            'notes' => ['nullable', 'string', 'max:1000'],
        ]);

        return response()->json([
            'message' => 'Absensi kegiatan berhasil disimpan.',
            'data' => $this->service->createEventLog($request->user(), $validated, $request),
        ], 201);
    }

    public function indexParentNotifications(Request $request): JsonResponse
    {
        return response()->json($this->service->listParentNotifications($request->user()));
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
            'message' => 'Notifikasi kehadiran orang tua berhasil dikirim.',
            'data' => $this->service->sendParentNotification($request->user(), $validated, $request),
        ], 201);
    }
}
