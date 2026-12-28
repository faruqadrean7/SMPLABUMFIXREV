<?php

namespace Tests\Feature\Master;

use App\Console\Commands\ImportEmployeesSheetCommand;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\Artisan;
use Tests\TestCase;

class ImportEmployeesSheetCommandTest extends TestCase
{
    public function test_b_e_ms_t_03_requires_an_explicit_school_id(): void
    {
        $dir = $this->makeDirectory();
        file_put_contents($dir.'/master_pegawai.csv', "header\n");

        try {
            $exitCode = Artisan::call('sistlabum:import-employees-gsheet', [
                'dir' => $dir,
                '--dry-run' => true,
            ]);

            $this->assertSame(Command::FAILURE, $exitCode);
            $this->assertStringContainsString('school-id wajib', Artisan::output());
        } finally {
            $this->removeDirectory($dir);
        }
    }

    public function test_b_e_ms_t_03_requires_all_source_tabs_before_import(): void
    {
        $dir = $this->makeDirectory();
        file_put_contents($dir.'/master_pegawai.csv', "header\n");

        try {
            $exitCode = Artisan::call('sistlabum:import-employees-gsheet', [
                'dir' => $dir,
                '--school-id' => '00000000-0000-0000-0000-000000000001',
                '--dry-run' => true,
            ]);

            $this->assertSame(Command::FAILURE, $exitCode);
            $this->assertStringContainsString('form1_pendidikan.csv', Artisan::output());
        } finally {
            $this->removeDirectory($dir);
        }
    }

    public function test_b_e_ms_t_03_keeps_multiple_certification_rows_for_one_employee(): void
    {
        $command = app(ImportEmployeesSheetCommand::class);
        $indexer = new \ReflectionMethod($command, 'indexByNameMany');
        $indexer->setAccessible(true);
        $lookup = new \ReflectionMethod($command, 'lookupRowsMany');
        $lookup->setAccessible(true);

        $rows = [
            ['Timestamp', 'Column', 'Nama', 'Lembaga', 'Bidang'],
            ['2026-01-01', '', 'Pegawai Uji', 'Lembaga A', 'Matematika'],
            ['2026-02-01', '', 'Pegawai Uji', 'Lembaga B', 'Informatika'],
        ];
        $indexed = $indexer->invoke($command, $rows, 2, 1);
        $matched = $lookup->invoke($command, $indexed, 'pegawai uji');

        $this->assertCount(2, $matched);
        $this->assertSame('Lembaga A', $matched[0][3]);
        $this->assertSame('Lembaga B', $matched[1][3]);
    }

    private function makeDirectory(): string
    {
        $directory = sys_get_temp_dir().'/employee-import-'.bin2hex(random_bytes(6));
        mkdir($directory, 0700, true);

        return $directory;
    }

    private function removeDirectory(string $directory): void
    {
        foreach (glob($directory.'/*') ?: [] as $file) {
            unlink($file);
        }
        rmdir($directory);
    }
}
