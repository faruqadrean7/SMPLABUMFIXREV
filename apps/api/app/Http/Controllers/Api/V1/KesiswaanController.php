<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Models\Alumni;
use App\Services\Academic\ReportPdfRenderer;
use App\Services\StudentAffairs\KesiswaanService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class KesiswaanController extends Controller
{
    public function __construct(
        private readonly KesiswaanService $service,
        private readonly ReportPdfRenderer $pdfRenderer,
    ) {}

    public function summary(Request $request): JsonResponse
    {
        return response()->json([
            'data' => $this->service->getSummary($request->user()),
        ]);
    }

    public function academicYearsLookup(Request $request): JsonResponse
    {
        return response()->json([
            'data' => $this->service->listAcademicYearsLookup($request->user()),
        ]);
    }

    public function studentsLookup(Request $request): JsonResponse
    {
        return response()->json([
            'data' => $this->service->listStudentsLookup($request->user(), $request->query('search')),
        ]);
    }

    public function updateStudentProfile(Request $request, string $id): JsonResponse
    {
        $validated = $request->validate([
            'address' => ['nullable', 'string', 'max:500'],
            'rt_rw' => ['nullable', 'string', 'max:30'],
            'dusun' => ['nullable', 'string', 'max:100'],
            'village' => ['nullable', 'string', 'max:100'],
            'district' => ['nullable', 'string', 'max:100'],
            'city' => ['nullable', 'string', 'max:100'],
            'province' => ['nullable', 'string', 'max:100'],
            'postal_code' => ['nullable', 'string', 'max:20'],
            'phone' => ['nullable', 'string', 'max:30'],
            'whatsapp_number' => ['nullable', 'string', 'max:30'],
            'living_with' => ['nullable', 'string', 'max:80'],
            'distance_km' => ['nullable', 'numeric', 'min:0', 'max:500'],
            'travel_time_minutes' => ['nullable', 'integer', 'min:0', 'max:600'],
            'transportation_mode' => ['nullable', 'string', 'max:80'],
            'child_order' => ['nullable', 'integer', 'min:1', 'max:30'],
            'siblings_count' => ['nullable', 'integer', 'min:0', 'max:30'],
            'orphan_status' => ['nullable', 'string', 'max:50'],
            'origin_school_name' => ['nullable', 'string', 'max:200'],
            'origin_school_npsn' => ['nullable', 'string', 'max:30'],
            'origin_school_address' => ['nullable', 'string', 'max:500'],
            'sd_study_duration_years' => ['nullable', 'integer', 'min:1', 'max:12'],
            'ijazah_number' => ['nullable', 'string', 'max:100'],
            'skhun_number' => ['nullable', 'string', 'max:100'],
        ]);

        return response()->json([
            'message' => 'Data profil kesiswaan berhasil diperbarui.',
            'data' => $this->service->updateStudentProfile($request->user(), $id, $validated, $request),
        ]);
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
            'graduated_at' => ['nullable', 'date'],
            'next_institution' => ['nullable', 'string', 'max:200'],
            'study_program' => ['nullable', 'string', 'max:150'],
            'ijazah_number' => ['nullable', 'string', 'max:100'],
            'current_status' => ['nullable', 'string', 'in:'.implode(',', Alumni::SMP_CURRENT_STATUSES)],
        ]);

        return response()->json([
            'message' => 'Kelulusan siswa berhasil ditetapkan dan tercatat di data alumni.',
            'data' => $this->service->graduateStudent($request->user(), $validated, $request),
        ], 201);
    }

    public function alumni(Request $request): JsonResponse
    {
        return response()->json([
            'data' => $this->service->listAlumni($request->user(), $request->only(['search', 'graduation_year'])),
        ]);
    }

    public function updateAlumni(Request $request, string $id): JsonResponse
    {
        $validated = $request->validate([
            'graduation_year' => ['nullable', 'integer', 'min:2000', 'max:2100'],
            'current_status' => ['nullable', 'string', 'in:'.implode(',', Alumni::SMP_CURRENT_STATUSES)],
            'next_institution' => ['nullable', 'string', 'max:200'],
            'study_program' => ['nullable', 'string', 'max:150'],
            'occupation' => ['nullable', 'string', 'max:150'],
            'company_name' => ['nullable', 'string', 'max:150'],
            'phone' => ['nullable', 'string', 'max:50'],
            'email' => ['nullable', 'email', 'max:100'],
            'address' => ['nullable', 'string', 'max:500'],
            'is_public' => ['nullable', 'boolean'],
        ]);

        return response()->json([
            'message' => 'Data alumni berhasil diperbarui.',
            'data' => $this->service->updateAlumni($request->user(), $id, $validated, $request),
        ]);
    }

    public function destroyAlumni(Request $request, string $id): JsonResponse
    {
        $this->service->deleteAlumni($request->user(), $id, $request);

        return response()->json(['message' => 'Data alumni dihapus.']);
    }

    public function indexMutations(Request $request): JsonResponse
    {
        return response()->json($this->service->listMutations($request->user(), $request->only(['search', 'mutation_type'])));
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
            'status' => ['nullable', 'in:diproses,selesai'],
        ]);

        return response()->json([
            'message' => 'Mutasi siswa berhasil dicatat.',
            'data' => $this->service->createMutation($request->user(), $validated, $request),
        ], 201);
    }

    public function updateMutation(Request $request, string $id): JsonResponse
    {
        $validated = $request->validate([
            'mutation_type' => ['sometimes', 'required', 'in:masuk,keluar'],
            'mutation_date' => ['sometimes', 'required', 'date'],
            'origin_or_target_school' => ['sometimes', 'required', 'string', 'max:200'],
            'sk_number' => ['nullable', 'string', 'max:100'],
            'reason' => ['nullable', 'string', 'max:1000'],
            'status' => ['nullable', 'in:diproses,selesai'],
        ]);

        return response()->json([
            'message' => 'Data mutasi siswa berhasil diperbarui.',
            'data' => $this->service->updateMutation($request->user(), $id, $validated, $request),
        ]);
    }

    public function destroyMutation(Request $request, string $id): JsonResponse
    {
        $this->service->deleteMutation($request->user(), $id, $request);

        return response()->json(['message' => 'Data mutasi siswa dihapus.']);
    }

    public function indexScholarships(Request $request): JsonResponse
    {
        return response()->json($this->service->listScholarships($request->user(), $request->only(['search', 'status'])));
    }

    public function storeScholarship(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'student_id' => ['required', 'uuid'],
            'program_name' => ['required', 'string', 'max:150'],
            'provider' => ['nullable', 'string', 'max:150'],
            'academic_year_label' => ['nullable', 'string', 'max:30'],
            'amount' => ['nullable', 'numeric', 'min:0'],
            'status' => ['nullable', 'in:aktif,selesai'],
            'notes' => ['nullable', 'string', 'max:1000'],
        ]);

        return response()->json([
            'message' => 'Data beasiswa berhasil disimpan.',
            'data' => $this->service->createScholarship($request->user(), $validated, $request),
        ], 201);
    }

    public function updateScholarship(Request $request, string $id): JsonResponse
    {
        $validated = $request->validate([
            'program_name' => ['sometimes', 'required', 'string', 'max:150'],
            'provider' => ['nullable', 'string', 'max:150'],
            'academic_year_label' => ['nullable', 'string', 'max:30'],
            'amount' => ['nullable', 'numeric', 'min:0'],
            'status' => ['nullable', 'in:aktif,selesai'],
            'notes' => ['nullable', 'string', 'max:1000'],
        ]);

        return response()->json([
            'message' => 'Data beasiswa berhasil diperbarui.',
            'data' => $this->service->updateScholarship($request->user(), $id, $validated, $request),
        ]);
    }

    public function destroyScholarship(Request $request, string $id): JsonResponse
    {
        $this->service->deleteScholarship($request->user(), $id, $request);

        return response()->json(['message' => 'Data beasiswa dihapus.']);
    }

    public function indexOrganizations(Request $request): JsonResponse
    {
        return response()->json($this->service->listOrganizations($request->user(), $request->only(['search'])));
    }

    public function storeOrganization(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'student_id' => ['required', 'uuid'],
            'organization_name' => ['nullable', 'string', 'max:100'],
            'position' => ['required', 'string', 'max:100'],
            'period_label' => ['nullable', 'string', 'max:30'],
            'status' => ['nullable', 'in:aktif,purna'],
        ]);

        return response()->json([
            'message' => 'Data organisasi siswa berhasil disimpan.',
            'data' => $this->service->createOrganization($request->user(), $validated, $request),
        ], 201);
    }

    public function updateOrganization(Request $request, string $id): JsonResponse
    {
        $validated = $request->validate([
            'organization_name' => ['nullable', 'string', 'max:100'],
            'position' => ['sometimes', 'required', 'string', 'max:100'],
            'period_label' => ['nullable', 'string', 'max:30'],
            'status' => ['nullable', 'in:aktif,purna'],
        ]);

        return response()->json([
            'message' => 'Data organisasi siswa berhasil diperbarui.',
            'data' => $this->service->updateOrganization($request->user(), $id, $validated, $request),
        ]);
    }

    public function destroyOrganization(Request $request, string $id): JsonResponse
    {
        $this->service->deleteOrganization($request->user(), $id, $request);

        return response()->json(['message' => 'Data organisasi siswa dihapus.']);
    }

    public function indexFamilies(Request $request): JsonResponse
    {
        return response()->json([
            'data' => $this->service->listStudentFamilies($request->user(), $request->query('search')),
        ]);
    }

    public function storeFamily(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'student_id' => ['required', 'uuid'],
            'guardian_name' => ['required', 'string', 'max:200'],
            'relationship' => ['required', 'in:ayah,ibu,wali'],
            'phone' => ['nullable', 'string', 'max:30'],
            'whatsapp_number' => ['nullable', 'string', 'max:30'],
            'occupation' => ['nullable', 'string', 'max:100'],
            'income_range' => ['nullable', 'string', 'max:100'],
            'education' => ['nullable', 'string', 'max:80'],
            'is_primary' => ['nullable', 'boolean'],
            'child_order' => ['nullable', 'integer', 'min:1', 'max:20'],
            'siblings_count' => ['nullable', 'integer', 'min:0', 'max:20'],
            'orphan_status' => ['nullable', 'string', 'max:50'],
            'living_with' => ['nullable', 'string', 'max:80'],
        ]);

        return response()->json([
            'message' => 'Data keluarga & wali siswa berhasil disimpan.',
            'data' => $this->service->createStudentFamily($request->user(), $validated, $request),
        ], 201);
    }

    public function updateFamily(Request $request, string $studentId, string $guardianId): JsonResponse
    {
        $validated = $request->validate([
            'guardian_name' => ['sometimes', 'required', 'string', 'max:200'],
            'relationship' => ['sometimes', 'required', 'in:ayah,ibu,wali'],
            'phone' => ['nullable', 'string', 'max:30'],
            'whatsapp_number' => ['nullable', 'string', 'max:30'],
            'occupation' => ['nullable', 'string', 'max:100'],
            'income_range' => ['nullable', 'string', 'max:100'],
            'education' => ['nullable', 'string', 'max:80'],
            'is_primary' => ['nullable', 'boolean'],
            'child_order' => ['nullable', 'integer', 'min:1', 'max:20'],
            'siblings_count' => ['nullable', 'integer', 'min:0', 'max:20'],
            'orphan_status' => ['nullable', 'string', 'max:50'],
            'living_with' => ['nullable', 'string', 'max:80'],
        ]);

        return response()->json([
            'message' => 'Data keluarga & wali siswa berhasil diperbarui.',
            'data' => $this->service->updateStudentFamily($request->user(), $studentId, $guardianId, $validated, $request),
        ]);
    }

    public function destroyFamilyGuardian(Request $request, string $studentId, string $guardianId): JsonResponse
    {
        $this->service->deleteStudentGuardian($request->user(), $studentId, $guardianId, $request);

        return response()->json(['message' => 'Relasi orang tua / wali siswa dihapus.']);
    }

    public function downloadStudentCardPdf(Request $request, string $id): Response
    {
        [$student, $schoolName] = $this->service->findStudentForCardPdf($request->user(), $id, $request);
        $pdfBytes = $this->pdfRenderer->renderStudentCard($student, $schoolName);
        $safeNis = preg_replace('/[^a-zA-Z0-9_-]+/', '-', (string) ($student->nis ?: 'siswa'));

        return response($pdfBytes, 200, [
            'Content-Type' => 'application/pdf',
            'Content-Disposition' => 'inline; filename="kartu-pelajar-'.$safeNis.'.pdf"',
        ]);
    }
}
