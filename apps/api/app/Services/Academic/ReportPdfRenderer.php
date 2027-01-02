<?php

namespace App\Services\Academic;

use App\Models\DocumentTemplateVersion;
use App\Models\EmployeeProfile;
use App\Models\HrmPayroll;
use App\Models\ProgressReport;
use App\Models\ReportCard;
use App\Models\Student;
use App\Models\TuLetter;
use App\Models\TuServiceRequest;
use App\Services\SiteSettingService;
use Barryvdh\DomPDF\Facade\Pdf;
use chillerlan\QRCode\Output\QRGdImagePNG;
use chillerlan\QRCode\QRCode;
use chillerlan\QRCode\QROptions;
use Illuminate\Support\Carbon;

class ReportPdfRenderer
{
    public function __construct(
        protected SiteSettingService $siteSettingService
    ) {}

    /**
     * Cari versi templat aktif berdasarkan sekolah & jenis dokumen (P0-2).
     */
    protected function resolveActiveTemplate(?string $schoolId, string $docType): ?DocumentTemplateVersion
    {
        $query = DocumentTemplateVersion::query()
            ->where('status', 'active')
            ->whereHas('template', function ($q) use ($schoolId, $docType) {
                $q->where('doc_type', $docType);
                if ($schoolId !== null) {
                    $q->where(fn ($s) => $s->where('school_id', $schoolId)->orWhereNull('school_id'));
                } else {
                    $q->whereNull('school_id');
                }
            })
            ->with('template')
            ->orderByDesc('activated_at')
            ->orderByDesc('version_number');

        if ($schoolId !== null) {
            $scoped = (clone $query)->whereHas('template', fn ($q) => $q->where('school_id', $schoolId))->first();
            if ($scoped) {
                return $scoped;
            }
        }

        return $query->first();
    }

    /**
     * Konversi ukuran kertas templat (termasuk F4) ke format DomPDF.
     *
     * @return string|array<int, float>
     */
    protected function resolvePaperSpec(?DocumentTemplateVersion $template): string|array
    {
        $size = strtolower((string) ($template?->paper_size ?? 'a4'));

        return match ($size) {
            'f4' => [0.0, 0.0, 612.28, 935.43],
            'letter' => 'letter',
            default => 'a4',
        };
    }

    /**
     * Render PDF resmi E-Rapor Semester lengkap dengan templat aktif, kop, tabel UTF-8, & QR Code.
     */
    public function renderReportCard(ReportCard $report): string
    {
        $siteProfile = $this->siteSettingService->getSiteProfile();
        $snapshot = $report->data_snapshot ?? [];
        $verifyUrl = url('/verifikasi/'.$report->verify_token);
        $qrDataUri = $this->generateQrDataUri($verifyUrl);
        $activeTemplate = $this->resolveActiveTemplate($report->student?->school_id, 'rapor_semester');
        $orientation = strtolower((string) ($activeTemplate?->orientation ?? 'portrait')) === 'landscape' ? 'landscape' : 'portrait';

        $homeroomTeacher = $this->resolveHomeroomTeacher($report->student, $snapshot);

        $pdf = Pdf::loadView('reports.report-card', [
            'report' => $report,
            'snapshot' => $snapshot,
            'siteProfile' => $siteProfile,
            'schoolHeader' => $this->resolveSchoolHeader($siteProfile, $snapshot),
            'verifyUrl' => $verifyUrl,
            'qrDataUri' => $qrDataUri,
            'issuedAtLabel' => $this->formatIssuedDate($report->updated_at ?? $report->created_at),
            'homeroomTeacherName' => $homeroomTeacher['name'],
            'homeroomTeacherNip' => $homeroomTeacher['nip'],
            'approverName' => $snapshot['approval']['approved_by']
                ?? $report->approver?->full_name
                ?? $report->approver?->name
                ?? $report->approver?->username
                ?? null,
            'activeTemplateBody' => $activeTemplate?->body_template,
        ])->setPaper($this->resolvePaperSpec($activeTemplate), $orientation)->setOption([
            'isHtml5ParserEnabled' => true,
            'isRemoteEnabled' => false,
            'defaultFont' => 'Helvetica',
        ]);

        return $pdf->output(['compress' => 0]);
    }

    /**
     * Render PDF resmi E-Progress Report Bulanan lengkap dengan templat aktif, kop, tabel UTF-8, & QR Code.
     */
    public function renderProgressReport(ProgressReport $report): string
    {
        $siteProfile = $this->siteSettingService->getSiteProfile();
        $snapshot = $report->data_snapshot ?? [];
        $verifyUrl = url('/verifikasi/'.$report->verify_token);
        $qrDataUri = $this->generateQrDataUri($verifyUrl);
        $activeTemplate = $this->resolveActiveTemplate($report->student?->school_id, 'laporan_bulanan');
        $orientation = strtolower((string) ($activeTemplate?->orientation ?? 'portrait')) === 'landscape' ? 'landscape' : 'portrait';

        $pdf = Pdf::loadView('reports.progress-report', [
            'report' => $report,
            'snapshot' => $snapshot,
            'siteProfile' => $siteProfile,
            'schoolHeader' => $this->resolveSchoolHeader($siteProfile, $snapshot),
            'verifyUrl' => $verifyUrl,
            'qrDataUri' => $qrDataUri,
            'issuedAtLabel' => $this->formatIssuedDate($report->updated_at ?? $report->created_at),
            'approverName' => $snapshot['approval']['approved_by']
                ?? $report->approver?->full_name
                ?? $report->approver?->name
                ?? $report->approver?->username
                ?? null,
            'activeTemplateBody' => $activeTemplate?->body_template,
        ])->setPaper($this->resolvePaperSpec($activeTemplate), $orientation)->setOption([
            'isHtml5ParserEnabled' => true,
            'isRemoteEnabled' => false,
            'defaultFont' => 'Helvetica',
        ]);

        return $pdf->output(['compress' => 0]);
    }

    /**
     * Render PDF resmi Surat Keterangan / Legalisir Tata Usaha ber-Kop & QR Code.
     * Bila $frozenHeader diberikan (ERP-05), gunakan metadata terbitan agar cetak ulang tidak berubah.
     *
     * @param  array<string, mixed>|null  $frozenHeader
     */
    public function renderTuServiceCertificate(
        TuServiceRequest $serviceRequest,
        ?string $schoolName = null,
        ?string $principalName = null,
        ?string $principalNip = null,
        ?array $frozenHeader = null,
        ?string $processorName = null,
        mixed $issuedAt = null,
        ?string $issuedNotes = null,
    ): string {
        $siteProfile = $frozenHeader ? [] : $this->siteSettingService->getSiteProfile();
        $verifyUrl = $serviceRequest->verify_token ? url('/verifikasi/'.$serviceRequest->verify_token) : null;
        $qrDataUri = $verifyUrl ? $this->generateQrDataUri($verifyUrl) : null;
        $docType = $serviceRequest->service_type === 'legalisir' ? 'bukti_legalisir' : 'surat_keterangan_aktif';
        $activeTemplate = $this->resolveActiveTemplate($serviceRequest->school_id, $docType);
        $orientation = strtolower((string) ($activeTemplate?->orientation ?? 'portrait')) === 'landscape' ? 'landscape' : 'portrait';

        $schoolHeader = $frozenHeader
            ? [
                'name' => (string) ($frozenHeader['name'] ?? $schoolName ?? 'SMP Laboratorium UM'),
                'tagline' => (string) ($frozenHeader['tagline'] ?? 'P2LP Universitas Negeri Malang'),
                'address' => (string) ($frozenHeader['address'] ?? 'Malang, Jawa Timur'),
                'phone' => (string) ($frozenHeader['phone'] ?? ''),
                'email' => (string) ($frozenHeader['email'] ?? ''),
                'city' => (string) ($frozenHeader['city'] ?? 'Kota Malang'),
                'logo_data_uri' => $this->resolveLocalLogoDataUri($frozenHeader['logo_url'] ?? null),
            ]
            : $this->resolveSchoolHeader($siteProfile, ['school_name' => $schoolName ?? 'SMP Laboratorium UM']);

        $pdf = Pdf::loadView('reports.tu-certificate', [
            'req' => $serviceRequest,
            'schoolHeader' => $schoolHeader,
            'verifyUrl' => $verifyUrl,
            'qrDataUri' => $qrDataUri,
            'issuedAtLabel' => $this->formatIssuedDate($issuedAt ?? $serviceRequest->processed_at ?? $serviceRequest->updated_at ?? now()),
            'principalName' => $principalName ?: 'Kepala Sekolah',
            'principalNip' => $principalNip,
            'processorName' => $processorName ?? $serviceRequest->processor?->name ?? $serviceRequest->processor?->username ?? 'Admin Tata Usaha',
            'issuedNotes' => $issuedNotes,
            'activeTemplateBody' => $activeTemplate?->body_template,
        ])->setPaper($this->resolvePaperSpec($activeTemplate), $orientation)->setOption([
            'isHtml5ParserEnabled' => true,
            'isRemoteEnabled' => false,
            'defaultFont' => 'Helvetica',
        ]);

        return $pdf->output(['compress' => 0]);
    }

    /**
     * Render PDF resmi A4 Slip Gaji Pegawai ber-Kop Sekolah & QR Code.
     */
    public function renderHrmPayrollSlip(
        HrmPayroll $payroll,
        ?EmployeeProfile $profile = null,
        ?string $schoolName = null,
        ?string $issuerName = null
    ): string {
        $siteProfile = $this->siteSettingService->getSiteProfile();
        $qrPayload = implode('|', [
            'SLIP-GAJI',
            $payroll->id,
            $payroll->period_month,
            (string) $payroll->net_salary,
        ]);
        $qrDataUri = $this->generateQrDataUri($qrPayload);

        $pdf = Pdf::loadView('reports.hrm-payroll-slip', [
            'payroll' => $payroll,
            'profile' => $profile ?? $payroll->employee,
            'schoolHeader' => $this->resolveSchoolHeader($siteProfile, ['school_name' => $schoolName ?? 'SMP Laboratorium UM']),
            'qrDataUri' => $qrDataUri,
            'issuedAtLabel' => $this->formatIssuedDate($payroll->updated_at ?? $payroll->created_at ?? now()),
            'issuerName' => $issuerName ?: 'Bagian Kepegawaian / Bendahara',
        ])->setPaper('a4', 'portrait')->setOption([
            'isHtml5ParserEnabled' => true,
            'isRemoteEnabled' => false,
            'defaultFont' => 'Helvetica',
        ]);

        return $pdf->output(['compress' => 0]);
    }

    /**
     * Render PDF Kartu Pelajar Digital & Cetak (Sisi Depan & Belakang + QR Code).
     */
    public function renderStudentCard(
        Student $student,
        ?string $schoolName = null,
        ?string $principalName = null
    ): string {
        $siteProfile = $this->siteSettingService->getSiteProfile();
        $qrPayload = implode('|', [
            'KARTU-PELAJAR',
            $student->id,
            $student->nis,
            $student->nisn,
        ]);
        $qrDataUri = $this->generateQrDataUri($qrPayload);

        $pdf = Pdf::loadView('reports.kesiswaan-student-card', [
            'student' => $student->loadMissing('activeClasses'),
            'schoolHeader' => $this->resolveSchoolHeader($siteProfile, ['school_name' => $schoolName ?? 'SMP Laboratorium UM']),
            'qrDataUri' => $qrDataUri,
            'birthDateLabel' => $student->birth_date ? $this->formatIssuedDate($student->birth_date) : '-',
            'issuedAtLabel' => $this->formatIssuedDate(now()),
            'principalName' => $principalName ?: 'Kepala Sekolah / Bagian Kesiswaan',
        ])->setPaper('a4', 'landscape')->setOption([
            'isHtml5ParserEnabled' => true,
            'isRemoteEnabled' => false,
            'defaultFont' => 'Helvetica',
        ]);

        return $pdf->output(['compress' => 0]);
    }

    /**
     * Render PDF resmi A4 Lembar Disposisi Surat Masuk ber-Kop & QR Code.
     */
    public function renderTuDispositionSheet(TuLetter $letter, ?string $schoolName = null): string
    {
        $siteProfile = $this->siteSettingService->getSiteProfile();
        $verifyUrl = $letter->verify_token ? url('/verifikasi/'.$letter->verify_token) : null;
        $qrDataUri = $verifyUrl ? $this->generateQrDataUri($verifyUrl) : null;

        $pdf = Pdf::loadView('reports.tu-disposition', [
            'letter' => $letter,
            'schoolHeader' => $this->resolveSchoolHeader($siteProfile, ['school_name' => $schoolName ?? 'SMP Laboratorium UM']),
            'verifyUrl' => $verifyUrl,
            'qrDataUri' => $qrDataUri,
            'letterDateLabel' => $this->formatIssuedDate($letter->letter_date),
            'dispositionDateLabel' => $letter->disposition_at ? $this->formatIssuedDate($letter->disposition_at) : '-',
            'dueDateLabel' => $letter->due_date ? $this->formatIssuedDate($letter->due_date) : '-',
            'dispositionByName' => $letter->dispositionByUser?->name ?? $letter->dispositionByUser?->username ?? 'Kepala Sekolah / Pimpinan',
        ])->setPaper('a4', 'portrait')->setOption([
            'isHtml5ParserEnabled' => true,
            'isRemoteEnabled' => false,
            'defaultFont' => 'Helvetica',
        ]);

        return $pdf->output(['compress' => 0]);
    }

    /**
     * Resolusi nama & NIP wali kelas dari snapshot atau relasi kelas aktif siswa.
     */
    protected function resolveHomeroomTeacher(mixed $student, array $snapshot): array
    {
        $name = $snapshot['homeroom_teacher']['name']
            ?? $snapshot['student']['homeroom_teacher_name']
            ?? null;
        $nip = $snapshot['homeroom_teacher']['nip']
            ?? $snapshot['student']['homeroom_teacher_nip']
            ?? null;

        if (! $name && $student) {
            $activeClass = $student->activeClasses()->with('homeroomTeacher')->first()
                ?? $student->classes()->with('homeroomTeacher')->first();
            $name = $activeClass?->homeroomTeacher?->full_name;
            $nip = $activeClass?->homeroomTeacher?->nip;
        }

        return [
            'name' => $name,
            'nip' => $nip,
        ];
    }

    protected function resolveSchoolHeader(array $siteProfile, array $snapshot): array
    {
        $identity = is_array($siteProfile['identity'] ?? null) ? $siteProfile['identity'] : [];
        $address = is_array($siteProfile['address'] ?? null) ? $siteProfile['address'] : [];
        $contact = is_array($siteProfile['contact'] ?? null) ? $siteProfile['contact'] : [];

        $schoolName = trim((string) ($identity['name'] ?? ''));
        if ($schoolName === '') {
            $schoolName = (string) ($snapshot['school_name'] ?? 'SMP Laboratorium UM');
        }

        $addressParts = array_filter([
            $address['street'] ?? null,
            $address['city'] ?? null,
            $address['postal_code'] ?? null,
        ]);

        return [
            'name' => $schoolName,
            'tagline' => (string) ($identity['tagline'] ?? 'P2LP Universitas Negeri Malang'),
            'address' => ! empty($addressParts) ? implode(', ', $addressParts) : 'Malang, Jawa Timur',
            'phone' => (string) ($contact['phone'] ?? ''),
            'email' => (string) ($contact['email'] ?? ''),
            'city' => (string) ($address['city'] ?? 'Kota Malang'),
            'logo_data_uri' => $this->resolveLocalLogoDataUri($identity['logo_url'] ?? null),
        ];
    }

    protected function resolveLocalLogoDataUri(?string $logoUrl): ?string
    {
        $candidates = [];
        if (is_string($logoUrl) && str_starts_with($logoUrl, '/')) {
            $candidates[] = public_path(ltrim($logoUrl, '/'));
        }
        $candidates[] = public_path('images/logo.png');
        $candidates[] = base_path('../web/public/images/logo.png');

        foreach ($candidates as $path) {
            if (is_string($path) && is_file($path) && is_readable($path)) {
                $mime = @mime_content_type($path) ?: 'image/png';
                $raw = @file_get_contents($path);
                if ($raw !== false) {
                    return 'data:'.$mime.';base64,'.base64_encode($raw);
                }
            }
        }

        return null;
    }

    protected function generateQrDataUri(string $payload): string
    {
        $options = new QROptions([
            'outputInterface' => QRGdImagePNG::class,
            'outputBase64' => true,
            'scale' => 4,
            'imageTransparent' => false,
        ]);

        return (new QRCode($options))->render($payload);
    }

    protected function formatIssuedDate(mixed $date): string
    {
        if (! $date) {
            return date('d F Y');
        }

        return Carbon::parse($date)->locale('id')->translatedFormat('d F Y');
    }
}
