<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Services\Counseling\BkWorkspaceService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class BkWorkspaceController extends Controller
{
    public function __construct(private readonly BkWorkspaceService $service) {}

    public function studentsLookup(Request $request): JsonResponse
    {
        return response()->json(['data' => $this->service->listStudentsLookup($request->user())]);
    }

    public function indexCases(Request $request): JsonResponse
    {
        return response()->json($this->service->listCases($request->user(), $request));
    }

    public function indexSessions(Request $request): JsonResponse
    {
        return response()->json($this->service->listSessions($request->user(), $request));
    }

    public function storeSession(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'student_id' => ['nullable', 'uuid'],
            'session_type' => ['nullable', 'in:individu,kelompok'],
            'topic' => ['required', 'string', 'max:200'],
            'session_notes' => ['nullable', 'string', 'max:5000'],
            'session_date' => ['required', 'date'],
            'counselor_name' => ['nullable', 'string', 'max:150'],
            'status' => ['nullable', 'in:terjadwal,selesai'],
        ]);

        return response()->json([
            'message' => 'Catatan sesi konseling berhasil disimpan secara terenkripsi.',
            'data' => $this->service->createSession($request->user(), $validated, $request),
        ], 201);
    }

    public function indexFollowUps(Request $request): JsonResponse
    {
        return response()->json($this->service->listFollowUps($request->user(), $request));
    }

    public function storeFollowUp(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'student_id' => ['nullable', 'uuid'],
            'evaluation_topic' => ['required', 'string', 'max:200'],
            'progress_summary' => ['nullable', 'string', 'max:5000'],
            'recommendation' => ['nullable', 'string', 'max:255'],
            'follow_up_date' => ['required', 'date'],
            'status' => ['nullable', 'in:dipantau,selesai'],
        ]);

        return response()->json([
            'message' => 'Evaluasi & tindak lanjut BK berhasil disimpan.',
            'data' => $this->service->createFollowUp($request->user(), $validated, $request),
        ], 201);
    }

    public function indexParentContacts(Request $request): JsonResponse
    {
        return response()->json($this->service->listParentContacts($request->user(), $request));
    }

    public function storeParentContact(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'student_id' => ['nullable', 'uuid'],
            'parent_name' => ['required', 'string', 'max:200'],
            'contact_channel' => ['nullable', 'in:tatap_muka,telepon,whatsapp,home_visit'],
            'meeting_date' => ['required', 'date'],
            'summary' => ['nullable', 'string', 'max:5000'],
            'status' => ['nullable', 'in:terjadwal,selesai'],
        ]);

        return response()->json([
            'message' => 'Catatan komunikasi orang tua berhasil disimpan.',
            'data' => $this->service->createParentContact($request->user(), $validated, $request),
        ], 201);
    }
}
