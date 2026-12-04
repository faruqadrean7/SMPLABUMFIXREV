<?php

namespace App\Console\Commands;

use App\Services\Master\DapodikReconciliationService;
use Illuminate\Console\Command;
use Illuminate\Http\Request;
use Illuminate\Http\UploadedFile;

class ImportDapodikSheetCommand extends Command
{
    protected $signature = 'sistlabum:import-dapodik
        {file : Path ke berkas CSV/XLSX ekspor Dapodik}
        {--academic-year-id= : UUID tahun ajaran (opsional)}';

    protected $description = 'Impor & rekonsiliasi berkas ekspor Dapodik terhadap Master Siswa melalui CLI';

    public function handle(DapodikReconciliationService $service): int
    {
        $path = (string) $this->argument('file');
        if (! is_file($path)) {
            $this->error("Berkas tidak ditemukan: {$path}");

            return self::FAILURE;
        }

        $uploaded = new UploadedFile(
            $path,
            basename($path),
            str_ends_with(strtolower($path), '.xlsx')
                ? 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
                : 'text/csv',
            null,
            true
        );

        $request = Request::create('/cli/dapodik/import', 'POST', [
            'academic_year_id' => $this->option('academic-year-id'),
        ]);

        $batch = $service->importDapodik($uploaded, $request);

        $this->info("Impor Dapodik selesai (Batch {$batch->id})");
        $this->line("Total baris    : {$batch->total_rows}");
        $this->line("Cocok (Sesuai) : {$batch->matched_rows}");
        $this->line("Ada selisih    : {$batch->discrepancy_rows}");
        $this->line("Tidak ditemukan: {$batch->unmatched_rows}");

        return self::SUCCESS;
    }
}
