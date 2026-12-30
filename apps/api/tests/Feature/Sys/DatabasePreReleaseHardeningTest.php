<?php

namespace Tests\Feature\Sys;

use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Config;
use Tests\TestCase;

class DatabasePreReleaseHardeningTest extends TestCase
{
    use RefreshDatabase;

    public function test_kbm_journal_migration_uses_valid_str_import_without_typo(): void
    {
        $path = database_path('migrations/2026_12_20_000001_harden_kbm_journal_identity_and_archive_duplicates.php');
        $source = file_get_contents($path);

        $this->assertNotFalse($source);
        $this->assertStringNotContainsString('IlluminateSupportStr', $source);
        $this->assertStringContainsString('use Illuminate\\Support\\Str;', $source);
        $this->assertStringContainsString('Str::uuid()', $source);
    }

    public function test_env_example_has_single_consistent_redis_runtime_config(): void
    {
        $path = base_path('.env.example');
        $lines = file($path, FILE_IGNORE_NEW_LINES | FILE_SKIP_EMPTY_LINES);

        $this->assertIsArray($lines);

        $keys = ['SESSION_DRIVER', 'CACHE_STORE', 'QUEUE_CONNECTION'];
        $found = [];

        foreach ($lines as $line) {
            $trimmed = trim($line);
            if ($trimmed === '' || str_starts_with($trimmed, '#') || ! str_contains($trimmed, '=')) {
                continue;
            }
            [$k, $v] = explode('=', $trimmed, 2);
            $k = trim($k);
            if (in_array($k, $keys, true)) {
                $found[$k][] = trim($v);
            }
        }

        foreach ($keys as $key) {
            $this->assertArrayHasKey($key, $found, "Key {$key} harus ada di .env.example");
            $this->assertCount(1, $found[$key], "Key {$key} tidak boleh duplikat di .env.example");
            $this->assertSame('redis', $found[$key][0], "Key {$key} harus bernilai redis secara default di .env.example");
        }
    }

    public function test_db_audit_pre_release_command_passes_on_clean_database(): void
    {
        $this->artisan('db:audit-pre-release')
            ->assertExitCode(0);
    }

    public function test_db_audit_pre_release_strict_redis_checks_runtime_drivers(): void
    {
        Config::set('cache.default', 'array');
        Config::set('session.driver', 'array');
        Config::set('queue.default', 'sync');

        $this->artisan('db:audit-pre-release', ['--strict-redis' => true])
            ->assertExitCode(1);

        Config::set('cache.default', 'redis');
        Config::set('session.driver', 'redis');
        Config::set('queue.default', 'redis');

        $this->artisan('db:audit-pre-release', ['--strict-redis' => true])
            ->assertExitCode(0);
    }
}
