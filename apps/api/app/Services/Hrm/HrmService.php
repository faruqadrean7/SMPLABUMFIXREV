<?php

namespace App\Services\Hrm;

use App\Models\AuditLog;
use App\Models\EmployeeCareerHistory;
use App\Models\EmployeeCertification;
use App\Models\EmployeeEducation;
use App\Models\EmployeeFamilyMember;
use App\Models\EmployeeProfile;
use App\Models\HrmAssignment;
use App\Models\HrmContract;
use App\Models\HrmOffboarding;
use App\Models\HrmPayroll;
use App\Models\HrmPerformanceReview;
use App\Models\Staff;
use App\Models\Teacher;
use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Symfony\Component\HttpKernel\Exception\HttpException;

class HrmService
{
    private function schoolScope(User $user): ?string
    {
        return $user->hasRole('super_admin') ? null : $user->school_id;
    }

    public function listEmployeesLookup(User $user, ?string $search = null)
    {
        $schoolId = $this->schoolScope($user);

        // Sinkronkan guru & staf yang belum memiliki EmployeeProfile agar select dropdown tidak kosong
        $this->syncTeachersAndStaffToProfiles($schoolId);

        return EmployeeProfile::query()
            ->when($schoolId, fn ($q) => $q->where('school_id', $schoolId))
            ->when($search, fn ($q) => $q->where('full_name', 'ilike', '%'.trim($search).'%'))
            ->select(['id', 'full_name', 'nip', 'nuptk', 'job_title', 'status_upt', 'status_dapodik', 'employee_category', 'marital_status', 'children_count', 'phone', 'email', 'is_certified', 'is_active'])
            ->orderBy('full_name')
            ->limit(100)
            ->get();
    }

    private function syncTeachersAndStaffToProfiles(?string $schoolId): void
    {
        Teacher::query()
            ->when($schoolId, fn ($q) => $q->where('school_id', $schoolId))
            ->get()
            ->each(function (Teacher $teacher) {
                $exists = EmployeeProfile::query()
                    ->where(function ($q) use ($teacher) {
                        $q->where('teacher_id', $teacher->id);
                        if ($teacher->nip) {
                            $q->orWhere('nip', $teacher->nip);
                        }
                        $q->orWhereRaw('LOWER(full_name) = ?', [strtolower($teacher->full_name)]);
                    })
                    ->exists();

                if (! $exists) {
                    EmployeeProfile::create([
                        'school_id' => $teacher->school_id,
                        'teacher_id' => $teacher->id,
                        'full_name' => $teacher->full_name,
                        'nip' => $teacher->nip,
                        'nuptk' => $teacher->nuptk ?? null,
                        'job_title' => 'Guru',
                        'employee_category' => 'guru',
                        'phone' => $teacher->phone ?? null,
                        'is_active' => true,
                    ]);
                }
            });

        if (class_exists(Staff::class)) {
            Staff::query()
                ->when($schoolId, fn ($q) => $q->where('school_id', $schoolId))
                ->get()
                ->each(function (Staff $staff) {
                    $exists = EmployeeProfile::query()
                        ->where(function ($q) use ($staff) {
                            $q->where('staff_id', $staff->id);
                            if ($staff->nip) {
                                $q->orWhere('nip', $staff->nip);
                            }
                            $q->orWhereRaw('LOWER(full_name) = ?', [strtolower($staff->full_name)]);
                        })
                        ->exists();

                    if (! $exists) {
                        EmployeeProfile::create([
                            'school_id' => $staff->school_id,
                            'staff_id' => $staff->id,
                            'full_name' => $staff->full_name,
                            'nip' => $staff->nip,
                            'job_title' => $staff->position ?? 'Tenaga Kependidikan',
                            'employee_category' => 'tendik',
                            'phone' => $staff->phone ?? null,
                            'is_active' => true,
                        ]);
                    }
                });
        }
    }

    public function listEducations(User $user, ?string $search = null)
    {
        $schoolId = $this->schoolScope($user);

        return EmployeeEducation::with('employeeProfile:id,full_name,nip,job_title,school_id')
            ->whereHas('employeeProfile', function ($q) use ($schoolId, $search) {
                $q->when($schoolId, fn ($s) => $s->where('school_id', $schoolId))
                    ->when($search, fn ($s) => $s->where('full_name', 'ilike', '%'.trim($search).'%'));
            })
            ->orderByDesc('graduation_year')
            ->limit(100)
            ->get();
    }

    public function listCareers(User $user, ?string $search = null)
    {
        $schoolId = $this->schoolScope($user);

        return EmployeeCareerHistory::with('employeeProfile:id,full_name,nip,job_title,school_id')
            ->whereHas('employeeProfile', function ($q) use ($schoolId, $search) {
                $q->when($schoolId, fn ($s) => $s->where('school_id', $schoolId))
                    ->when($search, fn ($s) => $s->where('full_name', 'ilike', '%'.trim($search).'%'));
            })
            ->orderByDesc('sk_date')
            ->limit(100)
            ->get();
    }

    public function listCertifications(User $user, ?string $search = null)
    {
        $schoolId = $this->schoolScope($user);

        return EmployeeCertification::with('employeeProfile:id,full_name,nip,job_title,school_id')
            ->whereHas('employeeProfile', function ($q) use ($schoolId, $search) {
                $q->when($schoolId, fn ($s) => $s->where('school_id', $schoolId))
                    ->when($search, fn ($s) => $s->where('full_name', 'ilike', '%'.trim($search).'%'));
            })
            ->orderByDesc('valid_from')
            ->limit(100)
            ->get();
    }

    public function listContracts(User $user, array $filters)
    {
        $schoolId = $this->schoolScope($user);

        return HrmContract::with('employee:id,full_name,nip,job_title')
            ->when($schoolId, fn ($q) => $q->where('school_id', $schoolId))
            ->when(! empty($filters['record_type']), fn ($q) => $q->where('record_type', $filters['record_type']))
            ->orderByDesc('start_date')
            ->paginate(20);
    }

    public function createContract(User $user, array $data, Request $request): HrmContract
    {
        $emp = $this->findEmployeeScoped($data['employee_profile_id'], $user);

        $item = HrmContract::create([
            'school_id' => $emp->school_id ?? $user->school_id,
            'employee_profile_id' => $emp->id,
            'record_type' => $data['record_type'],
            'number' => $data['number'],
            'title' => $data['title'],
            'start_date' => $data['start_date'],
            'end_date' => $data['end_date'] ?? null,
            'issuer' => $data['issuer'] ?? null,
            'status' => $data['status'] ?? 'aktif',
            'notes' => $data['notes'] ?? null,
            'created_by' => $user->id,
        ]);

        $this->logAudit($user->id, 'hrm.contract.created', 'HrmContract', $item->id, null, $item->toArray(), $request);

        return $item->load('employee:id,full_name,nip,job_title');
    }

    public function deleteContract(User $user, string $id, Request $request): void
    {
        $item = $this->findScoped(HrmContract::class, $id, $user);
        $old = $item->toArray();
        $item->delete();
        $this->logAudit($user->id, 'hrm.contract.deleted', 'HrmContract', $id, $old, null, $request);
    }

    public function listAssignments(User $user)
    {
        $schoolId = $this->schoolScope($user);

        return HrmAssignment::with('employee:id,full_name,nip,job_title')
            ->when($schoolId, fn ($q) => $q->where('school_id', $schoolId))
            ->orderByDesc('created_at')
            ->paginate(20);
    }

    public function createAssignment(User $user, array $data, Request $request): HrmAssignment
    {
        $emp = $this->findEmployeeScoped($data['employee_profile_id'], $user);

        $item = HrmAssignment::create([
            'school_id' => $emp->school_id ?? $user->school_id,
            'employee_profile_id' => $emp->id,
            'academic_year_label' => $data['academic_year_label'] ?? '2026/2027',
            'role_or_subject' => $data['role_or_subject'],
            'weekly_hours' => $data['weekly_hours'] ?? 0,
            'equivalence_hours' => $data['equivalence_hours'] ?? 0,
            'status' => $data['status'] ?? 'aktif',
            'notes' => $data['notes'] ?? null,
            'created_by' => $user->id,
        ]);

        $this->logAudit($user->id, 'hrm.assignment.created', 'HrmAssignment', $item->id, null, $item->toArray(), $request);

        return $item->load('employee:id,full_name,nip,job_title');
    }

    public function deleteAssignment(User $user, string $id, Request $request): void
    {
        $item = $this->findScoped(HrmAssignment::class, $id, $user);
        $old = $item->toArray();
        $item->delete();
        $this->logAudit($user->id, 'hrm.assignment.deleted', 'HrmAssignment', $id, $old, null, $request);
    }

    public function listPerformanceReviews(User $user)
    {
        $schoolId = $this->schoolScope($user);

        return HrmPerformanceReview::with('employee:id,full_name,nip,job_title')
            ->when($schoolId, fn ($q) => $q->where('school_id', $schoolId))
            ->orderByDesc('created_at')
            ->paginate(20);
    }

    public function createPerformanceReview(User $user, array $data, Request $request): HrmPerformanceReview
    {
        $emp = $this->findEmployeeScoped($data['employee_profile_id'], $user);

        $item = HrmPerformanceReview::create([
            'school_id' => $emp->school_id ?? $user->school_id,
            'employee_profile_id' => $emp->id,
            'period_label' => $data['period_label'],
            'score' => $data['score'],
            'predicate' => $data['predicate'] ?? 'Baik',
            'reviewer_name' => $data['reviewer_name'] ?? 'Kepala Sekolah',
            'reviewed_at' => $data['reviewed_at'] ?? now()->toDateString(),
            'notes' => $data['notes'] ?? null,
            'created_by' => $user->id,
        ]);

        $this->logAudit($user->id, 'hrm.performance_review.created', 'HrmPerformanceReview', $item->id, null, $item->toArray(), $request);

        return $item->load('employee:id,full_name,nip,job_title');
    }

    public function listPayrolls(User $user)
    {
        $schoolId = $this->schoolScope($user);

        return HrmPayroll::with('employee:id,full_name,nip,job_title')
            ->when($schoolId, fn ($q) => $q->where('school_id', $schoolId))
            ->orderByDesc('period_month')
            ->paginate(20);
    }

    public function createPayroll(User $user, array $data, Request $request): HrmPayroll
    {
        $emp = $this->findEmployeeScoped($data['employee_profile_id'], $user);
        $base = (float) ($data['base_salary'] ?? 0);
        $allow = (float) ($data['allowances'] ?? 0);
        $deduct = (float) ($data['deductions'] ?? 0);

        $item = HrmPayroll::create([
            'school_id' => $emp->school_id ?? $user->school_id,
            'employee_profile_id' => $emp->id,
            'period_month' => $data['period_month'],
            'base_salary' => $base,
            'allowances' => $allow,
            'deductions' => $deduct,
            'net_salary' => max(0, $base + $allow - $deduct),
            'status' => $data['status'] ?? 'draft',
            'notes' => $data['notes'] ?? null,
            'created_by' => $user->id,
        ]);

        $this->logAudit($user->id, 'hrm.payroll.created', 'HrmPayroll', $item->id, null, $item->toArray(), $request);

        return $item->load('employee:id,full_name,nip,job_title');
    }

    public function listOffboardings(User $user)
    {
        $schoolId = $this->schoolScope($user);

        return HrmOffboarding::with('employee:id,full_name,nip,job_title')
            ->when($schoolId, fn ($q) => $q->where('school_id', $schoolId))
            ->orderByDesc('effective_date')
            ->paginate(20);
    }

    public function createOffboarding(User $user, array $data, Request $request): HrmOffboarding
    {
        $emp = $this->findEmployeeScoped($data['employee_profile_id'], $user);

        $item = HrmOffboarding::create([
            'school_id' => $emp->school_id ?? $user->school_id,
            'employee_profile_id' => $emp->id,
            'offboarding_type' => $data['offboarding_type'],
            'effective_date' => $data['effective_date'],
            'sk_number' => $data['sk_number'] ?? null,
            'reason' => $data['reason'] ?? null,
            'status' => $data['status'] ?? 'diproses',
            'created_by' => $user->id,
        ]);

        $this->logAudit($user->id, 'hrm.offboarding.created', 'HrmOffboarding', $item->id, null, $item->toArray(), $request);

        return $item->load('employee:id,full_name,nip,job_title');
    }

    public function listFamilies(User $user, ?string $search = null)
    {
        $schoolId = $this->schoolScope($user);
        $this->syncTeachersAndStaffToProfiles($schoolId);

        return EmployeeProfile::with(['familyMembers' => fn ($q) => $q->orderBy('child_order')->orderBy('full_name')])
            ->when($schoolId, fn ($q) => $q->where('school_id', $schoolId))
            ->when($search, fn ($q) => $q->where(function ($sub) use ($search) {
                $s = trim($search);
                $sub->where('full_name', 'ilike', "%{$s}%")
                    ->orWhere('nip', 'ilike', "%{$s}%");
            }))
            ->select([
                'id', 'school_id', 'full_name', 'nip', 'job_title', 'employee_category',
                'marital_status', 'children_count', 'mother_name',
                'spouse_name', 'spouse_nip', 'spouse_occupation', 'spouse_phone',
            ])
            ->orderBy('full_name')
            ->limit(100)
            ->get();
    }

    public function createFamilyMember(User $user, array $data, Request $request): EmployeeFamilyMember
    {
        $emp = $this->findEmployeeScoped($data['employee_profile_id'], $user);

        return DB::transaction(function () use ($emp, $data, $user, $request) {
            $member = EmployeeFamilyMember::create([
                'employee_profile_id' => $emp->id,
                'full_name' => $data['full_name'],
                'relationship' => $data['relationship'],
                'child_order' => $data['child_order'] ?? null,
                'gender' => $data['gender'] ?? null,
                'birth_place' => $data['birth_place'] ?? null,
                'birth_date' => $data['birth_date'] ?? null,
                'education_level' => $data['education_level'] ?? null,
                'occupation' => $data['occupation'] ?? null,
            ]);

            $profileUpdates = [];
            if (! empty($data['marital_status'])) {
                $profileUpdates['marital_status'] = $data['marital_status'];
            }
            if (strtolower((string) $data['relationship']) === 'pasangan') {
                $profileUpdates['spouse_name'] = $data['full_name'];
                if (! empty($data['occupation'])) {
                    $profileUpdates['spouse_occupation'] = $data['occupation'];
                }
            }
            if (strtolower((string) $data['relationship']) === 'anak') {
                $profileUpdates['children_count'] = $emp->familyMembers()
                    ->whereRaw('LOWER(relationship) = ?', ['anak'])
                    ->count();
            }
            if (! empty($profileUpdates)) {
                $emp->update($profileUpdates);
            }

            $this->logAudit($user->id, 'hrm.family.created', 'EmployeeFamilyMember', $member->id, null, $member->toArray(), $request);

            return $member;
        });
    }

    public function deleteFamilyMember(User $user, string $id, Request $request): void
    {
        $member = EmployeeFamilyMember::with('employeeProfile')->findOrFail($id);
        $emp = $member->employeeProfile;

        if ($emp && ! $user->hasRole('super_admin') && ! empty($user->school_id) && ! empty($emp->school_id) && (string) $emp->school_id !== (string) $user->school_id) {
            throw new HttpException(403, 'Akses ditolak: Data keluarga berada di luar sekolah penugasan Anda.');
        }

        $old = $member->toArray();
        $isChild = strtolower((string) $member->relationship) === 'anak';
        $member->delete();

        if ($emp && $isChild) {
            $emp->update([
                'children_count' => $emp->familyMembers()->whereRaw('LOWER(relationship) = ?', ['anak'])->count(),
            ]);
        }

        $this->logAudit($user->id, 'hrm.family.deleted', 'EmployeeFamilyMember', $id, $old, null, $request);
    }

    private function findEmployeeScoped(string $id, User $user): EmployeeProfile
    {
        $emp = EmployeeProfile::findOrFail($id);
        if (! $user->hasRole('super_admin') && ! empty($user->school_id) && ! empty($emp->school_id) && (string) $emp->school_id !== (string) $user->school_id) {
            throw new HttpException(403, 'Akses ditolak: Pegawai berada di luar sekolah penugasan Anda.');
        }

        return $emp;
    }

    private function findScoped(string $modelClass, string $id, User $user)
    {
        $record = $modelClass::findOrFail($id);
        if (! $user->hasRole('super_admin') && ! empty($user->school_id) && ! empty($record->school_id) && (string) $record->school_id !== (string) $user->school_id) {
            throw new HttpException(403, 'Akses ditolak: Data berada di luar sekolah penugasan Anda.');
        }

        return $record;
    }

    private function logAudit(?string $actorId, string $action, string $entity, ?string $entityId, ?array $oldValue, ?array $newValue, Request $request): void
    {
        try {
            AuditLog::create([
                'actor_id' => $actorId,
                'action' => $action,
                'entity' => $entity,
                'entity_id' => $entityId,
                'old_value' => $oldValue,
                'new_value' => $newValue,
                'ip' => $request->ip(),
                'user_agent' => $request->userAgent(),
            ]);
        } catch (\Throwable $e) {
            report($e);
        }
    }
}
