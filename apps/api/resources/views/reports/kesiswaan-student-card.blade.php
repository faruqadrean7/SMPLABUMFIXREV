<!DOCTYPE html>
<html lang="id">
<head>
    <meta charset="UTF-8">
    <title>Kartu Pelajar — {{ $student->full_name }} ({{ $student->nis }})</title>
    <style>
        @page { margin: 14mm; }
        body { font-family: Helvetica, 'DejaVu Sans', sans-serif; font-size: 9.5pt; color: #0f172a; margin: 0; }
        .sheet-note { font-size: 8.5pt; color: #475569; margin-bottom: 12px; }
        .cards-wrap { width: 100%; border-collapse: separate; border-spacing: 8px; }
        .card-cell { width: 50%; vertical-align: top; }
        .card-box {
            border: 1.5px solid #0a3d62;
            border-radius: 8px;
            overflow: hidden;
            background: #ffffff;
        }
        .card-header {
            background: #0a3d62;
            color: #ffffff;
            padding: 8px 10px;
            border-bottom: 3px solid #f59e0b;
        }
        .card-header-table { width: 100%; border-collapse: collapse; }
        .card-logo { width: 34px; vertical-align: middle; }
        .card-logo img { width: 30px; height: 30px; object-fit: contain; background: #ffffff; border-radius: 4px; padding: 2px; }
        .card-school { font-size: 9.5pt; font-weight: bold; text-transform: uppercase; margin: 0; }
        .card-sub { font-size: 7.5pt; color: #e2e8f0; margin: 1px 0 0; }
        .card-body { padding: 10px; }
        .card-title {
            text-align: center;
            font-size: 9.5pt;
            font-weight: bold;
            letter-spacing: 0.6px;
            color: #0a3d62;
            text-transform: uppercase;
            margin: 0 0 8px;
            border-bottom: 1px solid #e2e8f0;
            padding-bottom: 4px;
        }
        .info-table { width: 100%; border-collapse: collapse; }
        .photo-col { width: 64px; vertical-align: top; padding-right: 8px; text-align: center; }
        .photo-frame {
            width: 58px;
            height: 74px;
            border: 1px solid #cbd5e1;
            border-radius: 4px;
            background: #f1f5f9;
            text-align: center;
            line-height: 74px;
            font-size: 16pt;
            font-weight: bold;
            color: #0a3d62;
            overflow: hidden;
        }
        .photo-frame img { width: 58px; height: 74px; object-fit: cover; }
        .detail-col { vertical-align: top; }
        .detail-table { width: 100%; border-collapse: collapse; font-size: 8pt; }
        .detail-table td { padding: 1.5px 2px; vertical-align: top; }
        .detail-label { width: 32%; color: #475569; }
        .detail-val { width: 68%; font-weight: bold; color: #0f172a; }
        .card-footer {
            background: #f8fafc;
            border-top: 1px solid #e2e8f0;
            padding: 6px 10px;
        }
        .footer-table { width: 100%; border-collapse: collapse; font-size: 7.5pt; }
        .qr-col { width: 52px; vertical-align: middle; }
        .qr-col img { width: 46px; height: 46px; border: 1px solid #cbd5e1; padding: 2px; background: #fff; }
        .sign-col { text-align: right; vertical-align: middle; color: #334155; }
        .rules-title { font-size: 9pt; font-weight: bold; color: #0a3d62; margin: 0 0 6px; text-transform: uppercase; }
        .rules-list { margin: 0; padding-left: 16px; font-size: 7.8pt; line-height: 1.5; color: #334155; }
        .status-pill { display: inline-block; padding: 1px 6px; border-radius: 3px; font-size: 7pt; font-weight: bold; text-transform: uppercase; background: #dcfce7; color: #166534; }
    </style>
</head>
<body>
@php
    $activeClass = $student->activeClasses->first();
    $initials = collect(explode(' ', trim((string) $student->full_name)))
        ->filter()
        ->take(2)
        ->map(fn ($w) => mb_strtoupper(mb_substr($w, 0, 1)))
        ->implode('') ?: 'S';
@endphp

<div class="sheet-note">
    Dokumen Cetak Resmi Kartu Tanda Pelajar (Sisi Depan &amp; Sisi Belakang) — {{ $schoolHeader['name'] }}
</div>

<table class="cards-wrap">
    <tr>
        <td class="card-cell">
            <div class="card-box">
                <div class="card-header">
                    <table class="card-header-table">
                        <tr>
                            @if(!empty($schoolHeader['logo_data_uri']))
                                <td class="card-logo">
                                    <img src="{{ $schoolHeader['logo_data_uri'] }}" alt="Logo">
                                </td>
                            @endif
                            <td>
                                <p class="card-school">{{ $schoolHeader['name'] }}</p>
                                <p class="card-sub">{{ $schoolHeader['address'] }}</p>
                            </td>
                        </tr>
                    </table>
                </div>
                <div class="card-body">
                    <p class="card-title">Kartu Tanda Pelajar</p>
                    <table class="info-table">
                        <tr>
                            <td class="photo-col">
                                <div class="photo-frame">{{ $initials }}</div>
                            </td>
                            <td class="detail-col">
                                <table class="detail-table">
                                    <tr>
                                        <td class="detail-label">Nama</td>
                                        <td class="detail-val">: {{ $student->full_name }}</td>
                                    </tr>
                                    <tr>
                                        <td class="detail-label">NIS / NISN</td>
                                        <td class="detail-val">: {{ $student->nis }} / {{ $student->nisn }}</td>
                                    </tr>
                                    <tr>
                                        <td class="detail-label">TTL</td>
                                        <td class="detail-val">: {{ $student->birth_place }}, {{ $birthDateLabel }}</td>
                                    </tr>
                                    <tr>
                                        <td class="detail-label">Kelas</td>
                                        <td class="detail-val">: {{ $activeClass?->name ?? 'Belum terplotting' }}</td>
                                    </tr>
                                    <tr>
                                        <td class="detail-label">Status</td>
                                        <td class="detail-val">: <span class="status-pill">{{ strtoupper($student->status ?? 'aktif') }}</span></td>
                                    </tr>
                                </table>
                            </td>
                        </tr>
                    </table>
                </div>
                <div class="card-footer">
                    <table class="footer-table">
                        <tr>
                            <td class="qr-col">
                                <img src="{{ $qrDataUri }}" alt="QR Siswa">
                            </td>
                            <td class="sign-col">
                                <div>{{ $schoolHeader['city'] }}, {{ $issuedAtLabel }}</div>
                                <div><strong>{{ $principalName }}</strong></div>
                                <div>Berlaku selama berstatus siswa aktif</div>
                            </td>
                        </tr>
                    </table>
                </div>
            </div>
        </td>

        <td class="card-cell">
            <div class="card-box">
                <div class="card-header">
                    <table class="card-header-table">
                        <tr>
                            <td>
                                <p class="card-school">Ketentuan Penggunaan Kartu</p>
                                <p class="card-sub">Modul Kesiswaan &amp; Perpustakaan Terintegrasi</p>
                            </td>
                        </tr>
                    </table>
                </div>
                <div class="card-body">
                    <p class="rules-title">Tata Tertib Pemegang Kartu</p>
                    <ol class="rules-list">
                        <li>Kartu ini adalah identitas resmi peserta didik {{ $schoolHeader['name'] }}.</li>
                        <li>Wajib dibawa selama kegiatan belajar mengajar, ujian CBT, dan layanan perpustakaan.</li>
                        <li>Tidak boleh dipinjamkan atau dipindahtangankan kepada pihak lain.</li>
                        <li>Kode QR pada kartu digunakan untuk validasi kehadiran dan layanan administrasi sekolah.</li>
                        <li>Jika menemukan kartu ini, mohon mengembalikan ke Tata Usaha / Kesiswaan {{ $schoolHeader['name'] }}.</li>
                    </ol>
                </div>
                <div class="card-footer">
                    <table class="footer-table">
                        <tr>
                            <td>Kontak: {{ $schoolHeader['phone'] ?: '-' }} | {{ $schoolHeader['email'] ?: '-' }}</td>
                            <td class="sign-col">ID: {{ strtoupper(substr((string) $student->id, 0, 8)) }}</td>
                        </tr>
                    </table>
                </div>
            </div>
        </td>
    </tr>
</table>
</body>
</html>
