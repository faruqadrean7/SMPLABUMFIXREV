<!DOCTYPE html>
<html lang="id">
<head>
    <meta charset="UTF-8">
    <title>Rekapitulasi Presensi Bulanan — {{ $class['name'] ?? '-' }}</title>
    <style>
        @page { margin: 10mm 10mm; }
        body { font-family: Helvetica, 'DejaVu Sans', sans-serif; font-size: 7.5pt; color: #0f172a; }
        .kop { text-align: center; border-bottom: 2px solid #0a3d62; padding-bottom: 4px; margin-bottom: 6px; }
        .kop h1 { font-size: 11pt; margin: 0; color: #0a3d62; text-transform: uppercase; }
        .kop p { font-size: 7pt; margin: 2px 0 0; color: #475569; }
        .title { text-align: center; margin-bottom: 6px; }
        .title h2 { font-size: 9.5pt; margin: 0; text-transform: uppercase; }
        table.grid { width: 100%; border-collapse: collapse; font-size: 6.8pt; }
        table.grid th, table.grid td { border: 1px solid #334155; padding: 2px 2px; text-align: center; }
        table.grid th { background: #e2e8f0; font-weight: bold; }
        .tl { text-align: left !important; padding-left: 4px !important; }
    </style>
</head>
<body>
<div class="kop">
    <h1>{{ $school['name'] }}</h1>
    <p>{{ $school['address'] }}</p>
</div>
<div class="title">
    <h2>REKAPITULASI PRESENSI HARIAN — BULAN {{ strtoupper($month_name) }} {{ $year }}</h2>
    <span>Kelas: <strong>{{ $class['name'] }}</strong> | Tahun Ajaran: <strong>{{ $class['academic_year'] }}</strong> | Wali Kelas: <strong>{{ $class['homeroom_teacher'] }}</strong></span>
</div>
<table class="grid">
    <thead>
        <tr>
            <th rowspan="2" style="width: 18px;">No</th>
            <th rowspan="2" style="width: 130px;">Nama Siswa</th>
            <th rowspan="2" style="width: 18px;">L/P</th>
            <th colspan="{{ $days_in_month }}">Tanggal</th>
            <th colspan="5">Rekap</th>
        </tr>
        <tr>
            @for($d = 1; $d <= $days_in_month; $d++)
                <th>{{ $d }}</th>
            @endfor
            <th>H</th><th>S</th><th>I</th><th>A</th><th>T</th>
        </tr>
    </thead>
    <tbody>
        @foreach($rows as $r)
        <tr>
            <td>{{ $r['no'] }}</td>
            <td class="tl">{{ $r['full_name'] }}</td>
            <td>{{ $r['gender'] }}</td>
            @for($d = 1; $d <= $days_in_month; $d++)
                <td>{{ $r['days'][$d] ?: '.' }}</td>
            @endfor
            <td><strong>{{ $r['totals']['H'] }}</strong></td>
            <td>{{ $r['totals']['S'] }}</td>
            <td>{{ $r['totals']['I'] }}</td>
            <td>{{ $r['totals']['A'] }}</td>
            <td>{{ $r['totals']['T'] }}</td>
        </tr>
        @endforeach
    </tbody>
</table>
</body>
</html>
