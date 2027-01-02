<!DOCTYPE html>
<html lang="id">
<head>
    <meta charset="UTF-8">
    <title>{{ $req->service_type === 'legalisir' ? 'Bukti Legalisir Dokumen' : 'Surat Keterangan Resmi' }} — {{ $req->issued_letter_number ?? $req->request_no }}</title>
    <style>
        @page { margin: 18mm 20mm; }
        body { font-family: Helvetica, 'DejaVu Sans', sans-serif; font-size: 10.5pt; color: #0f172a; line-height: 1.55; }
        .kop-table { width: 100%; border-bottom: 3px double #0f172a; padding-bottom: 8px; margin-bottom: 16px; }
        .kop-logo { width: 64px; vertical-align: middle; }
        .kop-logo img { width: 56px; height: 56px; object-fit: contain; }
        .kop-text { text-align: center; }
        .kop-title { font-size: 14pt; font-weight: bold; color: #0a3d62; text-transform: uppercase; margin: 0; }
        .kop-tagline { font-size: 9pt; color: #334155; margin: 2px 0; }
        .kop-meta { font-size: 8.5pt; color: #475569; margin: 0; }
        .doc-title-wrap { text-align: center; margin: 14px 0 18px; }
        .doc-title { font-size: 12.5pt; font-weight: bold; text-decoration: underline; text-transform: uppercase; margin: 0; letter-spacing: 0.4px; }
        .doc-number { font-size: 10pt; margin: 4px 0 0; font-weight: bold; }
        .ident-table { width: 100%; border-collapse: collapse; margin: 12px 0 16px 24px; font-size: 10.5pt; }
        .ident-table td { padding: 3px 4px; vertical-align: top; }
        .ident-label { width: 32%; color: #334155; }
        .ident-sep { width: 3%; }
        .ident-val { width: 65%; font-weight: bold; }
        .paragraph { text-align: justify; margin: 10px 0; }
        .ttd-wrap { width: 100%; margin-top: 28px; page-break-inside: avoid; }
        .ttd-wrap td { vertical-align: top; }
        .qr-cell { width: 48%; }
        .sign-cell { width: 52%; text-align: left; padding-left: 24px; }
        .qr-box { border: 1px solid #cbd5e1; background: #f8fafc; padding: 8px; border-radius: 4px; display: inline-block; text-align: center; }
        .qr-img { width: 82px; height: 82px; }
        .token-caption { font-size: 7pt; color: #475569; margin-top: 4px; max-width: 190px; word-break: break-all; }
        .sign-space { height: 54px; }
        .sign-name { font-weight: bold; text-decoration: underline; }
    </style>
</head>
<body>
@php
    $isLegalisir = $req->service_type === 'legalisir';
    $titleLabel = $isLegalisir
        ? 'SURAT KETERANGAN PENGESAHAN LEGALISIR DOKUMEN'
        : ($req->service_type === 'surat_keterangan' ? 'SURAT KETERANGAN RESMI' : 'SURAT KETERANGAN LAYANAN ADMINISTRASI');
    $roleLabels = [
        'siswa' => 'Peserta Didik',
        'guru' => 'Pendidik / Guru',
        'pegawai' => 'Tenaga Kependidikan',
        'alumni' => 'Alumni',
        'umum' => 'Pemohon Umum',
    ];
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
    <p class="doc-title">{{ $titleLabel }}</p>
    <p class="doc-number">Nomor: {{ $req->issued_letter_number ?? $req->request_no }}</p>
</div>

<p class="paragraph">
    Yang bertanda tangan di bawah ini Kepala {{ $schoolHeader['name'] }} menerangkan dengan sebenarnya bahwa:
</p>

<table class="ident-table">
    <tr>
        <td class="ident-label">Nama Lengkap</td>
        <td class="ident-sep">:</td>
        <td class="ident-val">{{ $req->applicant_name }}</td>
    </tr>
    <tr>
        <td class="ident-label">Status Pemohon</td>
        <td class="ident-sep">:</td>
        <td class="ident-val">{{ $roleLabels[$req->applicant_role] ?? ucfirst((string) $req->applicant_role) }}</td>
    </tr>
    <tr>
        <td class="ident-label">NIS / NIP / Identitas</td>
        <td class="ident-sep">:</td>
        <td class="ident-val">{{ $req->applicant_identifier ?: '-' }}</td>
    </tr>
    <tr>
        <td class="ident-label">Nomor Registrasi TU</td>
        <td class="ident-sep">:</td>
        <td class="ident-val">{{ $req->request_no }}</td>
    </tr>
    @if($isLegalisir)
        <tr>
            <td class="ident-label">Jumlah Salinan Disahkan</td>
            <td class="ident-sep">:</td>
            <td class="ident-val">{{ $req->copies_count }} lembar</td>
        </tr>
    @endif
</table>

<p class="paragraph">
    Adalah benar tercatat pada administrasi {{ $schoolHeader['name'] }}. Surat ini diterbitkan dan disahkan secara resmi untuk keperluan:
    <strong>{{ $req->purpose }}</strong>.
</p>

@php
    $effectiveNotes = $issuedNotes ?? $req->notes;
@endphp
@if(!empty($effectiveNotes))
    <p class="paragraph">
        <strong>Catatan Tata Usaha:</strong> {{ $effectiveNotes }}
    </p>
@endif

@if(!empty($activeTemplateBody))
    <p class="paragraph">{{ $activeTemplateBody }}</p>
@endif

<p class="paragraph">
    Demikian surat keterangan ini dibuat untuk dapat dipergunakan sebagaimana mestinya.
</p>

<table class="ttd-wrap">
    <tr>
        <td class="qr-cell">
            @if(!empty($qrDataUri))
                <div class="qr-box">
                    <img src="{{ $qrDataUri }}" class="qr-img" alt="QR Verifikasi Dokumen">
                    <div class="token-caption">
                        Verifikasi Keaslian:<br>
                        <strong>{{ $req->verify_token }}</strong><br>
                        Diproses oleh: {{ $processorName }}
                    </div>
                </div>
            @endif
        </td>
        <td class="sign-cell">
            {{ $schoolHeader['city'] ?? 'Malang' }}, {{ $issuedAtLabel }}<br>
            Kepala {{ $schoolHeader['name'] }}
            <div class="sign-space"></div>
            <span class="sign-name">{{ $principalName }}</span><br>
            @if(!empty($principalNip))
                <span style="font-size: 9pt;">NIP. {{ $principalNip }}</span>
            @endif
        </td>
    </tr>
</table>
</body>
</html>
