<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Services\StudentAffairs\KesiswaanService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class KesiswaanController extends Controller
{
    public function __construct(private readonly KesiswaanService $service) {}

    public function studentsLookup(Request $request): JsonResponse
    {
        return response()->json(['data' => $this->service->listStudentsLookup($request->user(), $request->query('search'))]);
    }

    public function classesLookup(Request $request): JsonResponse
    {
        return response()->json(['data' => $this->service->listClassesLookup($request->user())]);
    }

    public function classHistories(Request $request): JsonResponse
    {
        return response()->json(['data' => $this->service->listClassHistories($request->user(), $request->query('search'))]);
    }

    public function promote(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'student_id' => ['required', 'uuid'],
            'target_class_id' => ['required', 'uuid'],
            'joined_at' => ['nullable', 'date'],
        ]);

        return response()->json([
            'message' => 'Kenaikan / penempatan kelas siswa berhasil disimpan.',
            'data' => $this->service->promoteStudent($request->user(), $validated, $request),
        ], 201);
    }

    public function graduate(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'student_id' => ['required', 'uuid'],
            'graduation_year' => ['nullable', 'integer', 'min:2000', 'max:2100'],
            'next_institution' => ['nullable', 'string', 'max:200'],
        ]);

        return response()->json([
            'message' => 'Kelulusan siswa berhasil ditetapkan dan tercatat di data alumni.',
            'data' => $this->service->graduateStudent($request->user(), $validated, $request),
        ], 201);
    }

    public function alumni(Request $request): JsonResponse
    {
        return response()->json(['data' => $this->service->listAlumni($request->user())]);
    }

    public function indexMutations(Request $request): JsonResponse
    {
        return response()->json($this->service->listMutations($request->user()));
    }

    public function storeMutation(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'student_id' => ['required', 'uuid'],
            'mutation_type' => ['required', 'in:masuk,keluar'],
            'mutation_date' => ['required', 'date'],
            'origin_or_target_school' => ['required', 'string', 'max:200'],
            'sk_number' => ['nullable', 'string', 'max:100'],
            'reason' => ['nullable', 'string', 'max:1000'],
        ]);

        return response()->json([
            'message' => 'Mutasi siswa berhasil dicatat.',
            'data' => $this->service->createMutation($request->user(), $validated, $request),
        ], 201);
    }

    public function indexScholarships(Request $request): JsonResponse
    {
        return response()->json($this->service->listScholarships($request->user()));
    }

    public function storeScholarship(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'student_id' => ['required', 'uuid'],
            'program_name' => ['required', 'string', 'max:150'],
            'provider' => ['nullable', 'string', 'max:150'],
            'academic_year_label' => ['nullable', 'string', 'max:30'],
            'amount' => ['nullable', 'numeric', 'min:0'],
            'notes' => ['nullable', 'string', 'max:1000'],
        ]);

        return response()->json([
            'message' => 'Data beasiswa berhasil disimpan.',
            'data' => $this->service->createScholarship($request->user(), $validated, $request),
        ], 201);
    }

    public function indexOrganizations(Request $request): JsonResponse
    {
        return response()->json($this->service->listOrganizations($request->user()));
    }

    public function storeOrganization(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'student_id' => ['required', 'uuid'],
            'organization_name' => ['nullable', 'string', 'max:100'],
            'position' => ['required', 'string', 'max:100'],
            'period_label' => ['nullable', 'string', 'max:30'],
        ]);

        return response()->json([
            'message' => 'Data organisasi siswa berhasil disimpan.',
            'data' => $this->service->createOrganization($request->user(), $validated, $request),
        ], 201);
    }
}
