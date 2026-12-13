<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Services\StudentAffairs\EkskulWorkspaceService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class EkskulWorkspaceController extends Controller
{
    public function __construct(private readonly EkskulWorkspaceService $service) {}

    public function summary(Request $request): JsonResponse
    {
        return response()->json(['data' => $this->service->getSummary($request->user())]);
    }

    public function lookups(Request $request): JsonResponse
    {
        return response()->json(['data' => $this->service->listLookups($request->user())]);
    }

    public function updateBranchCoach(Request $request, string $id): JsonResponse
    {
        $validated = $request->validate([
            'coach_id' => ['sometimes', 'nullable', 'uuid'],
            'schedule_day' => ['sometimes', 'nullable', 'string', 'max:20'],
            'schedule_time' => ['sometimes', 'nullable', 'string', 'max:50'],
            'quota' => ['sometimes', 'integer', 'min:1', 'max:500'],
            'is_active' => ['sometimes', 'boolean'],
        ]);

        return response()->json([
            'message' => 'Pembina dan jadwal ekstrakurikuler berhasil diperbarui.',
            'data' => $this->service->updateBranchCoach($request->user(), $id, $validated, $request),
        ]);
    }

    public function indexMembers(Request $request): JsonResponse
    {
        return response()->json($this->service->listMembers($request->user(), $request));
    }

    public function storeMember(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'extracurricular_id' => ['required', 'uuid'],
            'student_id' => ['required', 'uuid'],
            'role' => ['nullable', 'string', 'max:50'],
            'status' => ['nullable', 'in:aktif,nonaktif,lulus'],
            'final_grade' => ['nullable', 'string', 'max:10'],
            'joined_at' => ['nullable', 'date'],
        ]);

        return response()->json([
            'message' => 'Anggota ekstrakurikuler berhasil ditambahkan.',
            'data' => $this->service->createMember($request->user(), $validated, $request),
        ], 201);
    }

    public function updateMember(Request $request, string $id): JsonResponse
    {
        $validated = $request->validate([
            'role' => ['sometimes', 'string', 'max:50'],
            'status' => ['sometimes', 'in:aktif,nonaktif,lulus'],
            'final_grade' => ['sometimes', 'nullable', 'string', 'max:10'],
            'joined_at' => ['sometimes', 'nullable', 'date'],
        ]);

        return response()->json([
            'message' => 'Data keanggotaan & nilai ekstrakurikuler berhasil diperbarui.',
            'data' => $this->service->updateMember($request->user(), $id, $validated, $request),
        ]);
    }

    public function destroyMember(Request $request, string $id): JsonResponse
    {
        $this->service->deleteMember($request->user(), $id, $request);

        return response()->json([
            'message' => 'Anggota ekstrakurikuler berhasil dihapus.',
        ]);
    }

    public function indexJournals(Request $request): JsonResponse
    {
        return response()->json($this->service->listJournals($request->user(), $request));
    }

    public function storeJournal(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'extracurricular_id' => ['required', 'uuid'],
            'session_date' => ['required', 'date'],
            'start_time' => ['nullable', 'string', 'max:10'],
            'end_time' => ['nullable', 'string', 'max:10'],
            'activity' => ['required', 'string', 'max:255'],
            'present_count' => ['nullable', 'integer', 'min:0'],
            'records' => ['nullable', 'array'],
            'records.*.student_id' => ['required_with:records', 'uuid'],
            'records.*.status' => ['required_with:records', 'in:hadir,izin,sakit,alpha'],
            'notes' => ['nullable', 'string', 'max:2000'],
        ]);

        return response()->json([
            'message' => 'Jadwal & presensi latihan berhasil disimpan.',
            'data' => $this->service->createJournal($request->user(), $validated, $request),
        ], 201);
    }

    public function updateJournal(Request $request, string $id): JsonResponse
    {
        $validated = $request->validate([
            'session_date' => ['sometimes', 'date'],
            'start_time' => ['sometimes', 'nullable', 'string', 'max:10'],
            'end_time' => ['sometimes', 'nullable', 'string', 'max:10'],
            'activity' => ['sometimes', 'required', 'string', 'max:255'],
            'present_count' => ['sometimes', 'nullable', 'integer', 'min:0'],
            'records' => ['sometimes', 'nullable', 'array'],
            'records.*.student_id' => ['required_with:records', 'uuid'],
            'records.*.status' => ['required_with:records', 'in:hadir,izin,sakit,alpha'],
            'notes' => ['sometimes', 'nullable', 'string', 'max:2000'],
        ]);

        return response()->json([
            'message' => 'Jurnal & presensi latihan berhasil diperbarui.',
            'data' => $this->service->updateJournal($request->user(), $id, $validated, $request),
        ]);
    }

    public function destroyJournal(Request $request, string $id): JsonResponse
    {
        $this->service->deleteJournal($request->user(), $id, $request);

        return response()->json([
            'message' => 'Jurnal latihan berhasil dihapus.',
        ]);
    }

    public function indexAchievements(Request $request): JsonResponse
    {
        return response()->json($this->service->listAchievements($request->user(), $request));
    }

    public function storeAchievement(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'extracurricular_id' => ['required', 'uuid'],
            'student_id' => ['required', 'uuid'],
            'title' => ['required', 'string', 'max:200'],
            'level' => ['nullable', 'in:sekolah,kota,provinsi,nasional'],
            'grade' => ['nullable', 'string', 'max:20'],
            'certificate_number' => ['nullable', 'string', 'max:100'],
            'issued_date' => ['required', 'date'],
            'notes' => ['nullable', 'string', 'max:2000'],
            'sync_member_grade' => ['nullable', 'boolean'],
        ]);

        return response()->json([
            'message' => 'Penilaian, prestasi & sertifikat berhasil disimpan.',
            'data' => $this->service->createAchievement($request->user(), $validated, $request),
        ], 201);
    }

    public function updateAchievement(Request $request, string $id): JsonResponse
    {
        $validated = $request->validate([
            'title' => ['sometimes', 'required', 'string', 'max:200'],
            'level' => ['sometimes', 'in:sekolah,kota,provinsi,nasional'],
            'grade' => ['sometimes', 'nullable', 'string', 'max:20'],
            'certificate_number' => ['sometimes', 'nullable', 'string', 'max:100'],
            'issued_date' => ['sometimes', 'date'],
            'notes' => ['sometimes', 'nullable', 'string', 'max:2000'],
            'sync_member_grade' => ['sometimes', 'boolean'],
        ]);

        return response()->json([
            'message' => 'Data prestasi & sertifikat berhasil diperbarui.',
            'data' => $this->service->updateAchievement($request->user(), $id, $validated, $request),
        ]);
    }

    public function destroyAchievement(Request $request, string $id): JsonResponse
    {
        $this->service->deleteAchievement($request->user(), $id, $request);

        return response()->json([
            'message' => 'Catatan prestasi & sertifikat berhasil dihapus.',
        ]);
    }
}
