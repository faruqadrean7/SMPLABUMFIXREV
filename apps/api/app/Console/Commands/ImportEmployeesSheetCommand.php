<?php

namespace App\Console\Commands;

use App\Models\EmployeeCareerHistory;
use App\Models\EmployeeCertification;
use App\Models\EmployeeEducation;
use App\Models\EmployeeProfile;
use App\Models\EmployeeSourceSnapshot;
use App\Models\Staff;
use App\Models\Teacher;
use Carbon\Carbon;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\DB;

class ImportEmployeesSheetCommand extends Command
{
    protected $signature = 'sistlabum:import-employees-gsheet
        {dir : Direktori berisi berkas CSV ekspor tab kepegawaian (master_pegawai.csv, form1_pendidikan.csv, form2_kependudukan.csv, form3_kepegawaian.csv, form4_sertifikasi.csv, sheet3_keluarga.csv, sheet4_bank.csv)}
        {--school-id= : UUID sekolah target (opsional)}
        {--dry-run : Simulasi validasi tanpa menulis ke database}';

    protected $description = 'Impor terpadu Master Database Pegawai, Riwayat Pendidikan, Kepegawaian SK 5 Tingkat, Sertifikasi, & Keluarga';

    public function handle(): int
    {
        $dir = rtrim((string) $this->argument('dir'), '/\\');
        $masterPath = $dir.DIRECTORY_SEPARATOR.'master_pegawai.csv';
        if (! is_file($masterPath)) {
            $this->error("Berkas master_pegawai.csv tidak ditemukan di {$dir}");

            return self::FAILURE;
        }

        $dryRun = (bool) $this->option('dry-run');
        $schoolId = $this->option('school-id');
        if (! is_string($schoolId) || $schoolId === '') {
            $this->error('Opsi --school-id wajib diisi agar impor tidak masuk ke sekolah yang salah.');

            return self::FAILURE;
        }

        $masterRows = $this->readCsv($masterPath);
        $form1 = $this->indexByName($this->readCsv($dir.DIRECTORY_SEPARATOR.'form1_pendidikan.csv'), 2, 1);
        $form2 = $this->indexByName($this->readCsv($dir.DIRECTORY_SEPARATOR.'form2_kependudukan.csv'), 2, 2);
        $form3 = $this->indexByName($this->readCsv($dir.DIRECTORY_SEPARATOR.'form3_kepegawaian.csv'), 2, 2);
        $form4 = $this->indexByNameMany($this->readCsv($dir.DIRECTORY_SEPARATOR.'form4_sertifikasi.csv'), 2, 1);
        $sheet3 = $this->indexByName($this->readCsv($dir.DIRECTORY_SEPARATOR.'sheet3_keluarga.csv'), 1, 1);
        $sheet4 = $this->indexByName($this->readCsv($dir.DIRECTORY_SEPARATOR.'sheet4_bank.csv'), 0, 1);
        $sourceRows = [
            'Master Database Pegawai' => $masterRows,
            'Form 1 RIWAYAT PENDIDIKAN' => $this->readCsv($dir.DIRECTORY_SEPARATOR.'form1_pendidikan.csv'),
            'Form2 DATA KEPENDUDUKAN DAN KELUARGA' => $this->readCsv($dir.DIRECTORY_SEPARATOR.'form2_kependudukan.csv'),
            'Form3 RIWAYAT KEPEGAWAIAN' => $this->readCsv($dir.DIRECTORY_SEPARATOR.'form3_kepegawaian.csv'),
            'Form 4 Sertifikasi' => $this->readCsv($dir.DIRECTORY_SEPARATOR.'form4_sertifikasi.csv'),
            'Sheet3' => $this->readCsv($dir.DIRECTORY_SEPARATOR.'sheet3_keluarga.csv'),
            'Sheet4' => $this->readCsv($dir.DIRECTORY_SEPARATOR.'sheet4_bank.csv'),
        ];
        foreach ([
            'Full Data' => 'full_data.csv',
            'Rekap SK GT-PT' => 'rekap_sk_gt_pt.csv',
            'NIY Yayasan Rev Nov 2026' => 'niy_yayasan.csv',
            'Statistik' => 'statistik.csv',
            'Buku Induk & Riwayat Pegawai' => 'buku_induk.csv',
        ] as $sourceTab => $fileName) {
            $path = $dir.DIRECTORY_SEPARATOR.$fileName;
            if (is_file($path)) {
                $sourceRows[$sourceTab] = $this->readCsv($path);
            }
        }

        foreach ([
            'form1_pendidikan.csv',
            'form2_kependudukan.csv',
            'form3_kepegawaian.csv',
            'form4_sertifikasi.csv',
            'sheet3_keluarga.csv',
            'sheet4_bank.csv',
        ] as $requiredFile) {
            if (! is_file($dir.DIRECTORY_SEPARATOR.$requiredFile)) {
                $this->error("Berkas wajib {$requiredFile} tidak ditemukan di {$dir}");

                return self::FAILURE;
            }
        }

        $anomalies = [];
        $processed = 0;

        $run = function () use ($masterRows, $form1, $form2, $form3, $form4, $sheet3, $sheet4, $sourceRows, $schoolId, $dryRun, &$anomalies, &$processed) {
            if (! $dryRun) {
                foreach ($sourceRows as $sourceTab => $rows) {
                    $this->snapshotSourceRows($schoolId, $sourceTab, $rows);
                }
            }
            $existingTeachers = Teacher::when($schoolId, fn ($q) => $q->where('school_id', $schoolId))->get();
            $seenNikHash = EmployeeProfile::whereNotNull('nik_hash')->pluck('full_name', 'nik_hash')->toArray();

            foreach (array_slice($masterRows, 8) as $rIdx => $row) {
                $no = trim((string) ($row[1] ?? ''));
                $fullName = $this->limitStr((string) ($row[2] ?? ''), 200);
                if (! is_numeric($no) || $fullName === '') {
                    continue;
                }
                $processed++;

                $normKey = $this->normalizePersonName($fullName);
                $f1 = $this->lookupByName($form1, $normKey);
                $f2 = $this->lookupByName($form2, $normKey);
                $f3 = $this->lookupByName($form3, $normKey);
                $f4Rows = $this->lookupRowsMany($form4, $normKey);
                $s3 = $this->lookupByName($sheet3, $normKey);
                $s4 = $this->lookupByName($sheet4, $normKey);

                $genderRaw = strtoupper(trim((string) ($row[4] ?? ($f2[3] ?? 'L'))));
                $gender = str_starts_with($genderRaw, 'P') ? 'P' : 'L';

                $rawNik = preg_replace('/\D/', '', (string) ($row[3] ?? ($f2[7] ?? '')));
                $nikToStore = null;
                if ($rawNik !== '' && preg_match('/^[0-9]{16}$/', $rawNik)) {
                    $h = EmployeeProfile::hashNik($rawNik);
                    if (isset($seenNikHash[$h]) && $this->normalizePersonName($seenNikHash[$h]) !== $normKey) {
                        $anomalies[] = 'Baris '.($rIdx + 1)." ({$fullName}): NIK duplikat, dikosongkan.";
                    } else {
                        $nikToStore = $rawNik;
                        $seenNikHash[$h] = $fullName;
                    }
                } elseif ($rawNik !== '') {
                    $anomalies[] = 'Baris '.($rIdx + 1)." ({$fullName}): NIK bukan 16 digit.";
                }

                $birthDate = $this->parseDate((string) ($row[6] ?? ($f2[5] ?? '')));
                $tmtEntry = $this->parseDate((string) ($row[14] ?? ($f3[27] ?? '')));
                $statusDapodik = $this->cleanVal($row[10] ?? ($f3[4] ?? ''));
                $statusUpt = $this->cleanVal($row[11] ?? ($f3[5] ?? ''));
                $jobTitle = $this->cleanVal($row[13] ?? ($f3[57] ?? ''));
                $category = $this->resolveCategory($jobTitle, $statusDapodik);
                $nipVal = $this->cleanVal($f3[6] ?? '');
                $nuptkVal = $this->cleanVal($f3[8] ?? '');
                $niyVal = $this->cleanVal($f3[7] ?? ($row[12] ?? ''));
                $existingProfile = $this->findProfileByIdentity($schoolId, $rawNik, $niyVal, $nipVal, $nuptkVal);

                if ($dryRun) {
                    continue;
                }

                // Tautkan ke Teacher atau Staff eksisting (hindari duplikasi 24 wali kelas)
                $teacherId = $existingProfile?->teacher_id;
                $staffId = $existingProfile?->staff_id;
                $empStatusSimple = ($statusUpt === 'GT/PT' || str_contains(strtoupper($statusDapodik), 'GTY'))
                    ? 'tetap'
                    : (str_contains(strtoupper($statusUpt), 'KONTRAK') ? 'kontrak' : 'honorer');

                if ($existingProfile) {
                    $fullName = $existingProfile->full_name ?: $fullName;
                } elseif ($category === 'guru_kepsek') {
                    $matchedTeacher = $this->findMatchingTeacher($existingTeachers, $fullName);
                    if ($matchedTeacher) {
                        $matchedTeacher->update([
                            'full_name' => $fullName,
                            'nip' => $nipVal ?: ($niyVal ?: $matchedTeacher->nip),
                            'nuptk' => $nuptkVal ?: $matchedTeacher->nuptk,
                            'position' => $this->limitStr($jobTitle ?: ($matchedTeacher->position ?? 'Guru'), 100),
                            'status' => $empStatusSimple,
                        ]);
                        $teacherId = $matchedTeacher->id;
                    } else {
                        $t = Teacher::create([
                            'school_id' => $schoolId,
                            'full_name' => $fullName,
                            'nip' => ($nipVal && ! Teacher::where('nip', $nipVal)->exists()) ? $this->limitStr($nipVal, 50) : null,
                            'nuptk' => ($nuptkVal && ! Teacher::where('nuptk', $nuptkVal)->exists()) ? $this->limitStr($nuptkVal, 50) : null,
                            'position' => $this->limitStr($jobTitle ?: 'Guru', 100),
                            'status' => $empStatusSimple,
                        ]);
                        $existingTeachers->push($t);
                        $teacherId = $t->id;
                    }
                } else {
                    $st = Staff::firstOrCreate(
                        ['school_id' => $schoolId, 'full_name' => $fullName],
                        [
                            'position' => $this->limitStr($jobTitle ?: 'Tenaga Kependidikan', 100),
                            'unit' => $category === 'ktu' ? 'Tata Usaha' : 'Umum / Tendik',
                        ]
                    );
                    $staffId = $st->id;
                }

                $phoneRaw = $this->cleanVal($row[16] ?? ($f3[18] ?? ($s4[5] ?? '')));
                if ($phoneRaw !== '' && preg_match('/^8[0-9]{7,}$/', $phoneRaw)) {
                    $phoneRaw = '0'.$phoneRaw;
                }

                $kkRaw = preg_replace('/\D/', '', (string) ($f2[8] ?? ''));
                $bankAccount = $this->cleanVal($f3[23] ?? ($s4[3] ?? ''));
                $bankName = $this->cleanVal($f3[22] ?? ($s4[2] ?? ''));

                $profile = $existingProfile ?: ($teacherId
                    ? EmployeeProfile::firstOrNew(['teacher_id' => $teacherId])
                    : EmployeeProfile::firstOrNew(['staff_id' => $staffId]));
                $wasActive = $profile->exists ? (bool) $profile->is_active : true;

                $profileData = [
                    'school_id' => $schoolId,
                    'teacher_id' => $teacherId,
                    'staff_id' => $staffId,
                    'employee_category' => $category,
                    'full_name' => $fullName,
                    'ktp_name' => $this->limitStr($this->cleanVal($f3[3] ?? ''), 200) ?: null,
                    'gender' => $gender,
                    'birth_place' => $this->limitStr($this->cleanVal($row[5] ?? ($f2[4] ?? '')), 100) ?: null,
                    'birth_date' => $birthDate,
                    'religion' => $this->limitStr($this->cleanVal($f2[9] ?? ''), 50) ?: null,
                    'mother_name' => $this->limitStr($this->cleanVal($f2[6] ?? ''), 200) ?: null,
                    'nik_enc' => $nikToStore,
                    'kk_number_enc' => $kkRaw !== '' ? $kkRaw : null,
                    'marital_status' => $this->limitStr($this->cleanVal($row[8] ?? ($f2[26] ?? '')), 50) ?: null,
                    'children_count' => is_numeric($f2[30] ?? '') ? (int) $f2[30] : 0,
                    'spouse_name' => $this->limitStr($this->cleanVal($f2[27] ?? ($s3[4] ?? '')), 200) ?: null,
                    'spouse_nip' => $this->limitStr($this->cleanVal($f2[28] ?? ''), 50) ?: null,
                    'spouse_occupation' => $this->limitStr($this->cleanVal($f2[29] ?? ($s3[6] ?? '')), 100) ?: null,
                    'spouse_nik_enc' => $this->cleanVal($s3[3] ?? '') ?: null,
                    'spouse_birth_info' => $this->limitStr($this->cleanVal($s3[7] ?? ''), 150) ?: null,
                    'spouse_phone' => $this->limitStr($this->cleanVal($s3[8] ?? ''), 30) ?: null,

                    'ktp_address' => $this->cleanVal($f2[10] ?? '') ?: null,
                    'ktp_rt_rw' => $this->combineRtRw($f2[11] ?? '', $f2[12] ?? ''),
                    'ktp_dusun' => $this->limitStr($this->cleanVal($f2[13] ?? ''), 100) ?: null,
                    'ktp_village' => $this->limitStr($this->cleanVal($f2[14] ?? ''), 100) ?: null,
                    'ktp_district' => $this->limitStr($this->cleanVal($f2[15] ?? ''), 100) ?: null,
                    'ktp_city' => $this->limitStr($this->cleanVal($f2[16] ?? ''), 100) ?: null,
                    'ktp_postal_code' => $this->limitStr($this->cleanVal($f2[17] ?? ''), 15) ?: null,

                    'domicile_address' => $this->cleanVal($f2[18] ?? ($row[18] ?? '')) ?: null,
                    'domicile_rt_rw' => $this->combineRtRw($f2[19] ?? '', $f2[20] ?? ''),
                    'domicile_dusun' => $this->limitStr($this->cleanVal($f2[21] ?? ''), 100) ?: null,
                    'domicile_village' => $this->limitStr($this->cleanVal($f2[22] ?? ''), 100) ?: null,
                    'domicile_district' => $this->limitStr($this->cleanVal($f2[23] ?? ''), 100) ?: null,
                    'domicile_city' => $this->limitStr($this->cleanVal($f2[24] ?? ''), 100) ?: null,
                    'domicile_postal_code' => $this->limitStr($this->cleanVal($f2[25] ?? ''), 15) ?: null,

                    'phone' => $this->limitStr($phoneRaw, 30) ?: null,
                    'home_phone' => $this->limitStr($this->cleanVal($f3[17] ?? ''), 30) ?: null,
                    'email' => $this->limitStr($this->cleanVal($row[17] ?? ($f3[19] ?? '')), 150) ?: null,
                    'bank_name' => $this->limitStr($bankName, 80) ?: null,
                    'bank_account_holder' => $this->limitStr($this->cleanVal($s4[4] ?? ''), 200) ?: null,
                    'bank_account_no_enc' => $bankAccount ?: null,
                    'work_location' => $this->limitStr($this->cleanVal($s4[1] ?? ''), 150) ?: null,
                    'tax_name' => $this->limitStr($this->cleanVal($f3[21] ?? ''), 200) ?: null,
                    'npwp_enc' => $this->cleanVal($f3[20] ?? '') ?: null,
                    'bpjs_kesehatan_enc' => $this->cleanVal($f3[24] ?? '') ?: null,
                    'bpjs_ketenagakerjaan_enc' => $this->cleanVal($f3[25] ?? '') ?: null,
                    'height_cm' => is_numeric($f3[48] ?? '') ? (int) $f3[48] : null,
                    'weight_kg' => is_numeric($f3[49] ?? '') ? (int) $f3[49] : null,

                    'nip' => $this->limitStr($nipVal, 50) ?: null,
                    'niy_nigk' => $this->limitStr($niyVal, 50) ?: null,
                    'nuptk' => $this->limitStr($nuptkVal, 50) ?: null,
                    'nrg' => $this->limitStr($this->cleanVal($f3[9] ?? ($f4Rows[0][9] ?? '')), 50) ?: null,
                    'rank_grade' => $this->limitStr($this->cleanVal($f3[50] ?? ''), 100) ?: null,
                    'rank_sk_number' => $this->limitStr($this->cleanVal($f3[51] ?? ''), 100) ?: null,
                    'rank_sk_date' => $this->parseDate((string) ($f3[52] ?? '')),
                    'rank_issuer' => $this->limitStr($this->cleanVal($f3[53] ?? ''), 150) ?: null,
                    'rank_signer' => $this->limitStr($this->cleanVal($f3[54] ?? ''), 150) ?: null,
                    'status_dapodik' => $this->limitStr($statusDapodik, 80) ?: null,
                    'status_upt' => $this->limitStr($statusUpt, 50) ?: null,
                    'latest_education' => $this->limitStr($this->cleanVal($row[9] ?? ($f3[10] ?? '')), 50) ?: null,
                    'job_title' => $this->limitStr($jobTitle, 150) ?: null,
                    'tmt_entry' => $tmtEntry,
                    'is_certified' => strtolower($this->cleanVal($row[15] ?? ($f3[26] ?? ''))) === 'sudah' || $f4Rows !== [],
                    'has_principal_license' => strtolower($this->cleanVal($f3[11] ?? '')) === 'ya',
                    'nukks_number' => $this->limitStr($this->cleanVal($f3[12] ?? ''), 100) ?: null,
                    'lab_skill' => $this->limitStr($this->cleanVal($f3[13] ?? ''), 150) ?: null,
                    'abk_skill' => $this->limitStr($this->cleanVal($f3[14] ?? ''), 100) ?: null,
                    'braille_skill' => $this->limitStr($this->cleanVal($f3[15] ?? ''), 50) ?: null,
                    'sign_language_skill' => $this->limitStr($this->cleanVal($f3[16] ?? ''), 50) ?: null,
                    'additional_duties' => $this->buildAdditionalDuties($f3),
                    'document_links' => $this->buildDocumentLinks($f1, $f2, $f3, $f4Rows),
                    'is_active' => $wasActive,
                ];
                $profile->fill(array_filter(
                    $profileData,
                    static fn (mixed $value): bool => $value !== null && $value !== '',
                ));
                if ($nikToStore) {
                    $profile->nik_hash = EmployeeProfile::hashNik($nikToStore);
                }
                $profile->save();

                // Child tables (ganti bersih agar idempoten saat re-impor)
                if ($this->hasAnyValue($f1, [3, 7, 11, 15, 21, 27])) {
                    $this->syncEducations($profile, $f1);
                }
                if ($this->hasAnyValue($f3, range(3, 74))) {
                    $this->syncCareerHistories($profile, $f3, $statusUpt);
                }
                if (array_filter($f4Rows, fn (array $row): bool => $this->hasAnyValue($row, range(3, 12))) !== []) {
                    $this->syncCertifications($profile, $f4Rows);
                }
                if ($this->hasAnyValue($f2, range(3, 80)) || $this->hasAnyValue($s3, range(2, 44))) {
                    $this->syncFamilyMembers($profile, $f2, $s3);
                }
            }
        };

        if ($dryRun) {
            $run();
        } else {
            DB::transaction($run);
        }

        $this->info(($dryRun ? '[DRY-RUN] ' : '')."Selesai memproses {$processed} pegawai. Anomali terdeteksi: ".count($anomalies));
        foreach ($anomalies as $msg) {
            $this->warn(" - {$msg}");
        }

        return self::SUCCESS;
    }

    protected function syncEducations(EmployeeProfile $profile, array $f1): void
    {
        if (empty($f1)) {
            return;
        }
        $levels = [
            ['level' => 'SD / MI', 'name' => 3, 'in' => 4, 'out' => 5, 'doc' => 6, 'order' => 1],
            ['level' => 'SMP / MTs', 'name' => 7, 'in' => 8, 'out' => 9, 'doc' => 10, 'order' => 2],
            ['level' => 'SMA / SMK / MA', 'name' => 11, 'in' => 12, 'out' => 13, 'doc' => 14, 'order' => 3],
            ['level' => 'Sarjana (S1)', 'name' => 15, 'in' => 16, 'out' => 17, 'ft' => 18, 'bt' => 19, 'doc' => 20, 'order' => 4],
            ['level' => 'Magister (S2)', 'name' => 21, 'in' => 22, 'out' => 23, 'ft' => 24, 'bt' => 25, 'doc' => 26, 'order' => 5],
            ['level' => 'PPG', 'name' => 27, 'out' => 28, 'ft' => 29, 'bt' => 30, 'doc' => 31, 'order' => 6],
        ];
        foreach ($levels as $lv) {
            $inst = $this->cleanVal($f1[$lv['name']] ?? '');
            if ($inst === '') {
                continue;
            }
            EmployeeEducation::updateOrCreate([
                'employee_profile_id' => $profile->id,
                'level' => $lv['level'],
            ], [
                'level' => $lv['level'],
                'institution_name' => $this->limitStr($inst, 200),
                'entry_year' => isset($lv['in']) ? ($this->limitStr($this->cleanVal($f1[$lv['in']] ?? ''), 20) ?: null) : null,
                'graduation_year' => $this->limitStr($this->cleanVal($f1[$lv['out']] ?? ''), 20) ?: null,
                'front_title' => isset($lv['ft']) ? ($this->limitStr($this->cleanVal($f1[$lv['ft']] ?? ''), 50) ?: null) : null,
                'back_title' => isset($lv['bt']) ? ($this->limitStr($this->cleanVal($f1[$lv['bt']] ?? ''), 50) ?: null) : null,
                'document_url' => $this->cleanVal($f1[$lv['doc']] ?? '') ?: null,
                'sort_order' => $lv['order'],
            ]);
        }
    }

    protected function syncCareerHistories(EmployeeProfile $profile, array $f3, string $statusUpt): void
    {
        if (empty($f3)) {
            return;
        }
        $tiers = [
            ['order' => 2, 'name' => 'CGTT / CPTT', 'sk' => 28, 'inst' => 29, 'off' => 30, 'date' => 31, 'doc' => 32],
            ['order' => 3, 'name' => 'GTT / PTT', 'sk' => 33, 'inst' => 34, 'off' => 35, 'date' => 36, 'doc' => 37],
            ['order' => 4, 'name' => 'CGT / CPT', 'sk' => 38, 'inst' => 39, 'off' => 40, 'date' => 41, 'doc' => 42],
            ['order' => 5, 'name' => 'GT / PT (Tetap)', 'sk' => 43, 'inst' => 44, 'off' => 45, 'date' => 46, 'doc' => 47],
        ];
        $activeTier = match (true) {
            str_contains(strtoupper($statusUpt), 'CGTT') || str_contains(strtoupper($statusUpt), 'CPTT') => 2,
            str_contains(strtoupper($statusUpt), 'GTT') || str_contains(strtoupper($statusUpt), 'PTT') => 3,
            str_contains(strtoupper($statusUpt), 'CGT') || str_contains(strtoupper($statusUpt), 'CPT') => 4,
            str_contains(strtoupper($statusUpt), 'GT/PT') => 5,
            default => 1,
        };
        foreach ($tiers as $t) {
            $sk = $this->cleanVal($f3[$t['sk']] ?? '');
            $skDate = $this->parseDate((string) ($f3[$t['date']] ?? ''));
            $inst = $this->cleanVal($f3[$t['inst']] ?? '');
            if ($sk === '' && ! $skDate && $inst === '') {
                continue;
            }
            EmployeeCareerHistory::updateOrCreate([
                'employee_profile_id' => $profile->id,
                'tier_order' => $t['order'],
            ], [
                'tier_order' => $t['order'],
                'tier_name' => $t['name'],
                'sk_number' => $this->limitStr($sk, 120) ?: null,
                'sk_date' => $skDate,
                'issuing_institution' => $this->limitStr($inst, 150) ?: null,
                'approving_official' => $this->limitStr($this->cleanVal($f3[$t['off']] ?? ''), 150) ?: null,
                'is_active_tier' => $t['order'] === $activeTier,
                'document_url' => $this->cleanVal($f3[$t['doc']] ?? '') ?: null,
            ]);
        }
    }

    protected function syncCertifications(EmployeeProfile $profile, array $certificationRows): void
    {
        foreach ($certificationRows as $f4) {
            $certNo = $this->cleanVal($f4[8] ?? '');
            $study = $this->cleanVal($f4[4] ?? '');
            if ($certNo === '' && $study === '') {
                continue;
            }
            $identity = $certNo !== ''
                ? ['certificate_number' => $certNo]
                : [
                    'certification_type' => $this->cleanVal($f4[5] ?? '') ?: 'Sertifikasi Pendidik',
                    'study_field' => $study,
                    'issuing_institution' => $this->cleanVal($f4[3] ?? ''),
                ];
            EmployeeCertification::updateOrCreate([
                'employee_profile_id' => $profile->id,
                ...$identity,
            ], [
                'certification_type' => $this->limitStr($this->cleanVal($f4[5] ?? '') ?: 'Sertifikasi Pendidik', 100),
                'study_field' => $this->limitStr($study, 150) ?: null,
                'certificate_number' => $this->limitStr($certNo, 100) ?: null,
                'nrg' => $this->limitStr($this->cleanVal($f4[9] ?? ''), 80) ?: null,
                'participant_number' => $this->limitStr($this->cleanVal($f4[10] ?? ''), 80) ?: null,
                'issuing_institution' => $this->limitStr($this->cleanVal($f4[3] ?? ''), 150) ?: null,
                'valid_from' => $this->parseDate((string) ($f4[6] ?? '')),
                'valid_until' => $this->parseDate((string) ($f4[7] ?? '')),
                'qualification' => $this->limitStr($this->cleanVal($f4[11] ?? ''), 150) ?: null,
                'document_url' => $this->cleanVal($f4[12] ?? '') ?: null,
            ]);
        }
    }

    protected function syncFamilyMembers(EmployeeProfile $profile, array $f2, array $s3): void
    {
        // Anak 1..5 pada Form2 (offset mulai index 31, setiap anak 8 kolom)
        for ($i = 0; $i < 5; $i++) {
            $base = 31 + ($i * 8);
            $fallbackBase = 9 + ($i * 7);
            $name = $this->cleanVal($f2[$base] ?? ($s3[$fallbackBase + 1] ?? ''));
            if ($name === '') {
                continue;
            }
            $nik = preg_replace('/\D/', '', $this->cleanVal($f2[$base + 3] ?? ($s3[$fallbackBase] ?? '')));
            $gRaw = strtoupper($this->cleanVal($f2[$base + 5] ?? ($s3[$fallbackBase + 3] ?? '')));
            $member = $profile->familyMembers()->firstOrNew(['child_order' => $i + 1]);
            $member->fill([
                'child_order' => $i + 1,
                'full_name' => $this->limitStr($name, 200),
                'relationship' => $this->limitStr($this->cleanVal($f2[$base + 1] ?? ($s3[$fallbackBase + 2] ?? '')) ?: 'Anak Kandung', 50),
                'education_level' => $this->limitStr($this->cleanVal($f2[$base + 2] ?? ($s3[$fallbackBase + 5] ?? '')), 80) ?: null,
                'nik_enc' => $nik ?: null,
                'nisn' => $this->limitStr($this->cleanVal($f2[$base + 4] ?? ''), 30) ?: null,
                'gender' => str_starts_with($gRaw, 'P') ? 'P' : ($gRaw !== '' ? 'L' : null),
                'birth_place' => $this->limitStr($this->cleanVal($f2[$base + 6] ?? ''), 100) ?: null,
                'birth_date' => $this->parseDate((string) ($f2[$base + 7] ?? '')),
                'occupation' => $this->limitStr($this->cleanVal($s3[$fallbackBase + 6] ?? ''), 100) ?: null,
                'parent_name' => $profile->spouse_name,
                'document_url' => $this->cleanVal($f2[72 + $i] ?? '') ?: null,
            ]);
            $member->save();
        }
    }

    protected function resolveCategory(string $jobTitle, string $statusDapodik): string
    {
        $jt = strtolower($jobTitle);
        $sd = strtolower($statusDapodik);
        if (str_contains($jt, 'ktu') || str_contains($jt, 'kepala tata usaha')) {
            return 'ktu';
        }
        if (str_contains($jt, 'guru') || str_contains($jt, 'kepala sekolah') || str_contains($jt, 'waka') || str_contains($jt, 'bk') || str_contains($sd, 'guru') || str_contains($sd, 'gty') || str_contains($sd, 'kepala sekolah')) {
            return 'guru_kepsek';
        }

        return 'tendik';
    }

    protected function snapshotSourceRows(string $schoolId, string $sourceTab, array $rows): void
    {
        foreach ($rows as $index => $row) {
            $payload = array_map(static fn (mixed $value): string => (string) $value, $row);
            EmployeeSourceSnapshot::updateOrCreate(
                [
                    'school_id' => $schoolId,
                    'source_tab' => $sourceTab,
                    'source_row_number' => $index + 1,
                ],
                [
                    'source_checksum' => hash('sha256', json_encode($payload, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES)),
                    'payload' => $payload,
                    'captured_at' => now(),
                ],
            );
        }
    }

    protected function buildAdditionalDuties(array $f3): ?array
    {
        $duties = [];
        foreach ([[58, 59, 60, 61, 62, 63, 64], [65, 66, 67, 68, 69, 70, 71]] as $fields) {
            $values = array_map(fn (int $index): string => $this->cleanVal($f3[$index] ?? ''), $fields);
            if (implode('', $values) === '') {
                continue;
            }
            $duties[] = [
                'duty' => $values[0] ?: null,
                'starts_at' => $this->parseDate($values[1]),
                'ends_at' => $this->parseDate($values[2]),
                'sk_number' => $values[3] ?: null,
                'sk_date' => $this->parseDate($values[4]),
                'approver' => $values[5] ?: null,
                'document_url' => $values[6] ?: null,
            ];
        }

        return $duties !== [] ? $duties : null;
    }

    protected function buildDocumentLinks(array $f1, array $f2, array $f3, array $f4Rows): ?array
    {
        $links = [];
        foreach ([6 => 'education_sd', 10 => 'education_smp', 14 => 'education_sma', 20 => 'education_s1', 26 => 'education_s2', 31 => 'education_ppg'] as $index => $key) {
            $value = $this->cleanVal($f1[$index] ?? '');
            if ($value !== '') {
                $links[$key] = $value;
            }
        }
        foreach ([71 => 'kk', 72 => 'child_1_birth_certificate', 73 => 'child_2_birth_certificate', 74 => 'child_3_birth_certificate', 75 => 'child_4_birth_certificate', 76 => 'child_5_birth_certificate', 77 => 'ktp'] as $index => $key) {
            $value = $this->cleanVal($f2[$index] ?? '');
            if ($value !== '') {
                $links[$key] = $value;
            }
        }
        foreach ([32 => 'career_2', 37 => 'career_3', 42 => 'career_4', 47 => 'career_5', 55 => 'rank', 64 => 'additional_duty_1', 71 => 'additional_duty_2', 72 => 'photo', 73 => 'npwp'] as $index => $key) {
            $value = $this->cleanVal($f3[$index] ?? '');
            if ($value !== '') {
                $links[$key] = $value;
            }
        }
        foreach ($f4Rows as $index => $row) {
            $value = $this->cleanVal($row[12] ?? '');
            if ($value !== '') {
                $links['certification_'.($index + 1)] = $value;
            }
        }

        return $links !== [] ? $links : null;
    }

    protected function findProfileByIdentity(
        string $schoolId,
        string $nik,
        string $niy,
        string $nip,
        string $nuptk
    ): ?EmployeeProfile {
        $identities = array_filter([
            'niy_nigk' => $niy,
            'nip' => $nip,
            'nuptk' => $nuptk,
        ], static fn (string $value): bool => $value !== '');
        $hasValidNik = preg_match('/^[0-9]{16}$/', $nik) === 1;
        if (! $hasValidNik && $identities === []) {
            return null;
        }

        return EmployeeProfile::query()
            ->where('school_id', $schoolId)
            ->where(function ($query) use ($nik, $identities, $hasValidNik): void {
                if ($hasValidNik) {
                    $query->where('nik_hash', EmployeeProfile::hashNik($nik));
                }
                foreach ($identities as $column => $value) {
                    $query->orWhere($column, $value);
                }
            })
            ->first();
    }

    protected function findMatchingTeacher($teachers, string $fullName): ?Teacher
    {
        $normTarget = $this->normalizePersonName($fullName);
        foreach ($teachers as $t) {
            $normT = $this->normalizePersonName((string) $t->full_name);
            if ($normT === $normTarget) {
                return $t;
            }
            // Cocokkan prefix nama tanpa gelar bila ada variasi singkat seperti "Ridhawati Endah S" vs "Ridhawati Endah Sulistyaningrum"
            $baseTarget = $this->stripTitles($normTarget);
            $baseT = $this->stripTitles($normT);
            if ($baseTarget !== '' && $baseT !== '' && ($baseTarget === $baseT || str_starts_with($baseTarget, $baseT) || str_starts_with($baseT, $baseTarget))) {
                return $t;
            }
        }

        return null;
    }

    protected function lookupByName(array $indexed, string $normKey): array
    {
        if (isset($indexed[$normKey])) {
            return $indexed[$normKey];
        }
        $base = $this->stripTitles($normKey);
        foreach ($indexed as $k => $row) {
            if ($base !== '' && $this->stripTitles($k) === $base) {
                return $row;
            }
        }

        return [];
    }

    protected function lookupRowsMany(array $indexed, string $normKey): array
    {
        if (isset($indexed[$normKey])) {
            return $indexed[$normKey];
        }
        $base = $this->stripTitles($normKey);
        foreach ($indexed as $key => $rows) {
            if ($base !== '' && $this->stripTitles($key) === $base) {
                return $rows;
            }
        }

        return [];
    }

    protected function indexByName(array $rows, int $nameCol, int $startRow): array
    {
        $map = [];
        foreach (array_slice($rows, $startRow) as $r) {
            $name = $this->cleanVal($r[$nameCol] ?? '');
            if ($name !== '') {
                $map[$this->normalizePersonName($name)] = $r;
            }
        }

        return $map;
    }

    protected function indexByNameMany(array $rows, int $nameCol, int $startRow): array
    {
        $map = [];
        foreach (array_slice($rows, $startRow) as $row) {
            $name = $this->cleanVal($row[$nameCol] ?? '');
            if ($name === '') {
                continue;
            }
            $map[$this->normalizePersonName($name)][] = $row;
        }

        return $map;
    }

    protected function normalizePersonName(string $name): string
    {
        $s = str_replace(['’', '‘', '`'], "'", strtolower(trim($name)));

        return trim(preg_replace('/\s+/', ' ', $s));
    }

    protected function stripTitles(string $norm): string
    {
        $beforeComma = explode(',', $norm)[0];
        $cleaned = preg_replace('/^(dra\.|dr\.|drs\.|ir\.|h\.|hj\.)\s*/i', '', trim($beforeComma));

        return trim((string) $cleaned);
    }

    protected function readCsv(string $path): array
    {
        if (! is_file($path)) {
            return [];
        }
        $h = fopen($path, 'r');
        if (! $h) {
            return [];
        }
        $rows = [];
        while (($r = fgetcsv($h)) !== false) {
            $rows[] = $r;
        }
        fclose($h);

        return $rows;
    }

    protected function cleanVal(mixed $val): string
    {
        $s = trim((string) $val);
        if ($s === '-' || $s === '#REF!' || $s === '#N/A' || $s === '#ERROR!' || $s === '#VALUE!') {
            return '';
        }

        return $s;
    }

    protected function hasAnyValue(array $row, array $indices): bool
    {
        foreach ($indices as $index) {
            if ($this->cleanVal($row[$index] ?? '') !== '') {
                return true;
            }
        }

        return false;
    }

    protected function limitStr(string $val, int $max): string
    {
        return mb_substr(trim(preg_replace('/\s+/', ' ', $val)), 0, $max);
    }

    protected function combineRtRw(mixed $rt, mixed $rw): ?string
    {
        $a = $this->cleanVal($rt);
        $b = $this->cleanVal($rw);
        if ($a === '' && $b === '') {
            return null;
        }

        return $this->limitStr(trim("{$a}/{$b}", '/'), 20);
    }

    protected function parseDate(string $val): ?string
    {
        $v = $this->cleanVal($val);
        if ($v === '') {
            return null;
        }
        if (preg_match('/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/', $v, $m)) {
            return sprintf('%04d-%02d-%02d', (int) $m[3], (int) $m[2], (int) $m[1]);
        }
        try {
            return Carbon::parse($v)->format('Y-m-d');
        } catch (\Throwable) {
            return null;
        }
    }
}
