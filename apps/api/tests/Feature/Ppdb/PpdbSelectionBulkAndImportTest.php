<?php

namespace Tests\Feature\Ppdb;

use App\Models\Applicant;
use App\Models\Permission;
use App\Models\PPDBTrack;
use App\Models\PPDBWave;
use App\Models\Role;
use App\Models\School;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Http;
use Tests\TestCase;
use ZipArchive;

class PpdbSelectionBulkAndImportTest extends TestCase
{
    use RefreshDatabase;

    private School $schoolA;

    private School $schoolB;

    private User $adminA;

    private User $studentUser;

    private PPDBWave $waveA;

    private PPDBTrack $trackA;

    private Applicant $app1;

    private Applicant $app2;

    private Applicant $appLocked;

    private Applicant $appOtherSchool;

    protected function setUp(): void
    {
        parent::setUp();

        $this->schoolA = School::create(['name' => 'SMP Lab Uji A', 'is_active' => true]);
        $this->schoolB = School::create(['name' => 'SMP Lab Uji B', 'is_active' => true]);

        $roleAdmin = Role::ensureSystemRole('ppdb_committee', 'Panitia SPMB');
        foreach (['ppdb.applicant.verify', 'ppdb.selection.run', 'ppdb.applicant.read'] as $code) {
            $perm = Permission::firstOrCreate(['code' => $code], ['description' => $code]);
            $roleAdmin->permissions()->syncWithoutDetaching([$perm->id]);
        }

        $this->adminA = User::create([
            'school_id' => $this->schoolA->id,
            'username' => 'panitia_spmb_a',
            'email' => 'panitia.a@test.local',
            'password_hash' => Hash::make('Secret123!'),
            'status' => 'active',
        ]);
        $this->adminA->roles()->attach($roleAdmin->id);

        $roleApplicant = Role::ensureSystemRole('applicant', 'Calon Murid SPMB');
        $this->studentUser = User::create([
            'school_id' => $this->schoolA->id,
            'username' => 'calon_a_1',
            'email' => 'calon1@ppdb.smplab.sch.id',
            'password_hash' => Hash::make('Secret123!'),
            'status' => 'active',
        ]);
        $this->studentUser->roles()->attach($roleApplicant->id);

        $this->waveA = PPDBWave::create([
            'school_id' => $this->schoolA->id,
            'name' => 'Gelombang 1 Uji A',
            'open_at' => now()->subDays(5),
            'close_at' => now()->addDays(20),
            'result_publish_at' => now()->addDays(25),
            'status' => 'aktif',
        ]);

        $waveB = PPDBWave::create([
            'school_id' => $this->schoolB->id,
            'name' => 'Gelombang 1 Uji B',
            'open_at' => now()->subDays(5),
            'close_at' => now()->addDays(20),
            'result_publish_at' => now()->addDays(25),
            'status' => 'aktif',
        ]);

        $this->trackA = PPDBTrack::create([
            'wave_id' => $this->waveA->id,
            'code' => 'reguler',
            'name' => 'Jalur Reguler',
            'quota' => 100,
        ]);

        $trackB = PPDBTrack::create([
            'wave_id' => $waveB->id,
            'code' => 'reguler',
            'name' => 'Jalur Reguler',
            'quota' => 100,
        ]);

        $this->app1 = Applicant::create([
            'wave_id' => $this->waveA->id,
            'track_id' => $this->trackA->id,
            'user_id' => $this->studentUser->id,
            'registration_no' => '3599-27-01-001',
            'nik_enc' => '3573010101140001',
            'full_name' => 'Fiktif Rania Putri',
            'program_choice' => 'tahfidz',
            'whatsapp_number' => '081234560001',
            'status' => 'verified',
            'payment_status' => 'verified',
            'selection_status' => 'scheduled',
        ]);

        $this->app2 = Applicant::create([
            'wave_id' => $this->waveA->id,
            'track_id' => $this->trackA->id,
            'registration_no' => '3599-27-01-002',
            'nik_enc' => '3573010101140002',
            'full_name' => 'Fiktif Bagas Pratama',
            'program_choice' => 'reguler',
            'whatsapp_number' => '081234560002',
            'status' => 'verified',
            'payment_status' => 'verified',
            'selection_status' => 'scheduled',
        ]);

        $this->appLocked = Applicant::create([
            'wave_id' => $this->waveA->id,
            'track_id' => $this->trackA->id,
            'registration_no' => '3599-27-01-003',
            'nik_enc' => '3573010101140003',
            'full_name' => 'Fiktif Terkunci',
            'program_choice' => 'icp',
            'status' => 'enrolled',
            'payment_status' => 'verified',
            'selection_status' => 'passed',
        ]);

        $this->appOtherSchool = Applicant::create([
            'wave_id' => $waveB->id,
            'track_id' => $trackB->id,
            'registration_no' => '3599-27-01-999',
            'nik_enc' => '3573010101140999',
            'full_name' => 'Fiktif Sekolah B',
            'program_choice' => 'reguler',
            'status' => 'verified',
            'payment_status' => 'verified',
            'selection_status' => 'scheduled',
        ]);
    }

    public function test_unauthenticated_and_unauthorized_requests_are_rejected(): void
    {
        $this->getJson('/api/v1/ppdb/selection-stage/template')->assertStatus(401);
        $this->postJson('/api/v1/ppdb/selection-stage/bulk', ['items' => []])->assertStatus(401);

        $this->actingAs($this->studentUser, 'sanctum')
            ->postJson('/api/v1/ppdb/selection-stage/bulk', [
                'items' => [
                    ['applicant_id' => $this->app1->id, 'selection_status' => 'passed'],
                ],
            ])
            ->assertStatus(403);
    }

    public function test_admin_can_export_selection_template_and_preview_csv_import(): void
    {
        $exportRes = $this->actingAs($this->adminA, 'sanctum')
            ->get('/api/v1/ppdb/selection-stage/template');

        $exportRes->assertOk();
        $csvText = $exportRes->getContent();
        $this->assertStringContainsString('3599-27-01-001', $csvText);
        $this->assertStringContainsString('3599-27-01-002', $csvText);
        $this->assertStringNotContainsString('3599-27-01-003', $csvText);
        $this->assertStringNotContainsString('3599-27-01-999', $csvText);

        $csvImport = implode("\n", [
            'No. Pendaftaran,Nama Lengkap,Keputusan (LULUS / TIDAK DITERIMA),Program Diterima,Catatan',
            '3599-27-01-001,Fiktif Rania Putri,LULUS,ICP,Lulus wawancara ICP',
            '3599-27-01-002,Fiktif Bagas Pratama,TIDAK DITERIMA,Reguler,Belum memenuhi kuota',
            '3599-27-01-003,Fiktif Terkunci,LULUS,ICP,',
            '3599-27-01-777,Tidak Terdaftar,LULUS,Reguler,',
        ]);

        $file = UploadedFile::fake()->createWithContent('rekap-kelulusan.csv', $csvImport);

        $previewRes = $this->actingAs($this->adminA, 'sanctum')
            ->postJson('/api/v1/ppdb/selection-stage/import-preview', ['file' => $file]);

        $previewRes->assertOk()
            ->assertJsonPath('data.total_rows', 4)
            ->assertJsonPath('data.ready_count', 2)
            ->assertJsonPath('data.locked_count', 1)
            ->assertJsonPath('data.error_count', 1)
            ->assertJsonPath('data.rows.0.new_selection_status', 'passed')
            ->assertJsonPath('data.rows.0.new_program_choice', 'icp')
            ->assertJsonPath('data.rows.1.new_selection_status', 'failed')
            ->assertJsonPath('data.rows.2.match_status', 'locked')
            ->assertJsonPath('data.rows.3.match_status', 'not_found');
    }

    public function test_admin_can_preview_xlsx_and_word_docx_tables(): void
    {
        // 1. Buat berkas XLSX valid minimal
        $xlsxPath = sys_get_temp_dir().'/spmb_test_'.uniqid().'.xlsx';
        $zip = new ZipArchive;
        $zip->open($xlsxPath, ZipArchive::CREATE | ZipArchive::OVERWRITE);
        $zip->addFromString('[Content_Types].xml', '<?xml version="1.0" encoding="UTF-8"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="xml" ContentType="application/xml"/></Types>');
        $zip->addFromString('xl/worksheets/sheet1.xml', '<?xml version="1.0" encoding="UTF-8"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData>'
            .'<row r="1"><c r="A1" t="inlineStr"><is><t>No. Pendaftaran</t></is></c><c r="B1" t="inlineStr"><is><t>Nama Siswa</t></is></c><c r="C1" t="inlineStr"><is><t>Keputusan</t></is></c><c r="D1" t="inlineStr"><is><t>Program Diterima</t></is></c></row>'
            .'<row r="2"><c r="A2" t="inlineStr"><is><t>3599-27-01-001</t></is></c><c r="B2" t="inlineStr"><is><t>Fiktif Rania Putri</t></is></c><c r="C2" t="inlineStr"><is><t>Diterima</t></is></c><c r="D2" t="inlineStr"><is><t>Tahfiz</t></is></c></row>'
            .'</sheetData></worksheet>');
        $zip->close();

        $xlsxFile = new UploadedFile($xlsxPath, 'rekap.xlsx', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', null, true);

        $this->actingAs($this->adminA, 'sanctum')
            ->postJson('/api/v1/ppdb/selection-stage/import-preview', ['file' => $xlsxFile])
            ->assertOk()
            ->assertJsonPath('data.source_type', 'xlsx')
            ->assertJsonPath('data.ready_count', 1)
            ->assertJsonPath('data.rows.0.new_selection_status', 'passed')
            ->assertJsonPath('data.rows.0.new_program_choice', 'tahfidz');
        @unlink($xlsxPath);

        // 2. Buat berkas Word (.docx) berisi tabel kelulusan
        $docxPath = sys_get_temp_dir().'/spmb_test_'.uniqid().'.docx';
        $docZip = new ZipArchive;
        $docZip->open($docxPath, ZipArchive::CREATE | ZipArchive::OVERWRITE);
        $docZip->addFromString('[Content_Types].xml', '<?xml version="1.0" encoding="UTF-8"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="xml" ContentType="application/xml"/></Types>');
        $docZip->addFromString('word/document.xml', '<?xml version="1.0" encoding="UTF-8"?>'
            .'<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body><w:tbl>'
            .'<w:tr><w:tc><w:p><w:r><w:t>No. Pendaftaran</w:t></w:r></w:p></w:tc><w:tc><w:p><w:r><w:t>Hasil Seleksi</w:t></w:r></w:p></w:tc><w:tc><w:p><w:r><w:t>Program</w:t></w:r></w:p></w:tc></w:tr>'
            .'<w:tr><w:tc><w:p><w:r><w:t>3599-27-01-002</w:t></w:r></w:p></w:tc><w:tc><w:p><w:r><w:t>LULUS</w:t></w:r></w:p></w:tc><w:tc><w:p><w:r><w:t>Inklusi</w:t></w:r></w:p></w:tc></w:tr>'
            .'</w:tbl></w:body></w:document>');
        $docZip->close();

        $docxFile = new UploadedFile($docxPath, 'rekap.docx', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', null, true);

        $docRes = $this->actingAs($this->adminA, 'sanctum')
            ->postJson('/api/v1/ppdb/selection-stage/import-preview', ['file' => $docxFile]);
        $this->assertSame(200, $docRes->status(), $docRes->getContent());
        $docRes->assertJsonPath('data.source_type', 'docx')
            ->assertJsonPath('data.ready_count', 1)
            ->assertJsonPath('data.rows.0.new_selection_status', 'passed')
            ->assertJsonPath('data.rows.0.new_program_choice', 'inklusi');
        @unlink($docxPath);
    }

    public function test_google_sheet_import_blocks_ssrf_and_supports_valid_sheet_url(): void
    {
        // Blokir host non-Google (SSRF defense)
        $this->actingAs($this->adminA, 'sanctum')
            ->postJson('/api/v1/ppdb/selection-stage/import-preview', [
                'sheet_url' => 'https://169.254.169.254/latest/meta-data/',
            ])
            ->assertStatus(422);

        Http::fake([
            'https://docs.google.com/spreadsheets/*' => Http::response(
                "No. Pendaftaran,Nama,Keputusan,Program\n3599-27-01-001,Fiktif Rania Putri,LULUS,Reguler\n",
                200,
                ['Content-Type' => 'text/csv']
            ),
        ]);

        $this->actingAs($this->adminA, 'sanctum')
            ->postJson('/api/v1/ppdb/selection-stage/import-preview', [
                'sheet_url' => 'https://docs.google.com/spreadsheets/d/1AbCdEfGhIjKlMnOpQrStUvWxYz/edit#gid=0',
            ])
            ->assertOk()
            ->assertJsonPath('data.source_type', 'google_sheet')
            ->assertJsonPath('data.ready_count', 1)
            ->assertJsonPath('data.rows.0.new_program_choice', 'reguler');
    }

    public function test_bulk_update_updates_program_decision_enforces_school_scope_and_hides_scores_from_student(): void
    {
        // Tolak lintas sekolah
        $this->actingAs($this->adminA, 'sanctum')
            ->postJson('/api/v1/ppdb/selection-stage/bulk', [
                'items' => [
                    ['applicant_id' => $this->appOtherSchool->id, 'selection_status' => 'passed'],
                ],
            ])
            ->assertStatus(403);

        // Bulk update sah untuk 2 siswa sekolah A
        $res = $this->actingAs($this->adminA, 'sanctum')
            ->postJson('/api/v1/ppdb/selection-stage/bulk', [
                'items' => [
                    [
                        'applicant_id' => $this->app1->id,
                        'selection_status' => 'passed',
                        'program_choice' => 'icp',
                        'selection_notes' => 'Diterima di Program ICP.',
                    ],
                    [
                        'applicant_id' => $this->app2->id,
                        'selection_status' => 'failed',
                        'program_choice' => 'reguler',
                    ],
                ],
            ]);

        $res->assertOk()
            ->assertJsonPath('data.updated_count', 2)
            ->assertJsonPath('data.updated.0.program_choice', 'icp');

        $waPassed = urldecode((string) $res->json('data.updated.0.whatsapp_url'));
        $this->assertStringContainsString('LULUS dan DITERIMA pada Program ICP (International Class Program)', $waPassed);

        $this->app1->refresh();
        $this->app2->refresh();
        $this->assertSame('selected', $this->app1->status);
        $this->assertSame('icp', $this->app1->program_choice);
        $this->assertNotNull($this->app1->reRegistration);
        $this->assertSame('rejected', $this->app2->status);

        // Meskipun ada nilai arsip di DB, endpoint siswa TIDAK pernah mengembalikan angka nilai
        $this->app1->update(['exam_score' => 91.5, 'interview_score' => 88, 'final_selection_score' => 89.75]);

        $studentDash = $this->actingAs($this->studentUser, 'sanctum')
            ->getJson('/api/v1/ppdb/student/selection-dashboard')
            ->assertOk();

        $studentDash->assertJsonPath('data.selection_status', 'passed')
            ->assertJsonPath('data.program_choice', 'icp')
            ->assertJsonPath('data.program_label', 'ICP (International Class Program)')
            ->assertJsonMissingPath('data.exam_score')
            ->assertJsonMissingPath('data.interview_score')
            ->assertJsonMissingPath('data.program_test_score')
            ->assertJsonMissingPath('data.final_selection_score');
    }
}
