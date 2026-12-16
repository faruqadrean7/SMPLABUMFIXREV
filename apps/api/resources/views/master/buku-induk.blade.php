<!DOCTYPE html>
<html lang="id">
<head>
    <meta charset="UTF-8">
    <title>Buku Induk Siswa — {{ $data['section_a']['full_name'] ?? '-' }}</title>
    <style>
        @page { margin: 14mm 14mm; }
        body { font-family: Helvetica, 'DejaVu Sans', sans-serif; font-size: 8.5pt; color: #0f172a; line-height: 1.35; }
        .header { border-bottom: 2px solid #0a3d62; padding-bottom: 6px; margin-bottom: 10px; text-align: center; }
        .header h1 { font-size: 12pt; margin: 0; color: #0a3d62; text-transform: uppercase; }
        .header p { font-size: 8pt; margin: 2px 0 0; color: #475569; }
        .title-box { text-align: center; margin: 6px 0 10px; }
        .title-box h2 { font-size: 10.5pt; margin: 0; text-transform: uppercase; }
        .title-box span { font-size: 8pt; color: #475569; }
        .sec-title { background: #e2e8f0; color: #0a3d62; font-weight: bold; padding: 4px 6px; margin: 10px 0 4px; font-size: 8.5pt; text-transform: uppercase; }
        table.kv { width: 100%; border-collapse: collapse; margin-bottom: 6px; }
        table.kv td { padding: 2.5px 4px; vertical-align: top; border-bottom: 1px solid #f1f5f9; }
        td.no { width: 22px; color: #64748b; }
        td.lbl { width: 34%; color: #334155; }
        td.sep { width: 10px; text-align: center; }
        td.val { font-weight: bold; color: #0f172a; }
        .photo-box { border: 1px dashed #94a3b8; width: 78px; height: 104px; text-align: center; font-size: 7pt; color: #64748b; padding-top: 38px; box-sizing: border-box; }
        .footer { margin-top: 14px; font-size: 7.5pt; color: #64748b; border-top: 1px solid #cbd5e1; padding-top: 4px; }
    </style>
</head>
<body>
@php
    $a = $data['section_a'] ?? [];
    $b = $data['section_b'] ?? [];
    $c = $data['section_c'] ?? [];
    $d = $data['section_d'] ?? [];
    $e = $data['section_e_father'] ?? [];
    $f = $data['section_f_mother'] ?? [];
    $g = $data['section_g_guardian'] ?? [];
    $h = $data['section_h'] ?? [];
    $i = $data['section_i'] ?? [];
    $j = $data['section_j'] ?? [];
    $dom = $b['domicile_address'] ?? [];
    $ktp = $b['ktp_address'] ?? [];
@endphp

<div class="header">
    <h1>{{ $schoolHeader['name'] }}</h1>
    <p>{{ $schoolHeader['address'] }} @if(!empty($schoolHeader['phone'])) | Telp. {{ $schoolHeader['phone'] }} @endif</p>
</div>

<div class="title-box">
    <h2>LEMBAR BUKU INDUK SISWA</h2>
    <span>No. Induk Siswa (NIPD/NIS): <strong>{{ $data['nis'] ?? '-' }}</strong> | Kelas: <strong>{{ $data['class_name'] ?? '-' }}</strong> | Status: <strong>{{ strtoupper((string) ($data['status'] ?? '-')) }}</strong></span>
</div>

<table style="width: 100%; border-collapse: collapse;">
    <tr>
        <td style="vertical-align: top;">
            <div class="sec-title">A. Keterangan Murid</div>
            <table class="kv">
                <tr><td class="no">1.</td><td class="lbl">Nama Lengkap / Panggilan</td><td class="sep">:</td><td class="val">{{ $a['full_name'] ?? '-' }} ({{ $a['nickname'] ?: '-' }})</td></tr>
                <tr><td class="no">2.</td><td class="lbl">Jenis Kelamin</td><td class="sep">:</td><td class="val">{{ $a['gender_label'] ?? '-' }}</td></tr>
                <tr><td class="no">3.</td><td class="lbl">NISN</td><td class="sep">:</td><td class="val">{{ $a['nisn'] ?? '-' }}</td></tr>
                <tr><td class="no">4.</td><td class="lbl">Tempat, Tanggal Lahir</td><td class="sep">:</td><td class="val">{{ $a['birth_place'] ?? '-' }}, {{ $a['birth_date_label'] ?? $a['birth_date'] ?? '-' }}</td></tr>
                <tr><td class="no">5.</td><td class="lbl">NIK / No. KK</td><td class="sep">:</td><td class="val">{{ $a['nik'] ?? '-' }} / {{ $a['kk_number'] ?? '-' }}</td></tr>
                <tr><td class="no">6.</td><td class="lbl">No. Reg. Akta Lahir</td><td class="sep">:</td><td class="val">{{ $a['akta_reg_no'] ?? '-' }}</td></tr>
                <tr><td class="no">7.</td><td class="lbl">Agama / Kewarganegaraan</td><td class="sep">:</td><td class="val">{{ $a['religion'] ?? '-' }} / {{ $a['nationality'] ?? 'WNI' }}</td></tr>
                <tr><td class="no">8.</td><td class="lbl">Berkebutuhan Khusus</td><td class="sep">:</td><td class="val">{{ $a['special_needs'] ?? '-' }}</td></tr>
                <tr><td class="no">9.</td><td class="lbl">Anak Ke- / Saudara (K/T/A)</td><td class="sep">:</td><td class="val">{{ $a['child_order'] ?? '-' }} ({{ $a['siblings_count'] ?? 0 }} / {{ $a['siblings_step_count'] ?? 0 }} / {{ $a['siblings_foster_count'] ?? 0 }})</td></tr>
                <tr><td class="no">10.</td><td class="lbl">Status Yatim / Bahasa di Rumah</td><td class="sep">:</td><td class="val">{{ $a['orphan_status'] ?? '-' }} / {{ $a['home_language'] ?? '-' }}</td></tr>
            </table>
        </td>
        <td style="width: 90px; vertical-align: top; padding-left: 10px; padding-top: 10px;">
            <div class="photo-box">Pas Photo<br>3 x 4</div>
        </td>
    </tr>
</table>

<div class="sec-title">B. Keterangan Tempat Tinggal &amp; Mobilitas</div>
<table class="kv">
    <tr><td class="no">1.</td><td class="lbl">Alamat Sesuai KK</td><td class="sep">:</td><td class="val">{{ $ktp['street'] ?? '-' }}, RT/RW {{ $ktp['rt_rw'] ?? '-' }}, {{ $ktp['village'] ?? '-' }}, {{ $ktp['district'] ?? '-' }}, {{ $ktp['city'] ?? '-' }} {{ $ktp['postal_code'] ?? '' }}</td></tr>
    <tr><td class="no">2.</td><td class="lbl">Alamat Domisili</td><td class="sep">:</td><td class="val">{{ $dom['street'] ?? '-' }}, RT/RW {{ $dom['rt_rw'] ?? '-' }}, {{ $dom['village'] ?? '-' }}, {{ $dom['district'] ?? '-' }}, {{ $dom['city'] ?? '-' }} {{ $dom['postal_code'] ?? '' }}</td></tr>
    <tr><td class="no">3.</td><td class="lbl">Telepon / Email Siswa</td><td class="sep">:</td><td class="val">{{ $b['phone'] ?? '-' }} / {{ $b['email'] ?? '-' }}</td></tr>
    <tr><td class="no">4.</td><td class="lbl">Tinggal Bersama / Transportasi</td><td class="sep">:</td><td class="val">{{ $b['living_with'] ?? '-' }} / {{ $b['transportation_mode'] ?? '-' }} ({{ $b['distance_km'] ?? '-' }} km)</td></tr>
</table>

<div class="sec-title">C. Keterangan Kesehatan</div>
<table class="kv">
    <tr><td class="no">1.</td><td class="lbl">Gol. Darah / TB / BB / Lingkar Kepala</td><td class="sep">:</td><td class="val">{{ $c['blood_type'] ?? '-' }} / {{ $c['height_cm'] ?? '-' }} cm / {{ $c['weight_kg'] ?? '-' }} kg / {{ $c['head_circumference_cm'] ?? '-' }} cm</td></tr>
    <tr><td class="no">2.</td><td class="lbl">Riwayat Penyakit / Kelainan Jasmani</td><td class="sep">:</td><td class="val">{{ $c['medical_history'] ?? '-' }} / {{ $c['physical_disability'] ?? '-' }}</td></tr>
</table>

<div class="sec-title">D. Keterangan Pendidikan</div>
<table class="kv">
    <tr><td class="no">1.</td><td class="lbl">Riwayat PAUD (Formal / Nonformal)</td><td class="sep">:</td><td class="val">{{ !empty($d['paud_formal']) ? 'Ya' : 'Tidak' }} / {{ !empty($d['paud_nonformal']) ? 'Ya' : 'Tidak' }} @if(!empty($d['paud_school_name'])) ({{ $d['paud_school_name'] }}) @endif</td></tr>
    <tr><td class="no">2.</td><td class="lbl">Asal Sekolah SD/MI (NPSN &amp; Lama Belajar)</td><td class="sep">:</td><td class="val">{{ $d['origin_school_name'] ?? '-' }} ({{ $d['origin_school_npsn'] ?? '-' }}) • {{ $d['sd_study_duration_years'] ?? '-' }} thn • {{ collect([$d['sd_district'] ?? null, $d['sd_city'] ?? null, $d['sd_province'] ?? null])->filter()->implode(', ') ?: '-' }}</td></tr>
    <tr><td class="no">3.</td><td class="lbl">Tahun Lulus / No. &amp; Tgl Ijazah / SKHUN</td><td class="sep">:</td><td class="val">{{ $d['graduation_year'] ?? '-' }} • {{ $d['ijazah_number'] ?? '-' }} ({{ $d['ijazah_date'] ?? '-' }}) • SKHUN: {{ $d['skhun_number'] ?? '-' }}</td></tr>
    <tr><td class="no">4.</td><td class="lbl">Pindahan / Mutasi Masuk (Khusus Siswa Mutasi)</td><td class="sep">:</td><td class="val">@if(($d['admission_type'] ?? 'Baru') === 'Pindahan' || !empty($d['transfer_from_school'])) Dari {{ $d['transfer_from_school'] ?? '-' }} (NPSN: {{ $d['transfer_from_npsn'] ?? '-' }}) • Kelas Ditinggalkan: {{ $d['transfer_from_grade'] ?? '-' }} • Surat Pindah: {{ $d['transfer_letter_number'] ?? '-' }} ({{ $d['transfer_letter_date'] ?? '-' }}) • Tgl Pindah: {{ $d['transfer_date'] ?? '-' }} • Alasan: {{ $d['transfer_reason'] ?? '-' }} @else - (Pendaftaran Siswa Baru) @endif</td></tr>
    <tr><td class="no">5.</td><td class="lbl">Diterima di Sekolah Ini (Baru &amp; Mutasi)</td><td class="sep">:</td><td class="val">Jenis: {{ $d['admission_type'] ?? 'Baru' }} • Di Kelas: {{ $d['admission_grade_level'] ?? 'Kelas VII' }} • Program: {{ strtoupper((string) ($d['program_type'] ?? 'reguler')) }} • Tgl Diterima: {{ $d['entry_date'] ?? '-' }} @if(!empty($d['acceptance_decree_no'])) • No. Ket: {{ $d['acceptance_decree_no'] }} @endif</td></tr>
</table>

<div class="sec-title">E. Ayah Kandung, F. Ibu Kandung, &amp; G. Wali</div>
<table class="kv">
    <tr><td class="no">E.</td><td class="lbl">Ayah Kandung (NIK / Pekerjaan / HP)</td><td class="sep">:</td><td class="val">{{ $e['full_name'] ?? '-' }} ({{ $e['nik'] ?? '-' }} / {{ $e['occupation'] ?? '-' }} / {{ $e['phone'] ?? '-' }})</td></tr>
    <tr><td class="no">F.</td><td class="lbl">Ibu Kandung (NIK / Pekerjaan / HP)</td><td class="sep">:</td><td class="val">{{ $f['full_name'] ?? '-' }} ({{ $f['nik'] ?? '-' }} / {{ $f['occupation'] ?? '-' }} / {{ $f['phone'] ?? '-' }})</td></tr>
    <tr><td class="no">G.</td><td class="lbl">Wali (Jika Ada)</td><td class="sep">:</td><td class="val">{{ $g['full_name'] ?? '-' }} ({{ $g['occupation'] ?? '-' }} / {{ $g['phone'] ?? '-' }})</td></tr>
</table>

<div class="sec-title">H. Kegemaran, I. Mutasi/Kelulusan, &amp; J. Catatan</div>
<table class="kv">
    <tr><td class="no">H.</td><td class="lbl">Hobi / Cita-cita / Olahraga / Seni</td><td class="sep">:</td><td class="val">{{ $h['hobby'] ?? '-' }} / {{ $h['aspiration'] ?? '-' }} / {{ $h['sports_interest'] ?? '-' }} / {{ $h['arts_interest'] ?? '-' }}</td></tr>
    <tr><td class="no">I.</td><td class="lbl">Mutasi / Kelulusan</td><td class="sep">:</td><td class="val">
        @if(($i['status'] ?? '') === 'lulus')
            Lulus {{ $i['graduated_at'] ?? '-' }} • Ijazah: {{ $i['ijazah_number'] ?? '-' }} • Melanjutkan ke: {{ $i['graduation_destination'] ?? '-' }}
        @elseif(in_array($i['status'] ?? '', ['mutasi_keluar', 'pindah', 'keluar'], true))
            Mutasi ke: {{ $i['mutation_destination'] ?? '-' }} • No. Surat: {{ $i['mutation_letter_no'] ?? '-' }} ({{ $i['mutation_reason'] ?? '-' }})
        @else
            Siswa Aktif
        @endif
    </td></tr>
    <tr><td class="no">J.</td><td class="lbl">Catatan Penting</td><td class="sep">:</td><td class="val">{{ $j['important_notes'] ?? '-' }}</td></tr>
</table>

<div class="footer">
    Dicetak melalui Portal Sekolah Satu Pintu (SISTLABUM) pada {{ $printedAt }} WIB.
</div>
</body>
</html>
