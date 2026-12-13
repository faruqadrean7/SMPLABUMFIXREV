<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Services\Academic\ReportPdfRenderer;
use App\Services\Hrm\HrmService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class HrmController extends Controller
{
    public function __construct(
        private readonly HrmService $service,
        private readonly ReportPdfRenderer $pdfRenderer,
    ) {}

    public function summary(Request $request): JsonResponse
    {
        return response()->json([
            'data' => $this->service->getSummary($request->user()),
        ]);
    }

    public function workloadRecap(Request $request): JsonResponse
    {
        return response()->json([
            'data' => $this->service->getWorkloadRecap($request->user(), $request->query('academic_year_label')),
        ]);
    }

    public function employeesLookup(Request $request): JsonResponse
    {
        return response()->json([
            'data' => $this->service->listEmployeesLookup($request->user(), $request->query('search')),
        ]);
    }

    public function updateEmployeeStatus(Request $request, string $id): JsonResponse
    {
        $validated = $request->validate([
            'job_title' => ['nullable', 'string', 'max:150'],
            'employee_category' => ['nullable', 'in:guru_kepsek,ktu,tendik,guru'],
            'status_upt' => ['nullable', 'string', 'max:50'],
            'status_dapodik' => ['nullable', 'string', 'max:80'],
            'rank_grade' => ['nullable', 'string', 'max:100'],
            'tmt_entry' => ['nullable', 'date'],
            'is_certified' => ['nullable', 'boolean'],
            'is_active' => ['nullable', 'boolean'],
        ]);

        return response()->json([
            'message' => 'Status & jabatan kepegawaian berhasil diperbarui.',
            'data' => $this->service->updateEmployeeStatus($request->user(), $id, $validated, $request),
        ]);
    }

    // -------------------------------------------------------------------------
    // RIWAYAT PENDIDIKAN
    // -------------------------------------------------------------------------

    public function educations(Request $request): JsonResponse
    {
        return response()->json([
            'data' => $this->service->listEducations($request->user(), $request->query('search')),
        ]);
    }

    public function storeEducation(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'employee_profile_id' => ['required', 'uuid'],
            'level' => ['required', 'string', 'max:40'],
            'institution_name' => ['required', 'string', 'max:200'],
            'entry_year' => ['nullable', 'integer', 'min:1950', 'max:2100'],
            'graduation_year' => ['nullable', 'integer', 'min:1950', 'max:2100'],
            'front_title' => ['nullable', 'string', 'max:50'],
            'back_title' => ['nullable', 'string', 'max:50'],
            'document_url' => ['nullable', 'string', 'max:500'],
            'sort_order' => ['nullable', 'integer', 'min:0', 'max:100'],
        ]);

        return response()->json([
            'message' => 'Riwayat pendidikan berhasil disimpan.',
            'data' => $this->service->createEducation($request->user(), $validated, $request),
        ], 201);
    }

    public function updateEducation(Request $request, string $id): JsonResponse
    {
        $validated = $request->validate([
            'level' => ['sometimes', 'required', 'string', 'max:40'],
            'institution_name' => ['sometimes', 'required', 'string', 'max:200'],
            'entry_year' => ['nullable', 'integer', 'min:1950', 'max:2100'],
            'graduation_year' => ['nullable', 'integer', 'min:1950', 'max:2100'],
            'front_title' => ['nullable', 'string', 'max:50'],
            'back_title' => ['nullable', 'string', 'max:50'],
            'document_url' => ['nullable', 'string', 'max:500'],
            'sort_order' => ['nullable', 'integer', 'min:0', 'max:100'],
        ]);

        return response()->json([
            'message' => 'Riwayat pendidikan berhasil diperbarui.',
            'data' => $this->service->updateEducation($request->user(), $id, $validated, $request),
        ]);
    }

    public function destroyEducation(Request $request, string $id): JsonResponse
    {
        $this->service->deleteEducation($request->user(), $id, $request);

        return response()->json(['message' => 'Riwayat pendidikan dihapus.']);
    }

    // -------------------------------------------------------------------------
    // RIWAYAT PEKERJAAN & KEPANGKATAN
    // -------------------------------------------------------------------------

    public function careers(Request $request): JsonResponse
    {
        return response()->json([
            'data' => $this->service->listCareers($request->user(), $request->query('search')),
        ]);
    }

    public function storeCareer(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'employee_profile_id' => ['required', 'uuid'],
            'tier_order' => ['nullable', 'integer', 'min:1', 'max:100'],
            'tier_name' => ['required', 'string', 'max:150'],
            'sk_number' => ['nullable', 'string', 'max:100'],
            'sk_date' => ['nullable', 'date'],
            'issuing_institution' => ['nullable', 'string', 'max:150'],
            'approving_official' => ['nullable', 'string', 'max:150'],
            'is_active_tier' => ['nullable', 'boolean'],
            'document_url' => ['nullable', 'string', 'max:500'],
        ]);

        return response()->json([
            'message' => 'Riwayat kepangkatan / karier berhasil disimpan.',
            'data' => $this->service->createCareer($request->user(), $validated, $request),
        ], 201);
    }

    public function updateCareer(Request $request, string $id): JsonResponse
    {
        $validated = $request->validate([
            'tier_order' => ['nullable', 'integer', 'min:1', 'max:100'],
            'tier_name' => ['sometimes', 'required', 'string', 'max:150'],
            'sk_number' => ['nullable', 'string', 'max:100'],
            'sk_date' => ['nullable', 'date'],
            'issuing_institution' => ['nullable', 'string', 'max:150'],
            'approving_official' => ['nullable', 'string', 'max:150'],
            'is_active_tier' => ['nullable', 'boolean'],
            'document_url' => ['nullable', 'string', 'max:500'],
        ]);

        return response()->json([
            'message' => 'Riwayat kepangkatan / karier berhasil diperbarui.',
            'data' => $this->service->updateCareer($request->user(), $id, $validated, $request),
        ]);
    }

    public function destroyCareer(Request $request, string $id): JsonResponse
    {
        $this->service->deleteCareer($request->user(), $id, $request);

        return response()->json(['message' => 'Riwayat kepangkatan / karier dihapus.']);
    }

    // -------------------------------------------------------------------------
    // SERTIFIKASI & PELATIHAN
    // -------------------------------------------------------------------------

    public function certifications(Request $request): JsonResponse
    {
        return response()->json([
            'data' => $this->service->listCertifications($request->user(), $request->query('search')),
        ]);
    }

    public function storeCertification(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'employee_profile_id' => ['required', 'uuid'],
            'certification_type' => ['required', 'string', 'max:150'],
            'study_field' => ['nullable', 'string', 'max:150'],
            'certificate_number' => ['nullable', 'string', 'max:100'],
            'nrg' => ['nullable', 'string', 'max:60'],
            'participant_number' => ['nullable', 'string', 'max:80'],
            'issuing_institution' => ['nullable', 'string', 'max:150'],
            'valid_from' => ['nullable', 'date'],
            'valid_until' => ['nullable', 'date'],
            'qualification' => ['nullable', 'string', 'max:150'],
            'document_url' => ['nullable', 'string', 'max:500'],
        ]);

        return response()->json([
            'message' => 'Sertifikasi & pelatihan berhasil disimpan.',
            'data' => $this->service->createCertification($request->user(), $validated, $request),
        ], 201);
    }

    public function updateCertification(Request $request, string $id): JsonResponse
    {
        $validated = $request->validate([
            'certification_type' => ['sometimes', 'required', 'string', 'max:150'],
            'study_field' => ['nullable', 'string', 'max:150'],
            'certificate_number' => ['nullable', 'string', 'max:100'],
            'nrg' => ['nullable', 'string', 'max:60'],
            'participant_number' => ['nullable', 'string', 'max:80'],
            'issuing_institution' => ['nullable', 'string', 'max:150'],
            'valid_from' => ['nullable', 'date'],
            'valid_until' => ['nullable', 'date'],
            'qualification' => ['nullable', 'string', 'max:150'],
            'document_url' => ['nullable', 'string', 'max:500'],
        ]);

        return response()->json([
            'message' => 'Sertifikasi & pelatihan berhasil diperbarui.',
            'data' => $this->service->updateCertification($request->user(), $id, $validated, $request),
        ]);
    }

    public function destroyCertification(Request $request, string $id): JsonResponse
    {
        $this->service->deleteCertification($request->user(), $id, $request);

        return response()->json(['message' => 'Sertifikasi & pelatihan dihapus.']);
    }

    // -------------------------------------------------------------------------
    // KONTRAK & SK PENGANGKATAN
    // -------------------------------------------------------------------------

    public function indexContracts(Request $request): JsonResponse
    {
        return response()->json($this->service->listContracts($request->user(), $request->only(['record_type', 'status', 'search'])));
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

    public function updateContract(Request $request, string $id): JsonResponse
    {
        $validated = $request->validate([
            'record_type' => ['sometimes', 'required', 'in:kontrak,sk_pengangkatan'],
            'number' => ['sometimes', 'required', 'string', 'max:100'],
            'title' => ['sometimes', 'required', 'string', 'max:200'],
            'start_date' => ['sometimes', 'required', 'date'],
            'end_date' => ['nullable', 'date'],
            'issuer' => ['nullable', 'string', 'max:150'],
            'status' => ['nullable', 'in:aktif,diperpanjang,berakhir,nonaktif'],
            'notes' => ['nullable', 'string', 'max:1000'],
        ]);

        return response()->json([
            'message' => 'Data kontrak / SK berhasil diperbarui.',
            'data' => $this->service->updateContract($request->user(), $id, $validated, $request),
        ]);
    }

    public function destroyContract(Request $request, string $id): JsonResponse
    {
        $this->service->deleteContract($request->user(), $id, $request);

        return response()->json(['message' => 'Data kontrak / SK dihapus.']);
    }

    // -------------------------------------------------------------------------
    // PENUGASAN & BEBAN KERJA GURU
    // -------------------------------------------------------------------------

    public function indexAssignments(Request $request): JsonResponse
    {
        return response()->json($this->service->listAssignments($request->user(), $request->only(['search', 'academic_year_label'])));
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

    public function updateAssignment(Request $request, string $id): JsonResponse
    {
        $validated = $request->validate([
            'academic_year_label' => ['nullable', 'string', 'max:30'],
            'role_or_subject' => ['sometimes', 'required', 'string', 'max:200'],
            'weekly_hours' => ['nullable', 'integer', 'min:0', 'max:80'],
            'equivalence_hours' => ['nullable', 'integer', 'min:0', 'max:80'],
            'status' => ['nullable', 'in:aktif,selesai'],
            'notes' => ['nullable', 'string', 'max:1000'],
        ]);

        return response()->json([
            'message' => 'Penugasan & beban kerja guru berhasil diperbarui.',
            'data' => $this->service->updateAssignment($request->user(), $id, $validated, $request),
        ]);
    }

    public function destroyAssignment(Request $request, string $id): JsonResponse
    {
        $this->service->deleteAssignment($request->user(), $id, $request);

        return response()->json(['message' => 'Penugasan dihapus.']);
    }

    // -------------------------------------------------------------------------
    // PENILAIAN KINERJA (PKG / SKP)
    // -------------------------------------------------------------------------

    public function indexPerformanceReviews(Request $request): JsonResponse
    {
        return response()->json($this->service->listPerformanceReviews($request->user(), $request->only(['search'])));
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

    public function updatePerformanceReview(Request $request, string $id): JsonResponse
    {
        $validated = $request->validate([
            'period_label' => ['sometimes', 'required', 'string', 'max:60'],
            'score' => ['sometimes', 'required', 'numeric', 'min:0', 'max:100'],
            'predicate' => ['nullable', 'string', 'max:50'],
            'reviewer_name' => ['nullable', 'string', 'max:150'],
            'reviewed_at' => ['nullable', 'date'],
            'notes' => ['nullable', 'string', 'max:1000'],
        ]);

        return response()->json([
            'message' => 'Penilaian kinerja pegawai berhasil diperbarui.',
            'data' => $this->service->updatePerformanceReview($request->user(), $id, $validated, $request),
        ]);
    }

    public function destroyPerformanceReview(Request $request, string $id): JsonResponse
    {
        $this->service->deletePerformanceReview($request->user(), $id, $request);

        return response()->json(['message' => 'Penilaian kinerja dihapus.']);
    }

    // -------------------------------------------------------------------------
    // PENGGAJIAN & TUNJANGAN + SLIP GAJI PDF
    // -------------------------------------------------------------------------

    public function indexPayrolls(Request $request): JsonResponse
    {
        return response()->json($this->service->listPayrolls($request->user(), $request->only(['search', 'period_month', 'status'])));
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

    public function updatePayroll(Request $request, string $id): JsonResponse
    {
        $validated = $request->validate([
            'period_month' => ['sometimes', 'required', 'string', 'max:20'],
            'base_salary' => ['sometimes', 'required', 'numeric', 'min:0'],
            'allowances' => ['nullable', 'numeric', 'min:0'],
            'deductions' => ['nullable', 'numeric', 'min:0'],
            'status' => ['nullable', 'in:draft,disetujui,dibayar'],
            'notes' => ['nullable', 'string', 'max:1000'],
        ]);

        return response()->json([
            'message' => 'Data penggajian berhasil diperbarui.',
            'data' => $this->service->updatePayroll($request->user(), $id, $validated, $request),
        ]);
    }

    public function destroyPayroll(Request $request, string $id): JsonResponse
    {
        $this->service->deletePayroll($request->user(), $id, $request);

        return response()->json(['message' => 'Data penggajian dihapus.']);
    }

    public function downloadPayrollPdf(Request $request, string $id): Response
    {
        [$payroll, $profile, $schoolName] = $this->service->findPayrollForPdf($request->user(), $id, $request);
        $issuerName = $request->user()?->username ?? 'Bagian Kepegawaian / Bendahara';
        $pdfBytes = $this->pdfRenderer->renderHrmPayrollSlip($payroll, $profile, $schoolName, $issuerName);
        $safeName = preg_replace('/[^a-zA-Z0-9._-]+/', '-', $payroll->period_month.'-'.($profile?->full_name ?? 'pegawai'));

        return response($pdfBytes, 200, [
            'Content-Type' => 'application/pdf',
            'Content-Disposition' => 'inline; filename="slip-gaji-'.$safeName.'.pdf"',
        ]);
    }

    // -------------------------------------------------------------------------
    // PENSIUN, MUTASI & PEMBERHENTIAN
    // -------------------------------------------------------------------------

    public function indexOffboardings(Request $request): JsonResponse
    {
        return response()->json($this->service->listOffboardings($request->user(), $request->only(['search'])));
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

    public function updateOffboarding(Request $request, string $id): JsonResponse
    {
        $validated = $request->validate([
            'offboarding_type' => ['sometimes', 'required', 'in:pensiun,mutasi,berhenti'],
            'effective_date' => ['sometimes', 'required', 'date'],
            'sk_number' => ['nullable', 'string', 'max:100'],
            'reason' => ['nullable', 'string', 'max:1000'],
            'status' => ['nullable', 'in:diproses,selesai'],
        ]);

        return response()->json([
            'message' => 'Data pensiun / pemberhentian berhasil diperbarui.',
            'data' => $this->service->updateOffboarding($request->user(), $id, $validated, $request),
        ]);
    }

    public function destroyOffboarding(Request $request, string $id): JsonResponse
    {
        $this->service->deleteOffboarding($request->user(), $id, $request);

        return response()->json(['message' => 'Data pensiun / pemberhentian dihapus.']);
    }

    // -------------------------------------------------------------------------
    // KELUARGA PEGAWAI
    // -------------------------------------------------------------------------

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

    public function updateFamily(Request $request, string $id): JsonResponse
    {
        $validated = $request->validate([
            'full_name' => ['sometimes', 'required', 'string', 'max:200'],
            'relationship' => ['sometimes', 'required', 'in:pasangan,anak,orang_tua,wali'],
            'child_order' => ['nullable', 'integer', 'min:1', 'max:30'],
            'gender' => ['nullable', 'in:L,P'],
            'birth_place' => ['nullable', 'string', 'max:100'],
            'birth_date' => ['nullable', 'date'],
            'education_level' => ['nullable', 'string', 'max:80'],
            'occupation' => ['nullable', 'string', 'max:100'],
            'marital_status' => ['nullable', 'string', 'max:50'],
        ]);

        return response()->json([
            'message' => 'Data anggota keluarga pegawai berhasil diperbarui.',
            'data' => $this->service->updateFamilyMember($request->user(), $id, $validated, $request),
        ]);
    }

    public function destroyFamily(Request $request, string $id): JsonResponse
    {
        $this->service->deleteFamilyMember($request->user(), $id, $request);

        return response()->json(['message' => 'Data anggota keluarga pegawai dihapus.']);
    }
}
