<?php

namespace App\Services\Reports;

use App\Models\Asset;
use App\Models\Attendance;
use App\Models\AuditLog;
use App\Models\EmployeeProfile;
use App\Models\Exam;
use App\Models\Extracurricular;
use App\Models\FinanceCashTransaction;
use App\Models\HrmContract;
use App\Models\HrmPayroll;
use App\Models\Invoice;
use App\Models\LibraryBook;
use App\Models\Loan;
use App\Models\Payment;
use App\Models\ReportExportLog;
use App\Models\SarprasRoom;
use App\Models\SchoolClass;
use App\Models\Student;
use App\Models\StudentPoint;
use App\Models\Subject;
use App\Models\Teacher;
use App\Models\Ticket;
use App\Models\TuLetter;
use App\Models\UksReferral;
use App\Models\UksVisit;
use App\Models\User;
use App\Services\SiteSettingService;
use Barryvdh\DomPDF\Facade\Pdf;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Symfony\Component\HttpKernel\Exception\HttpException;

class PelaporanWorkspaceService
{
    public const REPORT_TITLES = [
        'kesiswaan-akademik' => 'Laporan Kesiswaan & Akademik',
        'keuangan-kepegawaian' => 'Laporan Keuangan & Kepegawaian',
        'sarpras-statistik' => 'Laporan Sarpras & Statistik Sekolah',
        'evaluasi-rekap' => 'Evaluasi Kinerja & Rekapitulasi 15 Modul',
    ];

    private function schoolScope(User $user): ?string
    {
        return $user->hasRole('super_admin') ? null : $user->school_id;
    }

    private function assertSameSchool(User $user, ?string $resourceSchoolId): void
    {
        if (! $user->hasRole('super_admin') && $resourceSchoolId !== $user->school_id) {
            throw new HttpException(404, 'Riwayat ekspor laporan tidak ditemukan untuk sekolah Anda.');
        }
    }

    private function assertSectionAuthorized(User $user, string $section): void
    {
        if ($section !== 'keuangan-kepegawaian') {
            return;
        }

        $allowed = $user->hasRole(['super_admin', 'principal'])
            || $user->hasPermission('finance.report.view')
            || $user->hasPermission('executive.dashboard.view')
            || $user->hasPermission('dashboard.executive');

        if (! $allowed) {
            throw new HttpException(403, 'Akses ditolak: Laporan keuangan dan kepegawaian hanya untuk pimpinan atau pemegang izin laporan keuangan.');
        }
    }

    private function escapeLike(string $value): string
    {
        return str_replace(['\\', '%', '_'], ['\\\\', '\\%', '\\_'], mb_strtolower(trim($value)));
    }

    public function sanitizeCsvCell(mixed $value): string
    {
        $str = (string) ($value ?? '');
        if ($str === '') {
            return '';
        }

        if (preg_match('/^[=+\-@\t\r]/', $str) === 1 && preg_match('/^-\d+(?:\.\d+)?$/', $str) !== 1) {
            $str = "'".$str;
        }

        return str_replace('"', '""', $str);
    }

    private function applyDateRange($query, string $column, ?string $dateFrom, ?string $dateTo)
    {
        return $query
            ->when($dateFrom, fn ($q) => $q->whereDate($column, '>=', $dateFrom))
            ->when($dateTo, fn ($q) => $q->whereDate($column, '<=', $dateTo));
    }

    public function getSummary(User $user, string $section, ?string $dateFrom = null, ?string $dateTo = null): array
    {
        $this->assertSectionAuthorized($user, $section);
        $schoolId = $this->schoolScope($user);

        if ($section === 'kesiswaan-akademik') {
            $studentsActive = Student::query()
                ->when($schoolId, fn ($q) => $q->where('school_id', $schoolId))
                ->whereIn('status', ['active', 'aktif'])
                ->count();
            $classesCount = SchoolClass::query()->when($schoolId, fn ($q) => $q->where('school_id', $schoolId))->count();
            $subjectsCount = Subject::query()->when($schoolId, fn ($q) => $q->where('school_id', $schoolId))->count();
            $examsCount = Exam::query()->when($schoolId, fn ($q) => $q->where('school_id', $schoolId))->count();

            $attendanceBase = Attendance::query()
                ->when($schoolId, fn ($q) => $q->whereHas('student', fn ($sq) => $sq->where('school_id', $schoolId)));
            $this->applyDateRange($attendanceBase, 'att_date', $dateFrom, $dateTo);
            $attHadir = (clone $attendanceBase)->whereIn('status', ['hadir', 'present'])->count();
            $attNonHadir = (clone $attendanceBase)->whereNotIn('status', ['hadir', 'present'])->count();

            $pointsQuery = StudentPoint::query()
                ->when($schoolId, fn ($q) => $q->whereHas('student', fn ($sq) => $sq->where('school_id', $schoolId)));
            $this->applyDateRange($pointsQuery, 'point_date', $dateFrom, $dateTo);
            $pointsCount = $pointsQuery->count();

            $classRows = SchoolClass::query()
                ->with('homeroomTeacher:id,full_name')
                ->withCount(['students as active_students_count' => fn ($q) => $q->whereNull('class_students.left_at')])
                ->when($schoolId, fn ($q) => $q->where('school_id', $schoolId))
                ->orderBy('name')
                ->limit(15)
                ->get()
                ->map(fn (SchoolClass $c) => [
                    $c->name,
                    $c->homeroomTeacher?->full_name ?? '-',
                    (string) $c->active_students_count,
                    ($c->capacity ?? 0) > 0 ? "Kapasitas {$c->capacity} siswa" : 'Aktif',
                ])
                ->all();

            $rows = array_merge($classRows, [
                ['Rekap Presensi Hadir', 'Presensi Periode', (string) $attHadir, 'Hadir tercatat'],
                ['Rekap Sakit/Izin/Alpa', 'Presensi Periode', (string) $attNonHadir, 'Ketidakhadiran tercatat'],
                ['Catatan Poin Karakter', 'Kesiswaan', (string) $pointsCount, 'Prestasi & ketertiban'],
            ]);

            return [
                'section' => $section,
                'period' => ['date_from' => $dateFrom, 'date_to' => $dateTo],
                'metrics' => [
                    ['label' => 'Siswa Aktif', 'value' => $studentsActive],
                    ['label' => 'Rombongan Belajar', 'value' => $classesCount],
                    ['label' => 'Mata Pelajaran', 'value' => $subjectsCount],
                    ['label' => 'Ujian CBT Terdaftar', 'value' => $examsCount],
                ],
                'columns' => ['Kelas / Indikator', 'Wali Kelas / Kategori', 'Jumlah', 'Keterangan'],
                'rows' => $rows,
            ];
        }

        if ($section === 'keuangan-kepegawaian') {
            $teachersCount = Teacher::query()->when($schoolId, fn ($q) => $q->where('school_id', $schoolId))->count();
            $employeesCount = EmployeeProfile::query()->when($schoolId, fn ($q) => $q->where('school_id', $schoolId))->count();
            $activeContractsCount = HrmContract::query()->when($schoolId, fn ($q) => $q->where('school_id', $schoolId))->where('status', 'aktif')->count();
            $payrollsTotal = (int) HrmPayroll::query()->when($schoolId, fn ($q) => $q->where('school_id', $schoolId))->sum('net_salary');

            $invoiceBase = Invoice::query()->when($schoolId, fn ($q) => $q->where('school_id', $schoolId));
            $invoicesTotal = (clone $invoiceBase)->count();
            $unpaidInvoicesQuery = (clone $invoiceBase)->whereIn('status', ['unpaid', 'partial', 'overdue']);
            $receivablesTotal = (int) $unpaidInvoicesQuery
                ->selectRaw('COALESCE(SUM(GREATEST(0, total_amount - paid_amount)), 0) as total_due')
                ->value('total_due');

            $paymentsQuery = Payment::query()->when($schoolId, fn ($q) => $q->where('school_id', $schoolId));
            $this->applyDateRange($paymentsQuery, 'payment_date', $dateFrom, $dateTo);
            $paymentsTotal = (int) $paymentsQuery->sum('amount');

            $cashQuery = FinanceCashTransaction::query()->when($schoolId, fn ($q) => $q->where('school_id', $schoolId));
            $this->applyDateRange($cashQuery, 'transaction_date', $dateFrom, $dateTo);
            $cashTxCount = (clone $cashQuery)->count();
            $cashIn = (int) (clone $cashQuery)->where('transaction_type', 'masuk')->sum('amount');
            $cashOut = (int) (clone $cashQuery)->where('transaction_type', 'keluar')->sum('amount');

            return [
                'section' => $section,
                'period' => ['date_from' => $dateFrom, 'date_to' => $dateTo],
                'metrics' => [
                    ['label' => 'Total Guru', 'value' => $teachersCount],
                    ['label' => 'Profil Pegawai HRM', 'value' => $employeesCount],
                    ['label' => 'Tagihan Siswa', 'value' => $invoicesTotal],
                    ['label' => 'Total Pembayaran Masuk (IDR)', 'value' => $paymentsTotal],
                    ['label' => 'Transaksi Kas Operasional', 'value' => $cashTxCount],
                ],
                'columns' => ['Pos / Indikator', 'Bidang', 'Capaian / Nominal', 'Keterangan'],
                'rows' => [
                    ['Pembayaran Tagihan Masuk', 'Keuangan', 'Rp '.number_format($paymentsTotal, 0, ',', '.'), 'Periode terpilih'],
                    ['Piutang SPP Belum Lunas', 'Keuangan', 'Rp '.number_format($receivablesTotal, 0, ',', '.'), 'Sisa tagihan berjalan'],
                    ['Kas Masuk Operasional', 'Keuangan', 'Rp '.number_format($cashIn, 0, ',', '.'), 'Arus kas masuk'],
                    ['Kas Keluar Operasional', 'Keuangan', 'Rp '.number_format($cashOut, 0, ',', '.'), 'Arus kas keluar'],
                    ['Saldo Kas Bersih', 'Keuangan', 'Rp '.number_format($cashIn - $cashOut, 0, ',', '.'), 'Masuk dikurangi keluar'],
                    ['Kontrak / SK Pegawai Aktif', 'Kepegawaian (HRM)', (string) $activeContractsCount, 'Dokumen SK aktif'],
                    ['Akumulasi Slip Gaji Tercatat', 'Kepegawaian (HRM)', 'Rp '.number_format($payrollsTotal, 0, ',', '.'), 'Total net salary'],
                ],
            ];
        }

        if ($section === 'sarpras-statistik') {
            $assetsBase = Asset::query()->when($schoolId, fn ($q) => $q->where('school_id', $schoolId));
            $assetsCount = (clone $assetsBase)->count();
            $assetsGood = (clone $assetsBase)->where('asset_condition', 'baik')->count();
            $assetsDamaged = (clone $assetsBase)->where('asset_condition', '!=', 'baik')->count();
            $roomsCount = SarprasRoom::query()->when($schoolId, fn ($q) => $q->where('school_id', $schoolId))->count();
            $booksCount = LibraryBook::query()->when($schoolId, fn ($q) => $q->where('school_id', $schoolId))->count();

            $loansBase = Loan::query()
                ->when($schoolId, fn ($q) => $q->whereHas('book', fn ($bq) => $bq->where('school_id', $schoolId)));
            $this->applyDateRange($loansBase, 'loan_date', $dateFrom, $dateTo);
            $activeLoans = (clone $loansBase)->whereIn('status', ['active', 'dipinjam', 'overdue', 'terlambat'])->count();

            $ticketsOpen = Ticket::query()
                ->when($schoolId, fn ($q) => $q->where('school_id', $schoolId))
                ->whereIn('status', ['open', 'in_progress', 'pending'])
                ->count();

            $uksVisitBase = UksVisit::query()->when($schoolId, fn ($q) => $q->where('school_id', $schoolId));
            $this->applyDateRange($uksVisitBase, 'visit_date', $dateFrom, $dateTo);
            $uksVisitsCount = (clone $uksVisitBase)->count();
            $uksEmergencyCount = (clone $uksVisitBase)->where('visit_type', 'darurat')->count();
            $uksActiveReferrals = UksReferral::query()
                ->when($schoolId, fn ($q) => $q->where('school_id', $schoolId))
                ->where('status', 'dirujuk')
                ->count();

            return [
                'section' => $section,
                'period' => ['date_from' => $dateFrom, 'date_to' => $dateTo],
                'metrics' => [
                    ['label' => 'Total Aset Sarpras', 'value' => $assetsCount],
                    ['label' => 'Ruangan Terdaftar', 'value' => $roomsCount],
                    ['label' => 'Judul Buku Perpustakaan', 'value' => $booksCount],
                    ['label' => 'Kunjungan UKS', 'value' => $uksVisitsCount],
                ],
                'columns' => ['Indikator Operasional', 'Unit Kerja', 'Capaian', 'Status / Keterangan'],
                'rows' => [
                    ['Aset Kondisi Baik', 'Sarpras', (string) $assetsGood, 'Siap digunakan'],
                    ['Aset Perlu Perbaikan', 'Sarpras', (string) $assetsDamaged, 'Kondisi rusak ringan/berat'],
                    ['Tiket Helpdesk Terbuka', 'Sarpras', (string) $ticketsOpen, 'Menunggu penyelesaian'],
                    ['Peminjaman Buku Aktif', 'Perpustakaan', (string) $activeLoans, 'Sirkulasi berjalan'],
                    ['Insiden Darurat UKS', 'UKS & Kesehatan', (string) $uksEmergencyCount, 'Kunjungan darurat'],
                    ['Rujukan Faskes Aktif', 'UKS & Kesehatan', (string) $uksActiveReferrals, 'Status dirujuk'],
                ],
            ];
        }

        // evaluasi-rekap (default)
        $studentsTotal = Student::query()->when($schoolId, fn ($q) => $q->where('school_id', $schoolId))->count();
        $teachersTotal = Teacher::query()->when($schoolId, fn ($q) => $q->where('school_id', $schoolId))->count();
        $ekskulTotal = Extracurricular::query()->when($schoolId, fn ($q) => $q->where('school_id', $schoolId))->count();
        $tuLettersCount = TuLetter::query()->when($schoolId, fn ($q) => $q->where('school_id', $schoolId))->count();
        $classesCount = SchoolClass::query()->when($schoolId, fn ($q) => $q->where('school_id', $schoolId))->count();
        $invoicesCount = Invoice::query()->when($schoolId, fn ($q) => $q->where('school_id', $schoolId))->count();
        $assetsCount = Asset::query()->when($schoolId, fn ($q) => $q->where('school_id', $schoolId))->count();
        $booksCount = LibraryBook::query()->when($schoolId, fn ($q) => $q->where('school_id', $schoolId))->count();
        $uksCount = UksVisit::query()->when($schoolId, fn ($q) => $q->where('school_id', $schoolId))->count();
        $exportsCount = ReportExportLog::query()->when($schoolId, fn ($q) => $q->where('school_id', $schoolId))->count();

        $canReadAudit = $user->hasPermission('audit.read') || $user->hasRole(['super_admin', 'principal']);
        $fourthMetric = $canReadAudit
            ? ['label' => 'Total Aktivitas Audit', 'value' => AuditLog::query()->when($schoolId, fn ($q) => $q->where('school_id', $schoolId))->count()]
            : ['label' => 'Laporan Terekspor', 'value' => $exportsCount];

        $moduleEvaluationRows = [
            ['01. Tata Usaha', 'Admin TU', "{$tuLettersCount} surat", $tuLettersCount > 0 ? 'Aktif' : 'Siap'],
            ['02. Kepegawaian (HRM)', 'Staf HRM', "{$teachersTotal} guru/pegawai", $teachersTotal > 0 ? 'Aktif' : 'Perlu Pengisian'],
            ['03. Kesiswaan', 'Staf Kesiswaan', "{$studentsTotal} siswa", $studentsTotal > 0 ? 'Aktif' : 'Perlu Pengisian'],
            ['04. Akademik & Kurikulum', 'Admin Kurikulum', "{$classesCount} rombel", $classesCount > 0 ? 'Aktif' : 'Perlu Pengisian'],
            ['05. Keuangan', 'Bendahara', "{$invoicesCount} tagihan", $invoicesCount > 0 ? 'Aktif' : 'Siap'],
            ['07. Sarpras', 'Staf Sarpras', "{$assetsCount} aset", $assetsCount > 0 ? 'Aktif' : 'Siap'],
            ['08. Perpustakaan', 'Pustakawan', "{$booksCount} buku", $booksCount > 0 ? 'Aktif' : 'Siap'],
            ['12. UKS & Kesehatan', 'Petugas UKS', "{$uksCount} kunjungan", $uksCount > 0 ? 'Aktif' : 'Siap'],
            ['13. Ekstrakurikuler', 'Pembina Ekskul', "{$ekskulTotal} cabang", $ekskulTotal > 0 ? 'Aktif' : 'Siap'],
            ['15. Pelaporan Manajemen', 'Kepala Sekolah / Pimpinan', "{$exportsCount} ekspor", 'Aktif'],
        ];

        return [
            'section' => 'evaluasi-rekap',
            'period' => ['date_from' => $dateFrom, 'date_to' => $dateTo],
            'metrics' => [
                ['label' => 'Siswa Terdaftar', 'value' => $studentsTotal],
                ['label' => 'Guru & Staf', 'value' => $teachersTotal],
                ['label' => 'Ekstrakurikuler', 'value' => $ekskulTotal],
                $fourthMetric,
            ],
            'columns' => ['Modul', 'Penanggung Jawab', 'Kelengkapan Data', 'Status Operasional'],
            'rows' => $moduleEvaluationRows,
        ];
    }

    public function listExportLogs(User $user, ?Request $request = null)
    {
        $schoolId = $this->schoolScope($user);
        $reportType = $request?->query('report_type');
        $format = $request?->query('format');
        $search = $request?->query('search');

        return ReportExportLog::query()
            ->with('exporter:id,username')
            ->when($schoolId, fn ($q) => $q->where('school_id', $schoolId))
            ->when(is_string($reportType) && $reportType !== '', fn ($q) => $q->where('report_type', $reportType))
            ->when(is_string($format) && $format !== '', fn ($q) => $q->where('format', $format))
            ->when(is_string($search) && trim($search) !== '', function ($q) use ($search) {
                $pattern = '%'.$this->escapeLike($search).'%';
                $q->where(function ($sub) use ($pattern) {
                    $sub->whereRaw('LOWER(report_type) LIKE ?', [$pattern])
                        ->orWhereRaw('LOWER(format) LIKE ?', [$pattern])
                        ->orWhereHas('exporter', fn ($uq) => $uq->whereRaw('LOWER(username) LIKE ?', [$pattern]));
                });
            })
            ->latest()
            ->paginate(20);
    }

    public function generateExport(
        User $user,
        string $reportType,
        string $format,
        Request $request,
        ?string $dateFrom = null,
        ?string $dateTo = null
    ): array {
        $summary = $this->getSummary($user, $reportType, $dateFrom, $dateTo);
        $metrics = $summary['metrics'];
        $columns = $summary['columns'] ?? [];
        $rows = $summary['rows'] ?? [];

        $lines = ['"Metrik","Nilai"'];
        foreach ($metrics as $m) {
            $label = $this->sanitizeCsvCell($m['label'] ?? '');
            $value = $this->sanitizeCsvCell($m['value'] ?? '');
            $lines[] = "\"{$label}\",\"{$value}\"";
        }

        if (! empty($columns) && ! empty($rows)) {
            $lines[] = '';
            $lines[] = implode(',', array_map(fn ($c) => '"'.$this->sanitizeCsvCell($c).'"', $columns));
            foreach ($rows as $row) {
                $lines[] = implode(',', array_map(fn ($cell) => '"'.$this->sanitizeCsvCell($cell).'"', $row));
            }
        }

        // UTF-8 BOM agar Excel membuka karakter Indonesia dengan benar
        $csvContent = "\xEF\xBB\xBF".implode("\n", $lines);

        $log = DB::transaction(function () use ($user, $reportType, $format, $metrics, $rows, $request) {
            $entry = ReportExportLog::create([
                'school_id' => $user->school_id,
                'report_type' => $reportType,
                'format' => $format,
                'row_count' => count($metrics) + count($rows),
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

            return $entry->load('exporter:id,username');
        });

        $ext = $format === 'pdf' ? 'pdf' : 'csv';

        return [
            'export_log' => $log,
            'filename' => "laporan-{$reportType}-".now()->format('Ymd-His').".{$ext}",
            'pdf_url' => "/api/v1/pelaporan/exports/{$log->id}/pdf",
            'csv_content' => $csvContent,
            'metrics' => $metrics,
            'columns' => $columns,
            'rows' => $rows,
        ];
    }

    public function renderExportPdf(User $user, string $id, ?string $dateFrom = null, ?string $dateTo = null): array
    {
        $log = ReportExportLog::with('exporter:id,username')->findOrFail($id);
        $this->assertSameSchool($user, $log->school_id);

        $summary = $this->getSummary($user, $log->report_type, $dateFrom, $dateTo);

        $siteProfile = app(SiteSettingService::class)->getSiteProfile();
        $identity = is_array($siteProfile['identity'] ?? null) ? $siteProfile['identity'] : [];
        $address = is_array($siteProfile['address'] ?? null) ? $siteProfile['address'] : [];

        $schoolName = trim((string) ($identity['name'] ?? '')) ?: 'SMP Laboratorium Universitas Negeri Malang';
        $schoolAddress = implode(', ', array_filter([
            $address['street'] ?? 'Jl. Simpang Bogor No. T-7',
            $address['city'] ?? 'Malang',
        ]));

        $periodLabel = ($dateFrom || $dateTo)
            ? ($dateFrom ?: 'Awal').' s/d '.($dateTo ?: 'Sekarang')
            : 'Semua Periode';

        $pdf = Pdf::loadView('reports.pelaporan-manajemen', [
            'school_name' => $schoolName,
            'school_address' => $schoolAddress,
            'title' => self::REPORT_TITLES[$log->report_type] ?? 'Laporan Manajemen Sekolah',
            'period_label' => $periodLabel,
            'exported_by' => $log->exporter?->username ?? $user->username,
            'generated_at' => now()->format('d/m/Y H:i'),
            'metrics' => $summary['metrics'],
            'columns' => $summary['columns'] ?? [],
            'rows' => $summary['rows'] ?? [],
        ])
            ->setPaper('a4', 'portrait')
            ->setOption([
                'isHtml5ParserEnabled' => true,
                'isRemoteEnabled' => false,
                'defaultFont' => 'Helvetica',
            ]);

        return [
            'filename' => "laporan-{$log->report_type}-{$log->created_at?->format('Ymd')}.pdf",
            'content' => $pdf->output(['compress' => 0]),
        ];
    }

    public function deleteExportLog(User $user, string $id, Request $request): void
    {
        $log = ReportExportLog::findOrFail($id);
        $this->assertSameSchool($user, $log->school_id);

        $log->delete();

        AuditLog::create([
            'school_id' => $user->school_id,
            'actor_id' => $user->id,
            'action' => 'reports.export_deleted',
            'entity' => 'ReportExportLog',
            'entity_id' => $id,
            'old_value' => null,
            'new_value' => ['id' => $id],
            'ip' => $request->ip(),
            'user_agent' => $request->userAgent(),
        ]);
    }
}
