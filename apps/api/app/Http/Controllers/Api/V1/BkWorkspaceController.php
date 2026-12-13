<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Services\Counseling\BkWorkspaceService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class BkWorkspaceController extends Controller
{
    public function __construct(private readonly BkWorkspaceService $service) {}

    public function summary(Request $request): JsonResponse
    {
        return response()->json(['data' => $this->service->getSummary($request->user())]);
    }

    public function studentsLookup(Request $request): JsonResponse
    {
        return response()->json(['data' => $this->service->listStudentsLookup($request->user())]);
    }

    public function indexCases(Request $request): JsonResponse
    {
        return response()->json($this->service->listCases($request->user(), $request));
    }

    public function storeCase(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'student_id' => ['required', 'uuid'],
            'category' => ['required', 'in:Pribadi,Sosial,Belajar,Karir'],
            'status' => ['nullable', 'in:aktif,dipantau,selesai'],
            'summary' => ['required', 'string', 'max:5000'],
        ]);

        return response()->json([
            'message' => 'Kasus konseling berhasil dicatat secara terenkripsi.',
            'data' => $this->service->createCase($request->user(), $validated, $request),
        ], 201);
    }

    public function updateCase(Request $request, string $id): JsonResponse
    {
        $validated = $request->validate([
            'category' => ['sometimes', 'in:Pribadi,Sosial,Belajar,Karir'],
            'status' => ['sometimes', 'in:aktif,dipantau,selesai'],
            'summary' => ['sometimes', 'required', 'string', 'max:5000'],
        ]);

        return response()->json([
            'message' => 'Kasus konseling berhasil diperbarui.',
            'data' => $this->service->updateCase($request->user(), $id, $validated, $request),
        ]);
    }

    public function destroyCase(Request $request, string $id): JsonResponse
    {
        $this->service->deleteCase($request->user(), $id, $request);

        return response()->json([
            'message' => 'Kasus konseling berhasil dihapus.',
        ]);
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

    public function updateSession(Request $request, string $id): JsonResponse
    {
        $validated = $request->validate([
            'session_type' => ['sometimes', 'in:individu,kelompok'],
            'topic' => ['sometimes', 'required', 'string', 'max:200'],
            'session_notes' => ['sometimes', 'nullable', 'string', 'max:5000'],
            'session_date' => ['sometimes', 'date'],
            'counselor_name' => ['sometimes', 'nullable', 'string', 'max:150'],
            'status' => ['sometimes', 'in:terjadwal,selesai'],
        ]);

        return response()->json([
            'message' => 'Catatan sesi konseling berhasil diperbarui.',
            'data' => $this->service->updateSession($request->user(), $id, $validated, $request),
        ]);
    }

    public function destroySession(Request $request, string $id): JsonResponse
    {
        $this->service->deleteSession($request->user(), $id, $request);

        return response()->json([
            'message' => 'Catatan sesi konseling berhasil dihapus.',
        ]);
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

    public function updateFollowUp(Request $request, string $id): JsonResponse
    {
        $validated = $request->validate([
            'evaluation_topic' => ['sometimes', 'required', 'string', 'max:200'],
            'progress_summary' => ['sometimes', 'nullable', 'string', 'max:5000'],
            'recommendation' => ['sometimes', 'nullable', 'string', 'max:255'],
            'follow_up_date' => ['sometimes', 'date'],
            'status' => ['sometimes', 'in:dipantau,selesai'],
        ]);

        return response()->json([
            'message' => 'Evaluasi & tindak lanjut BK berhasil diperbarui.',
            'data' => $this->service->updateFollowUp($request->user(), $id, $validated, $request),
        ]);
    }

    public function destroyFollowUp(Request $request, string $id): JsonResponse
    {
        $this->service->deleteFollowUp($request->user(), $id, $request);

        return response()->json([
            'message' => 'Evaluasi & tindak lanjut BK berhasil dihapus.',
        ]);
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

    public function updateParentContact(Request $request, string $id): JsonResponse
    {
        $validated = $request->validate([
            'parent_name' => ['sometimes', 'required', 'string', 'max:200'],
            'contact_channel' => ['sometimes', 'in:tatap_muka,telepon,whatsapp,home_visit'],
            'meeting_date' => ['sometimes', 'date'],
            'summary' => ['sometimes', 'nullable', 'string', 'max:5000'],
            'status' => ['sometimes', 'in:terjadwal,selesai'],
        ]);

        return response()->json([
            'message' => 'Catatan komunikasi orang tua berhasil diperbarui.',
            'data' => $this->service->updateParentContact($request->user(), $id, $validated, $request),
        ]);
    }

    public function destroyParentContact(Request $request, string $id): JsonResponse
    {
        $this->service->deleteParentContact($request->user(), $id, $request);

        return response()->json([
            'message' => 'Catatan komunikasi orang tua berhasil dihapus.',
        ]);
    }
}
