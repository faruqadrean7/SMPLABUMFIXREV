<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Services\Hrm\HrmService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class HrmController extends Controller
{
    public function __construct(private readonly HrmService $service) {}

    public function employeesLookup(Request $request): JsonResponse
    {
        return response()->json([
            'data' => $this->service->listEmployeesLookup($request->user(), $request->query('search')),
        ]);
    }

    public function educations(Request $request): JsonResponse
    {
        return response()->json([
            'data' => $this->service->listEducations($request->user(), $request->query('search')),
        ]);
    }

    public function careers(Request $request): JsonResponse
    {
        return response()->json([
            'data' => $this->service->listCareers($request->user(), $request->query('search')),
        ]);
    }

    public function certifications(Request $request): JsonResponse
    {
        return response()->json([
            'data' => $this->service->listCertifications($request->user(), $request->query('search')),
        ]);
    }

    public function indexContracts(Request $request): JsonResponse
    {
        return response()->json($this->service->listContracts($request->user(), $request->only(['record_type'])));
    }

    public function storeContract(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'employee_profile_id' => ['required', 'uuid'],
            'record_type' => ['required', 'in:kontrak,sk_pengangkatan'],
            'number' => ['required', 'string', 'max:100'],
            'title' => ['required', 'string', 'max:200'],
            'start_date' => ['required', 'date'],
            'end_date' => ['nullable', 'date'],
            'issuer' => ['nullable', 'string', 'max:150'],
            'status' => ['nullable', 'in:aktif,diperpanjang,berakhir,nonaktif'],
            'notes' => ['nullable', 'string', 'max:1000'],
        ]);

        return response()->json([
            'message' => 'Data kontrak / SK berhasil disimpan.',
            'data' => $this->service->createContract($request->user(), $validated, $request),
        ], 201);
    }

    public function destroyContract(Request $request, string $id): JsonResponse
    {
        $this->service->deleteContract($request->user(), $id, $request);

        return response()->json(['message' => 'Data kontrak / SK dihapus.']);
    }

    public function indexAssignments(Request $request): JsonResponse
    {
        return response()->json($this->service->listAssignments($request->user()));
    }

    public function storeAssignment(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'employee_profile_id' => ['required', 'uuid'],
            'academic_year_label' => ['nullable', 'string', 'max:30'],
            'role_or_subject' => ['required', 'string', 'max:200'],
            'weekly_hours' => ['nullable', 'integer', 'min:0', 'max:80'],
            'equivalence_hours' => ['nullable', 'integer', 'min:0', 'max:80'],
            'status' => ['nullable', 'in:aktif,selesai'],
            'notes' => ['nullable', 'string', 'max:1000'],
        ]);

        return response()->json([
            'message' => 'Penugasan & beban kerja guru berhasil disimpan.',
            'data' => $this->service->createAssignment($request->user(), $validated, $request),
        ], 201);
    }

    public function destroyAssignment(Request $request, string $id): JsonResponse
    {
        $this->service->deleteAssignment($request->user(), $id, $request);

        return response()->json(['message' => 'Penugasan dihapus.']);
    }

    public function indexPerformanceReviews(Request $request): JsonResponse
    {
        return response()->json($this->service->listPerformanceReviews($request->user()));
    }

    public function storePerformanceReview(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'employee_profile_id' => ['required', 'uuid'],
            'period_label' => ['required', 'string', 'max:60'],
            'score' => ['required', 'numeric', 'min:0', 'max:100'],
            'predicate' => ['nullable', 'string', 'max:50'],
            'reviewer_name' => ['nullable', 'string', 'max:150'],
            'reviewed_at' => ['nullable', 'date'],
            'notes' => ['nullable', 'string', 'max:1000'],
        ]);

        return response()->json([
            'message' => 'Penilaian kinerja pegawai berhasil disimpan.',
            'data' => $this->service->createPerformanceReview($request->user(), $validated, $request),
        ], 201);
    }

    public function indexPayrolls(Request $request): JsonResponse
    {
        return response()->json($this->service->listPayrolls($request->user()));
    }

    public function storePayroll(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'employee_profile_id' => ['required', 'uuid'],
            'period_month' => ['required', 'string', 'max:20'],
            'base_salary' => ['required', 'numeric', 'min:0'],
            'allowances' => ['nullable', 'numeric', 'min:0'],
            'deductions' => ['nullable', 'numeric', 'min:0'],
            'status' => ['nullable', 'in:draft,disetujui,dibayar'],
            'notes' => ['nullable', 'string', 'max:1000'],
        ]);

        return response()->json([
            'message' => 'Data penggajian & tunjangan berhasil disimpan.',
            'data' => $this->service->createPayroll($request->user(), $validated, $request),
        ], 201);
    }

    public function indexOffboardings(Request $request): JsonResponse
    {
        return response()->json($this->service->listOffboardings($request->user()));
    }

    public function storeOffboarding(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'employee_profile_id' => ['required', 'uuid'],
            'offboarding_type' => ['required', 'in:pensiun,mutasi,berhenti'],
            'effective_date' => ['required', 'date'],
            'sk_number' => ['nullable', 'string', 'max:100'],
            'reason' => ['nullable', 'string', 'max:1000'],
            'status' => ['nullable', 'in:diproses,selesai'],
        ]);

        return response()->json([
            'message' => 'Data pensiun / pemberhentian berhasil disimpan.',
            'data' => $this->service->createOffboarding($request->user(), $validated, $request),
        ], 201);
    }

    public function indexFamilies(Request $request): JsonResponse
    {
        return response()->json([
            'data' => $this->service->listFamilies($request->user(), $request->query('search')),
        ]);
    }

    public function storeFamily(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'employee_profile_id' => ['required', 'uuid'],
            'full_name' => ['required', 'string', 'max:200'],
            'relationship' => ['required', 'in:pasangan,anak,orang_tua,wali'],
            'child_order' => ['nullable', 'integer', 'min:1', 'max:30'],
            'gender' => ['nullable', 'in:L,P'],
            'birth_place' => ['nullable', 'string', 'max:100'],
            'birth_date' => ['nullable', 'date'],
            'education_level' => ['nullable', 'string', 'max:80'],
            'occupation' => ['nullable', 'string', 'max:100'],
            'marital_status' => ['nullable', 'string', 'max:50'],
        ]);

        return response()->json([
            'message' => 'Data anggota keluarga pegawai berhasil disimpan.',
            'data' => $this->service->createFamilyMember($request->user(), $validated, $request),
        ], 201);
    }

    public function destroyFamily(Request $request, string $id): JsonResponse
    {
        $this->service->deleteFamilyMember($request->user(), $id, $request);

        return response()->json(['message' => 'Data anggota keluarga pegawai dihapus.']);
    }
}
