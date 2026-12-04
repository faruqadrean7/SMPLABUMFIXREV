<?php

namespace App\Services\Rpt;

use App\Models\Attendance;
use App\Models\SchoolClass;
use App\Models\Student;
use App\Models\Teacher;
use App\Services\SiteSettingService;
use Barryvdh\DomPDF\Facade\Pdf;
use Carbon\Carbon;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Symfony\Component\HttpKernel\Exception\HttpException;

class AttendancePrintService
{
    public function __construct(
        protected SiteSettingService $siteSettingService
    ) {}

    /**
     * BE-RPT-01 / Absen_Cetak: Daftar Hadir Siswa siap cetak per kelas (hanya siswa aktif).
     */
    public function getPrintableSheet(Request $request): array
    {
        $class = $this->resolveAuthorizedClass($request);
        $slots = min(16, max(1, (int) $request->query('slots', 10)));

        $students = Student::query()
            ->whereIn('status', ['aktif', 'active'])
            ->whereHas('classes', function ($q) use ($class) {
                $q->where('classes.id', $class->id)
                    ->whereNull('class_students.left_at');
            })
            ->orderBy('full_name')
            ->get(['id', 'nis', 'nisn', 'full_name', 'gender']);

        return [
            'school' => $this->resolveSchoolHeader(),
            'class' => [
                'id' => $class->id,
                'name' => $class->name,
                'academic_year' => $class->academicYear?->name ?? '-',
                'homeroom_teacher' => $class->homeroomTeacher?->full_name ?? '-',
            ],
            'slots' => $slots,
            'male_count' => $students->where('gender', 'L')->count(),
            'female_count' => $students->where('gender', 'P')->count(),
            'total_students' => $students->count(),
            'students' => $students->values()->map(fn (Student $s, int $i) => [
                'no' => $i + 1,
                'id' => $s->id,
                'nis' => $s->nis,
                'nisn' => $s->nisn,
                'full_name' => $s->full_name,
                'gender' => $s->gender,
            ])->all(),
        ];
    }

    public function renderPrintablePdf(Request $request): string
    {
        $data = $this->getPrintableSheet($request);
        $pdf = Pdf::loadView('reports.absen-cetak', $data)
            ->setPaper('a4', 'portrait')
            ->setOption([
                'isHtml5ParserEnabled' => true,
                'isRemoteEnabled' => false,
                'defaultFont' => 'Helvetica',
            ]);

        return $pdf->output(['compress' => 0]);
    }

    /**
     * BE-RPT-01 / Rekap_Absen: Matriks Rekapitulasi Presensi Bulanan (Siswa x Tanggal 1..31).
     */
    public function getMonthlyMatrix(Request $request): array
    {
        $class = $this->resolveAuthorizedClass($request);
        $now = Carbon::now('Asia/Jakarta');
        $month = min(12, max(1, (int) $request->query('month', $now->month)));
        $year = min(2100, max(2020, (int) $request->query('year', $now->year)));

        $startDate = Carbon::create($year, $month, 1, 0, 0, 0, 'Asia/Jakarta');
        $daysInMonth = $startDate->daysInMonth;
        $endDate = $startDate->copy()->endOfMonth();

        $students = Student::query()
            ->whereIn('status', ['aktif', 'active'])
            ->whereHas('classes', function ($q) use ($class) {
                $q->where('classes.id', $class->id)
                    ->whereNull('class_students.left_at');
            })
            ->orderBy('full_name')
            ->get(['id', 'nis', 'full_name', 'gender']);

        $studentIds = $students->pluck('id')->all();

        $attendanceByStudentDay = [];
        if (! empty($studentIds)) {
            $records = Attendance::query()
                ->whereIn('student_id', $studentIds)
                ->whereBetween('att_date', [$startDate->toDateString(), $endDate->toDateString()])
                ->orderBy('created_at')
                ->get(['student_id', 'att_date', 'status']);

            foreach ($records as $rec) {
                $day = (int) Carbon::parse($rec->att_date)->day;
                $attendanceByStudentDay[$rec->student_id][$day] = $this->mapStatusCode((string) $rec->status);
            }
        }

        $rows = [];
        $summaryTotals = ['H' => 0, 'S' => 0, 'I' => 0, 'A' => 0, 'T' => 0];

        foreach ($students->values() as $idx => $student) {
            $days = [];
            $counts = ['H' => 0, 'S' => 0, 'I' => 0, 'A' => 0, 'T' => 0];

            for ($d = 1; $d <= $daysInMonth; $d++) {
                $code = $attendanceByStudentDay[$student->id][$d] ?? '';
                $days[$d] = $code;
                if ($code !== '' && isset($counts[$code])) {
                    $counts[$code]++;
                    $summaryTotals[$code]++;
                }
            }

            $rows[] = [
                'no' => $idx + 1,
                'id' => $student->id,
                'nis' => $student->nis,
                'full_name' => $student->full_name,
                'gender' => $student->gender,
                'days' => $days,
                'totals' => $counts,
            ];
        }

        return [
            'school' => $this->resolveSchoolHeader(),
            'class' => [
                'id' => $class->id,
                'name' => $class->name,
                'academic_year' => $class->academicYear?->name ?? '-',
                'homeroom_teacher' => $class->homeroomTeacher?->full_name ?? '-',
            ],
            'month' => $month,
            'month_name' => $startDate->translatedFormat('F'),
            'year' => $year,
            'days_in_month' => $daysInMonth,
            'summary' => $summaryTotals,
            'rows' => $rows,
        ];
    }

    public function exportMonthlyMatrixCsv(Request $request): array
    {
        $matrix = $this->getMonthlyMatrix($request);
        $handle = fopen('php://temp', 'w+');
        fprintf($handle, chr(0xEF).chr(0xBB).chr(0xBF));

        $header = ['No', 'NIS', 'Nama Lengkap', 'L/P'];
        for ($d = 1; $d <= $matrix['days_in_month']; $d++) {
            $header[] = (string) $d;
        }
        array_push($header, 'H', 'S', 'I', 'A', 'T');
        fputcsv($handle, $header);

        foreach ($matrix['rows'] as $row) {
            $line = [$row['no'], $row['nis'], $row['full_name'], $row['gender']];
            for ($d = 1; $d <= $matrix['days_in_month']; $d++) {
                $line[] = $row['days'][$d] ?: '.';
            }
            array_push(
                $line,
                $row['totals']['H'],
                $row['totals']['S'],
                $row['totals']['I'],
                $row['totals']['A'],
                $row['totals']['T']
            );
            fputcsv($handle, $line);
        }

        rewind($handle);
        $csv = stream_get_contents($handle);
        fclose($handle);

        $safeClass = preg_replace('/[^A-Za-z0-9_-]/', '', (string) $matrix['class']['name']);

        return [
            'filename' => sprintf('rekap_absen_%s_%04d_%02d.csv', $safeClass, $matrix['year'], $matrix['month']),
            'content' => $csv,
        ];
    }

    public function renderMonthlyMatrixPdf(Request $request): string
    {
        $matrix = $this->getMonthlyMatrix($request);
        $pdf = Pdf::loadView('reports.rekap-absen-bulanan', $matrix)
            ->setPaper('a4', 'landscape')
            ->setOption([
                'isHtml5ParserEnabled' => true,
                'isRemoteEnabled' => false,
                'defaultFont' => 'Helvetica',
            ]);

        return $pdf->output(['compress' => 0]);
    }

    protected function resolveAuthorizedClass(Request $request): SchoolClass
    {
        $user = $request->user();
        if (! $user) {
            throw new HttpException(401, 'Unauthenticated');
        }

        $isGlobalStaff = $user->hasRole(['super_admin', 'admin_tu', 'principal'])
            || $user->hasPermission('reports.view')
            || $user->hasPermission('master.student.read')
            || $user->hasPermission('academic.attendance.read');

        $teacher = Teacher::where('user_id', $user->id)->first();
        if (! $isGlobalStaff && ! $teacher) {
            throw new HttpException(403, 'Anda tidak memiliki izin mengakses daftar hadir kelas.');
        }

        $classId = $request->query('class_id');
        if (! $classId && $teacher) {
            $classId = SchoolClass::where('homeroom_teacher_id', $teacher->id)
                ->whereHas('academicYear', fn ($q) => $q->where('is_active', true))
                ->value('id');
        }

        if (! $classId) {
            throw new HttpException(422, 'Parameter class_id wajib dipilih.');
        }

        $class = SchoolClass::with(['academicYear', 'homeroomTeacher'])->findOrFail($classId);
        if ($user->school_id && ! $user->hasRole('super_admin') && $class->school_id !== $user->school_id) {
            throw new HttpException(403, 'Akses lintas sekolah ditolak.');
        }

        if (! $isGlobalStaff) {
            $isHomeroom = $class->homeroom_teacher_id === $teacher->id;
            $teachesClass = DB::table('teaching_assignments')
                ->where('teacher_id', $teacher->id)
                ->where('class_id', $class->id)
                ->exists();

            if (! $isHomeroom && ! $teachesClass) {
                throw new HttpException(403, 'Anda hanya dapat mengakses daftar hadir kelas yang Anda ampu atau perwalian Anda.');
            }
        }

        return $class;
    }

    protected function mapStatusCode(string $status): string
    {
        return match (strtolower(trim($status))) {
            'hadir', 'present' => 'H',
            'sakit', 'sick' => 'S',
            'izin', 'excused', 'permission' => 'I',
            'alpa', 'alpha', 'absent' => 'A',
            'terlambat', 'late' => 'T',
            default => '',
        };
    }

    protected function resolveSchoolHeader(): array
    {
        $siteProfile = $this->siteSettingService->getSiteProfile();
        $identity = is_array($siteProfile['identity'] ?? null) ? $siteProfile['identity'] : [];
        $address = is_array($siteProfile['address'] ?? null) ? $siteProfile['address'] : [];
        $contact = is_array($siteProfile['contact'] ?? null) ? $siteProfile['contact'] : [];

        return [
            'name' => trim((string) ($identity['name'] ?? '')) ?: 'SMP Laboratorium Universitas Negeri Malang',
            'address' => implode(', ', array_filter([
                $address['street'] ?? 'Jl. Simpang Bogor T.7',
                $address['city'] ?? 'Malang',
            ])),
            'phone' => $contact['phone'] ?? '',
        ];
    }
}
