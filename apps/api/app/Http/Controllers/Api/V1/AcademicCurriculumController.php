<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Services\Academic\CurriculumWorkspaceService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class AcademicCurriculumController extends Controller
{
    public function __construct(private readonly CurriculumWorkspaceService $service) {}

    public function subjectsLookup(Request $request): JsonResponse
    {
        return response()->json(['data' => $this->service->listSubjectsLookup($request->user())]);
    }

    public function teachingAssignments(Request $request): JsonResponse
    {
        return response()->json(['data' => $this->service->listTeachingAssignments($request->user())]);
    }

    public function homerooms(Request $request): JsonResponse
    {
        return response()->json(['data' => $this->service->listHomerooms($request->user())]);
    }

    public function indexCurriculums(Request $request): JsonResponse
    {
        return response()->json(['data' => $this->service->listCurriculums($request->user())]);
    }

    public function storeCurriculum(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'code' => ['required', 'string', 'max:50'],
            'name' => ['required', 'string', 'max:200'],
            'effective_year' => ['nullable', 'string', 'max:20'],
            'is_active' => ['nullable', 'boolean'],
            'description' => ['nullable', 'string', 'max:1000'],
        ]);

        return response()->json([
            'message' => 'Kurikulum berhasil disimpan.',
            'data' => $this->service->createCurriculum($request->user(), $validated, $request),
        ], 201);
    }

    public function indexLearningOutcomes(Request $request): JsonResponse
    {
        return response()->json(['data' => $this->service->listLearningOutcomes($request->user())]);
    }

    public function storeLearningOutcome(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'curriculum_id' => ['nullable', 'uuid'],
            'subject_id' => ['nullable', 'uuid'],
            'code' => ['required', 'string', 'max:50'],
            'phase' => ['nullable', 'string', 'max:20'],
            'description' => ['required', 'string', 'max:2000'],
        ]);

        return response()->json([
            'message' => 'Capaian pembelajaran berhasil disimpan.',
            'data' => $this->service->createLearningOutcome($request->user(), $validated, $request),
        ], 201);
    }

    public function indexCalendarEvents(Request $request): JsonResponse
    {
        return response()->json(['data' => $this->service->listCalendarEvents($request->user())]);
    }

    public function storeCalendarEvent(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'title' => ['required', 'string', 'max:255'],
            'category' => ['nullable', 'in:efektif,ujian,libur,rapor,kegiatan'],
            'start_date' => ['required', 'date'],
            'end_date' => ['nullable', 'date'],
            'semester_label' => ['nullable', 'string', 'max:30'],
            'description' => ['nullable', 'string', 'max:1000'],
        ]);

        return response()->json([
            'message' => 'Kalender akademik berhasil disimpan.',
            'data' => $this->service->createCalendarEvent($request->user(), $validated, $request),
        ], 201);
    }

    public function indexLessonModules(Request $request): JsonResponse
    {
        return response()->json(['data' => $this->service->listLessonModules($request->user())]);
    }

    public function storeLessonModule(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'subject_id' => ['nullable', 'uuid'],
            'teacher_id' => ['nullable', 'uuid'],
            'title' => ['required', 'string', 'max:255'],
            'grade_level' => ['nullable', 'string', 'max:30'],
            'semester_label' => ['nullable', 'string', 'max:30'],
            'notes' => ['nullable', 'string', 'max:1000'],
        ]);

        return response()->json([
            'message' => 'Modul ajar berhasil disimpan.',
            'data' => $this->service->createLessonModule($request->user(), $validated, $request),
        ], 201);
    }

    public function indexAssessments(Request $request): JsonResponse
    {
        return response()->json(['data' => $this->service->listAssessments($request->user())]);
    }

    public function storeAssessment(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'subject_id' => ['nullable', 'uuid'],
            'class_id' => ['nullable', 'uuid'],
            'title' => ['required', 'string', 'max:255'],
            'assessment_type' => ['required', 'in:uts,uas,sumatif,formatif'],
            'assessment_date' => ['required', 'date'],
            'weight_percent' => ['nullable', 'integer', 'min:0', 'max:100'],
        ]);

        return response()->json([
            'message' => 'Jadwal asesmen berhasil disimpan.',
            'data' => $this->service->createAssessment($request->user(), $validated, $request),
        ], 201);
    }
}
