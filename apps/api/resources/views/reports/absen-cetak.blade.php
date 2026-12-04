<!DOCTYPE html>
<html lang="id">
<head>
    <meta charset="UTF-8">
    <title>Daftar Hadir Siswa — {{ $class['name'] ?? '-' }}</title>
    <style>
        @page { margin: 12mm 12mm; }
        body { font-family: Helvetica, 'DejaVu Sans', sans-serif; font-size: 8.5pt; color: #0f172a; }
        .kop { text-align: center; border-bottom: 2px solid #0a3d62; padding-bottom: 5px; margin-bottom: 8px; }
        .kop h1 { font-size: 11.5pt; margin: 0; color: #0a3d62; text-transform: uppercase; }
        .kop p { font-size: 7.5pt; margin: 2px 0 0; color: #475569; }
        .sub { text-align: center; margin-bottom: 8px; }
        .sub h2 { font-size: 10pt; margin: 0; text-transform: uppercase; }
        .meta { width: 100%; border-collapse: collapse; margin-bottom: 6px; font-size: 8pt; }
        .meta td { padding: 2px 4px; }
        table.grid { width: 100%; border-collapse: collapse; font-size: 7.8pt; }
        table.grid th, table.grid td { border: 1px solid #334155; padding: 3.5px 4px; }
        table.grid th { background: #e2e8f0; text-align: center; font-weight: bold; }
        .tc { text-align: center; }
        .ttd { width: 100%; margin-top: 14px; font-size: 8pt; }
    </style>
</head>
<body>
<div class="kop">
    <h1>{{ $school['name'] }}</h1>
    <p>{{ $school['address'] }} @if(!empty($school['phone'])) | Telp. {{ $school['phone'] }} @endif</p>
</div>
<div class="sub">
    <h2>DAFTAR HADIR SISWA</h2>
    <span>Tahun Ajaran: <strong>{{ $class['academic_year'] ?? '-' }}</strong></span>
</div>
<table class="meta">
    <tr>
        <td style="width: 50%;">Kelas: <strong>{{ $class['name'] }}</strong> (L: {{ $male_count }}, P: {{ $female_count }}, Total: {{ $total_students }})</td>
        <td style="width: 50%; text-align: right;">Hari, Tanggal: ______________________ &nbsp; Jam Ke: ________</td>
    </tr>
</table>
<table class="grid">
    <thead>
        <tr>
            <th rowspan="2" style="width: 24px;">No</th>
            <th rowspan="2" style="width: 66px;">NIPD/NIS</th>
            <th rowspan="2">Nama Lengkap Siswa</th>
            <th rowspan="2" style="width: 24px;">L/P</th>
            <th colspan="{{ $slots }}">Jam Ke / Tanda Tangan / Keterangan</th>
        </tr>
        <tr>
            @for($s = 1; $s <= $slots; $s++)
                <th style="width: 22px;">{{ $s }}</th>
            @endfor
        </tr>
    </thead>
    <tbody>
        @foreach($students as $st)
        <tr>
            <td class="tc">{{ $st['no'] }}</td>
            <td class="tc">{{ $st['nis'] }}</td>
            <td>{{ $st['full_name'] }}</td>
            <td class="tc">{{ $st['gender'] }}</td>
            @for($s = 1; $s <= $slots; $s++)
                <td>&nbsp;</td>
            @endfor
        </tr>
        @endforeach
    </tbody>
</table>
<table class="ttd">
    <tr>
        <td style="width: 60%;">Keterangan: H = Hadir, S = Sakit, I = Izin, A = Alpa</td>
        <td style="width: 40%; text-align: center;">
            Wali Kelas {{ $class['name'] }},<br><br><br>
            <strong><u>{{ $class['homeroom_teacher'] ?? '____________________' }}</u></strong>
        </td>
    </tr>
</table>
</body>
</html>
