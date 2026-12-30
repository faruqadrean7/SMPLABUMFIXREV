<?php

namespace Tests\Feature\Console;

use Illuminate\Console\Command;
use Illuminate\Support\Facades\Artisan;
use Tests\TestCase;

class ImportWordPressCmsTest extends TestCase
{
    /**
     * MIG-WP-02: Dry-run discovers all CMS target collections without database writes.
     */
    public function test_mig_wp_02_dry_run_reports_downloads_events_and_review_albums(): void
    {
        $source = dirname(base_path(), 2).'/migration-analysis/cms-import';

        $exitCode = Artisan::call('cms:import-wordpress', [
            '--source' => $source,
            '--school-id' => '11111111-1111-1111-1111-111111111111',
            '--with-media' => true,
            '--dry-run' => true,
        ]);

        $this->assertSame(Command::SUCCESS, $exitCode);
        $output = Artisan::output();
        $this->assertStringContainsString('Dokumen unduhan', $output);
        $this->assertStringContainsString('Agenda', $output);
        $this->assertStringContainsString('Album review', $output);
    }
}
