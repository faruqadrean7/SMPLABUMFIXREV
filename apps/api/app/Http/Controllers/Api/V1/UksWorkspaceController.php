<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Services\Health\UksWorkspaceService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class UksWorkspaceController extends Controller
{
    public function __construct(private readonly UksWorkspaceService $service) {}

    public function studentsLookup(Request $request): JsonResponse
    {
        return response()->json(['data' => $this->service->listStudentsLookup($request->user())]);
    }

    public function indexHealthProfiles(Request $request): JsonResponse
    {
        return response()->json($this->service->listHealthProfiles($request->user(), $request));
    }

    public function storeHealthProfile(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'student_id' => ['required', 'uuid'],
            'blood_type' => ['nullable', 'string', 'max:10'],
            'height_cm' => ['nullable', 'numeric', 'min:50', 'max:250'],
            'weight_kg' => ['nullable', 'numeric', 'min:10', 'max:200'],
            'allergies' => ['nullable', 'string', 'max:3000'],
            'medical_history' => ['nullable', 'string', 'max:5000'],
            'emergency_contact' => ['nullable', 'string', 'max:150'],
        ]);

        return response()->json([
            'message' => 'Data kesehatan siswa berhasil disimpan secara terenkripsi.',
            'data' => $this->service->createHealthProfile($request->user(), $validated, $request),
        ], 201);
    }

    public function indexPeriodicChecks(Request $request): JsonResponse
    {
        return response()->json($this->service->listPeriodicChecks($request->user(), $request));
    }

    public function storePeriodicCheck(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'student_id' => ['required', 'uuid'],
            'check_date' => ['required', 'date'],
            'height_cm' => ['nullable', 'numeric', 'min:50', 'max:250'],
            'weight_kg' => ['nullable', 'numeric', 'min:10', 'max:200'],
            'vision_status' => ['nullable', 'string', 'max:80'],
            'dental_status' => ['nullable', 'string', 'max:80'],
            'notes' => ['nullable', 'string', 'max:5000'],
            'examiner_name' => ['nullable', 'string', 'max:150'],
        ]);

        return response()->json([
            'message' => 'Hasil pemeriksaan berkala berhasil disimpan.',
            'data' => $this->service->createPeriodicCheck($request->user(), $validated, $request),
        ], 201);
    }

    public function indexVisits(Request $request): JsonResponse
    {
        $visitType = $request->query('visit_type');

        return response()->json($this->service->listVisits($request->user(), is_string($visitType) ? $visitType : null, $request));
    }

    public function storeVisit(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'student_id' => ['required', 'uuid'],
            'visit_date' => ['required', 'date'],
            'visit_type' => ['nullable', 'in:kunjungan_biasa,darurat'],
            'complaint' => ['nullable', 'string', 'max:3000'],
            'treatment' => ['nullable', 'string', 'max:3000'],
            'medicine_given' => ['nullable', 'string', 'max:200'],
            'officer_name' => ['nullable', 'string', 'max:150'],
            'status' => ['nullable', 'in:ditangani,dirujuk,pulang'],
        ]);

        return response()->json([
            'message' => 'Catatan kunjungan UKS berhasil disimpan.',
            'data' => $this->service->createVisit($request->user(), $validated, $request),
        ], 201);
    }

    public function indexMedicines(Request $request): JsonResponse
    {
        return response()->json($this->service->listMedicines($request->user()));
    }

    public function storeMedicine(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'medicine_code' => ['required', 'string', 'max:40'],
            'name' => ['required', 'string', 'max:200'],
            'category' => ['nullable', 'string', 'max:80'],
            'stock_qty' => ['required', 'integer', 'min:0'],
            'unit' => ['nullable', 'string', 'max:40'],
            'expired_date' => ['nullable', 'date'],
            'status' => ['nullable', 'in:tersedia,menipis,kedaluwarsa'],
        ]);

        return response()->json([
            'message' => 'Data obat inventaris UKS berhasil disimpan.',
            'data' => $this->service->createMedicine($request->user(), $validated, $request),
        ], 201);
    }

    public function indexReferrals(Request $request): JsonResponse
    {
        return response()->json($this->service->listReferrals($request->user(), $request));
    }

    public function storeReferral(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'student_id' => ['required', 'uuid'],
            'referral_date' => ['required', 'date'],
            'destination_facility' => ['required', 'string', 'max:200'],
            'reason' => ['nullable', 'string', 'max:3000'],
            'accompanied_by' => ['nullable', 'string', 'max:150'],
            'status' => ['nullable', 'in:dirujuk,selesai'],
        ]);

        return response()->json([
            'message' => 'Catatan rujukan kesehatan berhasil disimpan.',
            'data' => $this->service->createReferral($request->user(), $validated, $request),
        ], 201);
    }
}
