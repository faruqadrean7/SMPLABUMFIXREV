<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Services\StudentAffairs\EkskulWorkspaceService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class EkskulWorkspaceController extends Controller
{
    public function __construct(private readonly EkskulWorkspaceService $service) {}

    public function lookups(Request $request): JsonResponse
    {
        return response()->json(['data' => $this->service->listLookups($request->user())]);
    }

    public function indexMembers(Request $request): JsonResponse
    {
        return response()->json($this->service->listMembers($request->user()));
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

    public function indexJournals(Request $request): JsonResponse
    {
        return response()->json($this->service->listJournals($request->user()));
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
            'notes' => ['nullable', 'string', 'max:2000'],
        ]);

        return response()->json([
            'message' => 'Jadwal & presensi latihan berhasil disimpan.',
            'data' => $this->service->createJournal($request->user(), $validated, $request),
        ], 201);
    }

    public function indexAchievements(Request $request): JsonResponse
    {
        return response()->json($this->service->listAchievements($request->user()));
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
        ]);

        return response()->json([
            'message' => 'Penilaian, prestasi & sertifikat berhasil disimpan.',
            'data' => $this->service->createAchievement($request->user(), $validated, $request),
        ], 201);
    }
}
