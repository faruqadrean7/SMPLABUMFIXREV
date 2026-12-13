<?php

namespace Tests\Feature\Facilities;

use App\Models\LibraryBook;
use App\Models\Permission;
use App\Models\Role;
use App\Models\School;
use App\Models\Student;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Tests\TestCase;

class LibraryWorkspaceTest extends TestCase
{
    use RefreshDatabase;

    private function createUserWithPermissions(School $school, string $roleCode, array $permCodes, string $username): User
    {
        $role = Role::ensureSystemRole($roleCode, ucfirst($roleCode));
        foreach ($permCodes as $code) {
            $perm = Permission::firstOrCreate(['code' => $code], ['description' => $code]);
            $role->permissions()->syncWithoutDetaching([$perm->id]);
        }

        $user = User::create([
            'school_id' => $school->id,
            'username' => $username,
            'email' => "{$username}@smplab.sch.id",
            'password_hash' => Hash::make('Password123!'),
            'status' => 'active',
            'must_change_password' => false,
        ]);
        $user->roles()->attach($role->id);

        return $user;
    }

    private function createLibrarian(School $school, string $suffix = '1'): User
    {
        return $this->createUserWithPermissions(
            $school,
            'librarian',
            ['library.book.manage'],
            'librarian_test_'.$suffix
        );
    }

    public function test_library_requires_auth_and_blocks_facility_asset_only_writes(): void
    {
        $this->getJson('/api/v1/perpustakaan/literacy-report')->assertStatus(401);

        $school = School::create(['name' => 'SMP LAB Malang', 'npsn' => '20533001']);
        $guest = $this->createUserWithPermissions($school, 'guest', [], 'guest_lib_403');
        $this->actingAs($guest)->getJson('/api/v1/perpustakaan/literacy-report')->assertStatus(403);

        // User yang hanya memiliki facility.asset.manage TIDAK boleh mutasi data Perpustakaan
        $sarprasOnly = $this->createUserWithPermissions(
            $school,
            'sarpras_viewer_lib',
            ['facility.asset.manage'],
            'sarpras_lib_ro'
        );

        $this->actingAs($sarprasOnly)->getJson('/api/v1/perpustakaan/literacy-report')->assertStatus(200);
        $this->actingAs($sarprasOnly)->postJson('/api/v1/perpustakaan/categories', [
            'ddc_code' => '100', 'name' => 'Filsafat',
        ])->assertStatus(403);
        $this->actingAs($sarprasOnly)->postJson('/api/v1/perpustakaan/members', [
            'full_name' => 'Test Member',
        ])->assertStatus(403);
        $this->actingAs($sarprasOnly)->postJson('/api/v1/perpustakaan/ebooks', [
            'title' => 'Ilegal Ebook',
        ])->assertStatus(403);
        $this->actingAs($sarprasOnly)->postJson('/api/v1/perpustakaan/loans', [
            'book_id' => '00000000-0000-0000-0000-000000000001',
            'borrower_id' => $sarprasOnly->id,
            'due_date' => '2026-12-20',
        ])->assertStatus(403);
    }

    public function test_library_categories_members_ebooks_circulation_fines_and_literacy_report(): void
    {
        $school = School::create(['name' => 'SMP LAB Malang', 'npsn' => '20533001']);
        $admin = $this->createLibrarian($school);

        // Book catalog item to enrich category counts & circulation
        $book = LibraryBook::create([
            'school_id' => $school->id,
            'title' => 'IPA Terpadu Kelas VII',
            'author' => 'Dr. Siti Rahma',
            'isbn' => '978-602-0001',
            'category' => 'Ilmu Pengetahuan Alam',
            'book_type' => 'fisik',
            'stock' => 4,
        ]);

        // Category CRUD + enriched books_count
        $catRes = $this->actingAs($admin)->postJson('/api/v1/perpustakaan/categories', [
            'ddc_code' => '500',
            'name' => 'Ilmu Pengetahuan Alam',
        ])->assertStatus(201);

        $this->actingAs($admin)->getJson('/api/v1/perpustakaan/categories')
            ->assertStatus(200)
            ->assertJsonPath('data.0.books_count', 1)
            ->assertJsonPath('data.0.total_copies', 4);

        $this->actingAs($admin)->patchJson('/api/v1/perpustakaan/categories/'.$catRes->json('data.id'), [
            'description' => 'Sains alam dan eksperimen',
        ])->assertStatus(200);

        // Student + Member registration & deduplication
        $borrowerUser = User::create([
            'school_id' => $school->id,
            'username' => 'siswa_citra',
            'email' => 'citra@smplab.sch.id',
            'password_hash' => Hash::make('Password123!'),
            'status' => 'active',
            'must_change_password' => false,
        ]);

        $student = Student::create([
            'school_id' => $school->id,
            'user_id' => $borrowerUser->id,
            'nis' => '26101',
            'nisn' => '0099110001',
            'nik_enc' => 'enc_3578010101012611',
            'full_name' => 'Citra Dewi',
            'gender' => 'P',
            'birth_place' => 'Malang',
            'birth_date' => '2012-05-10',
            'entry_date' => '2026-07-15',
            'status' => 'active',
        ]);

        $memRes = $this->actingAs($admin)->postJson('/api/v1/perpustakaan/members', [
            'student_id' => $student->id,
            'full_name' => 'Citra Dewi',
            'member_type' => 'siswa',
        ])->assertStatus(201);
        $this->assertStringStartsWith('LIB-', $memRes->json('data.member_no'));

        // Duplicate student_id -> 422
        $this->actingAs($admin)->postJson('/api/v1/perpustakaan/members', [
            'student_id' => $student->id,
            'full_name' => 'Citra Dewi',
        ])->assertStatus(422);

        // Ebook URL validation (reject javascript:) + safe URL + read increment
        $this->actingAs($admin)->postJson('/api/v1/perpustakaan/ebooks', [
            'title' => 'E-Book Berbahaya',
            'file_url' => 'javascript:alert(1)',
        ])->assertStatus(422);

        $ebRes = $this->actingAs($admin)->postJson('/api/v1/perpustakaan/ebooks', [
            'title' => 'Panduan Literasi Digital SMP',
            'author' => 'Tim Literasi UM',
            'category' => 'Teknologi',
            'file_url' => 'https://library.labschool.sch.id/literasi-digital.pdf',
        ])->assertStatus(201);

        $this->actingAs($admin)->postJson('/api/v1/perpustakaan/ebooks/'.$ebRes->json('data.id').'/read')
            ->assertStatus(200)
            ->assertJsonPath('data.read_count', 1);

        // Direct Loan creation, overdue return calculation, and fine payment
        $loanRes = $this->actingAs($admin)->postJson('/api/v1/perpustakaan/loans', [
            'book_id' => $book->id,
            'borrower_id' => $borrowerUser->id,
            'loan_date' => '2026-12-01',
            'due_date' => '2026-12-05',
        ])->assertStatus(201)->assertJsonPath('data.status', 'dipinjam');

        $this->actingAs($admin)->patchJson('/api/v1/perpustakaan/loans/'.$loanRes->json('data.id').'/return', [
            'returned_at' => '2026-12-10',
        ])->assertStatus(200)
            ->assertJsonPath('data.fine_amount', 5000)
            ->assertJsonPath('data.fine_paid', false);

        $this->actingAs($admin)->getJson('/api/v1/perpustakaan/loan-history?fines_only=1')
            ->assertStatus(200)
            ->assertJsonCount(1, 'data');

        $this->actingAs($admin)->patchJson('/api/v1/perpustakaan/loans/'.$loanRes->json('data.id').'/pay-fine')
            ->assertStatus(200)
            ->assertJsonPath('data.fine_paid', true);

        // Literacy report
        $this->actingAs($admin)->getJson('/api/v1/perpustakaan/literacy-report')
            ->assertStatus(200)
            ->assertJsonPath('data.categories_total', 1)
            ->assertJsonPath('data.members_total', 1)
            ->assertJsonPath('data.ebooks_total', 1)
            ->assertJsonPath('data.ebooks_reads_total', 1)
            ->assertJsonPath('data.loans_total', 1)
            ->assertJsonPath('data.unpaid_fines_total', 0);
    }

    public function test_library_multi_tenant_isolation(): void
    {
        $schoolA = School::create(['name' => 'SMP LAB A', 'npsn' => '20533001']);
        $schoolB = School::create(['name' => 'SMP LAB B', 'npsn' => '20533002']);

        $adminA = $this->createLibrarian($schoolA, 'a');
        $adminB = $this->createLibrarian($schoolB, 'b');

        $studentA = Student::create([
            'school_id' => $schoolA->id,
            'nis' => '26501',
            'nisn' => '0099551101',
            'nik_enc' => 'enc_3578010101012651',
            'full_name' => 'Siswa A',
            'gender' => 'L',
            'birth_place' => 'Malang',
            'birth_date' => '2012-01-10',
            'entry_date' => '2026-07-15',
            'status' => 'active',
        ]);

        $catA = $this->actingAs($adminA)->postJson('/api/v1/perpustakaan/categories', [
            'ddc_code' => '000',
            'name' => 'Komputer',
        ])->assertStatus(201);

        // Admin B tidak boleh mengakses atau mengubah kategori/siswa Sekolah A (404)
        $this->actingAs($adminB)->getJson('/api/v1/perpustakaan/categories')
            ->assertStatus(200)
            ->assertJsonCount(0, 'data');

        $this->actingAs($adminB)->patchJson('/api/v1/perpustakaan/categories/'.$catA->json('data.id'), [
            'name' => 'Retas',
        ])->assertStatus(404);

        $this->actingAs($adminB)->postJson('/api/v1/perpustakaan/members', [
            'student_id' => $studentA->id,
            'full_name' => 'Siswa A',
        ])->assertStatus(404);
    }
}
