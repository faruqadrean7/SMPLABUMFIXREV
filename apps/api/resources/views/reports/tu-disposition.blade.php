<!DOCTYPE html>
<html lang="id">
<head>
    <meta charset="UTF-8">
    <title>Lembar Disposisi Surat — {{ $letter->agenda_no ?? $letter->letter_number }}</title>
    <style>
        @page { margin: 16mm 16mm; }
        body { font-family: Helvetica, 'DejaVu Sans', sans-serif; font-size: 9.5pt; color: #0f172a; line-height: 1.45; }
        .kop-table { width: 100%; border-bottom: 2.5px solid #0a3d62; padding-bottom: 8px; margin-bottom: 12px; }
        .kop-logo { width: 58px; vertical-align: middle; }
        .kop-logo img { width: 52px; height: 52px; object-fit: contain; }
        .kop-text { text-align: center; }
        .kop-title { font-size: 13pt; font-weight: bold; color: #0a3d62; text-transform: uppercase; margin: 0; }
        .kop-tagline { font-size: 8.5pt; color: #475569; margin: 2px 0; }
        .kop-meta { font-size: 8pt; color: #64748b; margin: 0; }
        .sheet-title { text-align: center; font-size: 12pt; font-weight: bold; text-transform: uppercase; letter-spacing: 0.5px; background: #0a3d62; color: #fff; padding: 6px 10px; margin-bottom: 12px; }
        .meta-table { width: 100%; border-collapse: collapse; margin-bottom: 12px; }
        .meta-table td { border: 1px solid #94a3b8; padding: 6px 8px; vertical-align: top; }
        .meta-label { width: 22%; background: #f1f5f9; font-weight: bold; color: #334155; }
        .meta-val { width: 28%; }
        .disp-box { border: 1px solid #94a3b8; padding: 10px; min-height: 110px; margin-bottom: 14px; }
        .disp-heading { font-weight: bold; text-transform: uppercase; font-size: 9pt; color: #0a3d62; margin-bottom: 6px; border-bottom: 1px solid #cbd5e1; padding-bottom: 4px; }
        .ttd-wrap { width: 100%; margin-top: 20px; page-break-inside: avoid; }
        .ttd-wrap td { vertical-align: top; }
        .qr-img { width: 74px; height: 74px; }
        .sign-space { height: 48px; }
    </style>
</head>
<body>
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
            </p>
        </td>
    </tr>
</table>

<div class="sheet-title">LEMBAR DISPOSISI PIMPINAN</div>

<table class="meta-table">
    <tr>
        <td class="meta-label">No. Agenda TU</td>
        <td class="meta-val"><strong>{{ $letter->agenda_no ?? '-' }}</strong></td>
        <td class="meta-label">Sifat / Prioritas</td>
        <td class="meta-val">{{ strtoupper((string) $letter->priority) }}</td>
    </tr>
    <tr>
        <td class="meta-label">Surat Dari</td>
        <td class="meta-val">{{ $letter->sender_or_recipient }}</td>
        <td class="meta-label">Tanggal Surat</td>
        <td class="meta-val">{{ $letterDateLabel }}</td>
    </tr>
    <tr>
        <td class="meta-label">Nomor Surat Asal</td>
        <td class="meta-val">{{ $letter->letter_number }}</td>
        <td class="meta-label">Kode Klasifikasi</td>
        <td class="meta-val">{{ $letter->classification_code }}</td>
    </tr>
    <tr>
        <td class="meta-label">Perihal</td>
        <td colspan="3"><strong>{{ $letter->subject }}</strong></td>
    </tr>
    <tr>
        <td class="meta-label">Ringkasan Isi</td>
        <td colspan="3">{{ $letter->summary ?: '-' }}</td>
    </tr>
</table>

<table class="meta-table">
    <tr>
        <td class="meta-label">Diteruskan Kepada</td>
        <td class="meta-val"><strong>{{ $letter->disposition_to ?: 'Belum Didisposisikan' }}</strong></td>
        <td class="meta-label">Tanggal Disposisi</td>
        <td class="meta-val">{{ $dispositionDateLabel }}</td>
    </tr>
    <tr>
        <td class="meta-label">Batas Tindak Lanjut</td>
        <td class="meta-val">{{ $dueDateLabel }}</td>
        <td class="meta-label">Status Saat Ini</td>
        <td class="meta-val"><strong>{{ strtoupper((string) $letter->status) }}</strong></td>
    </tr>
</table>

<div class="disp-box">
    <div class="disp-heading">Catatan / Instruksi Disposisi Pimpinan</div>
    <p style="margin: 4px 0;">
        {{ $letter->disposition_note ?: 'Belum ada catatan instruksi disposisi.' }}
    </p>
</div>

<table class="ttd-wrap">
    <tr>
        <td style="width: 50%;">
            @if(!empty($qrDataUri))
                <img src="{{ $qrDataUri }}" class="qr-img" alt="QR Verifikasi Disposisi"><br>
                <span style="font-size: 7pt; color: #475569;">Token: {{ $letter->verify_token }}</span>
            @endif
        </td>
        <td style="width: 50%; text-align: center;">
            Pemberi Disposisi,
            <div class="sign-space"></div>
            <strong><u>{{ $dispositionByName }}</u></strong>
        </td>
    </tr>
</table>
</body>
</html>
