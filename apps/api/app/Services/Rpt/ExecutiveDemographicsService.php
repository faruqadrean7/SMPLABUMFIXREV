<?php

namespace App\Services\Rpt;

use App\Models\AcademicYear;
use App\Models\SchoolClass;
use App\Models\Student;
use App\Models\Teacher;
use Carbon\Carbon;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Symfony\Component\HttpKernel\Exception\HttpException;

class ExecutiveDemographicsService
{
    /**
     * BE-RPT-02: Agregasi Demografi & Rombel (setara Dashboard_Utama pada Google Sheets).
     */
    public function getExecutiveDemographics(Request $request): array
    {
        $user = $request->user();
        if (! $user) {
            throw new HttpException(401, 'Unauthenticated');
        }

        $isSuperAdmin = $user->hasRole('super_admin');
        $schoolId = $isSuperAdmin
            ? ($request->query('school_id') ?: $user->school_id)
            : $user->school_id;

        $academicYearId = $request->query('academic_year_id');
        if (! $academicYearId) {
            $ayQuery = AcademicYear::where('is_active', true);
            if ($schoolId) {
                $ayQuery->where('school_id', $schoolId);
            }
            $academicYearId = $ayQuery->value('id');
        }

        $today = Carbon::now('Asia/Jakarta')->startOfDay();
        $cacheKey = sprintf(
            'rpt:exec-demographics:%s:%s:%s',
            $schoolId ?? 'global',
            $academicYearId ?? 'none',
            $today->toDateString()
        );

        return Cache::remember($cacheKey, 120, function () use ($schoolId, $academicYearId, $today) {
            $classes = SchoolClass::with(['gradeLevel:id,name,sort_order', 'homeroomTeacher:id,full_name'])
                ->when($schoolId, fn ($q) => $q->where('school_id', $schoolId))
                ->when($academicYearId, fn ($q) => $q->where('academic_year_id', $academicYearId))
                ->orderBy('name')
                ->get();

            $activeClassIdsByStudent = DB::table('class_students')
                ->join('classes', 'classes.id', '=', 'class_students.class_id')
                ->whereNull('class_students.left_at')
                ->when($schoolId, fn ($q) => $q->where('classes.school_id', $schoolId))
                ->when($academicYearId, fn ($q) => $q->where('classes.academic_year_id', $academicYearId))
                ->select('class_students.student_id', 'class_students.class_id')
                ->get()
                ->pluck('class_id', 'student_id')
                ->all();

            $students = Student::query()
                ->whereIn('status', ['aktif', 'active'])
                ->when($schoolId, fn ($q) => $q->where('school_id', $schoolId))
                ->get([
                    'id', 'gender', 'birth_date', 'religion', 'living_with',
                    'transportation_mode', 'program_type',
                ]);

            $classMap = $classes->keyBy('id');
            $classStats = [];
            foreach ($classes as $cls) {
                $classStats[$cls->id] = [
                    'class_id' => $cls->id,
                    'class_name' => $cls->name,
                    'grade_level' => (string) ($cls->gradeLevel?->sort_order ?? $this->inferGradeLevel($cls->name)),
                    'homeroom_teacher' => $cls->homeroomTeacher?->full_name ?? '-',
                    'capacity' => (int) ($cls->capacity ?? 32),
                    'male' => 0,
                    'female' => 0,
                    'total' => 0,
                ];
            }

            $religionsOrder = ['Islam', 'Kristen', 'Katolik', 'Hindu', 'Buddha', 'Khonghucu', 'Lainnya'];
            $religionTotals = array_fill_keys($religionsOrder, 0);
            $religionByGrade = [];
            foreach (['7', '8', '9'] as $g) {
                foreach ($religionsOrder as $rel) {
                    $religionByGrade[$g][$rel] = ['L' => 0, 'P' => 0, 'total' => 0];
                }
            }
            $religionByClass = [];

            $ageBuckets = ['<= 12 Tahun', '13 Tahun', '14 Tahun', '15 Tahun', '>= 16 Tahun', 'Belum Valid'];
            $ageStats = [];
            foreach ($ageBuckets as $b) {
                $ageStats[$b] = ['L' => 0, 'P' => 0, 'total' => 0];
            }

            $transportCounts = [];
            $livingCounts = [];
            $programCounts = [];
            $maleCount = 0;
            $femaleCount = 0;

            foreach ($students as $student) {
                $gender = strtoupper((string) $student->gender) === 'P' ? 'P' : 'L';
                if ($gender === 'L') {
                    $maleCount++;
                } else {
                    $femaleCount++;
                }

                $classId = $activeClassIdsByStudent[$student->id] ?? null;
                $gradeKey = '7';
                if ($classId && isset($classStats[$classId])) {
                    if ($gender === 'L') {
                        $classStats[$classId]['male']++;
                    } else {
                        $classStats[$classId]['female']++;
                    }
                    $classStats[$classId]['total']++;
                    $gradeKey = (string) $classStats[$classId]['grade_level'];
                }

                // Agama ternormalisasi
                $rel = $this->normalizeReligion((string) ($student->religion ?? ''));
                $religionTotals[$rel]++;
                if (isset($religionByGrade[$gradeKey][$rel])) {
                    $religionByGrade[$gradeKey][$rel][$gender]++;
                    $religionByGrade[$gradeKey][$rel]['total']++;
                }
                if ($classId && isset($classStats[$classId])) {
                    $cName = $classStats[$classId]['class_name'];
                    if (! isset($religionByClass[$cName])) {
                        $religionByClass[$cName] = array_fill_keys($religionsOrder, 0) + ['total' => 0];
                    }
                    $religionByClass[$cName][$rel]++;
                    $religionByClass[$cName]['total']++;
                }

                // Kelompok Umur (validasi rentang wajar 9..20 tahun agar typo tahun lahir tidak merusak statistik)
                $bucket = 'Belum Valid';
                if ($student->birth_date) {
                    $age = (int) $student->birth_date->diffInYears($today, false);
                    if ($age >= 9 && $age <= 20) {
                        $bucket = match (true) {
                            $age <= 12 => '<= 12 Tahun',
                            $age === 13 => '13 Tahun',
                            $age === 14 => '14 Tahun',
                            $age === 15 => '15 Tahun',
                            default => '>= 16 Tahun',
                        };
                    }
                }
                $ageStats[$bucket][$gender]++;
                $ageStats[$bucket]['total']++;

                // Transportasi
                $tr = trim((string) ($student->transportation_mode ?? ''));
                $trLabel = $tr !== '' ? $tr : 'Belum diisi';
                $transportCounts[$trLabel] = ($transportCounts[$trLabel] ?? 0) + 1;

                // Tempat Tinggal
                $lv = $this->normalizeLivingWith((string) ($student->living_with ?? ''));
                $livingCounts[$lv] = ($livingCounts[$lv] ?? 0) + 1;

                // Program
                $prog = strtoupper(trim((string) ($student->program_type ?? 'reguler')));
                $progLabel = match ($prog) {
                    'ICP' => 'ICP',
                    'TAHFIDZ' => 'Tahfidz',
                    'INKLUSI' => 'Inklusi',
                    default => 'Reguler',
                };
                $programCounts[$progLabel] = ($programCounts[$progLabel] ?? 0) + 1;
            }

            $activeRombels = array_values(array_filter($classStats, fn ($c) => $c['total'] > 0));
            $activeRombelCount = count($activeRombels);
            $totalStudents = $students->count();

            arsort($transportCounts);
            arsort($livingCounts);

            return [
                'kpi' => [
                    'total_students' => $totalStudents,
                    'male_count' => $maleCount,
                    'female_count' => $femaleCount,
                    'active_rombel_count' => $activeRombelCount,
                    'total_configured_classes' => count($classStats),
                    'avg_per_active_class' => $activeRombelCount > 0 ? round($totalStudents / $activeRombelCount, 1) : 0,
                    'target_quota_per_class' => 32,
                ],
                'by_class' => array_values($classStats),
                'by_religion' => collect($religionTotals)->map(fn ($cnt, $label) => [
                    'label' => $label,
                    'count' => $cnt,
                    'percentage' => $totalStudents > 0 ? round(($cnt / $totalStudents) * 100, 1) : 0,
                ])->values()->all(),
                'religion_by_grade_gender' => $religionByGrade,
                'religion_by_class' => $religionByClass,
                'by_age_group' => collect($ageStats)->map(fn ($row, $label) => [
                    'label' => $label,
                    'male' => $row['L'],
                    'female' => $row['P'],
                    'total' => $row['total'],
                    'percentage' => $totalStudents > 0 ? round(($row['total'] / $totalStudents) * 100, 1) : 0,
                ])->values()->all(),
                'by_transportation' => collect($transportCounts)->map(fn ($cnt, $label) => [
                    'label' => $label,
                    'count' => $cnt,
                    'percentage' => $totalStudents > 0 ? round(($cnt / $totalStudents) * 100, 1) : 0,
                ])->values()->all(),
                'by_living_with' => collect($livingCounts)->map(fn ($cnt, $label) => [
                    'label' => $label,
                    'count' => $cnt,
                    'percentage' => $totalStudents > 0 ? round(($cnt / $totalStudents) * 100, 1) : 0,
                ])->values()->all(),
                'by_program' => collect($programCounts)->map(fn ($cnt, $label) => [
                    'label' => $label,
                    'count' => $cnt,
                    'percentage' => $totalStudents > 0 ? round(($cnt / $totalStudents) * 100, 1) : 0,
                ])->values()->all(),
                'generated_at' => Carbon::now('Asia/Jakarta')->toIso8601String(),
            ];
        });
    }

    /**
     * BE-RPT-02: Leger & Kontak Darurat Kelas Perwalian (setara Dashboard_Wali_Kelas).
     * Memfilter ketat hanya siswa status aktif & penempatan aktif (left_at IS NULL).
     */
    public function getHomeroomRoster(Request $request): array
    {
        $user = $request->user();
        if (! $user) {
            throw new HttpException(401, 'Unauthenticated');
        }

        $isAdminViewer = $user->hasRole(['super_admin', 'admin_tu', 'principal'])
            || $user->hasPermission('master.student.read')
            || $user->hasPermission('executive.dashboard.view');

        $teacher = Teacher::where('user_id', $user->id)->first();
        $schoolId = $user->school_id;

        if (! $isAdminViewer && ! $teacher) {
            throw new HttpException(403, 'Akses ditolak: Anda bukan wali kelas atau staf berwenang.');
        }

        $availableClassesQuery = SchoolClass::with(['homeroomTeacher:id,full_name', 'gradeLevel:id,name'])
            ->when($schoolId && ! $user->hasRole('super_admin'), fn ($q) => $q->where('school_id', $schoolId))
            ->whereHas('academicYear', fn ($q) => $q->where('is_active', true))
            ->orderBy('name');

        if (! $isAdminViewer) {
            $availableClassesQuery->where('homeroom_teacher_id', $teacher->id);
        }

        $availableClasses = $availableClassesQuery->get();
        if ($availableClasses->isEmpty() && ! $isAdminViewer) {
            throw new HttpException(403, 'Anda tidak ditugaskan sebagai Wali Kelas pada tahun ajaran aktif.');
        }

        $requestedClassId = $request->query('class_id');
        if ($requestedClassId) {
            $selectedClass = $availableClasses->firstWhere('id', $requestedClassId);
            if (! $selectedClass) {
                if (! $isAdminViewer) {
                    throw new HttpException(403, 'Akses ditolak: Kelas tersebut bukan kelas perwalian Anda.');
                }
                $selectedClass = SchoolClass::with(['homeroomTeacher:id,full_name', 'gradeLevel:id,name'])
                    ->when($schoolId && ! $user->hasRole('super_admin'), fn ($q) => $q->where('school_id', $schoolId))
                    ->findOrFail($requestedClassId);
            }
        } else {
            $selectedClass = $availableClasses->first();
        }

        if (! $selectedClass) {
            return [
                'can_select_any_class' => $isAdminViewer,
                'available_classes' => [],
                'selected_class' => null,
                'kpi' => ['total' => 0, 'male' => 0, 'female' => 0],
                'students' => [],
            ];
        }

        $students = Student::query()
            ->whereIn('status', ['aktif', 'active'])
            ->whereHas('classes', function ($q) use ($selectedClass) {
                $q->where('classes.id', $selectedClass->id)
                    ->whereNull('class_students.left_at');
            })
            ->with(['guardians'])
            ->orderBy('full_name')
            ->get();

        $male = $students->where('gender', 'L')->count();
        $female = $students->where('gender', 'P')->count();

        $rows = $students->values()->map(function (Student $st, int $idx) {
            $father = $st->guardians->first(fn ($g) => in_array(strtolower((string) $g->pivot->relationship), ['ayah', 'father', 'ayah_kandung'], true));
            $mother = $st->guardians->first(fn ($g) => in_array(strtolower((string) $g->pivot->relationship), ['ibu', 'mother', 'ibu_kandung'], true));

            return [
                'no' => $idx + 1,
                'id' => $st->id,
                'nis' => $st->nis,
                'nisn' => $st->nisn,
                'full_name' => $st->full_name,
                'gender' => $st->gender,
                'birth_place' => $st->birth_place,
                'birth_date' => $st->birth_date?->format('Y-m-d'),
                'father_name' => $father?->full_name ?? '-',
                'father_phone' => $father?->whatsapp_number ?: ($father?->phone ?? '-'),
                'mother_name' => $mother?->full_name ?? '-',
                'mother_phone' => $mother?->whatsapp_number ?: ($mother?->phone ?? '-'),
                'student_phone' => $st->whatsapp_number ?: ($st->phone ?? '-'),
                'address' => $st->address ?? '-',
                'program_type' => $st->program_type ?? 'reguler',
                'status' => $st->status,
            ];
        })->all();

        return [
            'can_select_any_class' => $isAdminViewer,
            'available_classes' => $availableClasses->map(fn (SchoolClass $c) => [
                'id' => $c->id,
                'name' => $c->name,
                'homeroom_teacher' => $c->homeroomTeacher?->full_name ?? '-',
            ])->values()->all(),
            'selected_class' => [
                'id' => $selectedClass->id,
                'name' => $selectedClass->name,
                'grade_level' => $selectedClass->gradeLevel?->name,
                'homeroom_teacher' => $selectedClass->homeroomTeacher?->full_name ?? '-',
            ],
            'kpi' => [
                'total' => $students->count(),
                'male' => $male,
                'female' => $female,
            ],
            'students' => $rows,
        ];
    }

    protected function normalizeReligion(string $raw): string
    {
        $v = strtolower(trim($raw));
        if ($v === '') {
            return 'Lainnya';
        }

        return match (true) {
            str_contains($v, 'islam') => 'Islam',
            str_contains($v, 'krist') => 'Kristen',
            str_contains($v, 'kat') || str_contains($v, 'kath') => 'Katolik',
            str_contains($v, 'hindu') => 'Hindu',
            str_contains($v, 'bud') => 'Buddha',
            str_contains($v, 'kong') || str_contains($v, 'khong') => 'Khonghucu',
            default => 'Lainnya',
        };
    }

    protected function normalizeLivingWith(string $raw): string
    {
        $v = strtolower(trim($raw));
        if ($v === '') {
            return 'Belum diisi';
        }
        if (str_contains($v, 'orang tua')) {
            return 'Bersama Orang Tua';
        }
        if (str_contains($v, 'wali')) {
            return 'Wali';
        }
        if (str_contains($v, 'kost') || str_contains($v, 'asrama')) {
            return 'Kost / Asrama';
        }

        return 'Lainnya';
    }

    protected function inferGradeLevel(string $className): string
    {
        if (preg_match('/^(7|8|9)/', trim($className), $m)) {
            return $m[1];
        }

        return '7';
    }
}
