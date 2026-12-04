<?php

namespace App\Console\Commands;

use App\Models\AcademicYear;
use App\Models\GradeLevel;
use App\Models\Guardian;
use App\Models\School;
use App\Models\SchoolClass;
use App\Models\Semester;
use App\Models\Student;
use App\Models\StudentStatusHistory;
use App\Models\Teacher;
use Carbon\Carbon;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

class ImportMasterSiswaSheetCommand extends Command
{
    protected $signature = 'sistlabum:import-master-gsheet
        {file : Path ke berkas CSV ekspor tab Master_Siswa}
        {--ref-data= : Path opsional ke berkas CSV tab Ref_Data untuk wali kelas & rombel}
        {--school-id= : UUID sekolah target (opsional, default sekolah aktif pertama)}
        {--academic-year=2026/2027 : Nama tahun ajaran untuk penempatan rombel}
        {--dry-run : Simulasi pembersihan & validasi tanpa menulis ke database}';

    protected $description = 'Impor idempoten data Master_Siswa (Google Sheets) dengan normalisasi schema drift & laporan anomali';

    public function handle(): int
    {
        $path = (string) $this->argument('file');
        if (! is_file($path)) {
            $this->error("Berkas tidak ditemukan: {$path}");

            return self::FAILURE;
        }

        $rows = $this->readCsvRows($path);

        // Deteksi baris header (baris 2 pada Master_Siswa yang memiliki KLS & NIPD/NIS)
        $headerIdx = null;
        foreach (array_slice($rows, 0, 5, true) as $idx => $r) {
            $norm = array_map(fn ($v) => strtolower(trim((string) $v)), $r);
            if (in_array('kls', $norm, true) && (in_array('nipd/nis', $norm, true) || in_array('nama', $norm, true))) {
                $headerIdx = $idx;
                break;
            }
        }

        if ($headerIdx === null) {
            $this->error('Header Master_Siswa tidak dikenali (kolom KLS & NIPD/NIS tidak ditemukan).');

            return self::FAILURE;
        }

        $header = $rows[$headerIdx];
        $col = [];
        foreach ($header as $i => $h) {
            $k = strtolower(trim(preg_replace('/\s+/', ' ', (string) $h)));
            if ($k !== '' && ! isset($col[$k])) {
                $col[$k] = $i;
            }
        }

        $getVal = function (array $row, array $candidates) use ($col): string {
            foreach ($candidates as $c) {
                $k = strtolower($c);
                if (isset($col[$k])) {
                    $v = trim((string) ($row[$col[$k]] ?? ''));
                    if ($v === '#ERROR!' || $v === '#N/A' || $v === '#REF!' || $v === '-') {
                        return '';
                    }

                    return $v;
                }
            }

            return '';
        };

        $dryRun = (bool) $this->option('dry-run');
        $schoolId = $this->option('school-id') ?: School::value('id');
        $academicYearName = (string) $this->option('academic-year');
        $refDataPath = $this->option('ref-data');
        $homeroomMap = $refDataPath && is_file((string) $refDataPath)
            ? $this->parseRefData((string) $refDataPath)
            : [];

        $anomalies = [];
        $processed = 0;
        $imported = 0;

        $runImport = function () use ($rows, $headerIdx, $getVal, $dryRun, $schoolId, $academicYearName, $homeroomMap, &$anomalies, &$processed, &$imported) {
            $academicYear = null;
            if (! $dryRun) {
                $academicYear = $this->ensureAcademicPeriod($schoolId, $academicYearName);
                $this->ensureGradeLevels($schoolId);
            }

            $classCache = [];
            $seenNikHash = Student::whereNotNull('nik_hash')->pluck('nis', 'nik_hash')->toArray();
            $seenNisn = Student::pluck('nis', 'nisn')->toArray();

            foreach (array_slice($rows, $headerIdx + 1, null, true) as $rIdx => $row) {
                $rowNum = $rIdx + 1;
                $nis = $this->limitStr($getVal($row, ['nipd/nis', 'nipd', 'nis']), 30);
                $fullName = $this->limitStr($getVal($row, ['1a. nama lengkap', 'nama']), 200);
                if ($nis === '' && $fullName === '') {
                    continue;
                }
                $processed++;

                $kls = strtoupper($getVal($row, ['kls']));
                $gender = strtoupper($getVal($row, ['jk', '2. jenis kelamin']));
                if (! in_array($gender, ['L', 'P'], true)) {
                    $gender = 'L';
                }

                // Validasi NIK 16 digit & hindari bentrok partial unique nik_hash
                $rawNik = $getVal($row, ['5. nik (nomor induk kependudukan)', 'nik']);
                $nikToStore = '';
                if ($rawNik !== '' && preg_match('/^[0-9]{16}$/', $rawNik)) {
                    $hash = Student::hashNik($rawNik);
                    if (isset($seenNikHash[$hash]) && $seenNikHash[$hash] !== $nis) {
                        $anomalies[] = "Baris {$rowNum} (NIPD {$nis}): NIK duplikat dengan NIPD {$seenNikHash[$hash]}, dikosongkan.";
                    } else {
                        $nikToStore = $rawNik;
                        $seenNikHash[$hash] = $nis;
                    }
                } else {
                    if ($rawNik !== '') {
                        $anomalies[] = "Baris {$rowNum} (NIPD {$nis}): NIK tidak standar 16 digit (panjang ".strlen($rawNik).').';
                    } else {
                        $anomalies[] = "Baris {$rowNum} (NIPD {$nis}): NIK kosong.";
                    }
                }

                $rawNisn = $this->limitStr($getVal($row, ['3.a nisn', 'nisn']), 30);
                if ($rawNisn === '' || (isset($seenNisn[$rawNisn]) && $seenNisn[$rawNisn] !== $nis)) {
                    $anomalies[] = "Baris {$rowNum} (NIPD {$nis}): NISN kosong/duplikat.";
                    $nisn = 'TMP-'.$nis;
                } else {
                    $nisn = $rawNisn;
                    $seenNisn[$nisn] = $nis;
                }

                // Tanggal lahir + deteksi anomali tahun
                $d = $getVal($row, ['4.a tanggal lahir']);
                $m = $getVal($row, ['4.b bulan lahir']);
                $y = $getVal($row, ['4c. tahun lahir']);
                $birthDate = null;
                if (is_numeric($y) && (int) $y >= 1995 && (int) $y <= 2020 && is_numeric($m) && is_numeric($d)) {
                    try {
                        $birthDate = Carbon::createFromDate((int) $y, (int) $m, (int) $d)->format('Y-m-d');
                    } catch (\Throwable) {
                        $birthDate = null;
                    }
                }
                if (! $birthDate) {
                    $anomalies[] = "Baris {$rowNum} (NIPD {$nis}): Tanggal lahir tidak valid ({$y}-{$m}-{$d}).";
                    $birthDate = '2012-01-01';
                }

                // Tangani schema drift Kelas 9 (kolom email terisi nomor HP tanpa '@')
                $rawEmail = $getVal($row, ['19. email siswa', 'email address']);
                $rawPhone = $getVal($row, ['18. nomor telepon siswa']);
                $email = str_contains($rawEmail, '@') ? $this->limitStr($rawEmail, 150) : null;
                $phoneCandidate = $rawPhone !== '' ? $rawPhone : (! str_contains($rawEmail, '@') && preg_match('/^[0-9+\-\s]{7,}$/', $rawEmail) ? $rawEmail : '');
                $phone = $phoneCandidate !== '' ? $this->limitStr($phoneCandidate, 30) : null;

                // Deteksi anomali panggilan angka (Kelas 9 schema drift)
                $rawNick = $getVal($row, ['1b. nama panggilan']);
                $nickname = ($rawNick !== '' && ! is_numeric($rawNick)) ? $this->limitStr($rawNick, 100) : null;

                $rawStatus = strtolower($getVal($row, ['keaktifan siswa']));
                $status = match (true) {
                    str_contains($rawStatus, 'mutasi') => 'mutasi_keluar',
                    str_contains($rawStatus, 'lulus') => 'lulus',
                    str_contains($rawStatus, 'pindah') => 'pindah',
                    str_contains($rawStatus, 'keluar') => 'keluar',
                    default => 'aktif',
                };

                $programRaw = strtolower($getVal($row, ['program']));
                $program = in_array($programRaw, ['reguler', 'tahfidz', 'icp', 'inklusi'], true) ? $programRaw : 'reguler';

                $religion = $this->normalizeReligion($getVal($row, ['8. agama']));

                if ($dryRun) {
                    $imported++;

                    continue;
                }

                $kkRaw = preg_replace('/\D/', '', $getVal($row, ['6. nomor kartu keluarga']));
                $entryDate = $this->parseFlexibleDate($getVal($row, ['tanggal diterima di smp lab um'])) ?? now()->toDateString();

                $student = Student::firstOrNew(['nis' => $nis]);
                $student->fill([
                    'school_id' => $schoolId,
                    'nisn' => $nisn,
                    'nik_enc' => $nikToStore,
                    'kk_number_enc' => $kkRaw !== '' ? $kkRaw : null,
                    'akta_reg_no' => $this->limitStr($getVal($row, ['7. reg akta lahir']), 100) ?: null,
                    'full_name' => $fullName ?: $nis,
                    'nickname' => $nickname,
                    'gender' => $gender,
                    'birth_place' => $this->limitStr($getVal($row, ['4. tempat lahir']), 100) ?: '-',
                    'birth_date' => $birthDate,
                    'religion' => $this->limitStr($religion, 50) ?: null,
                    'special_needs' => $this->limitStr($getVal($row, ['10. berkebutuhan khusus']), 150) ?: null,
                    'nationality' => $this->limitStr($getVal($row, ['9. kewarganegaraan']), 50) ?: 'WNI',
                    'child_order' => $this->toIntOrNull($getVal($row, ['11. anak ke'])),
                    'siblings_count' => $this->toIntOrNull($getVal($row, ['12a. jumlah saudara kandung'])),
                    'siblings_step_count' => $this->toIntOrNull($getVal($row, ['12b. jumlah saudara tiri'])),
                    'siblings_foster_count' => $this->toIntOrNull($getVal($row, ['12c. jumlah saudara angkat'])),
                    'blood_type' => $this->limitStr($getVal($row, ['13. golongan darah']), 5) ?: null,
                    'orphan_status' => $this->limitStr($getVal($row, ['14. anak yatim / yatim piatu']), 50) ?: null,
                    'home_language' => $this->limitStr($getVal($row, ['15. bahasa sehari hari di rumah']), 100) ?: null,
                    'phone' => $phone,
                    'whatsapp_number' => $phone,
                    'email' => $email,
                    'living_with' => $this->limitStr($getVal($row, ['20. tinggal dengan orang tua / saudara di asrama / kost']), 50) ?: null,
                    'distance_km' => $this->toDecimalOrNull($getVal($row, ['22. jarak tempat tinggal ke sekolah'])),
                    'transportation_mode' => $this->limitStr($getVal($row, ['22 moda trasportasi ke sekolah']), 80) ?: null,
                    'address' => $getVal($row, ['17. nama jalan (domisili siswa)']) ?: null,
                    'rt_rw' => $this->combineRtRw($getVal($row, ['17. rt (domisili siswa)']), $getVal($row, ['17. rw (domisili siswa)'])),
                    'dusun' => $this->limitStr($getVal($row, ['17. dusun (domisili siswa)']), 100) ?: null,
                    'village' => $this->limitStr($getVal($row, ['17. kelurahan/desa (domisili siswa)']), 100) ?: null,
                    'district' => $this->limitStr($getVal($row, ['17. kecamatan (domisili siswa)']), 100) ?: null,
                    'city' => $this->limitStr($getVal($row, ['17. kota/kabupaten (domisili siswa)']), 100) ?: null,
                    'province' => $this->limitStr($getVal($row, ['17. provinsi (domisili siswa)']), 100) ?: null,
                    'postal_code' => $this->limitStr($getVal($row, ['17. kodepos (domisili siswa)']), 15) ?: null,
                    'ktp_address' => $getVal($row, ['16. nama jalan (sesuai kk saat mendaftar)']) ?: null,
                    'ktp_rt_rw' => $this->combineRtRw($getVal($row, ['16. rt (sesuai kk)']), $getVal($row, ['16. rw (sesuai kk)'])),
                    'ktp_dusun' => $this->limitStr($getVal($row, ['16. dusun (sesuai kk)']), 100) ?: null,
                    'ktp_village' => $this->limitStr($getVal($row, ['16. kelurahan/desa (sesuai kk)']), 100) ?: null,
                    'ktp_district' => $this->limitStr($getVal($row, ['16. kecamatan (sesuai kk)']), 100) ?: null,
                    'ktp_city' => $this->limitStr($getVal($row, ['16. kota/kabupaten (sesuai kk)']), 100) ?: null,
                    'ktp_province' => $this->limitStr($getVal($row, ['16. provinsi (sesuai kk)']), 100) ?: null,
                    'ktp_postal_code' => $this->limitStr($getVal($row, ['16. kodepos (sesuai kk)']), 15) ?: null,
                    'height_cm' => $this->toIntOrNull($getVal($row, ['24. tinggi badan (cm)'])),
                    'weight_kg' => $this->toIntOrNull($getVal($row, ['25. berat badan (kg)'])),
                    'head_circumference_cm' => $this->toIntOrNull($getVal($row, ['26. lingkar kepala (cm)'])),
                    'origin_school_name' => $this->limitStr($getVal($row, ['lulusan dari sd/mi']), 200) ?: null,
                    'origin_school_npsn' => $this->limitStr($getVal($row, ['npsn sd/mi']), 30) ?: null,
                    'ijazah_number' => $this->limitStr($getVal($row, ['tanggal dan nomer ijazah']), 100) ?: null,
                    'hobby' => $this->limitStr($getVal($row, ['hobby']), 150) ?: null,
                    'aspiration' => $this->limitStr($getVal($row, ['cita-cita']), 150) ?: null,
                    'arts_interest' => $this->limitStr($getVal($row, ['kesenian']), 150) ?: null,
                    'sports_interest' => $this->limitStr($getVal($row, ['olah raga']), 150) ?: null,
                    'organization_interest' => $this->limitStr($getVal($row, ['kemasyarakatan / organisasi']), 150) ?: null,
                    'status' => $status,
                    'program_type' => $program,
                    'entry_date' => $entryDate,
                ]);
                if ($nikToStore === '') {
                    $student->nik_hash = null;
                }
                $student->save();

                if ($academicYear && $kls !== '') {
                    if (! isset($classCache[$kls])) {
                        $gradeNum = (int) substr($kls, 0, 1);
                        $gradeLevelId = GradeLevel::where('sort_order', $gradeNum)
                            ->when($schoolId, fn ($q) => $q->where('school_id', $schoolId))
                            ->value('id');

                        $homeroomTeacherId = null;
                        if (! empty($homeroomMap[$kls])) {
                            $teacher = Teacher::firstOrCreate(
                                ['school_id' => $schoolId, 'full_name' => $this->limitStr($homeroomMap[$kls], 200)],
                                ['status' => 'tetap']
                            );
                            $homeroomTeacherId = $teacher->id;
                        }

                        $cls = SchoolClass::firstOrCreate(
                            [
                                'academic_year_id' => $academicYear->id,
                                'name' => $kls,
                            ],
                            [
                                'school_id' => $schoolId,
                                'grade_level_id' => $gradeLevelId,
                                'homeroom_teacher_id' => $homeroomTeacherId,
                                'capacity' => 32,
                            ]
                        );
                        if ($homeroomTeacherId && ! $cls->homeroom_teacher_id) {
                            $cls->update(['homeroom_teacher_id' => $homeroomTeacherId]);
                        }
                        $classCache[$kls] = $cls;
                    }

                    $cls = $classCache[$kls];
                    $existsPivot = DB::table('class_students')
                        ->where('student_id', $student->id)
                        ->where('class_id', $cls->id)
                        ->exists();

                    if (! $existsPivot) {
                        DB::table('class_students')->insert([
                            'id' => Str::uuid()->toString(),
                            'class_id' => $cls->id,
                            'student_id' => $student->id,
                            'joined_at' => $entryDate,
                            'left_at' => $status === 'aktif' ? null : now()->toDateString(),
                            'created_at' => now(),
                            'updated_at' => now(),
                        ]);
                    }
                }

                // Tautkan Ayah / Ibu bila tersedia
                $this->upsertParent(
                    $student,
                    $schoolId,
                    'ayah',
                    $getVal($row, ['nama ayah kandung']),
                    $getVal($row, ['nomer telepon ayah kandung']),
                    $getVal($row, ['pekerjaan ayah kandung']),
                    $getVal($row, ['pendidikan ayah kandung'])
                );
                $this->upsertParent(
                    $student,
                    $schoolId,
                    'ibu',
                    $getVal($row, ['nama ibu kandung']),
                    $getVal($row, ['nomer telepon ibu kandung']),
                    $getVal($row, ['pekerjaan ibu kandung']),
                    $getVal($row, ['pendidikan ibu kandung'])
                );

                if (! StudentStatusHistory::where('student_id', $student->id)->exists()) {
                    StudentStatusHistory::create([
                        'student_id' => $student->id,
                        'status' => $status,
                        'reason' => 'Impor Master_Siswa Google Sheets',
                        'effective_date' => $entryDate,
                    ]);
                }

                $imported++;
            }
        };

        if ($dryRun) {
            $runImport();
        } else {
            DB::transaction($runImport);
        }

        $this->info(($dryRun ? '[DRY-RUN] ' : '')."Selesai memproses {$processed} baris ({$imported} diproses). Anomali terdeteksi: ".count($anomalies));
        foreach (array_slice($anomalies, 0, 20) as $msg) {
            $this->warn(" - {$msg}");
        }

        return self::SUCCESS;
    }

    protected function ensureAcademicPeriod(?string $schoolId, string $academicYearName): AcademicYear
    {
        $existing = AcademicYear::where('name', $academicYearName)
            ->when($schoolId, fn ($q) => $q->where('school_id', $schoolId))
            ->first();

        if (! $existing) {
            AcademicYear::when($schoolId, fn ($q) => $q->where('school_id', $schoolId))
                ->where('is_active', true)
                ->update(['is_active' => false]);

            $existing = AcademicYear::create([
                'school_id' => $schoolId,
                'name' => $academicYearName,
                'start_date' => '2026-07-13',
                'end_date' => '2027-06-30',
                'is_active' => true,
            ]);
        }

        if (! Semester::where('academic_year_id', $existing->id)->exists()) {
            Semester::create([
                'academic_year_id' => $existing->id,
                'name' => 'Semester Ganjil',
                'start_date' => '2026-07-13',
                'end_date' => '2026-12-20',
                'is_active' => true,
            ]);
        }

        return $existing;
    }

    protected function ensureGradeLevels(?string $schoolId): void
    {
        foreach ([7 => 'Kelas VII', 8 => 'Kelas VIII', 9 => 'Kelas IX'] as $order => $name) {
            GradeLevel::firstOrCreate(
                ['school_id' => $schoolId, 'sort_order' => $order],
                ['name' => $name]
            );
        }
    }

    protected function parseRefData(string $path): array
    {
        $rows = $this->readCsvRows($path);
        $map = [];
        foreach (array_slice($rows, 1) as $row) {
            $kelas = strtoupper(trim((string) ($row[2] ?? '')));
            $wali = trim((string) ($row[4] ?? ''));
            if ($kelas !== '' && $wali !== '' && $wali !== '-') {
                $map[$kelas] = $wali;
            }
        }

        return $map;
    }

    protected function readCsvRows(string $path): array
    {
        $handle = fopen($path, 'r');
        if (! $handle) {
            return [];
        }
        $firstLine = fgets($handle);
        $delimiter = str_contains((string) $firstLine, ';') ? ';' : ',';
        rewind($handle);

        $rows = [];
        while (($row = fgetcsv($handle, 0, $delimiter)) !== false) {
            $rows[] = $row;
        }
        fclose($handle);

        return $rows;
    }

    protected function upsertParent(Student $student, ?string $schoolId, string $relation, string $name, string $phone, string $occupation, string $education): void
    {
        $cleanName = $this->limitStr($name, 200);
        if ($cleanName === '') {
            return;
        }
        $cleanPhone = $this->limitStr($phone, 30) ?: '-';
        $guardian = Guardian::firstOrCreate(
            ['school_id' => $schoolId, 'full_name' => $cleanName, 'phone' => $cleanPhone],
            [
                'gender' => $relation === 'ayah' ? 'L' : 'P',
                'occupation' => $this->limitStr($occupation, 100) ?: null,
                'education' => $this->limitStr($education, 50) ?: null,
            ]
        );

        if (! $student->guardians()->where('guardians.id', $guardian->id)->exists()) {
            $student->guardians()->attach($guardian->id, [
                'relationship' => $relation,
                'is_primary' => $relation === 'ayah',
            ]);
        }
    }

    protected function combineRtRw(string $rt, string $rw): ?string
    {
        $rt = trim($rt);
        $rw = trim($rw);
        if ($rt === '' && $rw === '') {
            return null;
        }

        return $this->limitStr(trim("{$rt}/{$rw}", '/'), 20);
    }

    protected function limitStr(string $val, int $max): string
    {
        $clean = trim(preg_replace('/\s+/', ' ', $val));

        return mb_substr($clean, 0, $max);
    }

    protected function toIntOrNull(string $val): ?int
    {
        $digits = preg_replace('/[^\d-]/', '', $val);

        return ($digits !== '' && is_numeric($digits)) ? (int) $digits : null;
    }

    protected function toDecimalOrNull(string $val): ?float
    {
        $norm = str_replace(',', '.', preg_replace('/[^\d.,]/', '', $val));

        return ($norm !== '' && is_numeric($norm)) ? round((float) $norm, 2) : null;
    }

    protected function parseFlexibleDate(string $val): ?string
    {
        if ($val === '') {
            return null;
        }
        try {
            return Carbon::parse($val)->format('Y-m-d');
        } catch (\Throwable) {
            return null;
        }
    }

    protected function normalizeReligion(string $val): string
    {
        $v = strtolower(trim($val));
        if ($v === '') {
            return '';
        }

        return match (true) {
            str_contains($v, 'islam') => 'Islam',
            str_contains($v, 'krist') => 'Kristen',
            str_contains($v, 'kat') || str_contains($v, 'kath') => 'Katolik',
            str_contains($v, 'hindu') => 'Hindu',
            str_contains($v, 'bud') => 'Buddha',
            str_contains($v, 'kong') || str_contains($v, 'khong') => 'Khonghucu',
            default => trim($val),
        };
    }
}
