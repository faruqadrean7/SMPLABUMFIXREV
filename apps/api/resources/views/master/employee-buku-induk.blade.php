<!DOCTYPE html>
<html lang="id">
<head>
    <meta charset="UTF-8">
    <title>Buku Induk Pegawai — {{ $data['full_name'] ?? '-' }}</title>
    <style>
        @page { margin: 13mm 13mm; }
        body { font-family: Helvetica, 'DejaVu Sans', sans-serif; font-size: 8.2pt; color: #0f172a; line-height: 1.35; }
        .kop { text-align: center; border-bottom: 2px solid #0a3d62; padding-bottom: 5px; margin-bottom: 8px; }
        .kop h1 { font-size: 11.5pt; margin: 0; color: #0a3d62; text-transform: uppercase; }
        .kop p { font-size: 7.5pt; margin: 2px 0 0; color: #475569; }
        .title { text-align: center; margin-bottom: 8px; }
        .title h2 { font-size: 10pt; margin: 0; text-transform: uppercase; }
        .sec { background: #e2e8f0; color: #0a3d62; font-weight: bold; padding: 3.5px 6px; margin: 8px 0 4px; font-size: 8pt; text-transform: uppercase; }
        table.kv { width: 100%; border-collapse: collapse; margin-bottom: 5px; }
        table.kv td { padding: 2px 4px; border-bottom: 1px solid #f1f5f9; vertical-align: top; }
        td.lbl { width: 26%; color: #475569; }
        td.val { width: 24%; font-weight: bold; }
        table.grid { width: 100%; border-collapse: collapse; font-size: 7.4pt; margin-bottom: 6px; }
        table.grid th, table.grid td { border: 1px solid #cbd5e1; padding: 3px 4px; text-align: left; }
        table.grid th { background: #f1f5f9; font-weight: bold; }
        .footer { margin-top: 10px; font-size: 7pt; color: #64748b; border-top: 1px solid #cbd5e1; padding-top: 3px; }
    </style>
</head>
<body>
@php
    $demo = $data['demographics'] ?? [];
    $oth = $data['other_data'] ?? [];
@endphp
<div class="kop">
    <h1>{{ $schoolHeader['name'] }}</h1>
    <p>{{ $schoolHeader['address'] }}</p>
</div>
<div class="title">
    <h2>BUKU INDUK &amp; RIWAYAT PEGAWAI</h2>
    <span><strong>{{ $data['full_name'] }}</strong> | {{ $data['job_title'] }} | Status UPT: <strong>{{ $data['status_upt'] }}</strong> | TMT: {{ $data['tmt_entry'] }} ({{ $data['tenure_label'] }})</span>
</div>

<div class="sec">A. Data Kependudukan &amp; Keluarga</div>
<table class="kv">
    <tr><td class="lbl">Nama Sesuai KTP</td><td class="val">{{ $data['ktp_name'] ?? '-' }}</td><td class="lbl">NIK / Nomor KK</td><td class="val">{{ $demo['nik'] ?? '-' }} / {{ $demo['kk_number'] ?? '-' }}</td></tr>
    <tr><td class="lbl">Tempat, Tgl Lahir</td><td class="val">{{ $demo['birth_place'] }}, {{ $demo['birth_date'] }} ({{ $data['age'] ?? '-' }} Th)</td><td class="lbl">Jenis Kelamin / Agama</td><td class="val">{{ $demo['gender_label'] }} / {{ $demo['religion'] }}</td></tr>
    <tr><td class="lbl">Nama Ibu Kandung</td><td class="val">{{ $demo['mother_name'] }}</td><td class="lbl">Status Nikah / Anak</td><td class="val">{{ $demo['marital_status'] }} / {{ $demo['children_count'] ?? 0 }}</td></tr>
    <tr><td class="lbl">Pasangan (NIP / Pekerjaan)</td><td class="val">{{ $demo['spouse_name'] }} ({{ $demo['spouse_nip'] }} / {{ $demo['spouse_occupation'] }})</td><td class="lbl">HP / TTL Pasangan</td><td class="val">{{ $demo['spouse_phone'] ?? '-' }} / {{ $demo['spouse_birth_info'] ?? '-' }}</td></tr>
    <tr><td class="lbl">Alamat KTP</td><td class="val" colspan="3">{{ $demo['ktp_address_full'] }}</td></tr>
    <tr><td class="lbl">Alamat Domisili</td><td class="val" colspan="3">{{ $demo['domicile_address_full'] }}</td></tr>
</table>

<div class="sec">B. Data Kepegawaian, Kontak &amp; Finansial</div>
<table class="kv">
    <tr><td class="lbl">NIP / NIY / NUPTK</td><td class="val">{{ $oth['nip'] }} / {{ $oth['niy_nigk'] }} / {{ $oth['nuptk'] }}</td><td class="lbl">NRG / Pangkat &amp; Golongan</td><td class="val">{{ $oth['nrg'] }} / {{ $oth['rank_grade'] }}</td></tr>
    <tr><td class="lbl">SK Golongan (No / Tgl)</td><td class="val">{{ $oth['rank_sk_number'] ?? '-' }} ({{ $oth['rank_sk_date'] ?? '-' }})</td><td class="lbl">Penerbit / Pengesah SK</td><td class="val">{{ $oth['rank_issuer'] ?? '-' }} / {{ $oth['rank_signer'] ?? '-' }}</td></tr>
    <tr><td class="lbl">No. HP / Telp Rumah / Email</td><td class="val">{{ $oth['phone'] }} / {{ $oth['home_phone'] ?? '-' }} / {{ $oth['email'] }}</td><td class="lbl">Tinggi / Berat Badan</td><td class="val">{{ $oth['height_cm'] ? $oth['height_cm'].' cm' : '-' }} / {{ $oth['weight_kg'] ? $oth['weight_kg'].' kg' : '-' }}</td></tr>
    <tr><td class="lbl">Bank / No. Rekening</td><td class="val">{{ $oth['bank_name'] }} / {{ $oth['bank_account_no'] }}</td><td class="lbl">Wajib Pajak / NPWP</td><td class="val">{{ $oth['tax_name'] ?? '-' }} / {{ $oth['npwp'] }}</td></tr>
    <tr><td class="lbl">BPJS Kes / BPJS TK</td><td class="val">{{ $oth['bpjs_kesehatan'] }} / {{ $oth['bpjs_ketenagakerjaan'] }}</td><td class="lbl">NUKKS / Lisensi Kepsek</td><td class="val">{{ !empty($oth['has_principal_license']) ? 'Ya' : 'Tidak' }} ({{ $oth['nukks_number'] ?? '-' }})</td></tr>
    <tr><td class="lbl">Keahlian Lab / ABK / Braille / Isyarat</td><td class="val" colspan="3">{{ $oth['lab_skill'] }} / {{ $oth['abk_skill'] }} / {{ $oth['braille_skill'] }} / {{ $oth['sign_language_skill'] }}</td></tr>
</table>

<div class="sec">C. Riwayat Pendidikan Formal &amp; Profesi</div>
<table class="grid">
    <thead><tr><th>Jenjang</th><th>Sekolah / Perguruan Tinggi</th><th>Masuk</th><th>Lulus</th><th>Gelar</th></tr></thead>
    <tbody>
        @forelse($data['educations'] ?? [] as $ed)
        <tr><td>{{ $ed['level'] }}</td><td>{{ $ed['institution_name'] }}</td><td>{{ $ed['entry_year'] }}</td><td>{{ $ed['graduation_year'] }}</td><td>{{ trim(($ed['front_title'] !== '-' ? $ed['front_title'] : '').' '.($ed['back_title'] !== '-' ? $ed['back_title'] : '')) ?: '-' }}</td></tr>
        @empty
        <tr><td colspan="5">Belum ada data pendidikan.</td></tr>
        @endforelse
    </tbody>
</table>

<div class="sec">D. Riwayat Kepegawaian Berjenjang (5 Tingkatan)</div>
<table class="grid">
    <thead><tr><th>Tingkatan</th><th>Nomor SK</th><th>Tgl SK</th><th>Lembaga</th><th>Pejabat</th><th>Status</th></tr></thead>
    <tbody>
        @foreach($data['career_histories'] ?? [] as $ch)
        <tr><td>{{ $ch['tier_name'] }}</td><td>{{ $ch['sk_number'] }}</td><td>{{ $ch['sk_date'] }}</td><td>{{ $ch['issuing_institution'] }}</td><td>{{ $ch['approving_official'] }}</td><td>{{ $ch['status_label'] }}</td></tr>
        @endforeach
    </tbody>
</table>

<div class="sec">E. Riwayat Sertifikasi Pendidik &amp; Tanggungan Anak</div>
<table class="grid">
    <thead><tr><th>Sertifikasi / Bidang Studi</th><th>No. Sertifikat / NRG</th><th>Lembaga Penerbit</th><th>TMT</th></tr></thead>
    <tbody>
        @forelse($data['certifications'] ?? [] as $cert)
        <tr><td>{{ $cert['certification_type'] }} ({{ $cert['study_field'] }})</td><td>{{ $cert['certificate_number'] }} / {{ $cert['nrg'] }}</td><td>{{ $cert['issuing_institution'] }}</td><td>{{ $cert['valid_from'] }}</td></tr>
        @empty
        <tr><td colspan="4">Belum ada data sertifikasi pendidik.</td></tr>
        @endforelse
    </tbody>
</table>

@if(!empty($data['family_members']))
<table class="grid">
    <thead><tr><th>Anak Ke-</th><th>Nama Anak</th><th>Hubungan</th><th>Jenjang</th><th>TTL</th><th>Usia</th><th>Status Tunjangan</th></tr></thead>
    <tbody>
        @foreach($data['family_members'] as $fm)
        <tr><td>{{ $fm['child_order'] ?? '-' }}</td><td>{{ $fm['full_name'] }}</td><td>{{ $fm['relationship'] }}</td><td>{{ $fm['education_level'] }}</td><td>{{ $fm['birth_place'] }}, {{ $fm['birth_date'] }}</td><td>{{ $fm['age'] ?? '-' }} Th</td><td>{{ $fm['allowance_status'] }}</td></tr>
        @endforeach
    </tbody>
</table>
@endif

<div class="footer">Dicetak melalui Portal Sekolah Satu Pintu (SISTLABUM) pada {{ $printedAt }} WIB.</div>
</body>
</html>
