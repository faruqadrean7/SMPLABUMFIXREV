<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Requests\Ppdb\ConfirmReRegistrationRequest;
use App\Http\Requests\Ppdb\EnrollApplicantRequest;
use App\Services\PPDBEnrollmentService;
use App\Traits\ApiResponse;
use Illuminate\Database\Eloquent\ModelNotFoundException;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Symfony\Component\HttpKernel\Exception\HttpException;
use Throwable;

class PPDBEnrollmentController extends Controller
{
    use ApiResponse;

    public function __construct(
        protected PPDBEnrollmentService $service
    ) {}

    /**
     * BE-PPDB-08: Confirm candidate re-registration.
     * POST /api/v1/ppdb/applications/{id}/re-register
     */
    public function reRegister(string $id, ConfirmReRegistrationRequest $request): JsonResponse
    {
        try {
            $result = $this->service->confirmReRegistration($id, $request->validated(), $request);

            return $this->successResponse($result);
        } catch (ModelNotFoundException) {
            return $this->errorResponse('Data pendaftaran tidak ditemukan', 'NOT_FOUND', 404);
        } catch (HttpException $e) {
            $code = match ($e->getStatusCode()) {
                400 => 'VALIDATION_FAILED',
                403 => 'FORBIDDEN',
                422 => 'UNPROCESSABLE_ENTITY',
                default => 'BUSINESS_RULE_VIOLATION',
            };

            return $this->errorResponse($e->getMessage(), $code, $e->getStatusCode());
        } catch (Throwable $e) {
            report($e);

            return $this->errorResponse('Terjadi kesalahan saat memproses konfirmasi daftar ulang', 'INTERNAL_ERROR', 500);
        }
    }

    /**
     * BE-PPDB-08: Validate and convert applicant into student (Idempotent).
     * POST /api/v1/ppdb/applications/{id}/enroll
     */
    public function enroll(string $id, EnrollApplicantRequest $request): JsonResponse
    {
        try {
            $result = $this->service->enrollApplicant($id, $request->validated(), $request);

            return $this->successResponse($result);
        } catch (ModelNotFoundException) {
            return $this->errorResponse('Data pendaftaran tidak ditemukan', 'NOT_FOUND', 404);
        } catch (HttpException $e) {
            $code = match ($e->getStatusCode()) {
                400 => 'VALIDATION_FAILED',
                403 => 'FORBIDDEN',
                422 => 'UNPROCESSABLE_ENTITY',
                default => 'BUSINESS_RULE_VIOLATION',
            };

            return $this->errorResponse($e->getMessage(), $code, $e->getStatusCode());
        } catch (Throwable $e) {
            report($e);

            return $this->errorResponse('Terjadi kesalahan saat melakukan konversi pendaftar ke siswa', 'INTERNAL_ERROR', 500);
        }
    }

    /**
     * Admin PPDB: Kirim / kirim ulang akun belajar siswa (NISN) & akun orang tua (No. WA) via WhatsApp.
     * POST /api/v1/ppdb/applications/{id}/send-portal-accounts
     */
    public function sendPortalAccounts(string $id, Request $request): JsonResponse
    {
        try {
            $result = $this->service->resendPortalAccounts($id, $request);

            return $this->successResponse($result);
        } catch (ModelNotFoundException) {
            return $this->errorResponse('Data pendaftaran tidak ditemukan', 'NOT_FOUND', 404);
        } catch (HttpException $e) {
            $code = match ($e->getStatusCode()) {
                400 => 'VALIDATION_FAILED',
                403 => 'FORBIDDEN',
                422 => 'UNPROCESSABLE_ENTITY',
                default => 'BUSINESS_RULE_VIOLATION',
            };

            return $this->errorResponse($e->getMessage(), $code, $e->getStatusCode());
        } catch (Throwable $e) {
            report($e);

            return $this->errorResponse('Terjadi kesalahan saat menyiapkan akun portal siswa & orang tua', 'INTERNAL_ERROR', 500);
        }
    }

    /**
     * Tahap 4 (Admin): Aktivasi siswa massal + kirim akun portal siswa & orang tua ke WhatsApp.
     * POST /api/v1/spmb/applications/bulk-enroll
     */
    public function bulkEnroll(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'applicant_ids' => ['required', 'array', 'min:1', 'max:200'],
            'applicant_ids.*' => ['required', 'uuid'],
            'class_id' => ['nullable', 'uuid', 'exists:classes,id'],
            'academic_year_id' => ['nullable', 'uuid', 'exists:academic_years,id'],
            'resend_if_enrolled' => ['nullable', 'boolean'],
        ], [
            'applicant_ids.required' => 'Pilih minimal satu pendaftar untuk diaktivasi atau dikirim akun.',
            'applicant_ids.min' => 'Pilih minimal satu pendaftar untuk diaktivasi atau dikirim akun.',
        ]);

        try {
            $result = $this->service->bulkEnrollApplicants(
                $validated['applicant_ids'],
                [
                    'class_id' => $validated['class_id'] ?? null,
                    'academic_year_id' => $validated['academic_year_id'] ?? null,
                    'resend_if_enrolled' => $validated['resend_if_enrolled'] ?? true,
                ],
                $request
            );

            return $this->successResponse($result);
        } catch (HttpException $e) {
            return $this->errorResponse($e->getMessage(), 'BUSINESS_RULE_VIOLATION', $e->getStatusCode());
        } catch (Throwable $e) {
            report($e);

            return $this->errorResponse('Terjadi kesalahan saat memproses aktivasi & kirim massal akun siswa', 'INTERNAL_ERROR', 500);
        }
    }
}
