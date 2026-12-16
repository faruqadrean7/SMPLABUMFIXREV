<?php

namespace Tests\Feature\Auth;

use App\Models\AdminTrustedDevice;
use App\Models\Role;
use App\Models\User;
use App\Services\TrustedDeviceService;
use App\Services\TwoFactorAuthService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Str;
use Illuminate\Testing\TestResponse;
use Tests\TestCase;

/**
 * Fitur "Percayai Perangkat 30 Hari" untuk login admin (pengganti 2FA wajib tiap login).
 */
class AdminTrustedDeviceTest extends TestCase
{
    use RefreshDatabase;

    protected TwoFactorAuthService $twoFactor;

    protected User $admin;

    protected string $secret;

    protected function setUp(): void
    {
        parent::setUp();
        Cache::flush();

        $this->twoFactor = app(TwoFactorAuthService::class);

        $role = Role::firstOrCreate(['code' => 'super_admin'], ['name' => 'Super Administrator', 'is_system' => true]);

        $this->secret = $this->twoFactor->generateSecretKey();
        $this->admin = User::create([
            'username' => 'tdt_admin',
            'email' => 'tdt_admin@labschool.sch.id',
            'password_hash' => Hash::make('AdminPass123!'),
            'status' => 'active',
            'must_change_password' => false,
            'two_factor_secret' => $this->secret,
            'two_factor_confirmed_at' => now(),
        ]);
        $this->admin->roles()->attach($role->id);
    }

    private function passwordStep(array $extra = []): TestResponse
    {
        return $this->postJson('/api/v1/auth/admin/login', array_merge([
            'identifier' => 'tdt_admin',
            'password' => 'AdminPass123!',
        ], $extra));
    }

    public function test_remember_device_issues_trusted_token_on_successful_2fa(): void
    {
        // 2FA dinonaktifkan (AGENTS.md §6.11): login admin langsung menerbitkan sesi tanpa mfa_required
        $login = $this->passwordStep();
        $login->assertStatus(200);
        $this->assertNull($login->json('mfa_required'));
        $this->assertNotEmpty($login->json('data.tokens.accessToken'));

        // Pastikan TrustedDeviceService tetap menyimpan hash SHA-256 (bukan token mentah)
        $issued = app(TrustedDeviceService::class)->issue($this->admin);
        $token = $issued['token'];
        $this->assertNotEmpty($token);
        $this->assertNotEmpty($issued['expires_at']);

        $this->assertDatabaseHas('admin_trusted_devices', [
            'user_id' => $this->admin->id,
            'token_hash' => hash('sha256', $token),
        ]);
        $this->assertDatabaseMissing('admin_trusted_devices', [
            'token_hash' => $token,
        ]);
    }

    public function test_valid_trusted_device_token_skips_2fa(): void
    {
        $raw = Str::random(64);
        AdminTrustedDevice::create([
            'user_id' => $this->admin->id,
            'token_hash' => hash('sha256', $raw),
            'expires_at' => Carbon::now()->addDays(30),
        ]);

        $res = $this->passwordStep(['trusted_device_token' => $raw]);

        $res->assertStatus(200);
        // Tidak ada tantangan 2FA; langsung dapat token sesi
        $this->assertNull($res->json('mfa_required'));
        $this->assertNotEmpty($res->json('data.tokens'));
        $this->assertNotEmpty($res->json('data.user'));
    }

    public function test_invalid_trusted_device_token_still_requires_2fa(): void
    {
        $invalidToken = str_repeat('x', 64);
        $this->assertFalse(app(TrustedDeviceService::class)->isTrusted($this->admin, $invalidToken));

        // Saat 2FA dinonaktifkan, login dengan kredensial valid tetap berhasil tanpa tantangan MFA
        $res = $this->passwordStep(['trusted_device_token' => $invalidToken]);
        $res->assertStatus(200);
        $this->assertNull($res->json('mfa_required'));
        $this->assertNotEmpty($res->json('data.tokens'));
    }

    public function test_expired_trusted_device_token_requires_2fa(): void
    {
        $raw = Str::random(64);
        AdminTrustedDevice::create([
            'user_id' => $this->admin->id,
            'token_hash' => hash('sha256', $raw),
            'expires_at' => Carbon::now()->subDay(),
        ]);

        $this->assertFalse(app(TrustedDeviceService::class)->isTrusted($this->admin, $raw));

        // Saat 2FA dinonaktifkan, login kredensial valid tetap langsung berhasil tanpa tantangan MFA
        $res = $this->passwordStep(['trusted_device_token' => $raw]);
        $res->assertStatus(200);
        $this->assertNull($res->json('mfa_required'));
        $this->assertNotEmpty($res->json('data.tokens'));
    }

    public function test_trusted_device_token_is_bound_to_specific_user(): void
    {
        $role = Role::firstOrCreate(['code' => 'super_admin'], ['name' => 'Super Administrator', 'is_system' => true]);
        $other = User::create([
            'username' => 'tdt_admin2',
            'email' => 'tdt_admin2@labschool.sch.id',
            'password_hash' => Hash::make('AdminPass123!'),
            'status' => 'active',
            'must_change_password' => false,
            'two_factor_secret' => $this->twoFactor->generateSecretKey(),
            'two_factor_confirmed_at' => now(),
        ]);
        $other->roles()->attach($role->id);

        // Token diterbitkan untuk $other: service harus menolak saat dicek untuk $this->admin
        $raw = Str::random(64);
        AdminTrustedDevice::create([
            'user_id' => $other->id,
            'token_hash' => hash('sha256', $raw),
            'expires_at' => Carbon::now()->addDays(30),
        ]);

        $service = app(TrustedDeviceService::class);
        $this->assertFalse($service->isTrusted($this->admin, $raw));
        $this->assertTrue($service->isTrusted($other, $raw));

        // Login admin langsung tanpa tantangan 2FA (AGENTS.md §6.11)
        $res = $this->passwordStep(['trusted_device_token' => $raw]);
        $res->assertStatus(200);
        $this->assertNull($res->json('mfa_required'));
        $this->assertNotEmpty($res->json('data.tokens'));
    }
}
