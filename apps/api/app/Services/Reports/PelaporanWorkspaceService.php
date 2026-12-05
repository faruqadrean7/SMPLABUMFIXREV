<?php

namespace App\Services\Reports;

use App\Models\Asset;
use App\Models\AuditLog;
use App\Models\EmployeeProfile;
use App\Models\Exam;
use App\Models\Extracurricular;
use App\Models\FinanceCashTransaction;
use App\Models\LibraryBook;
use App\Models\Payment;
use App\Models\ReportExportLog;
use App\Models\SarprasRoom;
use App\Models\SchoolClass;
use App\Models\Student;
use App\Models\Invoice;
use App\Models\Subject;
use App\Models\Teacher;
use App\Models\UksVisit;
use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class PelaporanWorkspaceService
{
    private function schoolScope(User $user): ?string
    {
        return $user->hasRole('super_admin') ? null : $user->school_id;
    }

    public function getSummary(User $user, string $section): array
    {
        $schoolId = $this->schoolScope($user);

        if ($section === 'kesiswaan-akademik') {
            $studentsActive = Student::query()
                ->when($schoolId, fn ($q) => $q->where('school_id', $schoolId))
                ->where('status', 'active')
                ->count();
            $classesCount = SchoolClass::query()->when($schoolId, fn ($q) => $q->where('school_id', $schoolId))->count();
            $subjectsCount = Subject::query()->when($schoolId, fn ($q) => $q->where('school_id', $schoolId))->count();
            $examsCount = Exam::query()->when($schoolId, fn ($q) => $q->where('school_id', $schoolId))->count();

            return [
                'section' => $section,
                'metrics' => [
                    ['label' => 'Siswa Aktif', 'value' => $studentsActive],
                    ['label' => 'Rombongan Belajar', 'value' => $classesCount],
                    ['label' => 'Mata Pelajaran', 'value' => $subjectsCount],
                    ['label' => 'Ujian CBT Terdaftar', 'value' => $examsCount],
                ],
            ];
        }

        if ($section === 'keuangan-kepegawaian') {
            $teachersCount = Teacher::query()->when($schoolId, fn ($q) => $q->where('school_id', $schoolId))->count();
            $employeesCount = EmployeeProfile::query()->when($schoolId, fn ($q) => $q->where('school_id', $schoolId))->count();
            $invoicesTotal = Invoice::query()->when($schoolId, fn ($q) => $q->where('school_id', $schoolId))->count();
            $paymentsTotal = (int) Payment::query()->when($schoolId, fn ($q) => $q->where('school_id', $schoolId))->sum('amount');
            $cashTxCount = FinanceCashTransaction::query()->when($schoolId, fn ($q) => $q->where('school_id', $schoolId))->count();

            return [
                'section' => $section,
                'metrics' => [
                    ['label' => 'Total Guru', 'value' => $teachersCount],
                    ['label' => 'Profil Pegawai HRM', 'value' => $employeesCount],
                    ['label' => 'Tagihan Siswa', 'value' => $invoicesTotal],
                    ['label' => 'Total Pembayaran Masuk (IDR)', 'value' => $paymentsTotal],
                    ['label' => 'Transaksi Kas Operasional', 'value' => $cashTxCount],
                ],
            ];
        }

        if ($section === 'sarpras-statistik') {
            $assetsCount = Asset::query()->when($schoolId, fn ($q) => $q->where('school_id', $schoolId))->count();
            $roomsCount = SarprasRoom::query()->when($schoolId, fn ($q) => $q->where('school_id', $schoolId))->count();
            $booksCount = LibraryBook::query()->when($schoolId, fn ($q) => $q->where('school_id', $schoolId))->count();
            $uksVisitsCount = UksVisit::query()->when($schoolId, fn ($q) => $q->where('school_id', $schoolId))->count();

            return [
                'section' => $section,
                'metrics' => [
                    ['label' => 'Total Aset Sarpras', 'value' => $assetsCount],
                    ['label' => 'Ruangan Terdaftar', 'value' => $roomsCount],
                    ['label' => 'Judul Buku Perpustakaan', 'value' => $booksCount],
                    ['label' => 'Kunjungan UKS', 'value' => $uksVisitsCount],
                ],
            ];
        }

        // evaluasi-rekap (default)
        return [
            'section' => 'evaluasi-rekap',
            'metrics' => [
                ['label' => 'Siswa Terdaftar', 'value' => Student::query()->when($schoolId, fn ($q) => $q->where('school_id', $schoolId))->count()],
                ['label' => 'Guru & Staf', 'value' => Teacher::query()->when($schoolId, fn ($q) => $q->where('school_id', $schoolId))->count()],
                ['label' => 'Ekstrakurikuler', 'value' => Extracurricular::query()->when($schoolId, fn ($q) => $q->where('school_id', $schoolId))->count()],
                ['label' => 'Total Aktivitas Audit', 'value' => AuditLog::query()->when($schoolId, fn ($q) => $q->where('school_id', $schoolId))->count()],
            ],
        ];
    }

    public function listExportLogs(User $user)
    {
        $schoolId = $this->schoolScope($user);

        return ReportExportLog::query()
            ->with('exporter:id,username')
            ->when($schoolId, fn ($q) => $q->where('school_id', $schoolId))
            ->latest()
            ->paginate(20);
    }

    public function generateExport(User $user, string $reportType, string $format, Request $request): array
    {
        $summary = $this->getSummary($user, $reportType);
        $metrics = $summary['metrics'];

        $lines = ["Metrik,Nilai"];
        foreach ($metrics as $m) {
            $label = str_replace('"', '""', (string) $m['label']);
            $value = (string) $m['value'];
            $lines[] = "\"{$label}\",\"{$value}\"";
        }
        $csvContent = implode("\n", $lines);

        $log = DB::transaction(function () use ($user, $reportType, $format, $metrics, $request) {
            $entry = ReportExportLog::create([
                'school_id' => $user->school_id,
                'report_type' => $reportType,
                'format' => $format,
                'row_count' => count($metrics),
                'exported_by' => $user->id,
            ]);

            AuditLog::create([
                'school_id' => $user->school_id,
                'actor_id' => $user->id,
                'action' => 'reports.exported',
                'entity' => 'ReportExportLog',
                'entity_id' => $entry->id,
                'old_value' => null,
                'new_value' => $entry->toArray(),
                'ip' => $request->ip(),
                'user_agent' => $request->userAgent(),
            ]);

            return $entry;
        });

        return [
            'export_log' => $log,
            'filename' => "laporan-{$reportType}-" . now()->format('Ymd-His') . '.csv',
            'csv_content' => $csvContent,
            'metrics' => $metrics,
        ];
    }
}
