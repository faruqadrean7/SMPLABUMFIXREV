<?php

namespace Tests\Feature\Master;

use App\Models\School;
use App\Models\Student;
use App\Models\StudentSourceSnapshot;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Artisan;
use Tests\TestCase;

class MasterSiswaSheetCommandTest extends TestCase
{
    use RefreshDatabase;

    public function test_be_mst_02_imports_all_source_positions_without_inventing_entry_date(): void
    {
        $school = School::create(['name' => 'Sekolah Uji Import', 'npsn' => '90000999']);
        $filePath = tempnam(sys_get_temp_dir(), 'master-siswa-');
        self::assertNotFalse($filePath);

        $headers = array_fill(0, 198, '');
        $values = array_fill(0, 198, '');
        $headers[0] = '1';
        $headers[1] = 'KLS';
        $headers[4] = 'JK';
        $headers[5] = 'NIPD/NIS';
        $headers[6] = 'Keaktifan Siswa';
        $headers[10] = 'Program';
        $headers[11] = '1a. Nama Lengkap';
        $headers[14] = '2. Jenis Kelamin';
        $headers[15] = '3.a NISN';
        $headers[17] = '4. Tempat Lahir';
        $headers[18] = '4.a Tanggal Lahir';
        $headers[19] = '4.b Bulan Lahir';
        $headers[20] = '4c. Tahun Lahir';
        $headers[21] = '5. NIK (Nomor Induk Kependudukan)';
        $headers[26] = '8. Agama';
        $headers[162] = 'Column 1';
        $headers[164] = 'Tgl Masuk';
        $headers[165] = 'Bulan Masuk';
        $headers[166] = 'Tahun Masuk';
        $values[1] = '7A';
        $values[4] = 'L';
        $values[5] = '9001';
        $values[6] = 'Aktif';
        $values[10] = 'Reguler';
        $values[11] = 'Siswa Uji Import';
        $values[14] = 'L';
        $values[15] = '0000000001';
        $values[17] = 'Kota Uji';
        $values[18] = '10';
        $values[19] = '7';
        $values[20] = '2013';
        $values[21] = '1111222233334444';
        $values[26] = 'Kristiani';
        $values[164] = '-';
        $values[165] = '-';
        $values[166] = '-';

        $columnNumbers = array_map(static fn (int $index): string => (string) ($index + 1), array_keys($headers));
        file_put_contents($filePath, implode(',', array_map([$this, 'csvEscape'], $columnNumbers))."\n");
        file_put_contents($filePath, implode(',', array_map([$this, 'csvEscape'], $headers))."\n", FILE_APPEND);
        file_put_contents($filePath, implode(',', array_map([$this, 'csvEscape'], $values))."\n", FILE_APPEND);

        try {
            $exitCode = Artisan::call('sistlabum:import-master-gsheet', [
                'file' => $filePath,
                '--school-id' => $school->id,
                '--academic-year' => '2026/2027',
            ]);

            self::assertSame(0, $exitCode, Artisan::output());
            $student = Student::where('nis', '9001')->firstOrFail();
            self::assertSame('2013-07-10', $student->birth_date?->format('Y-m-d'));
            self::assertNull($student->entry_date);

            $snapshot = StudentSourceSnapshot::where('source_type', 'master_siswa')
                ->where('source_row_number', 3)
                ->firstOrFail();
            self::assertSame(198, $snapshot->column_count);
            self::assertCount(198, $snapshot->payload_enc['columns']);
            self::assertSame('Siswa Uji Import', $snapshot->payload_enc['values'][11]);
            self::assertSame('mapped', $snapshot->mapping_status);
        } finally {
            unlink($filePath);
        }
    }

    private function csvEscape(string $value): string
    {
        return '"'.str_replace('"', '""', $value).'"';
    }
}
