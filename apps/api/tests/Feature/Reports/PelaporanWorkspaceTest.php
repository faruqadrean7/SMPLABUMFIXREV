<?php

namespace Tests\Feature\Reports;

use App\Models\AcademicYear;
use App\Models\AuditLog;
use App\Models\FinanceCashTransaction;
use App\Models\GradeLevel;
use App\Models\Permission;
use App\Models\Role;
use App\Models\School;
use App\Models\SchoolClass;
use App\Models\User;
use App\Services\Reports\PelaporanWorkspaceService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Tests\TestCase;

class PelaporanWorkspaceTest extends TestCase
{
    use RefreshDatabase;

    private function createPrincipalAdmin(School $school, string $suffix = 'test'): User
    {
        $role = Role::ensureSystemRole('principal', 'Admin Pelaporan');
        $perm = Permission::firstOrCreate(['code' => 'reports.view'], ['description' => 'View Reports']);
        $role->permissions()->syncWithoutDetaching([$perm->id]);

        $user = User::create([
            'school_id' => $school->id,
            'username' => "pelaporan_admin_{$suffix}",
            'email' => "pelaporan_admin_{$suffix}@smplab.sch.id",
            'password_hash' => Hash::make('Password123!'),
            'status' => 'active',
            'must_change_password' => false,
        ]);
        $user->roles()->attach($role->id);

        return $user;
    }

    public function test_pelaporan_requires_auth_and_permission(): void
    {
        $this->getJson('/api/v1/pelaporan/summary')->assertStatus(401);
        $this->postJson('/api/v1/pelaporan/exports', [])->assertStatus(401);

        $school = School::create(['name' => 'SMP LAB Malang', 'npsn' => '20533001']);
        $role = Role::ensureSystemRole('guest', 'Tamu');
        $guest = User::create([
            'school_id' => $school->id,
            'username' => 'guest_rep_403',
            'email' => 'guest_rep_403@smplab.sch.id',
            'password_hash' => Hash::make('Password123!'),
            'status' => 'active',
            'must_change_password' => false,
        ]);
        $guest->roles()->attach($role->id);

        $this->actingAs($guest)->getJson('/api/v1/pelaporan/summary')->assertStatus(403);
    }

    public function test_pelaporan_financial_section_blocks_non_finance_staff_and_hides_audit_count(): void
    {
        $school = School::create(['name' => 'SMP LAB Malang', 'npsn' => '20533002']);
        $role = Role::ensureSystemRole('absensi_staff', 'Admin Absensi');
        $perm = Permission::firstOrCreate(['code' => 'reports.view'], ['description' => 'View Reports']);
        $role->permissions()->syncWithoutDetaching([$perm->id]);

        $absensiUser = User::create([
            'school_id' => $school->id,
            'username' => 'absensi_pelaporan_test',
            'email' => 'absensi_pelaporan_test@smplab.sch.id',
            'password_hash' => Hash::make('Password123!'),
            'status' => 'active',
            'must_change_password' => false,
        ]);
        $absensiUser->roles()->attach($role->id);

        $this->actingAs($absensiUser)
            ->getJson('/api/v1/pelaporan/summary?section=keuangan-kepegawaian')
            ->assertStatus(403);

        $this->actingAs($absensiUser)
            ->postJson('/api/v1/pelaporan/exports', ['report_type' => 'keuangan-kepegawaian', 'format' => 'csv'])
            ->assertStatus(403);

        $evalRes = $this->actingAs($absensiUser)
            ->getJson('/api/v1/pelaporan/summary?section=evaluasi-rekap')
            ->assertStatus(200);

        $labels = collect($evalRes->json('data.metrics'))->pluck('label')->all();
        $this->assertNotContains('Total Aktivitas Audit', $labels);
        $this->assertContains('Laporan Terekspor', $labels);
    }

    public function test_pelaporan_summary_sections_period_filter_and_structured_rows(): void
    {
        $school = School::create(['name' => 'SMP LAB Malang', 'npsn' => '20533003']);
        $admin = $this->createPrincipalAdmin($school, 'sections');

        FinanceCashTransaction::create([
            'school_id' => $school->id,
            'transaction_no' => 'KAS-IN-001',
            'transaction_type' => 'masuk',
            'category' => 'bos',
            'description' => 'Dana BOS Tahap 1',
            'amount' => 5000000,
            'transaction_date' => '2026-12-01',
            'status' => 'verified',
            'created_by' => $admin->id,
        ]);

        $this->actingAs($admin)->getJson('/api/v1/pelaporan/summary?section=kesiswaan-akademik&date_from=2026-12-01&date_to=2026-12-31')
            ->assertStatus(200)
            ->assertJsonPath('data.section', 'kesiswaan-akademik')
            ->assertJsonStructure(['data' => ['metrics', 'columns', 'rows']]);

        $finRes = $this->actingAs($admin)->getJson('/api/v1/pelaporan/summary?section=keuangan-kepegawaian&date_from=2026-12-01&date_to=2026-12-31')
            ->assertStatus(200)
            ->assertJsonPath('data.section', 'keuangan-kepegawaian');
        $this->assertNotEmpty($finRes->json('data.rows'));

        $this->actingAs($admin)->getJson('/api/v1/pelaporan/summary?section=sarpras-statistik')
            ->assertStatus(200)
            ->assertJsonPath('data.section', 'sarpras-statistik');

        $evalRes = $this->actingAs($admin)->getJson('/api/v1/pelaporan/summary?section=evaluasi-rekap')
            ->assertStatus(200)
            ->assertJsonPath('data.rows.0.0', '01. Tata Usaha');
        $this->assertCount(10, $evalRes->json('data.rows'));
    }

    public function test_pelaporan_export_csv_sanitization_dompdf_binary_and_school_isolation(): void
    {
        $schoolA = School::create(['name' => 'SMP LAB A', 'npsn' => '20533011']);
        $schoolB = School::create(['name' => 'SMP LAB B', 'npsn' => '20533012']);
        $adminA = $this->createPrincipalAdmin($schoolA, 'a');
        $adminB = $this->createPrincipalAdmin($schoolB, 'b');

        $service = app(PelaporanWorkspaceService::class);
        $this->assertSame("'=cmd|calc", $service->sanitizeCsvCell('=cmd|calc'));
        $this->assertSame('-25000', $service->sanitizeCsvCell('-25000'));

        $ay = AcademicYear::create([
            'name' => '2026/2027',
            'start_date' => '2026-07-01',
            'end_date' => '2027-06-30',
            'is_active' => true,
        ]);

        $gradeLevel = GradeLevel::create([
            'school_id' => $schoolA->id,
            'name' => 'Kelas VII',
            'sort_order' => 7,
        ]);

        // Class with formula-like name to verify CSV formula neutralization in generated export
        SchoolClass::create([
            'school_id' => $schoolA->id,
            'academic_year_id' => $ay->id,
            'grade_level_id' => $gradeLevel->id,
            'name' => '=SUM(1,2)',
            'capacity' => 30,
        ]);

        $csvRes = $this->actingAs($adminA)->postJson('/api/v1/pelaporan/exports', [
            'report_type' => 'kesiswaan-akademik',
            'format' => 'excel',
        ])->assertStatus(201);

        $csvContent = $csvRes->json('data.csv_content');
        $this->assertStringStartsWith("\xEF\xBB\xBF", $csvContent);
        $this->assertStringContainsString("'=SUM(1,2)", $csvContent);

        $pdfExportRes = $this->actingAs($adminA)->postJson('/api/v1/pelaporan/exports', [
            'report_type' => 'evaluasi-rekap',
            'format' => 'pdf',
        ])->assertStatus(201)->assertJsonPath('data.export_log.format', 'pdf');

        $exportId = $pdfExportRes->json('data.export_log.id');

        $pdfDownload = $this->actingAs($adminA)->get("/api/v1/pelaporan/exports/{$exportId}/pdf");
        $pdfDownload->assertStatus(200);
        $this->assertStringContainsString('application/pdf', (string) $pdfDownload->headers->get('Content-Type'));
        $this->assertStringStartsWith('%PDF-', $pdfDownload->getContent());

        // Cross-school principal gets 404 on PDF download and delete
        $this->actingAs($adminB)->get("/api/v1/pelaporan/exports/{$exportId}/pdf")->assertStatus(404);
        $this->actingAs($adminB)->deleteJson("/api/v1/pelaporan/exports/{$exportId}")->assertStatus(404);

        $this->actingAs($adminA)->getJson('/api/v1/pelaporan/exports?format=pdf')
            ->assertStatus(200)
            ->assertJsonCount(1, 'data');

        $this->actingAs($adminA)->deleteJson("/api/v1/pelaporan/exports/{$exportId}")->assertStatus(200);
        $this->assertTrue(AuditLog::where('action', 'reports.exported')->exists());
        $this->assertTrue(AuditLog::where('action', 'reports.export_deleted')->exists());
    }
}
