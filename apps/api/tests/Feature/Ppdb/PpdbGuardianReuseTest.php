<?php

namespace Tests\Feature\Ppdb;

use App\Models\Applicant;
use App\Models\ApplicantParent;
use App\Models\Guardian;
use App\Models\Permission;
use App\Models\PPDBTrack;
use App\Models\PPDBWave;
use App\Models\Role;
use App\Models\School;
use App\Models\User;
use App\Services\PPDBEnrollmentService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Hash;
use Tests\TestCase;

/**
 * BE-PPDB-08: pemakaian ulang akun wali saat enrollment.
 *
 * Nomor HP/WA yang sama belum tentu orang yang sama. Dua keluarga berbeda boleh memakai
 * nomor kontak identik, dan masing-masing harus punya akun + baris guardian sendiri.
 * Pemakaian ulang hanya sah untuk orang yang sama (saudara kandung).
 */
class PpdbGuardianReuseTest extends TestCase
{
    use RefreshDatabase;

    private School $school;

    private User $adminUser;

    private PPDBWave $wave;

    private PPDBTrack $track;

    protected function setUp(): void
    {
        parent::setUp();
        Cache::flush();

        $this->school = School::create([
            'name' => 'SMP Lab Uji Wali',
            'npsn' => '20539901',
            'address' => 'Jl. Fiktif Uji No. 1',
            'phone' => '0341000099',
            'email' => 'wali@test.local',
        ]);

        $adminRole = Role::firstOrCreate(['code' => 'super_admin'], ['name' => 'Super Admin', 'is_system' => true]);
        foreach (['ppdb.applicant.verify', 'ppdb.selection.run', 'ppdb.applicant.read'] as $permCode) {
            $perm = Permission::firstOrCreate(['code' => $permCode], ['description' => $permCode]);
            $adminRole->permissions()->syncWithoutDetaching([$perm->id]);
        }

        $this->adminUser = User::create([
            'school_id' => $this->school->id,
            'username' => 'admin_wali_'.uniqid(),
            'email' => 'admin_wali_'.uniqid().'@test.local',
            'password_hash' => Hash::make('Password123!'),
            'status' => 'active',
        ]);
        $this->adminUser->roles()->attach($adminRole->id);

        $this->wave = PPDBWave::create([
            'school_id' => $this->school->id,
            'name' => 'Gelombang Uji Wali',
            'open_at' => now()->subDays(5),
            'close_at' => now()->addDays(30),
            'result_publish_at' => now()->addDays(35),
            'status' => 'aktif',
        ]);

        $this->track = PPDBTrack::create([
            'wave_id' => $this->wave->id,
            'code' => 'reguler',
            'name' => 'Jalur Reguler',
            'quota' => 50,
        ]);
    }

    public function test_be_ppdb_08_saudara_kandung_memakai_ulang_satu_baris_guardian(): void
    {
        $phone = '081200001111';
        $parentName = 'Ibu Siti Aminah';

        $kakak = $this->makeApplicant('Ahmad Fauzi', 'REG-WALI-001', $parentName, $phone);
        $adik = $this->makeApplicant('Aisyah Fauzi', 'REG-WALI-002', $parentName, $phone);

        $service = app(PPDBEnrollmentService::class);
        $request = Request::create('/api/v1/ppdb/enroll', 'POST');
        $request->setUserResolver(fn () => $this->adminUser);

        $hasilKakak = $service->enrollApplicant($kakak->id, ['force_enroll' => true], $request);
        $hasilAdik = $service->enrollApplicant($adik->id, ['force_enroll' => true], $request);

        $guardianKakak = $hasilKakak['activation_links'][0]['guardian_id'];
        $guardianAdik = $hasilAdik['activation_links'][0]['guardian_id'];

        // Orang yang sama -> satu baris guardian, satu akun wali, dua siswa terhubung.
        $this->assertSame($guardianKakak, $guardianAdik);
        $this->assertSame(1, Guardian::where('user_id', $hasilKakak['activation_links'][0]['user_id'])->count());
        $this->assertSame(2, Guardian::findOrFail($guardianKakak)->students()->count());
    }

    public function test_be_ppdb_08_nomor_hp_sama_keluarga_berbeda_tetap_terisolasi(): void
    {
        $phone = '081200002222';

        $keluargaA = $this->makeApplicant('Budi Santoso', 'REG-WALI-003', 'Bapak Santoso', $phone);
        $keluargaB = $this->makeApplicant('Citra Dewi', 'REG-WALI-004', 'Bapak Wijaya', $phone);

        $service = app(PPDBEnrollmentService::class);
        $request = Request::create('/api/v1/ppdb/enroll', 'POST');
        $request->setUserResolver(fn () => $this->adminUser);

        $hasilA = $service->enrollApplicant($keluargaA->id, ['force_enroll' => true], $request);
        $hasilB = $service->enrollApplicant($keluargaB->id, ['force_enroll' => true], $request);

        $guardianA = $hasilA['activation_links'][0];
        $guardianB = $hasilB['activation_links'][0];

        $this->assertNotSame($guardianA['guardian_id'], $guardianB['guardian_id']);
        $this->assertNotSame($guardianA['user_id'], $guardianB['user_id']);
        $this->assertSame(1, Guardian::findOrFail($guardianA['guardian_id'])->students()->count());
        $this->assertSame(1, Guardian::findOrFail($guardianB['guardian_id'])->students()->count());
    }

    private function makeApplicant(string $fullName, string $registrationNo, string $parentName, string $phone): Applicant
    {
        $applicant = Applicant::create([
            'wave_id' => $this->wave->id,
            'track_id' => $this->track->id,
            'registration_no' => $registrationNo,
            'nik_enc' => 'NIK-FIKTIF-'.$registrationNo,
            'full_name' => $fullName,
            'birth_date' => '2012-01-15',
            'status' => 'selected',
            'decision' => 'diterima',
            'step_data' => ['personal' => ['gender' => 'L']],
        ]);

        ApplicantParent::create([
            'applicant_id' => $applicant->id,
            'parent_type' => 'ibu',
            'name' => $parentName,
            'phone' => $phone,
            'whatsapp_number' => $phone,
            'is_primary_contact' => true,
        ]);

        return $applicant;
    }
}
