<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Services\Academic\CurriculumWorkspaceService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class AcademicCurriculumController extends Controller
{
    public function __construct(private readonly CurriculumWorkspaceService $service) {}

    public function summary(Request $request): JsonResponse
    {
        return response()->json(['data' => $this->service->getSummary($request->user())]);
    }

    public function subjectsLookup(Request $request): JsonResponse
    {
        return response()->json(['data' => $this->service->listSubjectsLookup($request->user())]);
    }

    public function teachersLookup(Request $request): JsonResponse
    {
        return response()->json(['data' => $this->service->listTeachersLookup($request->user(), $request->query('search'))]);
    }

    public function classesLookup(Request $request): JsonResponse
    {
        return response()->json(['data' => $this->service->listClassesLookup($request->user())]);
    }

    public function teachingAssignments(Request $request): JsonResponse
    {
        return response()->json(['data' => $this->service->listTeachingAssignments($request->user(), $request->query('search'))]);
    }

    public function homerooms(Request $request): JsonResponse
    {
        return response()->json(['data' => $this->service->listHomerooms($request->user(), $request->query('search'))]);
    }

    public function assignHomeroom(Request $request, string $id): JsonResponse
    {
        $validated = $request->validate([
            'homeroom_teacher_id' => ['nullable', 'uuid'],
        ]);

        return response()->json([
            'message' => 'Penugasan wali kelas berhasil diperbarui.',
            'data' => $this->service->assignHomeroom($request->user(), $id, $validated['homeroom_teacher_id'] ?? null, $request),
        ]);
    }

    // -------------------------------------------------------------------------
    // KURIKULUM
    // -------------------------------------------------------------------------

    public function indexCurriculums(Request $request): JsonResponse
    {
        return response()->json(['data' => $this->service->listCurriculums($request->user(), $request->query('search'))]);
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

    public function updateCurriculum(Request $request, string $id): JsonResponse
    {
        $validated = $request->validate([
            'code' => ['sometimes', 'required', 'string', 'max:50'],
            'name' => ['sometimes', 'required', 'string', 'max:200'],
            'effective_year' => ['nullable', 'string', 'max:20'],
            'is_active' => ['nullable', 'boolean'],
            'description' => ['nullable', 'string', 'max:1000'],
        ]);

        return response()->json([
            'message' => 'Kurikulum berhasil diperbarui.',
            'data' => $this->service->updateCurriculum($request->user(), $id, $validated, $request),
        ]);
    }

    public function destroyCurriculum(Request $request, string $id): JsonResponse
    {
        $this->service->deleteCurriculum($request->user(), $id, $request);

        return response()->json(['message' => 'Kurikulum dihapus.']);
    }

    // -------------------------------------------------------------------------
    // CAPAIAN PEMBELAJARAN (CP & TP)
    // -------------------------------------------------------------------------

    public function indexLearningOutcomes(Request $request): JsonResponse
    {
        return response()->json(['data' => $this->service->listLearningOutcomes($request->user(), $request->query('search'))]);
    }

    public function storeLearningOutcome(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'curriculum_id' => ['nullable', 'uuid'],
            'subject_id' => ['nullable', 'uuid'],
            'code' => ['required', 'string', 'max:50'],
            'phase' => ['nullable', 'string', 'max:20'],
            'description' => ['required', 'string', 'max:2000'],
            'status' => ['nullable', 'in:aktif,nonaktif'],
        ]);

        return response()->json([
            'message' => 'Capaian pembelajaran berhasil disimpan.',
            'data' => $this->service->createLearningOutcome($request->user(), $validated, $request),
        ], 201);
    }

    public function updateLearningOutcome(Request $request, string $id): JsonResponse
    {
        $validated = $request->validate([
            'curriculum_id' => ['nullable', 'uuid'],
            'subject_id' => ['nullable', 'uuid'],
            'code' => ['sometimes', 'required', 'string', 'max:50'],
            'phase' => ['nullable', 'string', 'max:20'],
            'description' => ['sometimes', 'required', 'string', 'max:2000'],
            'status' => ['nullable', 'in:aktif,nonaktif'],
        ]);

        return response()->json([
            'message' => 'Capaian pembelajaran berhasil diperbarui.',
            'data' => $this->service->updateLearningOutcome($request->user(), $id, $validated, $request),
        ]);
    }

    public function destroyLearningOutcome(Request $request, string $id): JsonResponse
    {
        $this->service->deleteLearningOutcome($request->user(), $id, $request);

        return response()->json(['message' => 'Capaian pembelajaran dihapus.']);
    }

    // -------------------------------------------------------------------------
    // KALENDER AKADEMIK
    // -------------------------------------------------------------------------

    public function indexCalendarEvents(Request $request): JsonResponse
    {
        return response()->json([
            'data' => $this->service->listCalendarEvents($request->user(), $request->query('search'), $request->query('category')),
        ]);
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

    public function updateCalendarEvent(Request $request, string $id): JsonResponse
    {
        $validated = $request->validate([
            'title' => ['sometimes', 'required', 'string', 'max:255'],
            'category' => ['nullable', 'in:efektif,ujian,libur,rapor,kegiatan'],
            'start_date' => ['sometimes', 'required', 'date'],
            'end_date' => ['nullable', 'date'],
            'semester_label' => ['nullable', 'string', 'max:30'],
            'description' => ['nullable', 'string', 'max:1000'],
        ]);

        return response()->json([
            'message' => 'Kalender akademik berhasil diperbarui.',
            'data' => $this->service->updateCalendarEvent($request->user(), $id, $validated, $request),
        ]);
    }

    public function destroyCalendarEvent(Request $request, string $id): JsonResponse
    {
        $this->service->deleteCalendarEvent($request->user(), $id, $request);

        return response()->json(['message' => 'Kalender akademik dihapus.']);
    }

    // -------------------------------------------------------------------------
    // MODUL AJAR & RPP
    // -------------------------------------------------------------------------

    public function indexLessonModules(Request $request): JsonResponse
    {
        return response()->json(['data' => $this->service->listLessonModules($request->user(), $request->query('search'))]);
    }

    public function storeLessonModule(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'subject_id' => ['nullable', 'uuid'],
            'teacher_id' => ['nullable', 'uuid'],
            'title' => ['required', 'string', 'max:255'],
            'grade_level' => ['nullable', 'string', 'max:30'],
            'semester_label' => ['nullable', 'string', 'max:30'],
            'status' => ['nullable', 'in:draft,disetujui'],
            'notes' => ['nullable', 'string', 'max:1000'],
        ]);

        return response()->json([
            'message' => 'Modul ajar berhasil disimpan.',
            'data' => $this->service->createLessonModule($request->user(), $validated, $request),
        ], 201);
    }

    public function updateLessonModule(Request $request, string $id): JsonResponse
    {
        $validated = $request->validate([
            'subject_id' => ['nullable', 'uuid'],
            'teacher_id' => ['nullable', 'uuid'],
            'title' => ['sometimes', 'required', 'string', 'max:255'],
            'grade_level' => ['nullable', 'string', 'max:30'],
            'semester_label' => ['nullable', 'string', 'max:30'],
            'status' => ['nullable', 'in:draft,disetujui'],
            'notes' => ['nullable', 'string', 'max:1000'],
        ]);

        return response()->json([
            'message' => 'Modul ajar berhasil diperbarui.',
            'data' => $this->service->updateLessonModule($request->user(), $id, $validated, $request),
        ]);
    }

    public function destroyLessonModule(Request $request, string $id): JsonResponse
    {
        $this->service->deleteLessonModule($request->user(), $id, $request);

        return response()->json(['message' => 'Modul ajar dihapus.']);
    }

    // -------------------------------------------------------------------------
    // UTS / UAS & ASESMEN SUMATIF
    // -------------------------------------------------------------------------

    public function indexAssessments(Request $request): JsonResponse
    {
        return response()->json([
            'data' => $this->service->listAssessments($request->user(), $request->query('search'), $request->query('assessment_type')),
        ]);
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
            'status' => ['nullable', 'in:terjadwal,selesai'],
        ]);

        return response()->json([
            'message' => 'Jadwal asesmen berhasil disimpan.',
            'data' => $this->service->createAssessment($request->user(), $validated, $request),
        ], 201);
    }

    public function updateAssessment(Request $request, string $id): JsonResponse
    {
        $validated = $request->validate([
            'subject_id' => ['nullable', 'uuid'],
            'class_id' => ['nullable', 'uuid'],
            'title' => ['sometimes', 'required', 'string', 'max:255'],
            'assessment_type' => ['sometimes', 'required', 'in:uts,uas,sumatif,formatif'],
            'assessment_date' => ['sometimes', 'required', 'date'],
            'weight_percent' => ['nullable', 'integer', 'min:0', 'max:100'],
            'status' => ['nullable', 'in:terjadwal,selesai'],
        ]);

        return response()->json([
            'message' => 'Jadwal asesmen berhasil diperbarui.',
            'data' => $this->service->updateAssessment($request->user(), $id, $validated, $request),
        ]);
    }

    public function destroyAssessment(Request $request, string $id): JsonResponse
    {
        $this->service->deleteAssessment($request->user(), $id, $request);

        return response()->json(['message' => 'Jadwal asesmen dihapus.']);
    }
}
