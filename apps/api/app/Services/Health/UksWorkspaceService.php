<?php

namespace App\Services\Health;

use App\Models\AuditLog;
use App\Models\Notification;
use App\Models\Student;
use App\Models\UksHealthProfile;
use App\Models\UksMedicine;
use App\Models\UksPeriodicCheck;
use App\Models\UksReferral;
use App\Models\UksVisit;
use App\Models\User;
use Carbon\Carbon;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;
use Symfony\Component\HttpKernel\Exception\HttpException;

class UksWorkspaceService
{
    private function schoolScope(User $user): ?string
    {
        return $user->hasRole('super_admin') ? null : $user->school_id;
    }

    private function assertSameSchool(User $user, ?string $resourceSchoolId): void
    {
        if (! $user->hasRole('super_admin') && $resourceSchoolId !== $user->school_id) {
            throw new HttpException(404, 'Data UKS tidak ditemukan untuk sekolah Anda.');
        }
    }

    private function assertStudentAccessible(User $user, string $studentId): Student
    {
        $schoolId = $this->schoolScope($user);
        $student = Student::query()
            ->with('guardians:id,user_id,full_name,phone,whatsapp_number')
            ->where('id', $studentId)
            ->when($schoolId, fn ($q) => $q->where('school_id', $schoolId))
            ->first();

        if (! $student) {
            throw ValidationException::withMessages([
                'student_id' => ['Siswa tidak ditemukan pada cakupan sekolah ini.'],
            ]);
        }

        return $student;
    }

    private function resolveMedicineStatus(int $stockQty, ?string $expiredDate, ?string $explicitStatus = null): string
    {
        if (! empty($expiredDate) && Carbon::parse($expiredDate)->lt(Carbon::today())) {
            return 'kedaluwarsa';
        }
        if ($explicitStatus === 'kedaluwarsa') {
            return 'kedaluwarsa';
        }
        if ($stockQty <= 5) {
            return 'menipis';
        }

        return $explicitStatus ?? 'tersedia';
    }

    public function getSummary(User $user): array
    {
        $schoolId = $this->schoolScope($user);
        $today = Carbon::today()->toDateString();
        $soonThreshold = Carbon::today()->addDays(30)->toDateString();

        $medBase = UksMedicine::query()->when($schoolId, fn ($q) => $q->where('school_id', $schoolId));
        $visitBase = UksVisit::query()->when($schoolId, fn ($q) => $q->where('school_id', $schoolId));

        return [
            'profiles_total' => UksHealthProfile::query()->when($schoolId, fn ($q) => $q->where('school_id', $schoolId))->count(),
            'periodic_checks_total' => UksPeriodicCheck::query()->when($schoolId, fn ($q) => $q->where('school_id', $schoolId))->count(),
            'visits_total' => (clone $visitBase)->count(),
            'emergency_visits_total' => (clone $visitBase)->where('visit_type', 'darurat')->count(),
            'medicines_total' => (clone $medBase)->count(),
            'medicines_low_stock' => (clone $medBase)->where('stock_qty', '<=', 5)->count(),
            'medicines_expired_or_soon' => (clone $medBase)
                ->where(function ($q) use ($soonThreshold, $today) {
                    $q->where('status', 'kedaluwarsa')
                        ->orWhere(function ($sub) use ($soonThreshold) {
                            $sub->whereNotNull('expired_date')->whereDate('expired_date', '<=', $soonThreshold);
                        })
                        ->orWhere(function ($sub) use ($today) {
                            $sub->whereNotNull('expired_date')->whereDate('expired_date', '<', $today);
                        });
                })
                ->count(),
            'active_referrals_total' => UksReferral::query()
                ->when($schoolId, fn ($q) => $q->where('school_id', $schoolId))
                ->where('status', 'dirujuk')
                ->count(),
        ];
    }

    public function listStudentsLookup(User $user)
    {
        $schoolId = $this->schoolScope($user);

        return Student::query()
            ->with([
                'activeClasses:id,name',
                'guardians:id,full_name,phone,whatsapp_number',
            ])
            ->select(['id', 'nis', 'full_name', 'status'])
            ->when($schoolId, fn ($q) => $q->where('school_id', $schoolId))
            ->orderBy('full_name')
            ->limit(150)
            ->get()
            ->map(function (Student $s) {
                $primaryGuardian = $s->guardians
                    ->sortByDesc(fn ($g) => (bool) ($g->pivot?->is_primary ?? false))
                    ->first();

                return [
                    'id' => $s->id,
                    'nis' => $s->nis,
                    'full_name' => $s->full_name,
                    'status' => $s->status,
                    'class_name' => $s->activeClasses->first()?->name,
                    'emergency_contact' => $primaryGuardian?->whatsapp_number ?: $primaryGuardian?->phone,
                    'guardian_name' => $primaryGuardian?->full_name,
                ];
            })
            ->values();
    }

    public function listHealthProfiles(User $user, Request $request)
    {
        $schoolId = $this->schoolScope($user);
        $search = $request->query('search');

        $items = UksHealthProfile::query()
            ->with('student:id,nis,full_name')
            ->when($schoolId, fn ($q) => $q->where('school_id', $schoolId))
            ->when($search, function ($q, string $search) {
                $term = '%'.strtolower($search).'%';
                $q->whereHas('student', function ($sq) use ($term) {
                    $sq->whereRaw('LOWER(full_name) LIKE ?', [$term])
                        ->orWhereRaw('LOWER(nis) LIKE ?', [$term]);
                });
            })
            ->latest()
            ->paginate(20);

        $this->logAudit($user, 'uks.health_profiles.viewed', 'UksHealthProfile', null, ['count' => $items->total()], $request);

        return $items;
    }

    public function createHealthProfile(User $user, array $data, Request $request): UksHealthProfile
    {
        $student = $this->assertStudentAccessible($user, $data['student_id']);

        return DB::transaction(function () use ($user, $data, $student, $request) {
            $existing = UksHealthProfile::where('student_id', $student->id)->first();
            if ($existing) {
                $existing->update([
                    'blood_type' => $data['blood_type'] ?? $existing->blood_type,
                    'height_cm' => $data['height_cm'] ?? $existing->height_cm,
                    'weight_kg' => $data['weight_kg'] ?? $existing->weight_kg,
                    'allergies_enc' => array_key_exists('allergies', $data) ? $data['allergies'] : $existing->allergies_enc,
                    'medical_history_enc' => array_key_exists('medical_history', $data) ? $data['medical_history'] : $existing->medical_history_enc,
                    'emergency_contact' => $data['emergency_contact'] ?? $existing->emergency_contact,
                ]);
                $item = $existing->fresh();
                $action = 'uks.health_profile.updated';
            } else {
                $item = UksHealthProfile::create([
                    'school_id' => $student->school_id ?? $user->school_id,
                    'student_id' => $student->id,
                    'blood_type' => $data['blood_type'] ?? null,
                    'height_cm' => $data['height_cm'] ?? null,
                    'weight_kg' => $data['weight_kg'] ?? null,
                    'allergies_enc' => $data['allergies'] ?? null,
                    'medical_history_enc' => $data['medical_history'] ?? null,
                    'emergency_contact' => $data['emergency_contact'] ?? null,
                    'created_by' => $user->id,
                ]);
                $action = 'uks.health_profile.created';
            }

            $this->logAudit($user, $action, 'UksHealthProfile', $item->id, [
                'id' => $item->id,
                'student_id' => $item->student_id,
                'blood_type' => $item->blood_type,
                'has_encrypted_medical_notes' => ! empty($data['allergies']) || ! empty($data['medical_history']),
            ], $request);

            return $item->load('student:id,nis,full_name');
        });
    }

    public function updateHealthProfile(User $user, string $id, array $data, Request $request): UksHealthProfile
    {
        $item = UksHealthProfile::findOrFail($id);
        $this->assertSameSchool($user, $item->school_id);

        $item->update([
            'blood_type' => array_key_exists('blood_type', $data) ? $data['blood_type'] : $item->blood_type,
            'height_cm' => array_key_exists('height_cm', $data) ? $data['height_cm'] : $item->height_cm,
            'weight_kg' => array_key_exists('weight_kg', $data) ? $data['weight_kg'] : $item->weight_kg,
            'allergies_enc' => array_key_exists('allergies', $data) ? $data['allergies'] : $item->allergies_enc,
            'medical_history_enc' => array_key_exists('medical_history', $data) ? $data['medical_history'] : $item->medical_history_enc,
            'emergency_contact' => array_key_exists('emergency_contact', $data) ? $data['emergency_contact'] : $item->emergency_contact,
        ]);

        $fresh = $item->fresh('student:id,nis,full_name');
        $this->logAudit($user, 'uks.health_profile.updated', 'UksHealthProfile', $item->id, [
            'id' => $item->id,
            'blood_type' => $fresh?->blood_type,
        ], $request);

        return $fresh;
    }

    public function deleteHealthProfile(User $user, string $id, Request $request): void
    {
        $item = UksHealthProfile::findOrFail($id);
        $this->assertSameSchool($user, $item->school_id);

        $item->delete();
        $this->logAudit($user, 'uks.health_profile.deleted', 'UksHealthProfile', $id, ['id' => $id], $request);
    }

    public function listPeriodicChecks(User $user, Request $request)
    {
        $schoolId = $this->schoolScope($user);
        $search = $request->query('search');

        $items = UksPeriodicCheck::query()
            ->with('student:id,nis,full_name')
            ->when($schoolId, fn ($q) => $q->where('school_id', $schoolId))
            ->when($search, function ($q, string $search) {
                $term = '%'.strtolower($search).'%';
                $q->where(function ($sub) use ($term) {
                    $sub->whereRaw('LOWER(COALESCE(vision_status, \'\')) LIKE ?', [$term])
                        ->orWhereRaw('LOWER(COALESCE(dental_status, \'\')) LIKE ?', [$term])
                        ->orWhereHas('student', fn ($sq) => $sq->whereRaw('LOWER(full_name) LIKE ?', [$term]));
                });
            })
            ->orderByDesc('check_date')
            ->orderByDesc('created_at')
            ->paginate(20);

        $this->logAudit($user, 'uks.periodic_checks.viewed', 'UksPeriodicCheck', null, ['count' => $items->total()], $request);

        return $items;
    }

    public function createPeriodicCheck(User $user, array $data, Request $request): UksPeriodicCheck
    {
        $student = $this->assertStudentAccessible($user, $data['student_id']);

        return DB::transaction(function () use ($user, $data, $student, $request) {
            $item = UksPeriodicCheck::create([
                'school_id' => $student->school_id ?? $user->school_id,
                'student_id' => $student->id,
                'check_date' => $data['check_date'],
                'height_cm' => $data['height_cm'] ?? null,
                'weight_kg' => $data['weight_kg'] ?? null,
                'vision_status' => $data['vision_status'] ?? null,
                'dental_status' => $data['dental_status'] ?? null,
                'notes_enc' => $data['notes'] ?? null,
                'examiner_name' => $data['examiner_name'] ?? $user->username,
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

    public function updatePeriodicCheck(User $user, string $id, array $data, Request $request): UksPeriodicCheck
    {
        $item = UksPeriodicCheck::findOrFail($id);
        $this->assertSameSchool($user, $item->school_id);

        $item->update([
            'check_date' => $data['check_date'] ?? $item->check_date,
            'height_cm' => array_key_exists('height_cm', $data) ? $data['height_cm'] : $item->height_cm,
            'weight_kg' => array_key_exists('weight_kg', $data) ? $data['weight_kg'] : $item->weight_kg,
            'vision_status' => array_key_exists('vision_status', $data) ? $data['vision_status'] : $item->vision_status,
            'dental_status' => array_key_exists('dental_status', $data) ? $data['dental_status'] : $item->dental_status,
            'notes_enc' => array_key_exists('notes', $data) ? $data['notes'] : $item->notes_enc,
            'examiner_name' => $data['examiner_name'] ?? $item->examiner_name,
        ]);

        $fresh = $item->fresh('student:id,nis,full_name');
        $this->logAudit($user, 'uks.periodic_check.updated', 'UksPeriodicCheck', $item->id, ['id' => $item->id], $request);

        return $fresh;
    }

    public function deletePeriodicCheck(User $user, string $id, Request $request): void
    {
        $item = UksPeriodicCheck::findOrFail($id);
        $this->assertSameSchool($user, $item->school_id);

        $item->delete();
        $this->logAudit($user, 'uks.periodic_check.deleted', 'UksPeriodicCheck', $id, ['id' => $id], $request);
    }

    public function listVisits(User $user, ?string $visitType, Request $request)
    {
        $schoolId = $this->schoolScope($user);
        $search = $request->query('search');
        $status = $request->query('status');

        $items = UksVisit::query()
            ->with('student:id,nis,full_name')
            ->when($schoolId, fn ($q) => $q->where('school_id', $schoolId))
            ->when($visitType, fn ($q) => $q->where('visit_type', $visitType))
            ->when($status, fn ($q, string $st) => $q->where('status', $st))
            ->when($search, function ($q, string $search) {
                $term = '%'.strtolower($search).'%';
                $q->where(function ($sub) use ($term) {
                    $sub->whereRaw('LOWER(COALESCE(medicine_given, \'\')) LIKE ?', [$term])
                        ->orWhereHas('student', fn ($sq) => $sq->whereRaw('LOWER(full_name) LIKE ?', [$term]));
                });
            })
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
        $student = $this->assertStudentAccessible($user, $data['student_id']);

        return DB::transaction(function () use ($user, $data, $student, $request) {
            $medicineGiven = $data['medicine_given'] ?? null;

            if (! empty($data['medicine_id'])) {
                $medicine = UksMedicine::lockForUpdate()->findOrFail($data['medicine_id']);
                $this->assertSameSchool($user, $medicine->school_id);

                if ($medicine->status === 'kedaluwarsa' || ($medicine->expired_date && $medicine->expired_date->lt(Carbon::today()))) {
                    throw new HttpException(422, "Obat \"{$medicine->name}\" sudah kedaluwarsa dan tidak boleh diberikan.");
                }
                if ($medicine->stock_qty <= 0) {
                    throw new HttpException(422, "Stok obat \"{$medicine->name}\" habis.");
                }

                $newQty = $medicine->stock_qty - 1;
                $medicine->update([
                    'stock_qty' => $newQty,
                    'status' => $this->resolveMedicineStatus($newQty, $medicine->expired_date?->format('Y-m-d')),
                ]);
                $medicineGiven = $medicineGiven ?: $medicine->name;
            }

            $visitType = $data['visit_type'] ?? 'kunjungan_biasa';
            $status = $data['status'] ?? 'ditangani';

            $item = UksVisit::create([
                'school_id' => $student->school_id ?? $user->school_id,
                'student_id' => $student->id,
                'visit_date' => $data['visit_date'],
                'visit_type' => $visitType,
                'complaint_enc' => $data['complaint'] ?? null,
                'treatment_enc' => $data['treatment'] ?? null,
                'medicine_given' => $medicineGiven,
                'officer_name' => $data['officer_name'] ?? $user->username,
                'status' => $status,
                'created_by' => $user->id,
            ]);

            if ($visitType === 'darurat' || $status === 'dirujuk') {
                $this->notifyStudentGuardians(
                    $student,
                    'uks_alert',
                    $visitType === 'darurat'
                        ? "Pemberitahuan Darurat UKS: {$student->full_name}"
                        : "Info Layanan UKS: {$student->full_name}",
                    $visitType === 'darurat'
                        ? "Ananda {$student->full_name} ditangani kondisi darurat di UKS pada {$data['visit_date']}. Mohon menghubungi petugas UKS sekolah."
                        : "Ananda {$student->full_name} mendapatkan layanan UKS pada {$data['visit_date']} dengan status {$status}."
                );
            }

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

    public function updateVisit(User $user, string $id, array $data, Request $request): UksVisit
    {
        $item = UksVisit::findOrFail($id);
        $this->assertSameSchool($user, $item->school_id);

        $item->update([
            'visit_date' => $data['visit_date'] ?? $item->visit_date,
            'visit_type' => $data['visit_type'] ?? $item->visit_type,
            'complaint_enc' => array_key_exists('complaint', $data) ? $data['complaint'] : $item->complaint_enc,
            'treatment_enc' => array_key_exists('treatment', $data) ? $data['treatment'] : $item->treatment_enc,
            'medicine_given' => array_key_exists('medicine_given', $data) ? $data['medicine_given'] : $item->medicine_given,
            'officer_name' => $data['officer_name'] ?? $item->officer_name,
            'status' => $data['status'] ?? $item->status,
        ]);

        $fresh = $item->fresh('student:id,nis,full_name');
        $this->logAudit($user, 'uks.visit.updated', 'UksVisit', $item->id, [
            'id' => $item->id,
            'status' => $fresh?->status,
        ], $request);

        return $fresh;
    }

    public function deleteVisit(User $user, string $id, Request $request): void
    {
        $item = UksVisit::findOrFail($id);
        $this->assertSameSchool($user, $item->school_id);

        $item->delete();
        $this->logAudit($user, 'uks.visit.deleted', 'UksVisit', $id, ['id' => $id], $request);
    }

    public function listMedicines(User $user, ?string $search = null, ?string $status = null)
    {
        $schoolId = $this->schoolScope($user);

        return UksMedicine::query()
            ->when($schoolId, fn ($q) => $q->where('school_id', $schoolId))
            ->when($status, fn ($q, string $st) => $q->where('status', $st))
            ->when($search, function ($q, string $search) {
                $term = '%'.strtolower($search).'%';
                $q->where(function ($sub) use ($term) {
                    $sub->whereRaw('LOWER(medicine_code) LIKE ?', [$term])
                        ->orWhereRaw('LOWER(name) LIKE ?', [$term])
                        ->orWhereRaw('LOWER(category) LIKE ?', [$term]);
                });
            })
            ->orderBy('name')
            ->paginate(20);
    }

    public function createMedicine(User $user, array $data, Request $request): UksMedicine
    {
        return DB::transaction(function () use ($user, $data, $request) {
            $stockQty = (int) ($data['stock_qty'] ?? 0);
            $expiredDate = $data['expired_date'] ?? null;
            $status = $this->resolveMedicineStatus($stockQty, $expiredDate, $data['status'] ?? null);

            $item = UksMedicine::create([
                'school_id' => $user->school_id,
                'medicine_code' => strtoupper(trim($data['medicine_code'])),
                'name' => trim($data['name']),
                'category' => $data['category'] ?? 'obat_luar',
                'stock_qty' => $stockQty,
                'unit' => $data['unit'] ?? 'tablet',
                'expired_date' => $expiredDate,
                'status' => $status,
                'created_by' => $user->id,
            ]);

            $this->logAudit($user, 'uks.medicine.created', 'UksMedicine', $item->id, $item->toArray(), $request);

            return $item;
        });
    }

    public function updateMedicine(User $user, string $id, array $data, Request $request): UksMedicine
    {
        $item = UksMedicine::findOrFail($id);
        $this->assertSameSchool($user, $item->school_id);

        $stockQty = array_key_exists('stock_qty', $data) ? (int) $data['stock_qty'] : (int) $item->stock_qty;
        $expiredDate = array_key_exists('expired_date', $data) ? $data['expired_date'] : $item->expired_date?->format('Y-m-d');
        $status = $this->resolveMedicineStatus($stockQty, $expiredDate, $data['status'] ?? null);

        $item->update([
            'medicine_code' => isset($data['medicine_code']) ? strtoupper(trim($data['medicine_code'])) : $item->medicine_code,
            'name' => isset($data['name']) ? trim($data['name']) : $item->name,
            'category' => $data['category'] ?? $item->category,
            'stock_qty' => $stockQty,
            'unit' => $data['unit'] ?? $item->unit,
            'expired_date' => $expiredDate,
            'status' => $status,
        ]);

        $fresh = $item->fresh();
        $this->logAudit($user, 'uks.medicine.updated', 'UksMedicine', $item->id, $fresh?->toArray() ?? [], $request);

        return $fresh;
    }

    public function deleteMedicine(User $user, string $id, Request $request): void
    {
        $item = UksMedicine::findOrFail($id);
        $this->assertSameSchool($user, $item->school_id);

        $item->delete();
        $this->logAudit($user, 'uks.medicine.deleted', 'UksMedicine', $id, ['id' => $id], $request);
    }

    public function listReferrals(User $user, Request $request)
    {
        $schoolId = $this->schoolScope($user);
        $search = $request->query('search');
        $status = $request->query('status');

        $items = UksReferral::query()
            ->with('student:id,nis,full_name')
            ->when($schoolId, fn ($q) => $q->where('school_id', $schoolId))
            ->when($status, fn ($q, string $st) => $q->where('status', $st))
            ->when($search, function ($q, string $search) {
                $term = '%'.strtolower($search).'%';
                $q->where(function ($sub) use ($term) {
                    $sub->whereRaw('LOWER(destination_facility) LIKE ?', [$term])
                        ->orWhereRaw('LOWER(COALESCE(accompanied_by, \'\')) LIKE ?', [$term])
                        ->orWhereHas('student', fn ($sq) => $sq->whereRaw('LOWER(full_name) LIKE ?', [$term]));
                });
            })
            ->orderByDesc('referral_date')
            ->orderByDesc('created_at')
            ->paginate(20);

        $this->logAudit($user, 'uks.referrals.viewed', 'UksReferral', null, ['count' => $items->total()], $request);

        return $items;
    }

    public function createReferral(User $user, array $data, Request $request): UksReferral
    {
        $student = $this->assertStudentAccessible($user, $data['student_id']);

        return DB::transaction(function () use ($user, $data, $student, $request) {
            $item = UksReferral::create([
                'school_id' => $student->school_id ?? $user->school_id,
                'student_id' => $student->id,
                'referral_date' => $data['referral_date'],
                'destination_facility' => $data['destination_facility'],
                'reason_enc' => $data['reason'] ?? null,
                'accompanied_by' => $data['accompanied_by'] ?? null,
                'status' => $data['status'] ?? 'dirujuk',
                'created_by' => $user->id,
            ]);

            $this->notifyStudentGuardians(
                $student,
                'uks_referral',
                "Surat Rujukan UKS: {$student->full_name}",
                "Ananda {$student->full_name} dirujuk ke {$data['destination_facility']} pada {$data['referral_date']} (Pendamping: ".($data['accompanied_by'] ?: 'Petugas UKS').').'
            );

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

    public function updateReferral(User $user, string $id, array $data, Request $request): UksReferral
    {
        $item = UksReferral::findOrFail($id);
        $this->assertSameSchool($user, $item->school_id);

        $item->update([
            'referral_date' => $data['referral_date'] ?? $item->referral_date,
            'destination_facility' => $data['destination_facility'] ?? $item->destination_facility,
            'reason_enc' => array_key_exists('reason', $data) ? $data['reason'] : $item->reason_enc,
            'accompanied_by' => array_key_exists('accompanied_by', $data) ? $data['accompanied_by'] : $item->accompanied_by,
            'status' => $data['status'] ?? $item->status,
        ]);

        $fresh = $item->fresh('student:id,nis,full_name');
        $this->logAudit($user, 'uks.referral.updated', 'UksReferral', $item->id, [
            'id' => $item->id,
            'status' => $fresh?->status,
        ], $request);

        return $fresh;
    }

    public function deleteReferral(User $user, string $id, Request $request): void
    {
        $item = UksReferral::findOrFail($id);
        $this->assertSameSchool($user, $item->school_id);

        $item->delete();
        $this->logAudit($user, 'uks.referral.deleted', 'UksReferral', $id, ['id' => $id], $request);
    }

    private function notifyStudentGuardians(Student $student, string $notifType, string $title, string $body): void
    {
        $guardianUserIds = $student->guardians
            ->pluck('user_id')
            ->filter()
            ->unique()
            ->values();

        foreach ($guardianUserIds as $uid) {
            Notification::create([
                'user_id' => $uid,
                'notif_type' => $notifType,
                'title' => $title,
                'body' => $body,
                'data' => ['student_id' => $student->id],
            ]);
        }
    }

    private function logAudit(
        User $user,
        string $action,
        string $entity,
        ?string $entityId,
        array $metadata,
        Request $request
    ): void {
        try {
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
        } catch (\Throwable $e) {
            report($e);
        }
    }
}
