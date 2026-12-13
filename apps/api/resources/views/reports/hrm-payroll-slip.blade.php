<!DOCTYPE html>
<html lang="id">
<head>
    <meta charset="UTF-8">
    <title>Slip Gaji Pegawai — {{ $payroll->employee?->full_name ?? 'Pegawai' }} ({{ $payroll->period_month }})</title>
    <style>
        @page { margin: 16mm 18mm; }
        body { font-family: Helvetica, 'DejaVu Sans', sans-serif; font-size: 10pt; color: #0f172a; line-height: 1.45; }
        .kop-table { width: 100%; border-bottom: 3px double #0f172a; padding-bottom: 8px; margin-bottom: 14px; }
        .kop-logo { width: 64px; vertical-align: middle; }
        .kop-logo img { width: 54px; height: 54px; object-fit: contain; }
        .kop-text { text-align: center; }
        .kop-title { font-size: 13.5pt; font-weight: bold; color: #0a3d62; text-transform: uppercase; margin: 0; }
        .kop-tagline { font-size: 8.5pt; color: #334155; margin: 2px 0; }
        .kop-meta { font-size: 8pt; color: #475569; margin: 0; }
        .doc-title-wrap { text-align: center; margin: 10px 0 14px; }
        .doc-title { font-size: 12pt; font-weight: bold; text-decoration: underline; text-transform: uppercase; margin: 0; letter-spacing: 0.4px; }
        .doc-period { font-size: 9.5pt; color: #334155; margin: 3px 0 0; font-weight: bold; }
        .ident-table { width: 100%; border-collapse: collapse; margin-bottom: 14px; font-size: 9.5pt; background: #f8fafc; border: 1px solid #cbd5e1; }
        .ident-table td { padding: 5px 8px; vertical-align: top; }
        .ident-label { width: 24%; color: #475569; }
        .ident-val { width: 26%; font-weight: bold; color: #0f172a; }
        .pay-table { width: 100%; border-collapse: collapse; margin-bottom: 14px; font-size: 9.5pt; }
        .pay-table th { background: #0a3d62; color: #ffffff; text-align: left; padding: 6px 10px; font-weight: bold; }
        .pay-table td { padding: 6px 10px; border-bottom: 1px solid #e2e8f0; }
        .pay-table tr.deduction td { color: #b91c1c; }
        .pay-table tr.total td { background: #f1f5f9; border-top: 2px solid #0a3d62; border-bottom: 2px solid #0a3d62; font-weight: bold; font-size: 10.5pt; color: #0a3d62; }
        .amount { text-align: right; font-variant-numeric: tabular-nums; white-space: nowrap; }
        .badge { display: inline-block; padding: 2px 8px; font-size: 8pt; font-weight: bold; border-radius: 3px; text-transform: uppercase; }
        .badge-paid { background: #dcfce7; color: #166534; }
        .badge-approved { background: #dbeafe; color: #1e40af; }
        .badge-draft { background: #fef3c7; color: #92400e; }
        .notes-box { border: 1px dashed #94a3b8; background: #f8fafc; padding: 8px 10px; font-size: 8.5pt; color: #334155; margin-bottom: 14px; }
        .ttd-wrap { width: 100%; margin-top: 20px; page-break-inside: avoid; }
        .ttd-wrap td { vertical-align: top; }
        .qr-cell { width: 48%; }
        .sign-cell { width: 52%; text-align: left; padding-left: 24px; }
        .qr-box { border: 1px solid #cbd5e1; background: #f8fafc; padding: 7px; border-radius: 4px; display: inline-block; text-align: center; }
        .qr-img { width: 76px; height: 76px; }
        .token-caption { font-size: 7pt; color: #475569; margin-top: 3px; max-width: 190px; }
        .sign-space { height: 48px; }
        .sign-name { font-weight: bold; text-decoration: underline; }
    </style>
</head>
<body>
@php
    $baseSalary = (float) $payroll->base_salary;
    $allowances = (float) $payroll->allowances;
    $deductions = (float) $payroll->deductions;
    $netSalary = (float) $payroll->net_salary;
    $statusLabel = match ($payroll->status) {
        'dibayar' => 'Sudah Dibayar',
        'disetujui' => 'Disetujui',
        default => 'Draft',
    };
    $statusClass = match ($payroll->status) {
        'dibayar' => 'badge-paid',
        'disetujui' => 'badge-approved',
        default => 'badge-draft',
    };
    $fmtIdr = fn (float $v): string => 'Rp ' . number_format($v, 0, ',', '.');
@endphp

<table class="kop-table">
    <tr>
        @if(!empty($schoolHeader['logo_data_uri']))
            <td class="kop-logo">
                <img src="{{ $schoolHeader['logo_data_uri'] }}" alt="Logo Sekolah">
            </td>
        @endif
        <td class="kop-text">
            <p class="kop-title">{{ $schoolHeader['name'] }}</p>
            <p class="kop-tagline">{{ $schoolHeader['tagline'] }}</p>
            <p class="kop-meta">
                {{ $schoolHeader['address'] }}
                @if(!empty($schoolHeader['phone'])) | Telp. {{ $schoolHeader['phone'] }} @endif
                @if(!empty($schoolHeader['email'])) | {{ $schoolHeader['email'] }} @endif
            </p>
        </td>
    </tr>
</table>

<div class="doc-title-wrap">
    <p class="doc-title">SLIP GAJI &amp; TUNJANGAN PEGAWAI</p>
    <p class="doc-period">Periode: {{ $payroll->period_month }} &nbsp;|&nbsp; Status: <span class="badge {{ $statusClass }}">{{ $statusLabel }}</span></p>
</div>

<table class="ident-table">
    <tr>
        <td class="ident-label">Nama Pegawai</td>
        <td class="ident-val">{{ $payroll->employee?->full_name ?? '-' }}</td>
        <td class="ident-label">Jabatan / Peran</td>
        <td class="ident-val">{{ $profile?->job_title ?: ($profile?->employee_category ?? '-') }}</td>
    </tr>
    <tr>
        <td class="ident-label">NIP / NUPTK</td>
        <td class="ident-val">{{ $profile?->nip ?: ($profile?->nuptk ?? '-') }}</td>
        <td class="ident-label">Status Kepegawaian</td>
        <td class="ident-val">{{ $profile?->status_upt ?: ($profile?->status_dapodik ?? '-') }}</td>
    </tr>
</table>

<table class="pay-table">
    <thead>
        <tr>
            <th>Komponen Penghasilan &amp; Potongan</th>
            <th class="amount">Nominal (IDR)</th>
        </tr>
    </thead>
    <tbody>
        <tr>
            <td>Gaji Pokok</td>
            <td class="amount">{{ $fmtIdr($baseSalary) }}</td>
        </tr>
        <tr>
            <td>Tunjangan (Fungsional / Kinerja / Transport / Sertifikasi)</td>
            <td class="amount">{{ $fmtIdr($allowances) }}</td>
        </tr>
        <tr class="deduction">
            <td>Potongan (Iuran Wajib / Keterlambatan / Lainnya)</td>
            <td class="amount">- {{ $fmtIdr($deductions) }}</td>
        </tr>
        <tr class="total">
            <td>TOTAL GAJI BERSIH (TAKE-HOME PAY)</td>
            <td class="amount">{{ $fmtIdr($netSalary) }}</td>
        </tr>
    </tbody>
</table>

@if(!empty($payroll->notes))
    <div class="notes-box">
        <strong>Catatan Penggajian:</strong> {{ $payroll->notes }}
    </div>
@endif

<table class="ttd-wrap">
    <tr>
        <td class="qr-cell">
            <div class="qr-box">
                <img class="qr-img" src="{{ $qrDataUri }}" alt="QR Slip Gaji">
                <div class="token-caption">
                    Slip digital resmi dicetak melalui Modul Kepegawaian (HRM) {{ $schoolHeader['name'] }}.
                    <br>Ref: {{ strtoupper(substr((string) $payroll->id, 0, 8)) }}
                </div>
            </div>
        </td>
        <td class="sign-cell">
            <div>{{ $schoolHeader['city'] }}, {{ $issuedAtLabel }}</div>
            <div>Bendahara / Bagian Kepegawaian,</div>
            <div class="sign-space"></div>
            <div class="sign-name">{{ $issuerName }}</div>
        </td>
    </tr>
</table>
</body>
</html>
