<?php

namespace App\Services\Master;

use App\Models\AuditLog;
use App\Models\EmployeeCareerHistory;
use App\Models\EmployeeCertification;
use App\Models\EmployeeEducation;
use App\Models\EmployeeFamilyMember;
use App\Models\EmployeeProfile;
use App\Models\School;
use App\Models\Staff;
use App\Models\Teacher;
use App\Models\User;
use App\Services\SiteSettingService;
use App\Support\PaginationHelper;
use Barryvdh\DomPDF\Facade\Pdf;
use Carbon\Carbon;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Symfony\Component\HttpKernel\Exception\HttpException;

class EmployeeBukuIndukService
{
    public const TIERS = [
        1 => '1. Guru / Pegawai Kontrak',
        2 => '2. Guru / Pegawai CGTT / CPTT',
        3 => '3. Guru / Pegawai GTT / PTT',
        4 => '4. Guru / Pegawai CGT / CPT',
        5 => '5. Guru / Pegawai GT / PT (Tetap)',
    ];

    public function __construct(
        protected SiteSettingService $siteSettingService
    ) {}

    /**
     * Daftar pegawai terpadu (Guru & Tendik) dengan paginasi, pencarian, dan ringkasan KPI.
     */
    public function listEmployees(Request $request): array
    {
        $user = $request->user();
        $schoolId = $user?->school_id;
        $limit = PaginationHelper::clamp($request->query('limit'), 25);
        $q = trim((string) $request->query('q', ''));
        $category = trim((string) $request->query('category', ''));
        $statusUpt = trim((string) $request->query('status_upt', ''));
        $statusDapodik = trim((string) $request->query('status_dapodik', ''));
        $certified = $request->query('is_certified');
        $education = trim((string) $request->query('latest_education', ''));

        $baseQuery = EmployeeProfile::query()
            ->when($schoolId && ! $user?->hasRole('super_admin'), fn ($qry) => $qry->where('school_id', $schoolId))
            ->where('is_active', true);

        $allForKpi = (clone $baseQuery)->get([
            'id', 'gender', 'status_upt', 'status_dapodik', 'is_certified',
        ]);

        $filteredQuery = (clone $baseQuery)->orderBy('full_name');
        if ($category !== '') {
            $filteredQuery->where('employee_category', $category);
        }
        if ($statusUpt !== '') {
            $filteredQuery->where('status_upt', $statusUpt);
        }
        if ($statusDapodik !== '') {
            $filteredQuery->where('status_dapodik', $statusDapodik);
        }
        if ($certified !== null && $certified !== '') {
            $filteredQuery->where('is_certified', filter_var($certified, FILTER_VALIDATE_BOOLEAN));
        }
        if ($education !== '') {
            $filteredQuery->where('latest_education', $education);
        }
        if ($q !== '') {
            $lowerQ = '%'.strtolower($q).'%';
            $filteredQuery->where(function ($sub) use ($q, $lowerQ) {
                $sub->whereRaw('LOWER(full_name) LIKE ?', [$lowerQ])
                    ->orWhereRaw('LOWER(COALESCE(job_title, \'\')) LIKE ?', [$lowerQ])
                    ->orWhere('nip', 'like', "%{$q}%")
                    ->orWhere('nuptk', 'like', "%{$q}%")
                    ->orWhere('niy_nigk', 'like', "%{$q}%");
            });
        }

        $paginated = $filteredQuery->paginate($limit);
        $today = Carbon::now('Asia/Jakarta');

        $rows = collect($paginated->items())->map(function (EmployeeProfile $emp) use ($today) {
            $age = $emp->birth_date ? (int) $emp->birth_date->diffInYears($today) : null;
            $tenure = $emp->tmt_entry ? (int) $emp->tmt_entry->diffInYears($today) : null;

            return [
                'id' => $emp->id,
                'teacher_id' => $emp->teacher_id,
                'staff_id' => $emp->staff_id,
                'employee_category' => $emp->employee_category,
                'full_name' => $emp->full_name,
                'gender' => $emp->gender,
                'birth_place' => $emp->birth_place,
                'birth_date' => $emp->birth_date?->format('Y-m-d'),
                'age' => $age,
                'marital_status' => $emp->marital_status,
                'latest_education' => $emp->latest_education,
                'status_dapodik' => $emp->status_dapodik,
                'status_upt' => $emp->status_upt,
                'nip' => $emp->nip,
                'niy_nigk' => $emp->niy_nigk,
                'nuptk' => $emp->nuptk,
                'job_title' => $emp->job_title,
                'tmt_entry' => $emp->tmt_entry?->format('Y-m-d'),
                'tenure_years' => $tenure,
                'is_certified' => $emp->is_certified,
                'phone' => $emp->phone,
                'email' => $emp->email,
                'domicile_city' => $emp->domicile_city,
                'is_active' => $emp->is_active,
            ];
        })->values()->all();

        $total = $allForKpi->count();
        $male = $allForKpi->where('gender', 'L')->count();
        $female = $allForKpi->where('gender', 'P')->count();
        $gtPt = $allForKpi->where('status_upt', 'GT/PT')->count();
        $certifiedCount = $allForKpi->where('is_certified', true)->count();

        return [
            'summary' => [
                'total' => $total,
                'male' => $male,
                'female' => $female,
                'gt_pt_count' => $gtPt,
                'non_tetap_count' => $total - $gtPt,
                'certified_count' => $certifiedCount,
                'certified_pct' => $total > 0 ? round(($certifiedCount / $total) * 100, 1) : 0,
            ],
            'data' => $rows,
            'meta' => [
                'page' => $paginated->currentPage(),
                'limit' => $paginated->perPage(),
                'total' => $paginated->total(),
                'totalPages' => $paginated->lastPage(),
            ],
        ];
    }

    /**
     * Detail lengkap Lembar Buku Induk & Riwayat Pegawai (setara tab Buku Induk & Riwayat Pegawai).
     */
    public function getBukuInduk(string $id, Request $request, bool $forPdf = false): array
    {
        $emp = EmployeeProfile::with([
            'educations',
            'careerHistories',
            'certifications',
            'familyMembers',
        ])
            ->where(function ($q) use ($id) {
                $q->where('id', $id)
                    ->orWhere('teacher_id', $id)
                    ->orWhere('staff_id', $id);
            })
            ->firstOrFail();

        $user = $request->user();
        if ($user?->school_id && ! $user->hasRole('super_admin') && $emp->school_id && $emp->school_id !== $user->school_id) {
            abort(403, 'Akses lintas sekolah ditolak.');
        }

        $unmasked = $user && ($user->hasRole(['super_admin', 'admin_tu', 'principal']) || $user->hasPermission('master.teacher.manage'));
        $today = Carbon::now('Asia/Jakarta');

        $age = $emp->birth_date ? (int) $emp->birth_date->diffInYears($today) : null;
        $tenureDiff = $emp->tmt_entry ? $emp->tmt_entry->diff($today) : null;
        $tenureLabel = $tenureDiff ? "{$tenureDiff->y} Tahun {$tenureDiff->m} Bulan {$tenureDiff->d} Hari" : '-';

        $careerByTier = $emp->careerHistories->keyBy('tier_order');
        $careerRows = [];
        foreach (self::TIERS as $order => $tierName) {
            $rec = $careerByTier->get($order);
            $careerRows[] = [
                'tier_order' => $order,
                'tier_name' => $tierName,
                'sk_number' => $rec?->sk_number ?? '-',
                'sk_date' => $rec?->sk_date?->format('d/m/Y') ?? '-',
                'issuing_institution' => $rec?->issuing_institution ?? '-',
                'approving_official' => $rec?->approving_official ?? '-',
                'status_label' => $rec ? ($rec->is_active_tier ? 'Tingkat Aktif' : 'Non-Aktif') : '-',
                'is_active_tier' => (bool) ($rec?->is_active_tier ?? false),
                'document_url' => $rec?->document_url,
            ];
        }

        $familyRows = $emp->familyMembers->map(function ($m) use ($today, $unmasked) {
            $childAge = $m->birth_date ? (int) $m->birth_date->diffInYears($today) : null;
            $allowanceStatus = $childAge === null
                ? '-'
                : ($childAge <= 21 ? 'Layak Tunjangan (<= 21 Th)' : 'Tidak Layak (> 21 Th)');

            return [
                'id' => $m->id,
                'child_order' => $m->child_order,
                'full_name' => $m->full_name,
                'relationship' => $m->relationship,
                'education_level' => $m->education_level ?? '-',
                'nik' => $this->maskOrShow($m->nik_enc, $unmasked),
                'nisn' => $m->nisn ?? '-',
                'gender' => $m->gender === 'L' ? 'Laki-laki' : ($m->gender === 'P' ? 'Perempuan' : ($m->gender ?? '-')),
                'birth_place' => $m->birth_place ?? '-',
                'birth_date' => $m->birth_date?->format('d/m/Y') ?? '-',
                'age' => $childAge,
                'allowance_status' => $allowanceStatus,
                'occupation' => $m->occupation ?? '-',
                'parent_name' => $m->parent_name ?? '-',
                'document_url' => $m->document_url,
            ];
        })->values()->all();

        $payload = [
            'id' => $emp->id,
            'full_name' => $emp->full_name,
            'ktp_name' => $emp->ktp_name,
            'employee_category' => $emp->employee_category,
            'job_title' => $emp->job_title ?? '-',
            'status_upt' => $emp->status_upt ?? '-',
            'status_dapodik' => $emp->status_dapodik ?? '-',
            'latest_education' => $emp->latest_education ?? '-',
            'is_certified' => $emp->is_certified,
            'tmt_entry' => $emp->tmt_entry?->format('d/m/Y') ?? '-',
            'tenure_label' => $tenureLabel,
            'age' => $age,
            'retirement_note' => ($age !== null && $age >= 58) ? 'Memasuki Masa Pensiun' : 'Aktif Produktif',
            'demographics' => [
                'nik' => $this->maskOrShow($emp->nik_enc, $unmasked),
                'kk_number' => $this->maskOrShow($emp->kk_number_enc, $unmasked),
                'birth_place' => $emp->birth_place ?? '-',
                'birth_date' => $emp->birth_date?->format('d/m/Y') ?? '-',
                'gender_label' => $emp->gender === 'P' ? 'Perempuan' : 'Laki-Laki',
                'religion' => $emp->religion ?? '-',
                'mother_name' => $emp->mother_name ?? '-',
                'marital_status' => $emp->marital_status ?? '-',
                'children_count' => $emp->children_count,
                'spouse_name' => $emp->spouse_name ?? '-',
                'spouse_nip' => $emp->spouse_nip ?? '-',
                'spouse_occupation' => $emp->spouse_occupation ?? '-',
                'spouse_nik' => $this->maskOrShow($emp->spouse_nik_enc, $unmasked),
                'spouse_birth_info' => $emp->spouse_birth_info ?? '-',
                'spouse_phone' => $emp->spouse_phone ?? '-',
                'ktp_address_full' => $this->formatFullAddress(
                    $emp->ktp_address,
                    $emp->ktp_rt_rw,
                    $emp->ktp_dusun,
                    $emp->ktp_village,
                    $emp->ktp_district,
                    $emp->ktp_city,
                    $emp->ktp_province,
                    $emp->ktp_postal_code
                ),
                'domicile_address_full' => $this->formatFullAddress(
                    $emp->domicile_address,
                    $emp->domicile_rt_rw,
                    $emp->domicile_dusun,
                    $emp->domicile_village,
                    $emp->domicile_district,
                    $emp->domicile_city,
                    $emp->domicile_province,
                    $emp->domicile_postal_code
                ),
            ],
            'other_data' => [
                'email' => $emp->email ?? '-',
                'phone' => $emp->phone ?? '-',
                'home_phone' => $emp->home_phone ?? '-',
                'bank_name' => $emp->bank_name ?? '-',
                'bank_account_holder' => $emp->bank_account_holder ?? '-',
                'bank_account_no' => $this->maskOrShow($emp->bank_account_no_enc, $unmasked),
                'work_location' => $emp->work_location ?? '-',
                'tax_name' => $emp->tax_name ?? '-',
                'npwp' => $this->maskOrShow($emp->npwp_enc, $unmasked),
                'bpjs_kesehatan' => $this->maskOrShow($emp->bpjs_kesehatan_enc, $unmasked),
                'bpjs_ketenagakerjaan' => $this->maskOrShow($emp->bpjs_ketenagakerjaan_enc, $unmasked),
                'height_cm' => $emp->height_cm,
                'weight_kg' => $emp->weight_kg,
                'nip' => $emp->nip ?? '-',
                'niy_nigk' => $emp->niy_nigk ?? '-',
                'nuptk' => $emp->nuptk ?? '-',
                'nrg' => $emp->nrg ?? '-',
                'rank_grade' => $emp->rank_grade ?? '-',
                'rank_sk_number' => $emp->rank_sk_number ?? '-',
                'rank_sk_date' => $emp->rank_sk_date?->format('d/m/Y') ?? '-',
                'rank_issuer' => $emp->rank_issuer ?? '-',
                'rank_signer' => $emp->rank_signer ?? '-',
                'has_principal_license' => $emp->has_principal_license,
                'nukks_number' => $emp->nukks_number ?? '-',
                'lab_skill' => $emp->lab_skill ?? '-',
                'abk_skill' => $emp->abk_skill ?? '-',
                'braille_skill' => $emp->braille_skill ?? 'Tidak',
                'sign_language_skill' => $emp->sign_language_skill ?? 'Tidak',
                'additional_duties' => $emp->additional_duties ?? [],
                'document_links' => $emp->document_links ?? [],
            ],
            'educations' => $emp->educations->map(fn ($ed) => [
                'level' => $ed->level,
                'institution_name' => $ed->institution_name,
                'entry_year' => $ed->entry_year ?? '-',
                'graduation_year' => $ed->graduation_year ?? '-',
                'front_title' => $ed->front_title ?? '-',
                'back_title' => $ed->back_title ?? '-',
                'document_url' => $ed->document_url,
            ])->values()->all(),
            'career_histories' => $careerRows,
            'certifications' => $emp->certifications->map(fn ($cert) => [
                'certification_type' => $cert->certification_type,
                'study_field' => $cert->study_field ?? '-',
                'certificate_number' => $cert->certificate_number ?? '-',
                'nrg' => $cert->nrg ?? '-',
                'participant_number' => $cert->participant_number ?? '-',
                'issuing_institution' => $cert->issuing_institution ?? '-',
                'valid_from' => $cert->valid_from?->format('d/m/Y') ?? '-',
                'valid_until' => $cert->valid_until?->format('d/m/Y') ?? '-',
                'qualification' => $cert->qualification ?? '-',
                'document_url' => $cert->document_url,
            ])->values()->all(),
            'family_members' => $familyRows,
        ];

        $this->recordAudit(
            $user,
            $forPdf ? 'employee.buku_induk.exported' : 'employee.buku_induk.viewed',
            $emp->id,
            ['full_name' => $emp->full_name, 'status_upt' => $emp->status_upt],
            $request
        );

        return $payload;
    }

    public function renderPdf(string $id, Request $request): string
    {
        $data = $this->getBukuInduk($id, $request, true);
        $siteProfile = $this->siteSettingService->getSiteProfile();
        $identity = is_array($siteProfile['identity'] ?? null) ? $siteProfile['identity'] : [];
        $address = is_array($siteProfile['address'] ?? null) ? $siteProfile['address'] : [];

        $schoolHeader = [
            'name' => trim((string) ($identity['name'] ?? '')) ?: 'SMP Laboratorium Universitas Negeri Malang',
            'address' => implode(', ', array_filter([
                $address['street'] ?? 'Jl. Simpang Bogor T.7',
                $address['city'] ?? 'Malang',
            ])),
        ];

        $pdf = Pdf::loadView('master.employee-buku-induk', [
            'data' => $data,
            'schoolHeader' => $schoolHeader,
            'printedAt' => now('Asia/Jakarta')->format('d/m/Y H:i'),
        ])->setPaper('a4', 'portrait')->setOption([
            'isHtml5ParserEnabled' => true,
            'isRemoteEnabled' => false,
            'defaultFont' => 'Helvetica',
        ]);

        return $pdf->output(['compress' => 0]);
    }

    /**
     * Dashboard Statistik Kepegawaian (setara tab Statistik).
     */
    public function getStatistics(Request $request): array
    {
        $user = $request->user();
        $schoolId = $user?->school_id;
        $employees = EmployeeProfile::query()
            ->when($schoolId && ! $user?->hasRole('super_admin'), fn ($q) => $q->where('school_id', $schoolId))
            ->where('is_active', true)
            ->get();

        $today = Carbon::now('Asia/Jakarta');
        $ages = [];
        $tenures = [];

        $ageBrackets = ['< 20 Th', '20 - 29 Th', '30 - 39 Th', '40 - 49 Th', '50 - 59 Th', '> 59 Th'];
        $tenureBrackets = ['< 5 Th', '5 - 9 Th', '10 - 14 Th', '15 - 19 Th', '20 - 24 Th', '> 24 Th'];
        $eduBrackets = ['SMP / Sederajat', 'SMA / Sederajat', 'D3 / Diploma', 'S1 / Sarjana', 'S2 / Magister', 'S3 / Doktor'];
        $categories = [
            'guru_kepsek' => '1. Guru & Kepala Sekolah',
            'ktu' => '2. Kepala Tata Usaha (KTU)',
            'tendik' => '3. Pegawai Non Guru / Tendik',
        ];

        $initMatrix = function (array $rows, array $cols): array {
            $m = [];
            foreach ($rows as $r) {
                $m[$r] = [
                    'L' => array_fill_keys($cols, 0) + ['total' => 0],
                    'P' => array_fill_keys($cols, 0) + ['total' => 0],
                    'Subtotal' => array_fill_keys($cols, 0) + ['total' => 0],
                ];
            }

            return $m;
        };

        $ageMatrix = $initMatrix(array_values(self::TIERS), $ageBrackets);
        $tenureMatrix = $initMatrix(array_values(self::TIERS), $tenureBrackets);
        $eduMatrix = $initMatrix(array_values($categories), $eduBrackets);

        $ageSummary = array_fill_keys($ageBrackets, ['L' => 0, 'P' => 0, 'total' => 0]);
        $tenureSummary = array_fill_keys($tenureBrackets, ['L' => 0, 'P' => 0, 'total' => 0]);
        $eduSummary = array_fill_keys($eduBrackets, ['L' => 0, 'P' => 0, 'total' => 0]);

        $male = 0;
        $female = 0;
        $certified = 0;
        $gtPt = 0;

        foreach ($employees as $emp) {
            $g = strtoupper((string) $emp->gender) === 'P' ? 'P' : 'L';
            $g === 'L' ? $male++ : $female++;
            if ($emp->is_certified) {
                $certified++;
            }
            if ($emp->status_upt === 'GT/PT') {
                $gtPt++;
            }

            $tierOrder = $this->resolveTierOrderFromStatus((string) $emp->status_upt);
            $tierName = self::TIERS[$tierOrder];

            if ($emp->birth_date) {
                $age = (int) $emp->birth_date->diffInYears($today);
                $ages[] = $age;
                $aBucket = match (true) {
                    $age < 20 => '< 20 Th',
                    $age <= 29 => '20 - 29 Th',
                    $age <= 39 => '30 - 39 Th',
                    $age <= 49 => '40 - 49 Th',
                    $age <= 59 => '50 - 59 Th',
                    default => '> 59 Th',
                };
                $ageMatrix[$tierName][$g][$aBucket]++;
                $ageMatrix[$tierName][$g]['total']++;
                $ageMatrix[$tierName]['Subtotal'][$aBucket]++;
                $ageMatrix[$tierName]['Subtotal']['total']++;
                $ageSummary[$aBucket][$g]++;
                $ageSummary[$aBucket]['total']++;
            }

            if ($emp->tmt_entry) {
                $ten = (int) $emp->tmt_entry->diffInYears($today);
                $tenures[] = $ten;
                $tBucket = match (true) {
                    $ten < 5 => '< 5 Th',
                    $ten <= 9 => '5 - 9 Th',
                    $ten <= 14 => '10 - 14 Th',
                    $ten <= 19 => '15 - 19 Th',
                    $ten <= 24 => '20 - 24 Th',
                    default => '> 24 Th',
                };
                $tenureMatrix[$tierName][$g][$tBucket]++;
                $tenureMatrix[$tierName][$g]['total']++;
                $tenureMatrix[$tierName]['Subtotal'][$tBucket]++;
                $tenureMatrix[$tierName]['Subtotal']['total']++;
                $tenureSummary[$tBucket][$g]++;
                $tenureSummary[$tBucket]['total']++;
            }

            $catLabel = $categories[$emp->employee_category] ?? $categories['guru_kepsek'];
            $eBucket = $this->mapEducationBucket((string) ($emp->latest_education ?? ''));
            $eduMatrix[$catLabel][$g][$eBucket]++;
            $eduMatrix[$catLabel][$g]['total']++;
            $eduMatrix[$catLabel]['Subtotal'][$eBucket]++;
            $eduMatrix[$catLabel]['Subtotal']['total']++;
            $eduSummary[$eBucket][$g]++;
            $eduSummary[$eBucket]['total']++;
        }

        $total = $employees->count();

        return [
            'kpi' => [
                'total_employees' => $total,
                'male_count' => $male,
                'female_count' => $female,
                'male_pct' => $total > 0 ? round(($male / $total) * 100) : 0,
                'female_pct' => $total > 0 ? round(($female / $total) * 100) : 0,
                'avg_age' => ! empty($ages) ? round(array_sum($ages) / count($ages)) : 0,
                'min_age' => ! empty($ages) ? min($ages) : 0,
                'max_age' => ! empty($ages) ? max($ages) : 0,
                'avg_tenure_years' => ! empty($tenures) ? round(array_sum($tenures) / count($tenures), 1) : 0,
                'min_tenure_years' => ! empty($tenures) ? min($tenures) : 0,
                'max_tenure_years' => ! empty($tenures) ? max($tenures) : 0,
                'certified_count' => $certified,
                'gt_pt_count' => $gtPt,
                'non_tetap_count' => $total - $gtPt,
            ],
            'age_brackets' => $ageBrackets,
            'age_by_tier_gender' => $ageMatrix,
            'age_summary' => $ageSummary,
            'tenure_brackets' => $tenureBrackets,
            'tenure_by_tier_gender' => $tenureMatrix,
            'tenure_summary' => $tenureSummary,
            'education_brackets' => $eduBrackets,
            'education_by_category_gender' => $eduMatrix,
            'education_summary' => $eduSummary,
        ];
    }

    /**
     * Rekapitulasi SK & Masa Kerja GT/PT (setara tab Rekap SK GT-PT).
     */
    public function getSkGtPtRecap(Request $request): array
    {
        $user = $request->user();
        $schoolId = $user?->school_id;
        $today = Carbon::now('Asia/Jakarta');

        $employees = EmployeeProfile::with(['careerHistories' => fn ($q) => $q->where('tier_order', 5)])
            ->when($schoolId && ! $user?->hasRole('super_admin'), fn ($q) => $q->where('school_id', $schoolId))
            ->where('is_active', true)
            ->orderBy('full_name')
            ->get();

        $gtPtOnly = $employees->where('status_upt', 'GT/PT')->values();
        $withSk = 0;
        $withoutSk = 0;

        $rows = $gtPtOnly->map(function (EmployeeProfile $emp, int $idx) use ($today, &$withSk, &$withoutSk) {
            $skRecord = $emp->careerHistories->first();
            $hasSk = $skRecord && ! empty($skRecord->sk_number) && $skRecord->sk_number !== '-';
            if ($hasSk) {
                $withSk++;
            } else {
                $withoutSk++;
            }

            $durationLabel = '-';
            $skYears = null;
            if ($skRecord?->sk_date) {
                $diff = $skRecord->sk_date->diff($today);
                $skYears = $diff->y;
                $durationLabel = "{$diff->y} Th {$diff->m} Bln";
            }

            return [
                'no' => $idx + 1,
                'id' => $emp->id,
                'full_name' => $emp->full_name,
                'status_upt' => $emp->status_upt,
                'sk_number' => $skRecord?->sk_number ?: '-',
                'sk_date' => $skRecord?->sk_date?->format('d/m/Y') ?? '-',
                'tenure_years' => $emp->tmt_entry ? (int) $emp->tmt_entry->diffInYears($today) : null,
                'gt_pt_years' => $skYears,
                'gt_pt_duration_label' => $durationLabel,
                'has_sk' => $hasSk,
            ];
        })->all();

        return [
            'summary' => [
                'total_employees' => $employees->count(),
                'gt_pt_count' => $gtPtOnly->count(),
                'with_sk_count' => $withSk,
                'without_sk_count' => $withoutSk,
            ],
            'rows' => $rows,
        ];
    }

    protected function resolveTierOrderFromStatus(string $statusUpt): int
    {
        $u = strtoupper(trim($statusUpt));

        return match (true) {
            str_contains($u, 'CGTT') || str_contains($u, 'CPTT') => 2,
            str_contains($u, 'GTT') || str_contains($u, 'PTT') => 3,
            str_contains($u, 'CGT') || str_contains($u, 'CPT') => 4,
            str_contains($u, 'GT/PT') || str_contains($u, 'GTY') || str_contains($u, 'TETAP') => 5,
            default => 1,
        };
    }

    protected function mapEducationBucket(string $ed): string
    {
        $u = strtoupper(trim($ed));

        return match (true) {
            str_contains($u, 'S3') || str_contains($u, 'DOKTOR') => 'S3 / Doktor',
            str_contains($u, 'S2') || str_contains($u, 'MAGISTER') => 'S2 / Magister',
            str_contains($u, 'S1') || str_contains($u, 'SARJANA') || str_contains($u, 'D4') => 'S1 / Sarjana',
            str_contains($u, 'D3') || str_contains($u, 'DIPLOMA') => 'D3 / Diploma',
            str_contains($u, 'SMP') || str_contains($u, 'PAKET B') => 'SMP / Sederajat',
            default => 'SMA / Sederajat',
        };
    }

    protected function formatFullAddress(?string ...$parts): string
    {
        $clean = array_filter(array_map(fn ($p) => trim((string) $p), $parts), fn ($p) => $p !== '' && $p !== '-');

        return ! empty($clean) ? implode(', ', $clean) : '-';
    }

    protected function maskOrShow(?string $val, bool $unmasked): string
    {
        if (! $val || trim($val) === '') {
            return '-';
        }
        if ($unmasked) {
            return $val;
        }

        return strlen($val) >= 8 ? substr($val, 0, 4).'********'.substr($val, -4) : '********';
    }

    /**
     * Ambil payload detail pegawai lengkap & tidak dimasking (untuk form Edit Master Pegawai).
     */
    public function getEmployeeDetail(string $id, Request $request): array
    {
        $emp = $this->findAuthorizedProfile($id, $request)->load([
            'educations',
            'careerHistories',
            'certifications',
            'familyMembers',
        ]);

        return $this->serializeEmployeeDetail($emp);
    }

    /**
     * Tambah pegawai baru beserta seluruh field spreadsheet (Identitas, Alamat, Kepegawaian, Pendidikan, SK, Sertifikasi, Keluarga).
     */
    public function createEmployee(array $data, Request $request): array
    {
        $profile = DB::transaction(function () use ($data, $request) {
            $user = $request->user();
            $schoolId = $data['school_id'] ?? $user?->school_id ?? School::value('id');

            $this->assertUniqueNik($data['nik'] ?? null);

            $emp = new EmployeeProfile();
            $emp->school_id = $schoolId;
            $emp->employee_category = $data['employee_category'] ?? 'guru_kepsek';
            $emp->is_active = array_key_exists('is_active', $data) ? (bool) $data['is_active'] : true;

            $this->fillEmployeeAttributes($emp, $data, isCreate: true);
            $this->syncLinkedTeacherOrStaff($emp, $schoolId);
            $emp->save();

            $this->syncChildRelations($emp, $data, isCreate: true);

            $this->recordAudit(
                $user,
                'employee.created',
                $emp->id,
                [
                    'full_name' => $emp->full_name,
                    'employee_category' => $emp->employee_category,
                    'status_upt' => $emp->status_upt,
                    'job_title' => $emp->job_title,
                ],
                $request
            );

            return $emp;
        });

        return $this->getEmployeeDetail($profile->id, $request);
    }

    /**
     * Perbarui seluruh data pegawai dan relasi spreadsheet-nya.
     */
    public function updateEmployee(string $id, array $data, Request $request): array
    {
        $emp = DB::transaction(function () use ($id, $data, $request) {
            $emp = $this->findAuthorizedProfile($id, $request);

            if (array_key_exists('nik', $data)) {
                $this->assertUniqueNik($data['nik'], $emp->id);
            }

            $this->fillEmployeeAttributes($emp, $data, isCreate: false);
            $this->syncLinkedTeacherOrStaff($emp, $emp->school_id ?? $request->user()?->school_id);
            $emp->save();

            $this->syncChildRelations($emp, $data, isCreate: false);

            $this->recordAudit(
                $request->user(),
                'employee.updated',
                $emp->id,
                [
                    'full_name' => $emp->full_name,
                    'employee_category' => $emp->employee_category,
                    'status_upt' => $emp->status_upt,
                    'job_title' => $emp->job_title,
                ],
                $request
            );

            return $emp;
        });

        return $this->getEmployeeDetail($emp->id, $request);
    }

    /**
     * Hapus (soft-delete) data profil pegawai.
     */
    public function deleteEmployee(string $id, Request $request): void
    {
        DB::transaction(function () use ($id, $request) {
            $emp = $this->findAuthorizedProfile($id, $request);
            $emp->update(['is_active' => false]);
            $emp->delete();

            $this->recordAudit(
                $request->user(),
                'employee.deleted',
                $emp->id,
                [
                    'full_name' => $emp->full_name,
                    'employee_category' => $emp->employee_category,
                ],
                $request
            );
        });
    }

    protected function findAuthorizedProfile(string $id, Request $request): EmployeeProfile
    {
        $emp = EmployeeProfile::query()
            ->where(function ($q) use ($id) {
                $q->where('id', $id)
                    ->orWhere('teacher_id', $id)
                    ->orWhere('staff_id', $id);
            })
            ->firstOrFail();

        $user = $request->user();
        if ($user?->school_id && ! $user->hasRole('super_admin') && $emp->school_id && $emp->school_id !== $user->school_id) {
            abort(403, 'Akses lintas sekolah ditolak.');
        }

        return $emp;
    }

    protected function assertUniqueNik(?string $rawNik, ?string $ignoreProfileId = null): void
    {
        $clean = preg_replace('/\D/', '', (string) ($rawNik ?? ''));
        if ($clean === '') {
            return;
        }

        $hash = EmployeeProfile::hashNik($clean);
        $dup = EmployeeProfile::where('nik_hash', $hash)
            ->when($ignoreProfileId, fn ($q) => $q->where('id', '!=', $ignoreProfileId))
            ->exists();

        if ($dup) {
            throw new HttpException(409, 'NIK sudah terdaftar pada profil pegawai lain.');
        }
    }

    protected function fillEmployeeAttributes(EmployeeProfile $emp, array $data, bool $isCreate): void
    {
        $scalarFields = [
            'employee_category', 'full_name', 'ktp_name', 'gender', 'birth_place', 'birth_date',
            'religion', 'mother_name', 'marital_status', 'children_count',
            'spouse_name', 'spouse_nip', 'spouse_occupation', 'spouse_birth_info', 'spouse_phone',
            'ktp_address', 'ktp_rt_rw', 'ktp_dusun', 'ktp_village', 'ktp_district', 'ktp_city', 'ktp_province', 'ktp_postal_code',
            'domicile_address', 'domicile_rt_rw', 'domicile_dusun', 'domicile_village', 'domicile_district', 'domicile_city', 'domicile_province', 'domicile_postal_code',
            'phone', 'home_phone', 'email', 'bank_name', 'bank_account_holder', 'work_location', 'tax_name', 'height_cm', 'weight_kg',
            'nip', 'niy_nigk', 'nuptk', 'nrg', 'rank_grade', 'rank_sk_number', 'rank_sk_date', 'rank_issuer', 'rank_signer',
            'status_dapodik', 'status_upt', 'latest_education', 'job_title', 'tmt_entry',
            'is_certified', 'has_principal_license', 'nukks_number',
            'lab_skill', 'abk_skill', 'braille_skill', 'sign_language_skill',
            'additional_duties', 'document_links', 'is_active',
        ];

        foreach ($scalarFields as $field) {
            if (array_key_exists($field, $data)) {
                $emp->{$field} = $data[$field];
            }
        }

        if ($isCreate && empty($emp->gender)) {
            $emp->gender = 'L';
        }
        if ($emp->children_count === null) {
            $emp->children_count = 0;
        }

        $encryptedMap = [
            'nik' => 'nik_enc',
            'kk_number' => 'kk_number_enc',
            'spouse_nik' => 'spouse_nik_enc',
            'bank_account_no' => 'bank_account_no_enc',
            'npwp' => 'npwp_enc',
            'bpjs_kesehatan' => 'bpjs_kesehatan_enc',
            'bpjs_ketenagakerjaan' => 'bpjs_ketenagakerjaan_enc',
        ];

        foreach ($encryptedMap as $inputKey => $column) {
            if (! array_key_exists($inputKey, $data)) {
                continue;
            }
            $val = trim((string) ($data[$inputKey] ?? ''));
            $emp->{$column} = $val !== '' ? $val : null;
            if ($inputKey === 'nik' && $val === '') {
                $emp->nik_hash = null;
            }
        }
    }

    protected function syncLinkedTeacherOrStaff(EmployeeProfile $emp, ?string $schoolId): void
    {
        $category = $emp->employee_category ?: 'guru_kepsek';
        $statusUpt = (string) ($emp->status_upt ?? '');
        $statusDapodik = (string) ($emp->status_dapodik ?? '');
        $simpleStatus = ($statusUpt === 'GT/PT' || str_contains(strtoupper($statusDapodik), 'GTY'))
            ? 'tetap'
            : (str_contains(strtoupper($statusUpt), 'KONTRAK') ? 'kontrak' : 'honorer');

        if ($category === 'guru_kepsek') {
            $teacher = $emp->teacher_id ? Teacher::find($emp->teacher_id) : null;
            $nipVal = $emp->nip ?: ($emp->niy_nigk ?: null);
            $nuptkVal = $emp->nuptk ?: null;

            $safeNip = $nipVal && ! Teacher::where('nip', $nipVal)
                ->when($teacher, fn ($q) => $q->where('id', '!=', $teacher->id))
                ->exists()
                ? $nipVal
                : $teacher?->nip;

            $safeNuptk = $nuptkVal && ! Teacher::where('nuptk', $nuptkVal)
                ->when($teacher, fn ($q) => $q->where('id', '!=', $teacher->id))
                ->exists()
                ? $nuptkVal
                : $teacher?->nuptk;

            if ($teacher) {
                $teacher->update([
                    'full_name' => $emp->full_name,
                    'nip' => $safeNip,
                    'nuptk' => $safeNuptk,
                    'position' => mb_substr($emp->job_title ?: ($teacher->position ?? 'Guru'), 0, 100),
                    'status' => $simpleStatus,
                ]);
            } else {
                $teacher = Teacher::create([
                    'school_id' => $schoolId,
                    'full_name' => $emp->full_name,
                    'nip' => $safeNip,
                    'nuptk' => $safeNuptk,
                    'position' => mb_substr($emp->job_title ?: 'Guru', 0, 100),
                    'status' => $simpleStatus,
                ]);
                $emp->teacher_id = $teacher->id;
            }
        } else {
            $staff = $emp->staff_id ? Staff::find($emp->staff_id) : null;
            $unit = $category === 'ktu' ? 'Tata Usaha' : 'Umum / Tendik';

            if ($staff) {
                $staff->update([
                    'full_name' => $emp->full_name,
                    'position' => mb_substr($emp->job_title ?: ($staff->position ?? 'Tenaga Kependidikan'), 0, 100),
                    'unit' => $unit,
                ]);
            } else {
                $staff = Staff::create([
                    'school_id' => $schoolId,
                    'full_name' => $emp->full_name,
                    'position' => mb_substr($emp->job_title ?: 'Tenaga Kependidikan', 0, 100),
                    'unit' => $unit,
                ]);
                $emp->staff_id = $staff->id;
            }
        }
    }

    protected function syncChildRelations(EmployeeProfile $emp, array $data, bool $isCreate): void
    {
        if (array_key_exists('educations', $data) && is_array($data['educations'])) {
            if (! $isCreate) {
                $emp->educations()->delete();
            }
            foreach (array_values($data['educations']) as $idx => $ed) {
                $inst = trim((string) ($ed['institution_name'] ?? ''));
                if ($inst === '') {
                    continue;
                }
                EmployeeEducation::create([
                    'employee_profile_id' => $emp->id,
                    'level' => mb_substr((string) ($ed['level'] ?? 'Lainnya'), 0, 40),
                    'institution_name' => mb_substr($inst, 0, 200),
                    'entry_year' => $ed['entry_year'] ?? null,
                    'graduation_year' => $ed['graduation_year'] ?? null,
                    'front_title' => $ed['front_title'] ?? null,
                    'back_title' => $ed['back_title'] ?? null,
                    'document_url' => $ed['document_url'] ?? null,
                    'sort_order' => (int) ($ed['sort_order'] ?? ($idx + 1)),
                ]);
            }
        }

        if (array_key_exists('career_histories', $data) && is_array($data['career_histories'])) {
            if (! $isCreate) {
                $emp->careerHistories()->delete();
            }
            foreach ($data['career_histories'] as $ch) {
                $order = (int) ($ch['tier_order'] ?? 0);
                if ($order < 1 || $order > 5) {
                    continue;
                }
                $skNo = trim((string) ($ch['sk_number'] ?? ''));
                $skDate = $ch['sk_date'] ?? null;
                $inst = trim((string) ($ch['issuing_institution'] ?? ''));
                $official = trim((string) ($ch['approving_official'] ?? ''));
                $isActive = (bool) ($ch['is_active_tier'] ?? false);
                $docUrl = trim((string) ($ch['document_url'] ?? ''));

                if ($skNo === '' && ! $skDate && $inst === '' && $official === '' && ! $isActive && $docUrl === '') {
                    continue;
                }

                EmployeeCareerHistory::create([
                    'employee_profile_id' => $emp->id,
                    'tier_order' => $order,
                    'tier_name' => mb_substr((string) ($ch['tier_name'] ?? self::TIERS[$order]), 0, 80),
                    'sk_number' => $skNo !== '' ? $skNo : null,
                    'sk_date' => $skDate ?: null,
                    'issuing_institution' => $inst !== '' ? $inst : null,
                    'approving_official' => $official !== '' ? $official : null,
                    'is_active_tier' => $isActive,
                    'document_url' => $docUrl !== '' ? $docUrl : null,
                ]);
            }
        }

        if (array_key_exists('certifications', $data) && is_array($data['certifications'])) {
            if (! $isCreate) {
                $emp->certifications()->delete();
            }
            foreach ($data['certifications'] as $cert) {
                $type = trim((string) ($cert['certification_type'] ?? ''));
                $study = trim((string) ($cert['study_field'] ?? ''));
                $certNo = trim((string) ($cert['certificate_number'] ?? ''));
                if ($type === '' && $study === '' && $certNo === '') {
                    continue;
                }
                EmployeeCertification::create([
                    'employee_profile_id' => $emp->id,
                    'certification_type' => $type !== '' ? $type : 'Sertifikasi Pendidik',
                    'study_field' => $study !== '' ? $study : null,
                    'certificate_number' => $certNo !== '' ? $certNo : null,
                    'nrg' => $cert['nrg'] ?? null,
                    'participant_number' => $cert['participant_number'] ?? null,
                    'issuing_institution' => $cert['issuing_institution'] ?? null,
                    'valid_from' => $cert['valid_from'] ?? null,
                    'valid_until' => $cert['valid_until'] ?? null,
                    'qualification' => $cert['qualification'] ?? null,
                    'document_url' => $cert['document_url'] ?? null,
                ]);
            }
        }

        if (array_key_exists('family_members', $data) && is_array($data['family_members'])) {
            if (! $isCreate) {
                $emp->familyMembers()->delete();
            }
            foreach (array_values($data['family_members']) as $idx => $fm) {
                $name = trim((string) ($fm['full_name'] ?? ''));
                if ($name === '') {
                    continue;
                }
                $nikClean = preg_replace('/\D/', '', (string) ($fm['nik'] ?? ''));
                EmployeeFamilyMember::create([
                    'employee_profile_id' => $emp->id,
                    'child_order' => $fm['child_order'] ?? ($idx + 1),
                    'full_name' => mb_substr($name, 0, 200),
                    'relationship' => $fm['relationship'] ?? 'Anak Kandung',
                    'education_level' => $fm['education_level'] ?? null,
                    'nik_enc' => $nikClean !== '' ? $nikClean : null,
                    'nisn' => $fm['nisn'] ?? null,
                    'gender' => $fm['gender'] ?? null,
                    'birth_place' => $fm['birth_place'] ?? null,
                    'birth_date' => $fm['birth_date'] ?? null,
                    'occupation' => $fm['occupation'] ?? null,
                    'parent_name' => $fm['parent_name'] ?? $emp->spouse_name,
                    'document_url' => $fm['document_url'] ?? null,
                ]);
            }
        }
    }

    protected function serializeEmployeeDetail(EmployeeProfile $emp): array
    {
        $careerByTier = $emp->careerHistories->keyBy('tier_order');
        $careerRows = [];
        foreach (self::TIERS as $order => $defaultName) {
            $rec = $careerByTier->get($order);
            $careerRows[] = [
                'tier_order' => $order,
                'tier_name' => $rec?->tier_name ?? $defaultName,
                'sk_number' => $rec?->sk_number ?? '',
                'sk_date' => $rec?->sk_date?->format('Y-m-d') ?? '',
                'issuing_institution' => $rec?->issuing_institution ?? '',
                'approving_official' => $rec?->approving_official ?? '',
                'is_active_tier' => (bool) ($rec?->is_active_tier ?? false),
                'document_url' => $rec?->document_url ?? '',
            ];
        }

        return [
            'id' => $emp->id,
            'teacher_id' => $emp->teacher_id,
            'staff_id' => $emp->staff_id,
            'employee_category' => $emp->employee_category,
            'full_name' => $emp->full_name,
            'ktp_name' => $emp->ktp_name ?? '',
            'gender' => $emp->gender,
            'birth_place' => $emp->birth_place ?? '',
            'birth_date' => $emp->birth_date?->format('Y-m-d') ?? '',
            'religion' => $emp->religion ?? '',
            'mother_name' => $emp->mother_name ?? '',
            'nik' => $emp->nik_enc ?? '',
            'kk_number' => $emp->kk_number_enc ?? '',
            'marital_status' => $emp->marital_status ?? '',
            'children_count' => $emp->children_count ?? 0,
            'spouse_name' => $emp->spouse_name ?? '',
            'spouse_nip' => $emp->spouse_nip ?? '',
            'spouse_occupation' => $emp->spouse_occupation ?? '',
            'spouse_nik' => $emp->spouse_nik_enc ?? '',
            'spouse_birth_info' => $emp->spouse_birth_info ?? '',
            'spouse_phone' => $emp->spouse_phone ?? '',
            'ktp_address' => $emp->ktp_address ?? '',
            'ktp_rt_rw' => $emp->ktp_rt_rw ?? '',
            'ktp_dusun' => $emp->ktp_dusun ?? '',
            'ktp_village' => $emp->ktp_village ?? '',
            'ktp_district' => $emp->ktp_district ?? '',
            'ktp_city' => $emp->ktp_city ?? '',
            'ktp_province' => $emp->ktp_province ?? '',
            'ktp_postal_code' => $emp->ktp_postal_code ?? '',
            'domicile_address' => $emp->domicile_address ?? '',
            'domicile_rt_rw' => $emp->domicile_rt_rw ?? '',
            'domicile_dusun' => $emp->domicile_dusun ?? '',
            'domicile_village' => $emp->domicile_village ?? '',
            'domicile_district' => $emp->domicile_district ?? '',
            'domicile_city' => $emp->domicile_city ?? '',
            'domicile_province' => $emp->domicile_province ?? '',
            'domicile_postal_code' => $emp->domicile_postal_code ?? '',
            'phone' => $emp->phone ?? '',
            'home_phone' => $emp->home_phone ?? '',
            'email' => $emp->email ?? '',
            'bank_name' => $emp->bank_name ?? '',
            'bank_account_holder' => $emp->bank_account_holder ?? '',
            'bank_account_no' => $emp->bank_account_no_enc ?? '',
            'work_location' => $emp->work_location ?? '',
            'tax_name' => $emp->tax_name ?? '',
            'npwp' => $emp->npwp_enc ?? '',
            'bpjs_kesehatan' => $emp->bpjs_kesehatan_enc ?? '',
            'bpjs_ketenagakerjaan' => $emp->bpjs_ketenagakerjaan_enc ?? '',
            'height_cm' => $emp->height_cm,
            'weight_kg' => $emp->weight_kg,
            'nip' => $emp->nip ?? '',
            'niy_nigk' => $emp->niy_nigk ?? '',
            'nuptk' => $emp->nuptk ?? '',
            'nrg' => $emp->nrg ?? '',
            'rank_grade' => $emp->rank_grade ?? '',
            'rank_sk_number' => $emp->rank_sk_number ?? '',
            'rank_sk_date' => $emp->rank_sk_date?->format('Y-m-d') ?? '',
            'rank_issuer' => $emp->rank_issuer ?? '',
            'rank_signer' => $emp->rank_signer ?? '',
            'status_dapodik' => $emp->status_dapodik ?? '',
            'status_upt' => $emp->status_upt ?? '',
            'latest_education' => $emp->latest_education ?? '',
            'job_title' => $emp->job_title ?? '',
            'tmt_entry' => $emp->tmt_entry?->format('Y-m-d') ?? '',
            'is_certified' => (bool) $emp->is_certified,
            'has_principal_license' => (bool) $emp->has_principal_license,
            'nukks_number' => $emp->nukks_number ?? '',
            'lab_skill' => $emp->lab_skill ?? '',
            'abk_skill' => $emp->abk_skill ?? '',
            'braille_skill' => $emp->braille_skill ?? '',
            'sign_language_skill' => $emp->sign_language_skill ?? '',
            'additional_duties' => $emp->additional_duties ?? [],
            'document_links' => $emp->document_links ?? [],
            'is_active' => (bool) $emp->is_active,
            'educations' => $emp->educations->map(fn ($ed) => [
                'level' => $ed->level,
                'institution_name' => $ed->institution_name,
                'entry_year' => $ed->entry_year ?? '',
                'graduation_year' => $ed->graduation_year ?? '',
                'front_title' => $ed->front_title ?? '',
                'back_title' => $ed->back_title ?? '',
                'document_url' => $ed->document_url ?? '',
                'sort_order' => $ed->sort_order,
            ])->values()->all(),
            'career_histories' => $careerRows,
            'certifications' => $emp->certifications->map(fn ($cert) => [
                'certification_type' => $cert->certification_type,
                'study_field' => $cert->study_field ?? '',
                'certificate_number' => $cert->certificate_number ?? '',
                'nrg' => $cert->nrg ?? '',
                'participant_number' => $cert->participant_number ?? '',
                'issuing_institution' => $cert->issuing_institution ?? '',
                'valid_from' => $cert->valid_from?->format('Y-m-d') ?? '',
                'valid_until' => $cert->valid_until?->format('Y-m-d') ?? '',
                'qualification' => $cert->qualification ?? '',
                'document_url' => $cert->document_url ?? '',
            ])->values()->all(),
            'family_members' => $emp->familyMembers->map(fn ($fm) => [
                'child_order' => $fm->child_order ?? 1,
                'full_name' => $fm->full_name,
                'relationship' => $fm->relationship ?? 'Anak Kandung',
                'education_level' => $fm->education_level ?? '',
                'nik' => $fm->nik_enc ?? '',
                'nisn' => $fm->nisn ?? '',
                'gender' => $fm->gender ?? 'L',
                'birth_place' => $fm->birth_place ?? '',
                'birth_date' => $fm->birth_date?->format('Y-m-d') ?? '',
                'occupation' => $fm->occupation ?? '',
                'parent_name' => $fm->parent_name ?? '',
                'document_url' => $fm->document_url ?? '',
            ])->values()->all(),
        ];
    }

    protected function recordAudit(?User $actor, string $action, string $entityId, array $meta, Request $request): void
    {
        try {
            AuditLog::create([
                'actor_id' => $actor?->id,
                'action' => $action,
                'entity' => 'EmployeeBukuInduk',
                'entity_id' => $entityId,
                'new_value' => $meta,
                'ip' => $request->ip(),
                'user_agent' => $request->userAgent(),
            ]);
        } catch (\Throwable $e) {
            report($e);
        }
    }
}
