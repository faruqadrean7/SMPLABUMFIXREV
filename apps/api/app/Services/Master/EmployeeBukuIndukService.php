<?php

namespace App\Services\Master;

use App\Models\AuditLog;
use App\Models\EmployeeProfile;
use App\Models\User;
use App\Services\SiteSettingService;
use App\Support\PaginationHelper;
use Barryvdh\DomPDF\Facade\Pdf;
use Carbon\Carbon;
use Illuminate\Http\Request;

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
                'ktp_address_full' => $this->formatFullAddress(
                    $emp->ktp_address,
                    $emp->ktp_rt_rw,
                    $emp->ktp_dusun,
                    $emp->ktp_village,
                    $emp->ktp_district,
                    $emp->ktp_city,
                    $emp->ktp_postal_code
                ),
                'domicile_address_full' => $this->formatFullAddress(
                    $emp->domicile_address,
                    $emp->domicile_rt_rw,
                    $emp->domicile_dusun,
                    $emp->domicile_village,
                    $emp->domicile_district,
                    $emp->domicile_city,
                    $emp->domicile_postal_code
                ),
            ],
            'other_data' => [
                'email' => $emp->email ?? '-',
                'phone' => $emp->phone ?? '-',
                'home_phone' => $emp->home_phone ?? '-',
                'bank_name' => $emp->bank_name ?? '-',
                'bank_account_no' => $this->maskOrShow($emp->bank_account_no_enc, $unmasked),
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
