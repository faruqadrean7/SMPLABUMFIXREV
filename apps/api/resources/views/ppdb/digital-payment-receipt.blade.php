<!DOCTYPE html>
<html lang="id">
<head>
    <meta charset="UTF-8">
    <title>Bukti Pembayaran Digital - {{ $receiptNo }}</title>
    <style>
        @page { margin: 18mm 18mm; }
        body {
            font-family: DejaVu Sans, Arial, sans-serif;
            font-size: 11px;
            color: #1e293b;
            line-height: 1.5;
        }
        .header {
            border-bottom: 2px solid #0f172a;
            padding-bottom: 10px;
            margin-bottom: 18px;
        }
        .header-title {
            font-size: 15px;
            font-weight: bold;
            color: #0f172a;
            text-transform: uppercase;
            margin: 0;
        }
        .header-sub {
            font-size: 11px;
            color: #475569;
            margin: 2px 0 0 0;
        }
        .badge-lunas {
            display: inline-block;
            border: 2px solid #059669;
            color: #059669;
            background-color: #ecfdf5;
            font-weight: bold;
            font-size: 12px;
            padding: 4px 12px;
            border-radius: 4px;
            letter-spacing: 1px;
        }
        .meta-box {
            width: 100%;
            border-collapse: collapse;
            margin-bottom: 16px;
        }
        .meta-box td {
            padding: 5px 8px;
            vertical-align: top;
        }
        .meta-label {
            width: 32%;
            color: #475569;
            font-weight: bold;
        }
        .detail-table {
            width: 100%;
            border-collapse: collapse;
            margin-top: 10px;
            margin-bottom: 20px;
        }
        .detail-table th, .detail-table td {
            border: 1px solid #cbd5e1;
            padding: 8px 10px;
            text-align: left;
        }
        .detail-table th {
            background-color: #f1f5f9;
            font-weight: bold;
            color: #0f172a;
        }
        .amount-col {
            text-align: right;
            font-weight: bold;
        }
        .footer-grid {
            width: 100%;
            margin-top: 24px;
        }
        .note-box {
            background-color: #f8fafc;
            border: 1px solid #e2e8f0;
            padding: 10px 12px;
            font-size: 10px;
            color: #475569;
            border-radius: 4px;
        }
        .sign-area {
            text-align: right;
            margin-top: 28px;
        }
        .sign-title {
            font-size: 10.5px;
            color: #475569;
        }
        .sign-verified {
            margin: 10px 0 4px 0;
            font-weight: bold;
            color: #059669;
            font-size: 11px;
        }
    </style>
</head>
<body>
    <div class="header">
        <table style="width:100%; border-collapse:collapse;">
            <tr>
                <td style="width:72%;">
                    <p class="header-title">{{ $schoolName }}</p>
                    <p class="header-sub">Panitia Sistem Penerimaan Murid Baru (SPMB) — Bukti Pembayaran Digital Resmi</p>
                </td>
                <td style="width:28%; text-align:right; vertical-align:middle;">
                    <span class="badge-lunas">TERVERIFIKASI LUNAS</span>
                </td>
            </tr>
        </table>
    </div>

    <table class="meta-box">
        <tr>
            <td class="meta-label">Nomor Kwitansi Digital</td>
            <td>: <strong>{{ $receiptNo }}</strong></td>
        </tr>
        <tr>
            <td class="meta-label">Nomor Pendaftaran SPMB</td>
            <td>: {{ $applicant->registration_no }}</td>
        </tr>
        <tr>
            <td class="meta-label">Nama Calon Murid</td>
            <td>: <strong>{{ $applicant->full_name }}</strong></td>
        </tr>
        <tr>
            <td class="meta-label">Program / Jalur Pendaftaran</td>
            <td>: {{ $applicant->program_choice ?? '-' }} ({{ strtoupper((string) ($applicant->step_data['origin_school']['admission_type'] ?? ($applicant->convertedStudent?->admission_type ?? 'Baru'))) }})</td>
        </tr>
        <tr>
            <td class="meta-label">Tanggal Verifikasi</td>
            <td>: {{ $verifiedAt }}</td>
        </tr>
    </table>

    <table class="detail-table">
        <thead>
            <tr>
                <th style="width:10%;">No</th>
                <th style="width:55%;">Rincian Pembayaran</th>
                <th style="width:15%;">Kategori</th>
                <th style="width:20%; text-align:right;">Nominal</th>
            </tr>
        </thead>
        <tbody>
            <tr>
                <td>1</td>
                <td>
                    <strong>{{ $paymentTitle }}</strong><br>
                    <span style="font-size:10px; color:#64748b;">
                        @if($kind === 'dpp')
                            Pembayaran Daftar Ulang Resmi (VA Sistem UM) — SPMB
                        @else
                            Pembayaran Seragam & Perlengkapan Murid Baru — Rekening Sekolah
                        @endif
                    </span>
                </td>
                <td>{{ $kind === 'dpp' ? 'DAFTAR ULANG' : strtoupper($kind) }}</td>
                <td class="amount-col">
                    @if($amount !== null && (float)$amount > 0)
                        Rp {{ number_format((float)$amount, 0, ',', '.') }}
                    @else
                        Sesuai Tagihan
                    @endif
                </td>
            </tr>
        </tbody>
    </table>

    <div class="note-box">
        <strong>Keterangan Sah:</strong><br>
        Dokumen ini diterbitkan secara otomatis oleh sistem SPMB {{ $schoolName }} setelah Panitia Keuangan/SPMB
        melakukan verifikasi bukti pembayaran pada tanggal {{ $verifiedAt }}. Bukti pembayaran digital ini sah dan
        tersedia di akun pendaftar serta Portal Orang Tua tanpa memerlukan tanda tangan basah.
    </div>

    <div class="sign-area">
        <div class="sign-title">Malang, {{ $verifiedAt }}</div>
        <div class="sign-verified">[ Terverifikasi Secara Elektronik oleh Panitia SPMB ]</div>
        <div style="font-weight:bold; color:#0f172a;">Panitia Penerimaan Murid Baru {{ $schoolName }}</div>
    </div>
</body>
</html>
