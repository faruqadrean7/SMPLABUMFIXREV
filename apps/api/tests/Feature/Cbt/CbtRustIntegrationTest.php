<?php

namespace Tests\Feature\Cbt;

use App\Models\CbtAccessControl;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Str;
use Tests\TestCase;

class CbtRustIntegrationTest extends TestCase
{
    use RefreshDatabase;

    public function test_private_integration_channel_requires_service_token(): void
    {
        config(['services.cbt.rust_service_token' => 'integration-secret']);

        $this->getJson('/api/v1/internal/cbt/access-locks')->assertStatus(401);
    }

    public function test_rust_can_pull_school_access_locks_with_service_token(): void
    {
        config(['services.cbt.rust_service_token' => 'integration-secret']);
        $schoolId = (string) Str::uuid();
        CbtAccessControl::create([
            'school_id' => $schoolId,
            'is_locked' => true,
            'lock_reason' => 'Ujian belum dimulai.',
            'locked_at' => now(),
        ]);

        $this->withToken('integration-secret')
            ->getJson('/api/v1/internal/cbt/access-locks')
            ->assertOk()
            ->assertJsonPath('data.data.0.school_id', $schoolId)
            ->assertJsonPath('data.data.0.is_locked', true);
    }

    public function test_grade_sync_requires_idempotency_key_even_for_service_calls(): void
    {
        config(['services.cbt.rust_service_token' => 'integration-secret']);

        $this->withToken('integration-secret')
            ->postJson('/api/v1/internal/cbt/grade-sync', [
                'job_id' => (string) Str::uuid(),
                'exam_id' => (string) Str::uuid(),
                'school_id' => (string) Str::uuid(),
                'result_version' => 1,
                'items' => [],
            ])
            ->assertStatus(422);
    }
}
