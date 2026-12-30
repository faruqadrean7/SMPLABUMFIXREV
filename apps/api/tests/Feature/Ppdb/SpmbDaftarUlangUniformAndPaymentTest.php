<?php

namespace Tests\Feature\Ppdb;

use App\Models\Applicant;
use App\Models\Guardian;
use App\Models\Permission;
use App\Models\PPDBTrack;
use App\Models\PPDBUniformItem;
use App\Models\PPDBWave;
use App\Models\Role;
use App\Models\School;
use App\Models\Student;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

class SpmbDaftarUlangUniformAndPaymentTest extends TestCase
{
    use RefreshDatabase;

    private School $school;

    private User $admin;

    private PPDBWave $wave;

    private PPDBTrack $track;

    protected function setUp(): void
    {
        parent::setUp();
        Carbon::setTestNow(Carbon::parse('2026-12-30 09:00:00', 'Asia/Jakarta'));
        Storage::fake('private');

        $this->school = School::create([
            'name' => 'SMP Laboratorium UM Test',
            'npsn' => '20533001',
            'address' => 'Jl. Fiktif Pendidikan No. 1 Malang',
        ]);

        $roleAdmin = Role::ensureSystemRole('super_admin', 'Super Admin');
        foreach ([
            'ppdb.applicant.read',
            'ppdb.applicant.verify',
            'ppdb.selection.run',
            'ppdb.wave.manage',
            'master.student.read',
            'master.student.write',
        ] as $permCode) {
            $perm = Permission::firstOrCreate(['code' => $permCode], ['description' => $permCode]);
            $roleAdmin->permissions()->syncWithoutDetaching([$perm->id]);
        }

        $this->admin = User::create([
            'school_id' => $this->school->id,
            'name' => 'Admin Panitia Test',
            'username' => 'admin_spmb_du_test',
            'email' => 'admin.du@test.local',
            'password_hash' => Hash::make('Secret123!'),
            'status' => 'active',
        ]);
        $this->admin->roles()->attach($roleAdmin->id);

        $this->wave = PPDBWave::create([
            'school_id' => $this->school->id,
            'name' => 'Gelombang 1 2027/2028',
            'open_at' => now()->subDays(5),
            'close_at' => now()->addDays(30),
            'result_publish_at' => now()->addDays(35),
            'status' => 'aktif',
        ]);

        $this->track = PPDBTrack::create([
            'wave_id' => $this->wave->id,
            'code' => 'reguler',
            'name' => 'Jalur Reguler',
            'quota' => 128,
        ]);

        // Aktifkan modul seragam pada jadwal agar alur bukti & verifikasi seragam dapat diuji.
        $this->actingAs($this->admin, 'sanctum')
            ->putJson('/api/v1/spmb/schedule', ['uniform_enabled' => true])
            ->assertOk();
    }

    public function test_schedule_exposes_default_bni_va_and_persists_dpp_and_uniform_bank_configs(): void
    {
        $publicDefault = $this->getJson('/api/v1/public/spmb/schedule');
        $publicDefault->assertOk()
            ->assertJsonPath('data.payment_bank_name', 'Bank BNI')
            ->assertJsonPath('data.payment_va_number', '9888855521030001')
            ->assertJsonPath('data.payment_account_name', 'SMP LAB UM MALANG');

        $update = $this->actingAs($this->admin, 'sanctum')
            ->putJson('/api/v1/spmb/schedule', [
                'dpp_va_portal_url' => 'https://va.um.ac.id/tagihan-dpp',
                'dpp_fee_note' => 'Generate VA lewat portal UM',
                'uniform_bank_name' => 'Bank BNI',
                'uniform_account_number' => '1234567890',
                'uniform_account_name' => 'Panitia Seragam SMP LAB UM',
                'uniform_fee_note' => 'Nominal seragam Rp 1.250.000',
                'is_published' => true,
            ]);

        $update->assertOk()
            ->assertJsonPath('data.dpp_va_portal_url', 'https://va.um.ac.id/tagihan-dpp')
            ->assertJsonPath('data.uniform_bank_name', 'Bank BNI')
            ->assertJsonPath('data.uniform_account_number', '1234567890');
    }

    public function test_full_spmb_daftar_ulang_buku_induk_d1_d5_parents_split_receipts_uniforms_and_parent_portal(): void
    {
        // 1. Admin creates 2 uniform items in Sub-Menu Seragam
        $itemBatikRes = $this->actingAs($this->admin, 'sanctum')
            ->postJson('/api/v1/spmb/uniform-items', [
                'name' => 'Seragam Batik Khas Sekolah',
                'code' => 'SRG-BTK',
                'category' => 'Seragam Harian',
                'available_sizes' => ['M', 'L', 'XL'],
                'target_gender' => 'all',
                'stock_qty' => 2,
            ]);
        $itemBatikRes->assertCreated();
        $batikId = $itemBatikRes->json('data.id');

        $itemOlahragaRes = $this->actingAs($this->admin, 'sanctum')
            ->postJson('/api/v1/spmb/uniform-items', [
                'name' => 'Seragam Olahraga',
                'code' => 'SRG-OR',
                'category' => 'Seragam Khusus',
                'available_sizes' => ['M', 'L', 'XL'],
                'target_gender' => 'all',
                'stock_qty' => 1,
            ]);
        $itemOlahragaRes->assertCreated();
        $olahragaId = $itemOlahragaRes->json('data.id');

        // 2. Stage 1 Public Register with Ibu, Ayah, and Wali
        $regRes = $this->post('/api/v1/public/spmb/initial-register', [
            'full_name' => 'FIKTIF RAKA PRATAMA',
            'gender' => 'L',
            'nisn' => '0099112233',
            'origin_school' => 'SDN Fiktif Percobaan Malang',
            'program_choice' => 'reguler',
            'whatsapp_number' => '081234560001',
            'mother_name' => 'FIKTIF IBU KANDUNG',
            'father_name' => 'FIKTIF AYAH KANDUNG',
            'guardian_name' => 'FIKTIF WALI MURID',
            'payment_proof' => UploadedFile::fake()->image('form-bayar.jpg'),
        ], ['Accept' => 'application/json']);

        $regRes->assertCreated();
        $applicantId = $regRes->json('data.id');

        $applicant = Applicant::with('parents')->findOrFail($applicantId);
        $this->assertTrue($applicant->parents->contains('parent_type', 'ibu'));
        $this->assertTrue($applicant->parents->contains('parent_type', 'ayah'));
        $this->assertTrue($applicant->parents->contains('parent_type', 'wali'));

        // Issue applicant account & mark selection passed
        $this->actingAs($this->admin, 'sanctum')
            ->postJson("/api/v1/spmb/applications/{$applicantId}/issue-account", ['action' => 'approve'])
            ->assertOk();

        $this->actingAs($this->admin, 'sanctum')
            ->patchJson("/api/v1/spmb/applications/{$applicantId}/selection-stage", [
                'selection_status' => 'passed',
                'exam_score' => 88,
                'interview_score' => 90,
            ])
            ->assertOk();

        $applicant->refresh();
        $applicantUser = User::findOrFail($applicant->user_id);

        // 3. Stage 3 Daftar Ulang: Section D.1-D.5 (Mutasi example) + split DPP & Uniform proofs + uniform size selections
        $reRegRes = $this->actingAs($applicantUser, 'sanctum')
            ->post("/api/v1/spmb/applications/{$applicantId}/re-registration-data", [
                'is_draft' => '0',
                'dpp_amount' => '3500000',
                'dpp_payment_proof' => UploadedFile::fake()->image('bukti-dpp.jpg'),
                'uniform_amount' => '1250000',
                'uniform_payment_proof' => UploadedFile::fake()->image('bukti-seragam.jpg'),
                'uniform_selections' => json_encode([
                    ['uniform_item_id' => $batikId, 'size' => 'L', 'quantity' => 1],
                    ['uniform_item_id' => $olahragaId, 'size' => 'L', 'quantity' => 1],
                ]),
                'personal' => json_encode([
                    'full_name' => 'FIKTIF RAKA PRATAMA',
                    'nik' => '3573010101019999',
                    'gender' => 'L',
                    'email' => '',
                ]),
                'parents' => json_encode([
                    [
                        'parent_type' => 'ayah',
                        'name' => 'FIKTIF AYAH KANDUNG',
                        'whatsapp_number' => '081234560001',
                        'is_primary_contact' => true,
                    ],
                    [
                        'parent_type' => 'ibu',
                        'name' => 'FIKTIF IBU KANDUNG',
                        'whatsapp_number' => '081234560002',
                        'is_primary_contact' => false,
                    ],
                    [
                        'parent_type' => 'wali',
                        'name' => 'FIKTIF WALI MURID',
                        'whatsapp_number' => '081234560003',
                        'is_primary_contact' => false,
                    ],
                ]),
                'origin_school' => json_encode([
                    'paud_formal' => true,
                    'paud_school_name' => 'TK Laboratorium Fiktif UM',
                    'school_name' => 'SDN Fiktif Percobaan Malang',
                    'npsn' => '20533999',
                    'ijazah_number' => 'DN-05-001122',
                    'ijazah_date' => '2026-06-15',
                    'admission_type' => 'Pindahan',
                    'admission_grade_level' => 'VIII',
                    'acceptance_decree_no' => 'SK/SPMB/2027/01',
                    'transfer_from_school' => 'SMPN 99 Fiktif Kota',
                    'transfer_from_npsn' => '20539988',
                    'transfer_from_grade' => 'VII',
                    'transfer_letter_number' => 'SURAT-PINDAH-01',
                    'transfer_letter_date' => '2027-01-05',
                    'transfer_date' => '2027-01-10',
                    'transfer_reason' => 'Pindah domisili orang tua',
                ]),
            ], ['Accept' => 'application/json']);

        $reRegRes->assertOk();

        // Digital receipt must be blocked (422) before admin verifies checkbox
        $this->actingAs($applicantUser, 'sanctum')
            ->get("/api/v1/spmb/applications/{$applicantId}/digital-receipt/dpp")
            ->assertStatus(422);

        // 4. Admin checks DPP checkbox ONLY first
        $dppVerifyRes = $this->actingAs($this->admin, 'sanctum')
            ->patchJson("/api/v1/spmb/applications/{$applicantId}/re-registration-payments", [
                'dpp_paid_verified' => true,
                'dpp_amount' => 3500000,
                'uniform_paid_verified' => false,
            ]);

        $dppVerifyRes->assertOk()
            ->assertJsonPath('data.re_registration.dpp_paid_verified', true)
            ->assertJsonPath('data.re_registration.uniform_paid_verified', false);
        $this->assertStringStartsWith('KW-DPP-', $dppVerifyRes->json('data.re_registration.dpp_receipt_no'));
        $this->assertNull($dppVerifyRes->json('data.re_registration.uniform_receipt_no'));

        // DPP digital PDF works, uniform still blocked
        $this->actingAs($applicantUser, 'sanctum')
            ->get("/api/v1/spmb/applications/{$applicantId}/digital-receipt/dpp")
            ->assertOk()
            ->assertHeader('content-type', 'application/pdf');
        $this->actingAs($applicantUser, 'sanctum')
            ->get("/api/v1/spmb/applications/{$applicantId}/digital-receipt/uniform")
            ->assertStatus(422);

        // Now verify Uniform checkbox & complete Tahap 3 approval
        $uniVerifyRes = $this->actingAs($this->admin, 'sanctum')
            ->patchJson("/api/v1/spmb/applications/{$applicantId}/re-registration-payments", [
                'uniform_paid_verified' => true,
                'uniform_amount' => 1250000,
            ]);
        $uniVerifyRes->assertOk()
            ->assertJsonPath('data.re_registration.uniform_paid_verified', true);
        $this->assertStringStartsWith('KW-SRG-', $uniVerifyRes->json('data.re_registration.uniform_receipt_no'));

        $this->actingAs($this->admin, 'sanctum')
            ->patchJson("/api/v1/spmb/applications/{$applicantId}/re-registration/verify", [
                'decision' => 'approve',
                'dpp_paid_verified' => true,
                'uniform_paid_verified' => true,
            ])
            ->assertOk();

        // 5. Enroll student & check Buku Induk Section D.1-D.5 mapping
        $enrollRes = $this->actingAs($this->admin, 'sanctum')
            ->postJson("/api/v1/spmb/applications/{$applicantId}/enroll", []);
        $enrollRes->assertOk();

        $studentId = $enrollRes->json('data.student.id');
        $student = Student::findOrFail($studentId);
        $this->assertEquals('TK Laboratorium Fiktif UM', $student->paud_school_name);
        $this->assertEquals('VIII', $student->admission_grade_level);
        $this->assertEquals('SK/SPMB/2027/01', $student->acceptance_decree_no);
        $this->assertEquals('VII', $student->transfer_from_grade);
        $this->assertEquals('SURAT-PINDAH-01', $student->transfer_letter_number);

        $bukuIndukRes = $this->actingAs($this->admin, 'sanctum')
            ->getJson("/api/v1/students/{$studentId}/buku-induk");
        $bukuIndukRes->assertOk()
            ->assertJsonPath('data.section_d.paud_school_name', 'TK Laboratorium Fiktif UM')
            ->assertJsonPath('data.section_d.admission_grade_level', 'VIII')
            ->assertJsonPath('data.section_d.transfer_from_grade', 'VII');

        // 6. Admin Uniform Delivery Checklist & Shortage Recap
        // Before delivery: both items needed_qty=1, delivered_qty=0, shortage_qty=1
        $recapBefore = $this->actingAs($this->admin, 'sanctum')
            ->getJson('/api/v1/spmb/uniform-distributions');
        $recapBefore->assertOk()
            ->assertJsonPath('data.totals.total_needed_qty', 2)
            ->assertJsonPath('data.totals.total_delivered_qty', 0)
            ->assertJsonPath('data.totals.total_shortage_qty', 2);

        // Deliver Batik ONLY, leave Olahraga undelivered
        $deliverRes = $this->actingAs($this->admin, 'sanctum')
            ->patchJson("/api/v1/spmb/applications/{$applicantId}/uniforms", [
                'items' => [
                    [
                        'uniform_item_id' => $batikId,
                        'size' => 'L',
                        'quantity' => 1,
                        'is_delivered' => true,
                        'received_by_name' => 'FIKTIF AYAH KANDUNG',
                    ],
                    [
                        'uniform_item_id' => $olahragaId,
                        'size' => 'L',
                        'quantity' => 1,
                        'is_delivered' => false,
                    ],
                ],
            ]);
        $deliverRes->assertOk();

        $recapAfter = $this->actingAs($this->admin, 'sanctum')
            ->getJson('/api/v1/spmb/uniform-distributions');
        $recapAfter->assertOk()
            ->assertJsonPath('data.totals.total_needed_qty', 2)
            ->assertJsonPath('data.totals.total_delivered_qty', 1)
            ->assertJsonPath('data.totals.total_shortage_qty', 1);

        // 7. Linked Guardian accesses Parent Portal SPMB Summary & downloads digital receipt; unrelated guardian blocked (403 IDOR)
        $guardian = Guardian::whereHas('students', fn ($q) => $q->where('students.id', $studentId))->firstOrFail();
        $guardianUser = User::findOrFail($guardian->user_id);

        $parentSummaryRes = $this->actingAs($guardianUser, 'sanctum')
            ->getJson("/api/v1/me/children/{$studentId}/spmb-summary");
        $parentSummaryRes->assertOk()
            ->assertJsonPath('data.has_spmb_record', true)
            ->assertJsonPath('data.admission_type', 'Pindahan')
            ->assertJsonPath('data.payments.dpp.verified', true)
            ->assertJsonPath('data.payments.dpp.has_proof', true)
            ->assertJsonPath('data.payments.uniform.verified', true)
            ->assertJsonPath('data.payments.uniform.has_proof', true);

        $applicantAfter = Applicant::findOrFail($applicantId);
        $this->assertArrayNotHasKey('nik', $applicantAfter->step_data['personal'] ?? []);
        $this->assertArrayNotHasKey('nik', $applicantAfter->step_data['parents'][0] ?? []);

        $this->assertEquals(2, count($parentSummaryRes->json('data.uniforms')));
        $batikUniform = collect($parentSummaryRes->json('data.uniforms'))->firstWhere('uniform_item_id', $batikId);
        $olahragaUniform = collect($parentSummaryRes->json('data.uniforms'))->firstWhere('uniform_item_id', $olahragaId);
        $this->assertTrue($batikUniform['is_delivered']);
        $this->assertFalse($olahragaUniform['is_delivered']);

        // Guardian downloads official digital receipt PDF
        $this->actingAs($guardianUser, 'sanctum')
            ->get("/api/v1/spmb/applications/{$applicantId}/digital-receipt/uniform")
            ->assertOk()
            ->assertHeader('content-type', 'application/pdf');

        // Unrelated guardian blocked (IDOR prevention)
        $otherGuardian = User::create([
            'school_id' => $this->school->id,
            'name' => 'Ortu Lain Fiktif',
            'username' => 'ortu_lain_fiktif',
            'email' => 'ortulain@test.local',
            'password_hash' => Hash::make('Secret123!'),
            'status' => 'active',
        ]);
        $this->actingAs($otherGuardian, 'sanctum')
            ->getJson("/api/v1/me/children/{$studentId}/spmb-summary")
            ->assertForbidden();
        $this->actingAs($otherGuardian, 'sanctum')
            ->get("/api/v1/spmb/applications/{$applicantId}/digital-receipt/dpp")
            ->assertForbidden();

        // Admin cleanup check on uniform item delete
        $this->actingAs($this->admin, 'sanctum')
            ->deleteJson("/api/v1/spmb/uniform-items/{$olahragaId}")
            ->assertOk();
        $this->assertNull(PPDBUniformItem::find($olahragaId));
    }

    public function test_security_blocks_verified_payment_tampering_downgrade_cross_school_uniform_and_revision_bypass(): void
    {
        $otherSchool = School::create(['name' => 'Sekolah Lain Test', 'npsn' => '20539991']);
        $otherSchoolItem = PPDBUniformItem::create([
            'school_id' => $otherSchool->id,
            'name' => 'Seragam Sekolah Lain',
            'available_sizes' => ['M', 'L'],
            'target_gender' => 'all',
            'stock_qty' => 5,
            'is_active' => true,
        ]);

        // Stage 1: applicant starts in pending selection
        $regRes = $this->post('/api/v1/public/spmb/initial-register', [
            'full_name' => 'FIKTIF GUARD TEST',
            'gender' => 'P',
            'nisn' => '0099118877',
            'origin_school' => 'SDN Uji',
            'program_choice' => 'reguler',
            'whatsapp_number' => '081234560099',
            'mother_name' => 'FIKTIF IBU UJI',
            'payment_proof' => UploadedFile::fake()->image('awal.jpg'),
        ], ['Accept' => 'application/json']);
        $regRes->assertCreated();
        $applicantId = $regRes->json('data.id');

        $this->actingAs($this->admin, 'sanctum')
            ->postJson("/api/v1/spmb/applications/{$applicantId}/issue-account", ['action' => 'approve'])
            ->assertOk();

        $applicant = Applicant::findOrFail($applicantId);
        $applicantUser = User::findOrFail($applicant->user_id);

        // Attempt bypass during revision while selection_status != passed
        $applicant->update(['status' => 'revision', 'selection_status' => 'pending']);
        $this->actingAs($applicantUser, 'sanctum')
            ->post("/api/v1/spmb/applications/{$applicantId}/re-registration-data", [
                'is_draft' => '0',
                'personal' => json_encode(['full_name' => 'FIKTIF GUARD TEST']),
            ], ['Accept' => 'application/json'])
            ->assertStatus(422);

        // Pass selection properly
        $this->actingAs($this->admin, 'sanctum')
            ->patchJson("/api/v1/spmb/applications/{$applicantId}/selection-stage", [
                'selection_status' => 'passed',
                'exam_score' => 85,
                'interview_score' => 85,
            ])
            ->assertOk();

        // Cross-school uniform_item_id must be rejected (422)
        $this->actingAs($applicantUser, 'sanctum')
            ->post("/api/v1/spmb/applications/{$applicantId}/re-registration-data", [
                'is_draft' => '1',
                'uniform_selections' => json_encode([
                    ['uniform_item_id' => $otherSchoolItem->id, 'size' => 'M', 'quantity' => 1],
                ]),
            ], ['Accept' => 'application/json'])
            ->assertStatus(422);

        // Upload DPP & verify DPP
        $this->actingAs($applicantUser, 'sanctum')
            ->post("/api/v1/spmb/applications/{$applicantId}/re-registration-data", [
                'is_draft' => '0',
                'dpp_amount' => '3000000',
                'dpp_payment_proof' => UploadedFile::fake()->image('dpp-asli.jpg'),
            ], ['Accept' => 'application/json'])
            ->assertOk();

        $this->actingAs($this->admin, 'sanctum')
            ->patchJson("/api/v1/spmb/applications/{$applicantId}/re-registration-payments", [
                'dpp_paid_verified' => true,
                'dpp_amount' => 3000000,
            ])
            ->assertOk();

        // Attempting to upload a replacement DPP proof after verified must fail (422)
        $this->actingAs($applicantUser, 'sanctum')
            ->post("/api/v1/spmb/applications/{$applicantId}/re-registration-data", [
                'is_draft' => '1',
                'dpp_payment_proof' => UploadedFile::fake()->image('dpp-palsu.jpg'),
            ], ['Accept' => 'application/json'])
            ->assertStatus(422);

        // Attempting to tamper dpp_amount silently keeps verified 3000000
        $this->actingAs($applicantUser, 'sanctum')
            ->post("/api/v1/spmb/applications/{$applicantId}/re-registration-data", [
                'is_draft' => '1',
                'dpp_amount' => '99999999',
            ], ['Accept' => 'application/json'])
            ->assertOk();
        $applicant->refresh();
        $this->assertEquals(3000000.0, (float) $applicant->reRegistration->dpp_amount);

        // Once accepted_final, re-submitting re-registration-data cannot downgrade status (422)
        $this->actingAs($this->admin, 'sanctum')
            ->patchJson("/api/v1/spmb/applications/{$applicantId}/re-registration/verify", [
                'decision' => 'approve',
            ])
            ->assertOk();

        $this->actingAs($applicantUser, 'sanctum')
            ->post("/api/v1/spmb/applications/{$applicantId}/re-registration-data", [
                'is_draft' => '0',
            ], ['Accept' => 'application/json'])
            ->assertStatus(422);
    }

    protected function tearDown(): void
    {
        Carbon::setTestNow();
        parent::tearDown();
    }
}
