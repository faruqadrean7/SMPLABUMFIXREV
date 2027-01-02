<?php

namespace Tests\Feature\TataUsaha;

use App\Models\DocumentTemplate;
use App\Models\DocumentTemplateVersion;
use App\Models\Permission;
use App\Models\Role;
use App\Models\School;
use App\Models\Student;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

class TataUsahaTest extends TestCase
{
    use RefreshDatabase;

    private function createTuAdmin(School $school): User
    {
        $role = Role::ensureSystemRole('admin_tu', 'Admin Tata Usaha');
        $perm = Permission::firstOrCreate(['code' => 'tata_usaha.manage'], ['description' => 'Manage TU']);
        $role->permissions()->syncWithoutDetaching([$perm->id]);

        $user = User::create([
            'school_id' => $school->id,
            'username' => 'tu_test_admin',
            'email' => 'tu_test@smplab.sch.id',
            'password_hash' => Hash::make('Password123!'),
            'status' => 'active',
            'must_change_password' => false,
        ]);
        $user->roles()->attach($role->id);

        return $user;
    }

    public function test_tu_requires_authentication_and_permission(): void
    {
        $this->getJson('/api/v1/tata-usaha/dashboard')->assertStatus(401);

        $school = School::create(['name' => 'SMP LAB Malang', 'npsn' => '20533001']);
        $studentRole = Role::ensureSystemRole('student', 'Siswa');
        $student = User::create([
            'school_id' => $school->id,
            'username' => 'siswa_tu_403',
            'email' => 'siswa_tu_403@smplab.sch.id',
            'password_hash' => Hash::make('Password123!'),
            'status' => 'active',
            'must_change_password' => false,
        ]);
        $student->roles()->attach($studentRole->id);

        $this->actingAs($student)->getJson('/api/v1/tata-usaha/dashboard')->assertStatus(403);
    }

    public function test_tu_full_crud_and_configurable_formal_letter_numbering(): void
    {
        $school = School::create(['name' => 'SMP LAB Malang', 'npsn' => '20533001']);
        $tuAdmin = $this->createTuAdmin($school);

        // 1. Dashboard & default formal numbering preview
        $dashRes = $this->actingAs($tuAdmin)->getJson('/api/v1/tata-usaha/dashboard');
        $dashRes->assertStatus(200);
        $this->assertStringContainsString('/SMP-LAB/', $dashRes->json('data.preview_next_number'));

        // 2. Create outgoing letter with automatic formal numbering
        $letterOutRes = $this->actingAs($tuAdmin)->postJson('/api/v1/tata-usaha/letters', [
            'direction' => 'keluar',
            'classification_code' => 'UND',
            'subject' => 'Undangan Rapat Komite',
            'sender_or_recipient' => 'Orang Tua / Wali Kelas 7',
            'letter_date' => '2026-12-05',
        ]);
        $letterOutRes->assertStatus(201);
        $this->assertSame('001/UND/SMP-LAB/XII/2026', $letterOutRes->json('data.letter_number'));

        // 3. Create incoming letter & dispose it
        $letterInRes = $this->actingAs($tuAdmin)->postJson('/api/v1/tata-usaha/letters', [
            'direction' => 'masuk',
            'letter_number' => '421.3/120/DINAS/2026',
            'subject' => 'Edaran Dinas Pendidikan',
            'sender_or_recipient' => 'Dinas Pendidikan Kota Malang',
            'letter_date' => '2026-12-04',
        ]);
        $letterInRes->assertStatus(201);
        $inId = $letterInRes->json('data.id');

        $disposeRes = $this->actingAs($tuAdmin)->patchJson("/api/v1/tata-usaha/letters/{$inId}/dispose", [
            'disposition_to' => 'Waka Kurikulum',
            'disposition_note' => 'Mohon ditindaklanjuti segera.',
        ]);
        $disposeRes->assertStatus(200)
            ->assertJsonPath('data.status', 'disposisi')
            ->assertJsonPath('data.disposition_to', 'Waka Kurikulum');

        // 4. Update numbering config (customizable upon confirmation)
        $cfgRes = $this->actingAs($tuAdmin)->putJson('/api/v1/tata-usaha/numbering-config', [
            'pattern' => '{seq}/{code}/SMPLAB-UM/{roman_month}/{year}',
            'institution_code' => 'SMPLAB-UM',
            'seq_padding' => 4,
        ]);
        $cfgRes->assertStatus(200);

        // 5. Create & process service request -> issues formal letter number with new pattern
        $reqRes = $this->actingAs($tuAdmin)->postJson('/api/v1/tata-usaha/service-requests', [
            'service_type' => 'surat_keterangan',
            'applicant_name' => 'Aditya Pratama',
            'purpose' => 'Surat Keterangan Siswa Aktif',
        ]);
        $reqRes->assertStatus(201);
        $reqId = $reqRes->json('data.id');

        $procRes = $this->actingAs($tuAdmin)->patchJson("/api/v1/tata-usaha/service-requests/{$reqId}/process", [
            'status' => 'selesai',
        ]);
        $procRes->assertStatus(200)
            ->assertJsonPath('data.status', 'selesai');
        $this->assertStringContainsString('/KET/SMPLAB-UM/', $procRes->json('data.issued_letter_number'));

        // 6. Document & Agenda CRUD
        $this->actingAs($tuAdmin)->postJson('/api/v1/tata-usaha/documents', [
            'title' => 'SK Pengangkatan Panitia',
            'category' => 'dokumen_sekolah',
        ])->assertStatus(201);

        $this->actingAs($tuAdmin)->postJson('/api/v1/tata-usaha/agendas', [
            'title' => 'Rapat Dinas Akhir Semester',
            'event_date' => '2026-12-15',
            'location' => 'Aula SMP LAB',
        ])->assertStatus(201);
    }

    public function test_tu_prevents_duplicate_formal_numbers_across_letters_and_service_requests(): void
    {
        $school = School::create(['name' => 'SMP LAB Malang', 'npsn' => '20533001']);
        $tuAdmin = $this->createTuAdmin($school);

        $r1 = $this->actingAs($tuAdmin)->postJson('/api/v1/tata-usaha/service-requests', [
            'service_type' => 'surat_keterangan',
            'applicant_name' => 'Siswa Satu',
            'purpose' => 'Beasiswa PIP',
        ])->assertCreated();

        $r2 = $this->actingAs($tuAdmin)->postJson('/api/v1/tata-usaha/service-requests', [
            'service_type' => 'legalisir',
            'applicant_name' => 'Siswa Dua',
            'purpose' => 'Legalisir Rapor',
            'copies_count' => 3,
        ])->assertCreated();

        $p1 = $this->actingAs($tuAdmin)
            ->patchJson('/api/v1/tata-usaha/service-requests/'.$r1->json('data.id').'/process', ['status' => 'selesai'])
            ->assertOk();
        $p2 = $this->actingAs($tuAdmin)
            ->patchJson('/api/v1/tata-usaha/service-requests/'.$r2->json('data.id').'/process', ['status' => 'selesai'])
            ->assertOk();

        $num1 = $p1->json('data.issued_letter_number');
        $num2 = $p2->json('data.issued_letter_number');
        $this->assertNotEmpty($num1);
        $this->assertNotEmpty($num2);
        $this->assertNotSame($num1, $num2);

        $letter = $this->actingAs($tuAdmin)->postJson('/api/v1/tata-usaha/letters', [
            'direction' => 'keluar',
            'classification_code' => 'KET',
            'subject' => 'Surat Keterangan Lain',
            'sender_or_recipient' => 'Orang Tua',
            'letter_date' => now()->toDateString(),
        ])->assertCreated();

        $letterNum = $letter->json('data.letter_number');
        $this->assertNotSame($num1, $letterNum);
        $this->assertNotSame($num2, $letterNum);
        $this->assertNotEmpty($letter->json('data.agenda_no'));
    }

    public function test_tu_file_attachment_upload_and_scoped_download_authorization(): void
    {
        Storage::fake('local');

        $schoolA = School::create(['name' => 'SMP LAB A', 'npsn' => '20533001']);
        $schoolB = School::create(['name' => 'SMP LAB B', 'npsn' => '20533002']);

        $tuAdminA1 = $this->createTuAdmin($schoolA);

        $roleTu = Role::where('code', 'admin_tu')->firstOrFail();
        $tuAdminA2 = User::create([
            'school_id' => $schoolA->id,
            'username' => 'tu_admin_a2',
            'email' => 'tu_a2@smplab.sch.id',
            'password_hash' => Hash::make('Password123!'),
            'status' => 'active',
            'must_change_password' => false,
        ]);
        $tuAdminA2->roles()->attach($roleTu->id);

        $tuAdminB = User::create([
            'school_id' => $schoolB->id,
            'username' => 'tu_admin_b',
            'email' => 'tu_b@smplab.sch.id',
            'password_hash' => Hash::make('Password123!'),
            'status' => 'active',
            'must_change_password' => false,
        ]);
        $tuAdminB->roles()->attach($roleTu->id);

        $pdf = UploadedFile::fake()->create('edaran-dinas.pdf', 100, 'application/pdf');
        $letterRes = $this->actingAs($tuAdminA1)->post('/api/v1/tata-usaha/letters', [
            'direction' => 'masuk',
            'classification_code' => '421.3',
            'subject' => 'Edaran Kurikulum SMP',
            'sender_or_recipient' => 'Dinas Pendidikan',
            'letter_date' => '2026-12-10',
            'attachment' => $pdf,
        ]);
        $letterRes->assertCreated();
        $letterId = $letterRes->json('data.id');
        $fileId = $letterRes->json('data.file_id');
        $this->assertNotEmpty($fileId);

        // Operator TU lain satu sekolah dapat mengunduh lampiran privat
        $this->actingAs($tuAdminA2)
            ->getJson("/api/v1/files/{$fileId}/url")
            ->assertOk()
            ->assertJsonStructure(['data' => ['url']]);

        // Operator TU sekolah berbeda ditolak 403 (anti-IDOR lintas sekolah)
        $this->actingAs($tuAdminB)
            ->getJson("/api/v1/files/{$fileId}/url")
            ->assertStatus(403);

        $this->actingAs($tuAdminB)
            ->patchJson("/api/v1/tata-usaha/letters/{$letterId}/dispose", ['disposition_to' => 'Waka'])
            ->assertStatus(403);

        // Update dokumen oleh operator sekolah yang sama berhasil, lintas sekolah ditolak
        $docRes = $this->actingAs($tuAdminA1)->post('/api/v1/tata-usaha/documents', [
            'title' => 'SK Akreditasi A',
            'category' => 'dokumen_sekolah',
            'valid_until' => '2027-06-30',
            'attachment' => UploadedFile::fake()->create('sk-akreditasi.pdf', 80, 'application/pdf'),
        ])->assertCreated();
        $docId = $docRes->json('data.id');

        $this->actingAs($tuAdminA2)->putJson("/api/v1/tata-usaha/documents/{$docId}", [
            'status' => 'arsip',
            'rack_location' => 'Lemari B-02',
        ])->assertOk()
            ->assertJsonPath('data.status', 'arsip')
            ->assertJsonPath('data.rack_location', 'Lemari B-02');

        $this->actingAs($tuAdminB)->putJson("/api/v1/tata-usaha/documents/{$docId}", [
            'status' => 'kadaluarsa',
        ])->assertStatus(403);
    }

    public function test_tu_principal_can_dispose_and_read_only_user_cannot_mutate(): void
    {
        $school = School::create(['name' => 'SMP LAB Malang', 'npsn' => '20533001']);
        $tuAdmin = $this->createTuAdmin($school);

        // Principal (executive.approval.manage) boleh disposisi & unduh lembar disposisi
        $principalRole = Role::ensureSystemRole('principal', 'Kepala Sekolah');
        $execPerm = Permission::firstOrCreate(['code' => 'executive.approval.manage'], ['description' => 'Executive approval']);
        $principalRole->permissions()->syncWithoutDetaching([$execPerm->id]);
        $principal = User::create([
            'school_id' => $school->id,
            'username' => 'kepsek_tu_test',
            'email' => 'kepsek_tu@smplab.sch.id',
            'password_hash' => Hash::make('Password123!'),
            'status' => 'active',
            'must_change_password' => false,
        ]);
        $principal->roles()->attach($principalRole->id);

        // Read-only role dengan master.student.read hanya boleh baca, mutasi harus 403
        $kesiswaanRole = Role::ensureSystemRole('student_affairs', 'Kesiswaan');
        $readPerm = Permission::firstOrCreate(['code' => 'master.student.read'], ['description' => 'Read students']);
        $kesiswaanRole->permissions()->syncWithoutDetaching([$readPerm->id]);
        $reader = User::create([
            'school_id' => $school->id,
            'username' => 'kesiswaan_tu_ro',
            'email' => 'kesiswaan_ro@smplab.sch.id',
            'password_hash' => Hash::make('Password123!'),
            'status' => 'active',
            'must_change_password' => false,
        ]);
        $reader->roles()->attach($kesiswaanRole->id);

        $letter = $this->actingAs($tuAdmin)->postJson('/api/v1/tata-usaha/letters', [
            'direction' => 'masuk',
            'classification_code' => '421.3',
            'subject' => 'Undangan Lomba Sains Kota',
            'sender_or_recipient' => 'Dinas Pendidikan Kota',
            'letter_date' => '2026-12-11',
        ])->assertCreated();
        $letterId = $letter->json('data.id');

        $this->actingAs($reader)->getJson('/api/v1/tata-usaha/dashboard')->assertOk();
        $this->actingAs($reader)->postJson('/api/v1/tata-usaha/agendas', [
            'title' => 'Ilegal',
            'event_date' => '2026-12-20',
        ])->assertStatus(403);

        $this->actingAs($principal)->patchJson("/api/v1/tata-usaha/letters/{$letterId}/dispose", [
            'disposition_to' => 'Waka Kesiswaan',
            'disposition_note' => 'Siapkan 2 perwakilan kelas 8.',
            'due_date' => '2026-12-14',
            'status' => 'disposisi',
        ])->assertOk()
            ->assertJsonPath('data.disposition_to', 'Waka Kesiswaan')
            ->assertJsonPath('data.due_date', '2026-12-14');

        $dispPdf = $this->actingAs($principal)->get("/api/v1/tata-usaha/letters/{$letterId}/disposition-pdf");
        $dispPdf->assertOk();
        $this->assertStringContainsString('%PDF', (string) $dispPdf->getContent());
    }

    public function test_tu_self_service_portal_requests_pdf_and_public_qr_verification(): void
    {
        $school = School::create(['name' => 'SMP LAB Malang', 'npsn' => '20533001']);
        $tuAdmin = $this->createTuAdmin($school);
        $studentRole = Role::ensureSystemRole('student', 'Siswa');

        $stuUser1 = User::create([
            'school_id' => $school->id,
            'username' => 'siswa_tu_1',
            'email' => 'siswa_tu_1@smplab.sch.id',
            'password_hash' => Hash::make('Password123!'),
            'status' => 'active',
            'must_change_password' => false,
        ]);
        $stuUser1->roles()->attach($studentRole->id);
        Student::create([
            'school_id' => $school->id,
            'user_id' => $stuUser1->id,
            'nis' => '26099',
            'nisn' => '0099887766',
            'nik_enc' => '3578010101090099',
            'full_name' => 'Nadia Putri',
            'gender' => 'P',
            'birth_place' => 'Malang',
            'birth_date' => '2012-03-01',
            'religion' => 'Islam',
            'address' => 'Malang',
            'status' => 'aktif',
            'entry_date' => '2026-07-01',
        ]);

        $stuUser2 = User::create([
            'school_id' => $school->id,
            'username' => 'siswa_tu_2',
            'email' => 'siswa_tu_2@smplab.sch.id',
            'password_hash' => Hash::make('Password123!'),
            'status' => 'active',
            'must_change_password' => false,
        ]);
        $stuUser2->roles()->attach($studentRole->id);

        // 401 unauthenticated
        $this->getJson('/api/v1/me/tu-requests')->assertStatus(401);

        // Student submits self-service request
        $createRes = $this->actingAs($stuUser1)->postJson('/api/v1/me/tu-requests', [
            'service_type' => 'surat_keterangan',
            'purpose' => 'Pendaftaran Lomba OSN',
        ])->assertCreated()
            ->assertJsonPath('data.applicant_name', 'Nadia Putri')
            ->assertJsonPath('data.applicant_role', 'siswa')
            ->assertJsonPath('data.applicant_identifier', '26099');

        $reqId = $createRes->json('data.id');

        // PDF blocked before completion (422)
        $this->actingAs($stuUser1)->get("/api/v1/tata-usaha/service-requests/{$reqId}/pdf")->assertStatus(422);

        // Admin TU processes & finishes request
        $procRes = $this->actingAs($tuAdmin)->patchJson("/api/v1/tata-usaha/service-requests/{$reqId}/process", [
            'status' => 'selesai',
            'notes' => 'Siap diambil atau diunduh PDF.',
        ])->assertOk();

        $token = $procRes->json('data.verify_token');
        $this->assertNotEmpty($token);

        // Student owner can download PDF, unrelated student gets 403
        $pdfRes = $this->actingAs($stuUser1)->get("/api/v1/tata-usaha/service-requests/{$reqId}/pdf");
        $pdfRes->assertOk();
        $this->assertStringContainsString('%PDF', (string) $pdfRes->getContent());

        $this->actingAs($stuUser2)->get("/api/v1/tata-usaha/service-requests/{$reqId}/pdf")->assertStatus(403);

        // Public QR verification returns valid TU payload
        $this->getJson("/api/v1/public/verify/{$token}")
            ->assertOk()
            ->assertJsonPath('data.is_valid', true)
            ->assertJsonPath('data.document_type', 'tata_usaha_service')
            ->assertJsonPath('data.applicant.name', 'Nadia Putri');
    }

    /**
     * ERP-05: Issued TU service certificate freezes school name, principal, and letter metadata
     * so reprinting or verifying after principal/school profile changes preserves original content.
     */
    public function test_erp_05_issued_tu_certificate_snapshot_is_frozen_after_profile_and_principal_change(): void
    {
        $school = School::create(['name' => 'SMP Lab Awal', 'npsn' => '20533099']);
        $tuAdmin = $this->createTuAdmin($school);

        $principalRole = Role::ensureSystemRole('principal', 'Kepala Sekolah');
        $principal = User::create([
            'school_id' => $school->id,
            'username' => 'kepsek_lama',
            'email' => 'kepsek_lama@smplab.sch.id',
            'password_hash' => Hash::make('Password123!'),
            'status' => 'active',
            'must_change_password' => false,
        ]);
        $principal->roles()->attach($principalRole->id);

        $createRes = $this->actingAs($tuAdmin)->postJson('/api/v1/tata-usaha/service-requests', [
            'service_type' => 'surat_keterangan',
            'applicant_name' => 'Budi Santoso',
            'purpose' => 'Beasiswa Prestasi',
        ])->assertCreated();

        $reqId = $createRes->json('data.id');

        $procRes = $this->actingAs($tuAdmin)->patchJson("/api/v1/tata-usaha/service-requests/{$reqId}/process", [
            'status' => 'selesai',
        ])->assertOk();

        $token = $procRes->json('data.verify_token');
        $issuedNumber = $procRes->json('data.issued_letter_number');
        $snapshot = $procRes->json('data.issued_snapshot');

        $this->assertNotEmpty($snapshot);
        $this->assertSame('SMP Lab Awal', $snapshot['school_name']);
        $this->assertSame('kepsek_lama', $snapshot['principal_name']);
        $this->assertSame($issuedNumber, $snapshot['issued_letter_number']);

        // Render PDF before change (Dompdf compress=0 so text is searchable in raw output)
        $pdfBefore = (string) $this->actingAs($tuAdmin)
            ->get("/api/v1/tata-usaha/service-requests/{$reqId}/pdf")
            ->assertOk()
            ->getContent();
        $this->assertStringContainsString('kepsek_lama', $pdfBefore);

        // Mutate school name and replace principal role
        $school->update(['name' => 'SMP Lab Baru']);
        $principal->roles()->detach($principalRole->id);

        $newPrincipal = User::create([
            'school_id' => $school->id,
            'username' => 'kepsek_baru',
            'email' => 'kepsek_baru@smplab.sch.id',
            'password_hash' => Hash::make('Password123!'),
            'status' => 'active',
            'must_change_password' => false,
        ]);
        $newPrincipal->roles()->attach($principalRole->id);

        // Reprint PDF must still contain original principal name and never the new one
        $pdfAfter = (string) $this->actingAs($tuAdmin)
            ->get("/api/v1/tata-usaha/service-requests/{$reqId}/pdf")
            ->assertOk()
            ->getContent();
        $this->assertStringContainsString('kepsek_lama', $pdfAfter);
        $this->assertStringNotContainsString('kepsek_baru', $pdfAfter);

        // Public verification endpoint must still report frozen school name and letter number
        $this->getJson("/api/v1/public/verify/{$token}")
            ->assertOk()
            ->assertJsonPath('data.is_valid', true)
            ->assertJsonPath('data.school_name', 'SMP Lab Awal')
            ->assertJsonPath('data.registration_no', $issuedNumber);

        // Reprocessing with new notes must not alter the frozen PDF notes
        $this->actingAs($tuAdmin)->patchJson("/api/v1/tata-usaha/service-requests/{$reqId}/process", [
            'status' => 'selesai',
            'notes' => 'CATATAN-BARU-TIDAK-BOLEH-MUNCUL',
        ])->assertOk();

        $pdfReprocessed = (string) $this->actingAs($tuAdmin)
            ->get("/api/v1/tata-usaha/service-requests/{$reqId}/pdf")
            ->assertOk()
            ->getContent();
        $this->assertStringNotContainsString('CATATAN-BARU-TIDAK-BOLEH-MUNCUL', $pdfReprocessed);
    }

    /**
     * P0-2: Active DocumentTemplateVersion (paper size, orientation, and body marker) is applied to rendered PDF.
     */
    public function test_p0_active_document_template_applies_to_tu_certificate_pdf(): void
    {
        $school = School::create(['name' => 'SMP Templat Uji', 'npsn' => '20533100']);
        $tuAdmin = $this->createTuAdmin($school);

        $template = DocumentTemplate::create([
            'school_id' => $school->id,
            'domain' => 'surat_tu',
            'doc_type' => 'surat_keterangan_aktif',
            'code' => 'SK-AKTIF-F4',
            'name' => 'Surat Aktif F4',
        ]);

        DocumentTemplateVersion::create([
            'template_id' => $template->id,
            'version_number' => 1,
            'status' => 'active',
            'paper_size' => 'f4',
            'orientation' => 'landscape',
            'layout_json' => ['sections' => []],
            'body_template' => 'PENANDA-TEMPLAT-AKTIF-F4',
            'activated_at' => now(),
        ]);

        $reqRes = $this->actingAs($tuAdmin)->postJson('/api/v1/tata-usaha/service-requests', [
            'service_type' => 'surat_keterangan',
            'applicant_name' => 'Sari Contoh',
            'purpose' => 'Uji Templat F4',
        ])->assertCreated();

        $reqId = $reqRes->json('data.id');

        $this->actingAs($tuAdmin)->patchJson("/api/v1/tata-usaha/service-requests/{$reqId}/process", [
            'status' => 'selesai',
        ])->assertOk();

        $pdf = (string) $this->actingAs($tuAdmin)
            ->get("/api/v1/tata-usaha/service-requests/{$reqId}/pdf")
            ->assertOk()
            ->getContent();

        $this->assertStringContainsString('PENANDA-TEMPLAT-AKTIF-F4', $pdf);
        // F4 landscape MediaBox width ~935.43pt, height ~612.28pt
        $this->assertStringContainsString('935.43', $pdf);
        $this->assertStringContainsString('612.28', $pdf);
    }
}
