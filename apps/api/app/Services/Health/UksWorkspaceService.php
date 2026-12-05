<?php

namespace App\Services\Health;

use App\Models\AuditLog;
use App\Models\Student;
use App\Models\UksHealthProfile;
use App\Models\UksMedicine;
use App\Models\UksPeriodicCheck;
use App\Models\UksReferral;
use App\Models\UksVisit;
use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class UksWorkspaceService
{
    private function schoolScope(User $user): ?string
    {
        return $user->hasRole('super_admin') ? null : $user->school_id;
    }

    private function assertStudentAccessible(User $user, string $studentId): string
    {
        $schoolId = $this->schoolScope($user);
        $exists = Student::query()
            ->where('id', $studentId)
            ->when($schoolId, fn ($q) => $q->where('school_id', $schoolId))
            ->exists();

        if (! $exists) {
            throw ValidationException::withMessages([
                'student_id' => ['Siswa tidak ditemukan pada cakupan sekolah ini.'],
            ]);
        }

        return $studentId;
    }

    public function listStudentsLookup(User $user)
    {
        $schoolId = $this->schoolScope($user);

        return Student::query()
            ->select(['id', 'nis', 'full_name', 'status'])
            ->when($schoolId, fn ($q) => $q->where('school_id', $schoolId))
            ->orderBy('full_name')
            ->limit(150)
            ->get();
    }

    public function listHealthProfiles(User $user, Request $request)
    {
        $schoolId = $this->schoolScope($user);

        $items = UksHealthProfile::query()
            ->with('student:id,nis,full_name')
            ->when($schoolId, fn ($q) => $q->where('school_id', $schoolId))
            ->latest()
            ->paginate(20);

        $this->logAudit($user, 'uks.health_profiles.viewed', 'UksHealthProfile', null, ['count' => $items->total()], $request);

        return $items;
    }

    public function createHealthProfile(User $user, array $data, Request $request): UksHealthProfile
    {
        $studentId = $this->assertStudentAccessible($user, $data['student_id']);

        return DB::transaction(function () use ($user, $data, $studentId, $request) {
            $item = UksHealthProfile::create([
                'school_id' => $user->school_id,
                'student_id' => $studentId,
                'blood_type' => $data['blood_type'] ?? null,
                'height_cm' => $data['height_cm'] ?? null,
                'weight_kg' => $data['weight_kg'] ?? null,
                'allergies_enc' => $data['allergies'] ?? null,
                'medical_history_enc' => $data['medical_history'] ?? null,
                'emergency_contact' => $data['emergency_contact'] ?? null,
                'created_by' => $user->id,
            ]);

            $this->logAudit($user, 'uks.health_profile.created', 'UksHealthProfile', $item->id, [
                'id' => $item->id,
                'student_id' => $item->student_id,
                'blood_type' => $item->blood_type,
                'has_encrypted_medical_notes' => ! empty($data['allergies']) || ! empty($data['medical_history']),
            ], $request);

            return $item->load('student:id,nis,full_name');
        });
    }

    public function listPeriodicChecks(User $user, Request $request)
    {
        $schoolId = $this->schoolScope($user);

        $items = UksPeriodicCheck::query()
            ->with('student:id,nis,full_name')
            ->when($schoolId, fn ($q) => $q->where('school_id', $schoolId))
            ->orderByDesc('check_date')
            ->orderByDesc('created_at')
            ->paginate(20);

        $this->logAudit($user, 'uks.periodic_checks.viewed', 'UksPeriodicCheck', null, ['count' => $items->total()], $request);

        return $items;
    }

    public function createPeriodicCheck(User $user, array $data, Request $request): UksPeriodicCheck
    {
        $studentId = $this->assertStudentAccessible($user, $data['student_id']);

        return DB::transaction(function () use ($user, $data, $studentId, $request) {
            $item = UksPeriodicCheck::create([
                'school_id' => $user->school_id,
                'student_id' => $studentId,
                'check_date' => $data['check_date'],
                'height_cm' => $data['height_cm'] ?? null,
                'weight_kg' => $data['weight_kg'] ?? null,
                'vision_status' => $data['vision_status'] ?? null,
                'dental_status' => $data['dental_status'] ?? null,
                'notes_enc' => $data['notes'] ?? null,
                'examiner_name' => $data['examiner_name'] ?? $user->name,
                'created_by' => $user->id,
            ]);

            $this->logAudit($user, 'uks.periodic_check.created', 'UksPeriodicCheck', $item->id, [
                'id' => $item->id,
                'student_id' => $item->student_id,
                'check_date' => $item->check_date?->format('Y-m-d'),
                'has_encrypted_notes' => ! empty($data['notes']),
            ], $request);

            return $item->load('student:id,nis,full_name');
        });
    }

    public function listVisits(User $user, ?string $visitType, Request $request)
    {
        $schoolId = $this->schoolScope($user);

        $items = UksVisit::query()
            ->with('student:id,nis,full_name')
            ->when($schoolId, fn ($q) => $q->where('school_id', $schoolId))
            ->when($visitType, fn ($q) => $q->where('visit_type', $visitType))
            ->orderByDesc('visit_date')
            ->orderByDesc('created_at')
            ->paginate(20);

        $this->logAudit($user, 'uks.visits.viewed', 'UksVisit', null, [
            'count' => $items->total(),
            'visit_type' => $visitType,
        ], $request);

        return $items;
    }

    public function createVisit(User $user, array $data, Request $request): UksVisit
    {
        $studentId = $this->assertStudentAccessible($user, $data['student_id']);

        return DB::transaction(function () use ($user, $data, $studentId, $request) {
            $item = UksVisit::create([
                'school_id' => $user->school_id,
                'student_id' => $studentId,
                'visit_date' => $data['visit_date'],
                'visit_type' => $data['visit_type'] ?? 'kunjungan_biasa',
                'complaint_enc' => $data['complaint'] ?? null,
                'treatment_enc' => $data['treatment'] ?? null,
                'medicine_given' => $data['medicine_given'] ?? null,
                'officer_name' => $data['officer_name'] ?? $user->name,
                'status' => $data['status'] ?? 'ditangani',
                'created_by' => $user->id,
            ]);

            $this->logAudit($user, 'uks.visit.created', 'UksVisit', $item->id, [
                'id' => $item->id,
                'student_id' => $item->student_id,
                'visit_date' => $item->visit_date?->format('Y-m-d'),
                'visit_type' => $item->visit_type,
                'status' => $item->status,
            ], $request);

            return $item->load('student:id,nis,full_name');
        });
    }

    public function listMedicines(User $user)
    {
        $schoolId = $this->schoolScope($user);

        return UksMedicine::query()
            ->when($schoolId, fn ($q) => $q->where('school_id', $schoolId))
            ->orderBy('name')
            ->paginate(20);
    }

    public function createMedicine(User $user, array $data, Request $request): UksMedicine
    {
        return DB::transaction(function () use ($user, $data, $request) {
            $item = UksMedicine::create([
                'school_id' => $user->school_id,
                'medicine_code' => $data['medicine_code'],
                'name' => $data['name'],
                'category' => $data['category'] ?? 'obat_luar',
                'stock_qty' => $data['stock_qty'] ?? 0,
                'unit' => $data['unit'] ?? 'tablet',
                'expired_date' => $data['expired_date'] ?? null,
                'status' => $data['status'] ?? 'tersedia',
                'created_by' => $user->id,
            ]);

            $this->logAudit($user, 'uks.medicine.created', 'UksMedicine', $item->id, $item->toArray(), $request);

            return $item;
        });
    }

    public function listReferrals(User $user, Request $request)
    {
        $schoolId = $this->schoolScope($user);

        $items = UksReferral::query()
            ->with('student:id,nis,full_name')
            ->when($schoolId, fn ($q) => $q->where('school_id', $schoolId))
            ->orderByDesc('referral_date')
            ->orderByDesc('created_at')
            ->paginate(20);

        $this->logAudit($user, 'uks.referrals.viewed', 'UksReferral', null, ['count' => $items->total()], $request);

        return $items;
    }

    public function createReferral(User $user, array $data, Request $request): UksReferral
    {
        $studentId = $this->assertStudentAccessible($user, $data['student_id']);

        return DB::transaction(function () use ($user, $data, $studentId, $request) {
            $item = UksReferral::create([
                'school_id' => $user->school_id,
                'student_id' => $studentId,
                'referral_date' => $data['referral_date'],
                'destination_facility' => $data['destination_facility'],
                'reason_enc' => $data['reason'] ?? null,
                'accompanied_by' => $data['accompanied_by'] ?? null,
                'status' => $data['status'] ?? 'dirujuk',
                'created_by' => $user->id,
            ]);

            $this->logAudit($user, 'uks.referral.created', 'UksReferral', $item->id, [
                'id' => $item->id,
                'student_id' => $item->student_id,
                'destination_facility' => $item->destination_facility,
                'referral_date' => $item->referral_date?->format('Y-m-d'),
                'status' => $item->status,
            ], $request);

            return $item->load('student:id,nis,full_name');
        });
    }

    private function logAudit(
        User $user,
        string $action,
        string $entity,
        ?string $entityId,
        array $metadata,
        Request $request
    ): void {
        AuditLog::create([
            'school_id' => $user->school_id,
            'actor_id' => $user->id,
            'action' => $action,
            'entity' => $entity,
            'entity_id' => $entityId,
            'old_value' => null,
            'new_value' => $metadata,
            'ip' => $request->ip(),
            'user_agent' => $request->userAgent(),
        ]);
    }
}
