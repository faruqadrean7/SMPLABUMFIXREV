<!DOCTYPE html>
<html lang="id">
<head>
    <meta charset="UTF-8">
    <title>{{ $title ?? 'Laporan Manajemen Sekolah' }}</title>
    <style>
        @page { margin: 14mm 14mm; }
        body { font-family: Helvetica, 'DejaVu Sans', sans-serif; font-size: 9pt; color: #0f172a; }
        .kop { text-align: center; border-bottom: 2px solid #0a3d62; padding-bottom: 6px; margin-bottom: 10px; }
        .kop h1 { font-size: 12pt; margin: 0; color: #0a3d62; text-transform: uppercase; }
        .kop p { font-size: 7.5pt; margin: 2px 0 0; color: #475569; }
        .header { text-align: center; margin-bottom: 10px; }
        .header h2 { font-size: 11pt; margin: 0; text-transform: uppercase; }
        .header p { font-size: 8pt; margin: 3px 0 0; color: #475569; }
        .section-title { font-size: 9.5pt; font-weight: bold; color: #0a3d62; margin: 12px 0 6px; text-transform: uppercase; }
        table.grid { width: 100%; border-collapse: collapse; font-size: 8.2pt; margin-bottom: 10px; }
        table.grid th, table.grid td { border: 1px solid #cbd5e1; padding: 5px 7px; text-align: left; }
        table.grid th { background: #e2e8f0; color: #0f172a; font-weight: bold; }
        .num { text-align: right; }
        .footer { width: 100%; margin-top: 18px; font-size: 8pt; color: #334155; }
    </style>
</head>
<body>
    <div class="kop">
        <h1>{{ $school_name ?? 'SMP Laboratorium Universitas Negeri Malang' }}</h1>
        <p>{{ $school_address ?? 'Jl. Simpang Bogor No. T-7, Malang' }}</p>
    </div>

    <div class="header">
        <h2>{{ $title ?? 'Laporan Manajemen Terpadu' }}</h2>
        <p>Periode: {{ $period_label ?? 'Semua Data' }} | Dicetak oleh: {{ $exported_by ?? 'Administrator' }} | Tanggal: {{ $generated_at ?? '-' }}</p>
    </div>

    <div class="section-title">Ringkasan Indikator Utama</div>
    <table class="grid">
        <thead>
            <tr>
                <th>Metrik / Indikator</th>
                <th class="num" style="width: 140px;">Nilai / Capaian</th>
            </tr>
        </thead>
        <tbody>
            @foreach($metrics as $metric)
            <tr>
                <td>{{ $metric['label'] }}</td>
                <td class="num">
                    @if(str_contains((string) $metric['label'], 'IDR'))
                        Rp {{ number_format((int) $metric['value'], 0, ',', '.') }}
                    @else
                        {{ number_format((int) $metric['value'], 0, ',', '.') }}
                    @endif
                </td>
            </tr>
            @endforeach
        </tbody>
    </table>

    @if(!empty($columns) && !empty($rows))
    <div class="section-title">Rincian Evaluasi &amp; Data Pendukung</div>
    <table class="grid">
        <thead>
            <tr>
                @foreach($columns as $col)
                    <th>{{ $col }}</th>
                @endforeach
            </tr>
        </thead>
        <tbody>
            @foreach($rows as $row)
            <tr>
                @foreach($row as $cell)
                    <td>{{ $cell }}</td>
                @endforeach
            </tr>
            @endforeach
        </tbody>
    </table>
    @endif

    <table class="footer">
        <tr>
            <td style="width: 60%;">Dokumen ini dihasilkan secara resmi oleh Sistem Pelaporan Terpadu SISTLABUM.</td>
            <td style="width: 40%; text-align: center;">
                Mengetahui,<br>
                Kepala Sekolah / Pimpinan<br><br><br>
                <strong>______________________________</strong>
            </td>
        </tr>
    </table>
</body>
</html>
