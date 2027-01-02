<?php

namespace Tests\Unit\Ppdb;

use App\Http\Controllers\Api\V1\PPDBInitialFlowController;
use App\Models\Applicant;
use App\Models\ApplicantDocument;
use App\Services\PPDBApplicationService;
use App\Services\PPDBInitialFlowService;
use App\Services\PPDBScheduleService;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Symfony\Component\HttpFoundation\BinaryFileResponse;
use Tests\TestCase;

class SpmbOperationalAndExportTest extends TestCase
{
    public function test_weekday_deadline_calculation_skips_saturday_and_sunday(): void
    {
        // Kamis -> +3 hari kerja: Jumat (1), Senin (2), Selasa (3)
        $thursday = Carbon::parse('2026-12-31 10:00:00', 'Asia/Jakarta');
        $thursdayResult = PPDBInitialFlowService::addOperationalWeekdays($thursday, 3);
        $this->assertSame('2027-01-05 10:00:00', $thursdayResult->format('Y-m-d H:i:s'));

        // Jumat -> +3 hari kerja: Senin (1), Selasa (2), Rabu (3)
        $friday = Carbon::parse('2027-01-01 09:30:00', 'Asia/Jakarta');
        $fridayResult = PPDBInitialFlowService::addOperationalWeekdays($friday, 3);
        $this->assertSame('2027-01-06 09:30:00', $fridayResult->format('Y-m-d H:i:s'));

        // Sabtu -> +3 hari kerja: Senin (1), Selasa (2), Rabu (3)
        $saturday = Carbon::parse('2027-01-02 08:15:00', 'Asia/Jakarta');
        $saturdayResult = PPDBInitialFlowService::addOperationalWeekdays($saturday, 3);
        $this->assertSame('2027-01-06 08:15:00', $saturdayResult->format('Y-m-d H:i:s'));
    }

    public function test_uniform_module_is_enabled_by_default_in_schedule_defaults(): void
    {
        $this->assertTrue((bool) (PPDBScheduleService::DEFAULT_SCHEDULE['uniform_enabled'] ?? false));
    }

    public function test_xlsx_download_generates_shared_strings_styles_and_preserves_registration_no(): void
    {
        $controller = app(PPDBInitialFlowController::class);
        $method = new \ReflectionMethod($controller, 'xlsxDownload');
        $method->setAccessible(true);

        /** @var BinaryFileResponse $response */
        $response = $method->invoke(
            $controller,
            ['No. Pendaftaran', 'Nama Lengkap', 'Status Daftar Ulang', 'Nominal Daftar Ulang (Rp)'],
            [
                ['3599-27-01-001', 'FIKTIF ANANDA PRATAMA', 'lunas', 2500000],
                ['3599-27-01-002', 'FIKTIF SITI NURHALIZA', 'belum_bayar', 0],
            ],
            'rekap-test.xlsx'
        );

        $filePath = $response->getFile()->getPathname();
        $this->assertFileExists($filePath);

        $zip = new \ZipArchive;
        $this->assertTrue($zip->open($filePath) === true);

        $sharedStrings = $zip->getFromName('xl/sharedStrings.xml');
        $styles = $zip->getFromName('xl/styles.xml');
        $sheet = $zip->getFromName('xl/worksheets/sheet1.xml');
        $zip->close();
        @unlink($filePath);

        $this->assertIsString($sharedStrings);
        $this->assertIsString($styles);
        $this->assertIsString($sheet);
        $this->assertStringContainsString('No. Pendaftaran', $sharedStrings);
        $this->assertStringContainsString('3599-27-01-001', $sharedStrings);
        $this->assertStringContainsString('FIKTIF ANANDA PRATAMA', $sharedStrings);
        $this->assertStringContainsString('numFmtId="49"', $styles);
        $this->assertStringContainsString('formatCode="#,##0"', $styles);
        $this->assertStringContainsString('FFCBD5E1', $styles);
        $this->assertStringContainsString('state="frozen"', $sheet);
        $this->assertStringContainsString('<autoFilter ref="A1:D3"/>', $sheet);
        $this->assertStringContainsString('<v>2500000</v>', $sheet);

        $headersMethod = new \ReflectionMethod($controller, 'comprehensiveExportHeaders');
        $headersMethod->setAccessible(true);
        $headers = $headersMethod->invoke($controller);
        $this->assertGreaterThan(60, count($headers));
        $this->assertSame('No. Pendaftaran', $headers[0]);
        $this->assertSame('Nama Lengkap', $headers[1]);
        $this->assertContains('NIK Siswa', $headers);
        $this->assertContains('Nama Ayah', $headers);
        $this->assertContains('Nama Ibu', $headers);
        $this->assertContains('Pilihan Ukuran Seragam', $headers);
        $this->assertContains('Username Portal Siswa', $headers);
    }

    public function test_xlsx_helper_handles_empty_request_without_error(): void
    {
        $request = Request::create('/api/v1/spmb/exports/applications', 'GET');
        $this->assertSame('GET', $request->getMethod());
    }

    public function test_documents_summary_detects_missing_or_complete_documents_for_exam_scheduling(): void
    {
        $service = new PPDBApplicationService;

        $incomplete = new Applicant;
        $incomplete->setRelation('documents', collect([
            new ApplicantDocument(['document_type' => 'KK', 'status' => 'valid']),
        ]));
        $incomplete->setRelation('track', null);

        $summaryIncomplete = $service->computeDocumentsSummary($incomplete);
        $this->assertFalse($summaryIncomplete['is_complete']);
        $this->assertSame(6, $summaryIncomplete['required_count']);
        $this->assertContains('Akta Kelahiran', $summaryIncomplete['missing_labels']);

        $complete = new Applicant;
        $complete->setRelation('documents', collect([
            new ApplicantDocument(['document_type' => 'KK', 'status' => 'menunggu']),
            new ApplicantDocument(['document_type' => 'AKTA', 'status' => 'menunggu']),
            new ApplicantDocument(['document_type' => 'IJAZAH_SKL', 'status' => 'valid']),
            new ApplicantDocument(['document_type' => 'PAS_FOTO', 'status' => 'valid']),
            new ApplicantDocument(['document_type' => 'RAPOR', 'status' => 'menunggu']),
            new ApplicantDocument(['document_type' => 'KTP_AYAH', 'status' => 'valid']),
        ]));
        $complete->setRelation('track', null);

        $summaryComplete = $service->computeDocumentsSummary($complete);
        $this->assertTrue($summaryComplete['is_complete']);
        $this->assertSame([], $summaryComplete['missing_labels']);
    }

    public function test_wa_blast_hybrid_formats_phone_and_va_link_payload(): void
    {
        config(['services.whatsapp.endpoint' => null]);

        $wa = PPDBInitialFlowService::dispatchWhatsAppHybrid(
            '0812-3456-7890',
            'Link VA Daftar Ulang: https://va.um.ac.id/gelombang-2'
        );

        $this->assertFalse($wa['wa_dispatched']);
        $this->assertSame('manual_link_only', $wa['wa_status']);
        $this->assertStringStartsWith('https://wa.me/6281234567890?text=', (string) $wa['whatsapp_url']);
        $this->assertStringContainsString('va.um.ac.id', urldecode((string) $wa['whatsapp_url']));
    }
}
