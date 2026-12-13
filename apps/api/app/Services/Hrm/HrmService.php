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
use App\Models\School;
use App\Models\Staff;
use App\Models\Teacher;
use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Symfony\Component\HttpKernel\Exception\HttpException;

class HrmService
{
    /**
     * Referensi Permendikdasmen No. 11 Tahun 2025 & Dapodik Info GTK (24 JP/minggu).
     */
    public const MIN_JTM_HOURS = 24;

    public const MAX_JTM_HOURS = 40;

    public const EQUIVALENCE_PRESETS = [
        ['code' => 'wakasek_kalab_kaperpus', 'label' => 'Wakil Kepala Sekolah / Kepala Perpustakaan / Kepala Lab', 'hours' => 12],
        ['code' => 'wali_kelas', 'label' => 'Wali Kelas', 'hours' => 2],
        ['code' => 'pembina_osis_ekskul', 'label' => 'Pembina OSIS / Ekstrakurikuler', 'hours' => 2],
        ['code' => 'koordinator_p5_inklusi_tppk', 'label' => 'Koordinator P5 / Inklusif / Ketua TPPK', 'hours' => 2],
        ['code' => 'guru_piket', 'label' => 'Guru Piket / Anggota TPPK', 'hours' => 1],
    ];

    private function schoolScope(User $user): ?string
    {
        return $user->hasRole('super_admin') ? null : $user->school_id;
    }

    private function computePredicate(float $score): string
    {
        return match (true) {
            $score >= 91 => 'Amat Baik',
            $score >= 76 => 'Baik',
            $score >= 61 => 'Cukup',
            default => 'Kurang',
        };
    }

    private function resolveJtmStatus(int $totalJp): string
    {
        if ($totalJp > self::MAX_JTM_HOURS) {
            return 'kelebihan_jp';
        }

        return $totalJp >= self::MIN_JTM_HOURS ? 'memenuhi' : 'kurang_jp';
    }

    public function getSummary(User $user): array
    {
        $schoolId = $this->schoolScope($user);
        $this->syncTeachersAndStaffToProfiles($schoolId);

        $profiles = EmployeeProfile::query()
            ->when($schoolId, fn ($q) => $q->where('school_id', $schoolId))
            ->get(['id', 'employee_category', 'is_certified', 'is_active']);

        $activeProfiles = $profiles->where('is_active', true);

        $expiringContracts = HrmContract::query()
            ->when($schoolId, fn ($q) => $q->where('school_id', $schoolId))
            ->whereIn('status', ['aktif', 'diperpanjang'])
            ->whereNotNull('end_date')
            ->whereDate('end_date', '>=', now()->toDateString())
            ->whereDate('end_date', '<=', now()->addDays(30)->toDateString())
            ->count();

        $workloadTotals = HrmAssignment::query()
            ->when($schoolId, fn ($q) => $q->where('school_id', $schoolId))
            ->where('status', 'aktif')
            ->selectRaw('employee_profile_id, SUM(weekly_hours + equivalence_hours) as total_jp')
            ->groupBy('employee_profile_id')
            ->pluck('total_jp', 'employee_profile_id');

        $jtmCompliant = 0;
        $jtmNonCompliant = 0;
        foreach ($workloadTotals as $empId => $totalJp) {
            if ((int) $totalJp >= self::MIN_JTM_HOURS) {
                $jtmCompliant++;
            } else {
                $jtmNonCompliant++;
            }
        }

        $latestPeriod = HrmPayroll::query()
            ->when($schoolId, fn ($q) => $q->where('school_id', $schoolId))
            ->orderByDesc('period_month')
            ->value('period_month');

        $payrollTotal = $latestPeriod
            ? (float) HrmPayroll::query()
                ->when($schoolId, fn ($q) => $q->where('school_id', $schoolId))
                ->where('period_month', $latestPeriod)
                ->sum('net_salary')
            : 0.0;

        $pendingOffboardings = HrmOffboarding::query()
            ->when($schoolId, fn ($q) => $q->where('school_id', $schoolId))
            ->where('status', 'diproses')
            ->count();

        return [
            'total_employees' => $profiles->count(),
            'active_employees' => $activeProfiles->count(),
            'inactive_employees' => $profiles->where('is_active', false)->count(),
            'certified_employees' => $activeProfiles->where('is_certified', true)->count(),
            'expiring_contracts_count' => $expiringContracts,
            'jtm_compliant_teachers' => $jtmCompliant,
            'jtm_non_compliant_teachers' => $jtmNonCompliant,
            'min_jtm_hours' => self::MIN_JTM_HOURS,
            'max_jtm_hours' => self::MAX_JTM_HOURS,
            'latest_payroll_period' => $latestPeriod,
            'total_monthly_payroll' => $payrollTotal,
            'pending_offboardings' => $pendingOffboardings,
            'equivalence_presets' => self::EQUIVALENCE_PRESETS,
        ];
    }

    public function getWorkloadRecap(User $user, ?string $academicYear = null): array
    {
        $schoolId = $this->schoolScope($user);

        $rows = HrmAssignment::with('employee:id,full_name,nip,job_title,employee_category,is_certified,is_active')
            ->when($schoolId, fn ($q) => $q->where('school_id', $schoolId))
            ->when($academicYear, fn ($q) => $q->where('academic_year_label', $academicYear))
            ->where('status', 'aktif')
            ->get()
            ->groupBy('employee_profile_id')
            ->map(function ($items) {
                $first = $items->first();
                $weekly = (int) $items->sum('weekly_hours');
                $equiv = (int) $items->sum('equivalence_hours');
                $totalJp = $weekly + $equiv;

                return [
                    'employee_profile_id' => $first->employee_profile_id,
                    'employee' => $first->employee,
                    'assignments_count' => $items->count(),
                    'total_weekly_hours' => $weekly,
                    'total_equivalence_hours' => $equiv,
                    'total_jp' => $totalJp,
                    'is_jtm_compliant' => $totalJp >= self::MIN_JTM_HOURS && $totalJp <= self::MAX_JTM_HOURS,
                    'jtm_status' => $this->resolveJtmStatus($totalJp),
                ];
            })
            ->sortBy(fn ($r) => $r['employee']?->full_name ?? '')
            ->values()
            ->all();

        return [
            'min_jtm_hours' => self::MIN_JTM_HOURS,
            'max_jtm_hours' => self::MAX_JTM_HOURS,
            'equivalence_presets' => self::EQUIVALENCE_PRESETS,
            'items' => $rows,
        ];
    }

    public function listEmployeesLookup(User $user, ?string $search = null)
    {
        $schoolId = $this->schoolScope($user);

        // Sinkronkan guru & staf yang belum memiliki EmployeeProfile agar select dropdown tidak kosong
        $this->syncTeachersAndStaffToProfiles($schoolId);

        return EmployeeProfile::query()
            ->when($schoolId, fn ($q) => $q->where('school_id', $schoolId))
            ->when($search, function ($q) use ($search) {
                $s = mb_strtolower(trim($search));
                $q->where(function ($sub) use ($s) {
                    $sub->whereRaw('LOWER(full_name) LIKE ?', ["%{$s}%"])
                        ->orWhereRaw('LOWER(COALESCE(nip, \'\')) LIKE ?', ["%{$s}%"]);
                });
            })
            ->select([
                'id', 'school_id', 'full_name', 'nip', 'nuptk', 'job_title',
                'status_upt', 'status_dapodik', 'employee_category', 'rank_grade',
                'tmt_entry', 'marital_status', 'children_count', 'phone', 'email',
                'is_certified', 'is_active',
            ])
            ->orderBy('full_name')
            ->limit(150)
            ->get();
    }

    public function updateEmployeeStatus(User $user, string $id, array $data, Request $request): EmployeeProfile
    {
        $emp = $this->findEmployeeScoped($id, $user);

        return DB::transaction(function () use ($emp, $data, $user, $request) {
            $old = $emp->toArray();

            $updates = array_filter([
                'job_title' => $data['job_title'] ?? null,
                'employee_category' => $data['employee_category'] ?? null,
                'status_upt' => $data['status_upt'] ?? null,
                'status_dapodik' => $data['status_dapodik'] ?? null,
                'rank_grade' => $data['rank_grade'] ?? null,
                'tmt_entry' => $data['tmt_entry'] ?? null,
            ], static fn ($v) => $v !== null);

            if (array_key_exists('is_certified', $data)) {
                $updates['is_certified'] = (bool) $data['is_certified'];
            }
            if (array_key_exists('is_active', $data)) {
                $updates['is_active'] = (bool) $data['is_active'];
            }

            if (! empty($updates)) {
                $emp->update($updates);
            }

            if (array_key_exists('is_active', $updates) && $emp->teacher_id) {
                $teacher = Teacher::find($emp->teacher_id);
                if ($teacher) {
                    if ($updates['is_active'] === false) {
                        $teacher->update(['status' => 'nonaktif']);
                    } elseif ($teacher->status === 'nonaktif') {
                        $teacher->update(['status' => 'tetap']);
                    }
                }
            }

            $fresh = $emp->fresh();
            $this->logAudit($user->id, 'hrm.employee_status.updated', 'EmployeeProfile', $emp->id, $old, $fresh->toArray(), $request);

            return $fresh;
        });
    }

    private function syncTeachersAndStaffToProfiles(?string $schoolId): void
    {
        Teacher::query()
            ->when($schoolId, fn ($q) => $q->where('school_id', $schoolId))
            ->get()
            ->each(function (Teacher $teacher) {
                $exists = EmployeeProfile::query()
                    ->when($teacher->school_id, fn ($sq) => $sq->where('school_id', $teacher->school_id))
                    ->where(function ($q) use ($teacher) {
                        $q->where('teacher_id', $teacher->id);
                        if ($teacher->nip) {
                            $q->orWhere('nip', $teacher->nip);
                        }
                        $q->orWhereRaw('LOWER(full_name) = ?', [mb_strtolower($teacher->full_name)]);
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
                        'employee_category' => 'guru_kepsek',
                        'phone' => $teacher->phone ?? null,
                        'is_active' => $teacher->status !== 'nonaktif',
                    ]);
                }
            });

        if (class_exists(Staff::class)) {
            Staff::query()
                ->when($schoolId, fn ($q) => $q->where('school_id', $schoolId))
                ->get()
                ->each(function (Staff $staff) {
                    $exists = EmployeeProfile::query()
                        ->when($staff->school_id, fn ($sq) => $sq->where('school_id', $staff->school_id))
                        ->where(function ($q) use ($staff) {
                            $q->where('staff_id', $staff->id);
                            if ($staff->nip) {
                                $q->orWhere('nip', $staff->nip);
                            }
                            $q->orWhereRaw('LOWER(full_name) = ?', [mb_strtolower($staff->full_name)]);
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

    // -------------------------------------------------------------------------
    // RIWAYAT PENDIDIKAN
    // -------------------------------------------------------------------------

    public function listEducations(User $user, ?string $search = null)
    {
        $schoolId = $this->schoolScope($user);

        return EmployeeEducation::with('employeeProfile:id,full_name,nip,job_title,school_id')
            ->whereHas('employeeProfile', function ($q) use ($schoolId, $search) {
                $q->when($schoolId, fn ($s) => $s->where('school_id', $schoolId))
                    ->when($search, fn ($s) => $s->whereRaw('LOWER(full_name) LIKE ?', ['%'.mb_strtolower(trim($search)).'%']));
            })
            ->orderByDesc('graduation_year')
            ->limit(100)
            ->get();
    }

    public function createEducation(User $user, array $data, Request $request): EmployeeEducation
    {
        $emp = $this->findEmployeeScoped($data['employee_profile_id'], $user);

        $item = EmployeeEducation::create([
            'employee_profile_id' => $emp->id,
            'level' => $data['level'],
            'institution_name' => $data['institution_name'],
            'entry_year' => $data['entry_year'] ?? null,
            'graduation_year' => $data['graduation_year'] ?? null,
            'front_title' => $data['front_title'] ?? null,
            'back_title' => $data['back_title'] ?? null,
            'document_url' => $data['document_url'] ?? null,
            'sort_order' => $data['sort_order'] ?? 0,
        ]);

        $this->logAudit($user->id, 'hrm.education.created', 'EmployeeEducation', $item->id, null, $item->toArray(), $request);

        return $item->load('employeeProfile:id,full_name,nip,job_title,school_id');
    }

    public function updateEducation(User $user, string $id, array $data, Request $request): EmployeeEducation
    {
        $item = $this->findProfileChildScoped(EmployeeEducation::class, $id, $user);
        $old = $item->toArray();

        $item->update(collect($data)->only([
            'level', 'institution_name', 'entry_year', 'graduation_year',
            'front_title', 'back_title', 'document_url', 'sort_order',
        ])->all());

        $fresh = $item->fresh()->load('employeeProfile:id,full_name,nip,job_title,school_id');
        $this->logAudit($user->id, 'hrm.education.updated', 'EmployeeEducation', $id, $old, $fresh->toArray(), $request);

        return $fresh;
    }

    public function deleteEducation(User $user, string $id, Request $request): void
    {
        $item = $this->findProfileChildScoped(EmployeeEducation::class, $id, $user);
        $old = $item->toArray();
        $item->delete();
        $this->logAudit($user->id, 'hrm.education.deleted', 'EmployeeEducation', $id, $old, null, $request);
    }

    // -------------------------------------------------------------------------
    // RIWAYAT PEKERJAAN & KEPANGKATAN
    // -------------------------------------------------------------------------

    public function listCareers(User $user, ?string $search = null)
    {
        $schoolId = $this->schoolScope($user);

        return EmployeeCareerHistory::with('employeeProfile:id,full_name,nip,job_title,school_id')
            ->whereHas('employeeProfile', function ($q) use ($schoolId, $search) {
                $q->when($schoolId, fn ($s) => $s->where('school_id', $schoolId))
                    ->when($search, fn ($s) => $s->whereRaw('LOWER(full_name) LIKE ?', ['%'.mb_strtolower(trim($search)).'%']));
            })
            ->orderByDesc('sk_date')
            ->orderByDesc('tier_order')
            ->limit(100)
            ->get();
    }

    public function createCareer(User $user, array $data, Request $request): EmployeeCareerHistory
    {
        $emp = $this->findEmployeeScoped($data['employee_profile_id'], $user);

        return DB::transaction(function () use ($emp, $data, $user, $request) {
            $isActive = (bool) ($data['is_active_tier'] ?? false);
            if ($isActive) {
                EmployeeCareerHistory::where('employee_profile_id', $emp->id)->update(['is_active_tier' => false]);
            }

            $item = EmployeeCareerHistory::create([
                'employee_profile_id' => $emp->id,
                'tier_order' => $data['tier_order'] ?? ($emp->careerHistories()->count() + 1),
                'tier_name' => $data['tier_name'],
                'sk_number' => $data['sk_number'] ?? null,
                'sk_date' => $data['sk_date'] ?? null,
                'issuing_institution' => $data['issuing_institution'] ?? null,
                'approving_official' => $data['approving_official'] ?? null,
                'is_active_tier' => $isActive,
                'document_url' => $data['document_url'] ?? null,
            ]);

            if ($isActive) {
                $emp->update([
                    'rank_grade' => $item->tier_name,
                    'rank_sk_number' => $item->sk_number,
                    'rank_sk_date' => $item->sk_date,
                ]);
            }

            $this->logAudit($user->id, 'hrm.career.created', 'EmployeeCareerHistory', $item->id, null, $item->toArray(), $request);

            return $item->load('employeeProfile:id,full_name,nip,job_title,school_id');
        });
    }

    public function updateCareer(User $user, string $id, array $data, Request $request): EmployeeCareerHistory
    {
        $item = $this->findProfileChildScoped(EmployeeCareerHistory::class, $id, $user);

        return DB::transaction(function () use ($item, $id, $data, $user, $request) {
            $old = $item->toArray();
            $isActive = array_key_exists('is_active_tier', $data) ? (bool) $data['is_active_tier'] : $item->is_active_tier;

            if ($isActive) {
                EmployeeCareerHistory::where('employee_profile_id', $item->employee_profile_id)
                    ->where('id', '!=', $item->id)
                    ->update(['is_active_tier' => false]);
            }

            $item->update(collect($data)->only([
                'tier_order', 'tier_name', 'sk_number', 'sk_date',
                'issuing_institution', 'approving_official', 'is_active_tier', 'document_url',
            ])->all());

            if ($isActive && $item->employeeProfile) {
                $item->employeeProfile->update([
                    'rank_grade' => $item->tier_name,
                    'rank_sk_number' => $item->sk_number,
                    'rank_sk_date' => $item->sk_date,
                ]);
            }

            $fresh = $item->fresh()->load('employeeProfile:id,full_name,nip,job_title,school_id');
            $this->logAudit($user->id, 'hrm.career.updated', 'EmployeeCareerHistory', $id, $old, $fresh->toArray(), $request);

            return $fresh;
        });
    }

    public function deleteCareer(User $user, string $id, Request $request): void
    {
        $item = $this->findProfileChildScoped(EmployeeCareerHistory::class, $id, $user);
        $old = $item->toArray();
        $item->delete();
        $this->logAudit($user->id, 'hrm.career.deleted', 'EmployeeCareerHistory', $id, $old, null, $request);
    }

    // -------------------------------------------------------------------------
    // SERTIFIKASI & PELATIHAN
    // -------------------------------------------------------------------------

    public function listCertifications(User $user, ?string $search = null)
    {
        $schoolId = $this->schoolScope($user);

        return EmployeeCertification::with('employeeProfile:id,full_name,nip,job_title,school_id')
            ->whereHas('employeeProfile', function ($q) use ($schoolId, $search) {
                $q->when($schoolId, fn ($s) => $s->where('school_id', $schoolId))
                    ->when($search, fn ($s) => $s->whereRaw('LOWER(full_name) LIKE ?', ['%'.mb_strtolower(trim($search)).'%']));
            })
            ->orderByDesc('valid_from')
            ->limit(100)
            ->get();
    }

    public function createCertification(User $user, array $data, Request $request): EmployeeCertification
    {
        $emp = $this->findEmployeeScoped($data['employee_profile_id'], $user);

        return DB::transaction(function () use ($emp, $data, $user, $request) {
            $item = EmployeeCertification::create([
                'employee_profile_id' => $emp->id,
                'certification_type' => $data['certification_type'],
                'study_field' => $data['study_field'] ?? null,
                'certificate_number' => $data['certificate_number'] ?? null,
                'nrg' => $data['nrg'] ?? null,
                'participant_number' => $data['participant_number'] ?? null,
                'issuing_institution' => $data['issuing_institution'] ?? null,
                'valid_from' => $data['valid_from'] ?? null,
                'valid_until' => $data['valid_until'] ?? null,
                'qualification' => $data['qualification'] ?? null,
                'document_url' => $data['document_url'] ?? null,
            ]);

            $emp->update(['is_certified' => true]);
            $this->logAudit($user->id, 'hrm.certification.created', 'EmployeeCertification', $item->id, null, $item->toArray(), $request);

            return $item->load('employeeProfile:id,full_name,nip,job_title,school_id');
        });
    }

    public function updateCertification(User $user, string $id, array $data, Request $request): EmployeeCertification
    {
        $item = $this->findProfileChildScoped(EmployeeCertification::class, $id, $user);
        $old = $item->toArray();

        $item->update(collect($data)->only([
            'certification_type', 'study_field', 'certificate_number', 'nrg',
            'participant_number', 'issuing_institution', 'valid_from', 'valid_until',
            'qualification', 'document_url',
        ])->all());

        $fresh = $item->fresh()->load('employeeProfile:id,full_name,nip,job_title,school_id');
        $this->logAudit($user->id, 'hrm.certification.updated', 'EmployeeCertification', $id, $old, $fresh->toArray(), $request);

        return $fresh;
    }

    public function deleteCertification(User $user, string $id, Request $request): void
    {
        $item = $this->findProfileChildScoped(EmployeeCertification::class, $id, $user);
        $emp = $item->employeeProfile;
        $old = $item->toArray();

        DB::transaction(function () use ($item, $emp, $id, $old, $user, $request) {
            $item->delete();
            if ($emp) {
                $emp->update(['is_certified' => $emp->certifications()->exists()]);
            }
            $this->logAudit($user->id, 'hrm.certification.deleted', 'EmployeeCertification', $id, $old, null, $request);
        });
    }

    // -------------------------------------------------------------------------
    // KONTRAK KERJA & SK PENGANGKATAN
    // -------------------------------------------------------------------------

    public function listContracts(User $user, array $filters)
    {
        $schoolId = $this->schoolScope($user);
        $search = ! empty($filters['search']) ? mb_strtolower(trim((string) $filters['search'])) : null;

        return HrmContract::with('employee:id,full_name,nip,job_title')
            ->when($schoolId, fn ($q) => $q->where('school_id', $schoolId))
            ->when(! empty($filters['record_type']), fn ($q) => $q->where('record_type', $filters['record_type']))
            ->when(! empty($filters['status']), fn ($q) => $q->where('status', $filters['status']))
            ->when($search, function ($q) use ($search) {
                $q->where(function ($sub) use ($search) {
                    $sub->whereRaw('LOWER(number) LIKE ?', ["%{$search}%"])
                        ->orWhereRaw('LOWER(title) LIKE ?', ["%{$search}%"])
                        ->orWhereHas('employee', fn ($eq) => $eq->whereRaw('LOWER(full_name) LIKE ?', ["%{$search}%"]));
                });
            })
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

    public function updateContract(User $user, string $id, array $data, Request $request): HrmContract
    {
        $item = $this->findScoped(HrmContract::class, $id, $user);
        $old = $item->toArray();

        $item->update(collect($data)->only([
            'record_type', 'number', 'title', 'start_date', 'end_date', 'issuer', 'status', 'notes',
        ])->all());

        $fresh = $item->fresh()->load('employee:id,full_name,nip,job_title');
        $this->logAudit($user->id, 'hrm.contract.updated', 'HrmContract', $id, $old, $fresh->toArray(), $request);

        return $fresh;
    }

    public function deleteContract(User $user, string $id, Request $request): void
    {
        $item = $this->findScoped(HrmContract::class, $id, $user);
        $old = $item->toArray();
        $item->delete();
        $this->logAudit($user->id, 'hrm.contract.deleted', 'HrmContract', $id, $old, null, $request);
    }

    // -------------------------------------------------------------------------
    // PENUGASAN & BEBAN KERJA GURU
    // -------------------------------------------------------------------------

    public function listAssignments(User $user, array $filters = [])
    {
        $schoolId = $this->schoolScope($user);
        $search = ! empty($filters['search']) ? mb_strtolower(trim((string) $filters['search'])) : null;

        $paginator = HrmAssignment::with('employee:id,full_name,nip,job_title')
            ->when($schoolId, fn ($q) => $q->where('school_id', $schoolId))
            ->when(! empty($filters['academic_year_label']), fn ($q) => $q->where('academic_year_label', $filters['academic_year_label']))
            ->when($search, function ($q) use ($search) {
                $q->where(function ($sub) use ($search) {
                    $sub->whereRaw('LOWER(role_or_subject) LIKE ?', ["%{$search}%"])
                        ->orWhereHas('employee', fn ($eq) => $eq->whereRaw('LOWER(full_name) LIKE ?', ["%{$search}%"]));
                });
            })
            ->orderByDesc('created_at')
            ->paginate(20);

        $empTotals = HrmAssignment::query()
            ->when($schoolId, fn ($q) => $q->where('school_id', $schoolId))
            ->where('status', 'aktif')
            ->selectRaw('employee_profile_id, SUM(weekly_hours + equivalence_hours) as total_jp')
            ->groupBy('employee_profile_id')
            ->pluck('total_jp', 'employee_profile_id');

        $paginator->getCollection()->transform(function (HrmAssignment $assignment) use ($empTotals) {
            $empTotal = (int) ($empTotals[$assignment->employee_profile_id] ?? ($assignment->weekly_hours + $assignment->equivalence_hours));
            $assignment->setAttribute('employee_total_jp', $empTotal);
            $assignment->setAttribute('jtm_status', $this->resolveJtmStatus($empTotal));

            return $assignment;
        });

        return $paginator;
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

    public function updateAssignment(User $user, string $id, array $data, Request $request): HrmAssignment
    {
        $item = $this->findScoped(HrmAssignment::class, $id, $user);
        $old = $item->toArray();

        $item->update(collect($data)->only([
            'academic_year_label', 'role_or_subject', 'weekly_hours', 'equivalence_hours', 'status', 'notes',
        ])->all());

        $fresh = $item->fresh()->load('employee:id,full_name,nip,job_title');
        $this->logAudit($user->id, 'hrm.assignment.updated', 'HrmAssignment', $id, $old, $fresh->toArray(), $request);

        return $fresh;
    }

    public function deleteAssignment(User $user, string $id, Request $request): void
    {
        $item = $this->findScoped(HrmAssignment::class, $id, $user);
        $old = $item->toArray();
        $item->delete();
        $this->logAudit($user->id, 'hrm.assignment.deleted', 'HrmAssignment', $id, $old, null, $request);
    }

    // -------------------------------------------------------------------------
    // PENILAIAN KINERJA (PKG / SKP)
    // -------------------------------------------------------------------------

    public function listPerformanceReviews(User $user, array $filters = [])
    {
        $schoolId = $this->schoolScope($user);
        $search = ! empty($filters['search']) ? mb_strtolower(trim((string) $filters['search'])) : null;

        return HrmPerformanceReview::with('employee:id,full_name,nip,job_title')
            ->when($schoolId, fn ($q) => $q->where('school_id', $schoolId))
            ->when($search, function ($q) use ($search) {
                $q->where(function ($sub) use ($search) {
                    $sub->whereRaw('LOWER(period_label) LIKE ?', ["%{$search}%"])
                        ->orWhereHas('employee', fn ($eq) => $eq->whereRaw('LOWER(full_name) LIKE ?', ["%{$search}%"]));
                });
            })
            ->orderByDesc('created_at')
            ->paginate(20);
    }

    public function createPerformanceReview(User $user, array $data, Request $request): HrmPerformanceReview
    {
        $emp = $this->findEmployeeScoped($data['employee_profile_id'], $user);
        $score = (float) $data['score'];

        $item = HrmPerformanceReview::create([
            'school_id' => $emp->school_id ?? $user->school_id,
            'employee_profile_id' => $emp->id,
            'period_label' => $data['period_label'],
            'score' => $score,
            'predicate' => ! empty($data['predicate']) ? $data['predicate'] : $this->computePredicate($score),
            'reviewer_name' => $data['reviewer_name'] ?? 'Kepala Sekolah',
            'reviewed_at' => $data['reviewed_at'] ?? now()->toDateString(),
            'notes' => $data['notes'] ?? null,
            'created_by' => $user->id,
        ]);

        $this->logAudit($user->id, 'hrm.performance_review.created', 'HrmPerformanceReview', $item->id, null, $item->toArray(), $request);

        return $item->load('employee:id,full_name,nip,job_title');
    }

    public function updatePerformanceReview(User $user, string $id, array $data, Request $request): HrmPerformanceReview
    {
        $item = $this->findScoped(HrmPerformanceReview::class, $id, $user);
        $old = $item->toArray();

        $updates = collect($data)->only([
            'period_label', 'score', 'predicate', 'reviewer_name', 'reviewed_at', 'notes',
        ])->all();

        if (isset($updates['score']) && empty($updates['predicate'])) {
            $updates['predicate'] = $this->computePredicate((float) $updates['score']);
        }

        $item->update($updates);

        $fresh = $item->fresh()->load('employee:id,full_name,nip,job_title');
        $this->logAudit($user->id, 'hrm.performance_review.updated', 'HrmPerformanceReview', $id, $old, $fresh->toArray(), $request);

        return $fresh;
    }

    public function deletePerformanceReview(User $user, string $id, Request $request): void
    {
        $item = $this->findScoped(HrmPerformanceReview::class, $id, $user);
        $old = $item->toArray();
        $item->delete();
        $this->logAudit($user->id, 'hrm.performance_review.deleted', 'HrmPerformanceReview', $id, $old, null, $request);
    }

    // -------------------------------------------------------------------------
    // PENGGAJIAN & TUNJANGAN + SLIP GAJI PDF
    // -------------------------------------------------------------------------

    public function listPayrolls(User $user, array $filters = [])
    {
        $schoolId = $this->schoolScope($user);
        $search = ! empty($filters['search']) ? mb_strtolower(trim((string) $filters['search'])) : null;

        return HrmPayroll::with('employee:id,full_name,nip,job_title,status_upt')
            ->when($schoolId, fn ($q) => $q->where('school_id', $schoolId))
            ->when(! empty($filters['period_month']), fn ($q) => $q->where('period_month', $filters['period_month']))
            ->when(! empty($filters['status']), fn ($q) => $q->where('status', $filters['status']))
            ->when($search, function ($q) use ($search) {
                $q->where(function ($sub) use ($search) {
                    $sub->whereRaw('LOWER(period_month) LIKE ?', ["%{$search}%"])
                        ->orWhereHas('employee', fn ($eq) => $eq->whereRaw('LOWER(full_name) LIKE ?', ["%{$search}%"]));
                });
            })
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

        return $item->load('employee:id,full_name,nip,job_title,status_upt');
    }

    public function updatePayroll(User $user, string $id, array $data, Request $request): HrmPayroll
    {
        $item = $this->findScoped(HrmPayroll::class, $id, $user);
        $old = $item->toArray();

        $base = array_key_exists('base_salary', $data) ? (float) $data['base_salary'] : (float) $item->base_salary;
        $allow = array_key_exists('allowances', $data) ? (float) $data['allowances'] : (float) $item->allowances;
        $deduct = array_key_exists('deductions', $data) ? (float) $data['deductions'] : (float) $item->deductions;

        $item->update([
            'period_month' => $data['period_month'] ?? $item->period_month,
            'base_salary' => $base,
            'allowances' => $allow,
            'deductions' => $deduct,
            'net_salary' => max(0, $base + $allow - $deduct),
            'status' => $data['status'] ?? $item->status,
            'notes' => array_key_exists('notes', $data) ? $data['notes'] : $item->notes,
        ]);

        $fresh = $item->fresh()->load('employee:id,full_name,nip,job_title,status_upt');
        $this->logAudit($user->id, 'hrm.payroll.updated', 'HrmPayroll', $id, $old, $fresh->toArray(), $request);

        return $fresh;
    }

    public function deletePayroll(User $user, string $id, Request $request): void
    {
        $item = $this->findScoped(HrmPayroll::class, $id, $user);
        $old = $item->toArray();
        $item->delete();
        $this->logAudit($user->id, 'hrm.payroll.deleted', 'HrmPayroll', $id, $old, null, $request);
    }

    public function findPayrollForPdf(User $user, string $id, Request $request): array
    {
        $payroll = $this->findScoped(HrmPayroll::class, $id, $user);
        $payroll->load('employee');

        $schoolName = null;
        if ($payroll->school_id) {
            $schoolName = School::where('id', $payroll->school_id)->value('name');
        }

        $this->logAudit($user->id, 'hrm.payroll.pdf_downloaded', 'HrmPayroll', $payroll->id, null, [
            'period_month' => $payroll->period_month,
            'employee_profile_id' => $payroll->employee_profile_id,
        ], $request);

        return [$payroll, $payroll->employee, $schoolName];
    }

    // -------------------------------------------------------------------------
    // PENSIUN, MUTASI & PEMBERHENTIAN
    // -------------------------------------------------------------------------

    public function listOffboardings(User $user, array $filters = [])
    {
        $schoolId = $this->schoolScope($user);
        $search = ! empty($filters['search']) ? mb_strtolower(trim((string) $filters['search'])) : null;

        return HrmOffboarding::with('employee:id,full_name,nip,job_title,is_active')
            ->when($schoolId, fn ($q) => $q->where('school_id', $schoolId))
            ->when($search, function ($q) use ($search) {
                $q->where(function ($sub) use ($search) {
                    $sub->whereRaw('LOWER(COALESCE(sk_number, \'\')) LIKE ?', ["%{$search}%"])
                        ->orWhereHas('employee', fn ($eq) => $eq->whereRaw('LOWER(full_name) LIKE ?', ["%{$search}%"]));
                });
            })
            ->orderByDesc('effective_date')
            ->paginate(20);
    }

    public function createOffboarding(User $user, array $data, Request $request): HrmOffboarding
    {
        $emp = $this->findEmployeeScoped($data['employee_profile_id'], $user);

        return DB::transaction(function () use ($emp, $data, $user, $request) {
            $status = $data['status'] ?? 'diproses';
            $item = HrmOffboarding::create([
                'school_id' => $emp->school_id ?? $user->school_id,
                'employee_profile_id' => $emp->id,
                'offboarding_type' => $data['offboarding_type'],
                'effective_date' => $data['effective_date'],
                'sk_number' => $data['sk_number'] ?? null,
                'reason' => $data['reason'] ?? null,
                'status' => $status,
                'created_by' => $user->id,
            ]);

            if ($status === 'selesai') {
                $this->syncEmployeeOffboardingStatus($emp, false);
            }

            $this->logAudit($user->id, 'hrm.offboarding.created', 'HrmOffboarding', $item->id, null, $item->toArray(), $request);

            return $item->load('employee:id,full_name,nip,job_title,is_active');
        });
    }

    public function updateOffboarding(User $user, string $id, array $data, Request $request): HrmOffboarding
    {
        $item = $this->findScoped(HrmOffboarding::class, $id, $user);

        return DB::transaction(function () use ($item, $id, $data, $user, $request) {
            $old = $item->toArray();

            $item->update(collect($data)->only([
                'offboarding_type', 'effective_date', 'sk_number', 'reason', 'status',
            ])->all());

            $emp = EmployeeProfile::find($item->employee_profile_id);
            if ($emp && array_key_exists('status', $data)) {
                if ($data['status'] === 'selesai') {
                    $this->syncEmployeeOffboardingStatus($emp, false);
                } elseif ($old['status'] === 'selesai' && $data['status'] === 'diproses') {
                    $this->syncEmployeeOffboardingStatus($emp, true);
                }
            }

            $fresh = $item->fresh()->load('employee:id,full_name,nip,job_title,is_active');
            $this->logAudit($user->id, 'hrm.offboarding.updated', 'HrmOffboarding', $id, $old, $fresh->toArray(), $request);

            return $fresh;
        });
    }

    public function deleteOffboarding(User $user, string $id, Request $request): void
    {
        $item = $this->findScoped(HrmOffboarding::class, $id, $user);
        $old = $item->toArray();
        $item->delete();
        $this->logAudit($user->id, 'hrm.offboarding.deleted', 'HrmOffboarding', $id, $old, null, $request);
    }

    private function syncEmployeeOffboardingStatus(EmployeeProfile $emp, bool $isActive): void
    {
        $emp->update(['is_active' => $isActive]);

        $userIds = [];
        if ($emp->teacher_id) {
            $teacher = Teacher::find($emp->teacher_id);
            if ($teacher) {
                $teacher->update(['status' => $isActive ? 'tetap' : 'nonaktif']);
                if ($teacher->user_id) {
                    $userIds[] = $teacher->user_id;
                }
            }
        }
        if ($emp->staff_id) {
            $staff = Staff::find($emp->staff_id);
            if ($staff && $staff->user_id) {
                $userIds[] = $staff->user_id;
            }
        }

        if (! empty($userIds)) {
            User::whereIn('id', array_unique($userIds))->update([
                'status' => $isActive ? 'active' : 'inactive',
            ]);
        }
    }

    // -------------------------------------------------------------------------
    // KELUARGA PEGAWAI
    // -------------------------------------------------------------------------

    public function listFamilies(User $user, ?string $search = null)
    {
        $schoolId = $this->schoolScope($user);
        $this->syncTeachersAndStaffToProfiles($schoolId);

        return EmployeeProfile::with(['familyMembers' => fn ($q) => $q->orderBy('child_order')->orderBy('full_name')])
            ->when($schoolId, fn ($q) => $q->where('school_id', $schoolId))
            ->when($search, fn ($q) => $q->where(function ($sub) use ($search) {
                $s = mb_strtolower(trim($search));
                $sub->whereRaw('LOWER(full_name) LIKE ?', ["%{$s}%"])
                    ->orWhereRaw('LOWER(COALESCE(nip, \'\')) LIKE ?', ["%{$s}%"]);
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

            $this->syncFamilyProfileMetadata($emp, $data);
            $this->logAudit($user->id, 'hrm.family.created', 'EmployeeFamilyMember', $member->id, null, $member->toArray(), $request);

            return $member;
        });
    }

    public function updateFamilyMember(User $user, string $id, array $data, Request $request): EmployeeFamilyMember
    {
        $member = $this->findProfileChildScoped(EmployeeFamilyMember::class, $id, $user);

        return DB::transaction(function () use ($member, $id, $data, $user, $request) {
            $old = $member->toArray();

            $member->update(collect($data)->only([
                'full_name', 'relationship', 'child_order', 'gender',
                'birth_place', 'birth_date', 'education_level', 'occupation',
            ])->all());

            if ($member->employeeProfile) {
                $this->syncFamilyProfileMetadata($member->employeeProfile, $data);
            }

            $fresh = $member->fresh();
            $this->logAudit($user->id, 'hrm.family.updated', 'EmployeeFamilyMember', $id, $old, $fresh->toArray(), $request);

            return $fresh;
        });
    }

    public function deleteFamilyMember(User $user, string $id, Request $request): void
    {
        $member = $this->findProfileChildScoped(EmployeeFamilyMember::class, $id, $user);
        $emp = $member->employeeProfile;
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

    private function syncFamilyProfileMetadata(EmployeeProfile $emp, array $data): void
    {
        $profileUpdates = [];
        if (! empty($data['marital_status'])) {
            $profileUpdates['marital_status'] = $data['marital_status'];
        }
        if (strtolower((string) ($data['relationship'] ?? '')) === 'pasangan' && ! empty($data['full_name'])) {
            $profileUpdates['spouse_name'] = $data['full_name'];
            if (! empty($data['occupation'])) {
                $profileUpdates['spouse_occupation'] = $data['occupation'];
            }
        }
        $profileUpdates['children_count'] = $emp->familyMembers()
            ->whereRaw('LOWER(relationship) = ?', ['anak'])
            ->count();

        if (! empty($profileUpdates)) {
            $emp->update($profileUpdates);
        }
    }

    private function findEmployeeScoped(string $id, User $user): EmployeeProfile
    {
        $emp = EmployeeProfile::findOrFail($id);
        if (! $user->hasRole('super_admin') && ! empty($user->school_id) && ! empty($emp->school_id) && (string) $emp->school_id !== (string) $user->school_id) {
            throw new HttpException(403, 'Akses ditolak: Pegawai berada di luar sekolah penugasan Anda.');
        }

        return $emp;
    }

    private function findProfileChildScoped(string $modelClass, string $id, User $user)
    {
        $record = $modelClass::with('employeeProfile')->findOrFail($id);
        $emp = $record->employeeProfile;
        if ($emp && ! $user->hasRole('super_admin') && ! empty($user->school_id) && ! empty($emp->school_id) && (string) $emp->school_id !== (string) $user->school_id) {
            throw new HttpException(403, 'Akses ditolak: Data pegawai berada di luar sekolah penugasan Anda.');
        }

        return $record;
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
