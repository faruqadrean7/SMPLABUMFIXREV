<?php

namespace App\Services\Integration;

use App\Models\DapodikImport;
use App\Models\PaymentProviderSetting;
use Illuminate\Database\QueryException;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * Read-only health overview for external integrations. It deliberately reports
 * configuration and last-known activity, never secrets or provider payloads.
 */
class IntegrationStatusService
{
    public function summary(Request $request): array
    {
        $schoolId = $request->user()?->school_id;

        return [
            'generated_at' => now()->toIso8601String(),
            'integrations' => [
                $this->dapodik($schoolId),
                $this->payments($schoolId),
                $this->whatsapp(),
                $this->attendance($schoolId),
                $this->storage(),
                $this->cbt(),
                $this->queue(),
            ],
        ];
    }

    private function dapodik(?string $schoolId): array
    {
        $last = null;
        if (Schema::hasTable('dapodik_imports')) {
            $last = DapodikImport::query()
                ->when($schoolId, fn ($q) => $q->where('school_id', $schoolId))
                ->latest('created_at')->first();
        }

        return [
            'key' => 'dapodik',
            'label' => 'Dapodik',
            'status' => $last ? 'ready_for_review' : 'not_configured',
            'mode' => 'manual_file_reconciliation',
            'last_activity_at' => $last?->created_at?->toIso8601String(),
            'detail' => $last ? 'Impor terakhir tersedia untuk rekonsiliasi.' : 'Unggah ekspor resmi Dapodik untuk memulai rekonsiliasi.',
        ];
    }

    private function payments(?string $schoolId): array
    {
        $configured = false;
        if (Schema::hasTable('payment_provider_settings')) {
            $configured = PaymentProviderSetting::query()
                ->where('is_active', true)
                ->when($schoolId, fn ($q) => $q->where(fn ($s) => $s->where('school_id', $schoolId)->orWhereNull('school_id')))
                ->exists();
        }

        return [
            'key' => 'payments',
            'label' => 'Pembayaran',
            'status' => $configured ? 'ready' : 'not_configured',
            'mode' => config('services.payments.webhook_secret') ? 'provider_settings_and_signed_webhook' : 'provider_settings_and_manual_verification',
            'last_activity_at' => null,
            'detail' => $configured
                ? (config('services.payments.webhook_secret') ? 'Instruksi/provider aktif dan signed webhook tersedia.' : 'Instruksi/provider aktif tersedia; signed webhook belum dikonfigurasi.')
                : 'Belum ada instruksi/provider pembayaran aktif.',
        ];
    }

    private function whatsapp(): array
    {
        $endpoint = trim((string) config('services.whatsapp.endpoint'));
        $token = trim((string) config('services.whatsapp.token'));

        return [
            'key' => 'whatsapp',
            'label' => 'WhatsApp',
            'status' => $endpoint !== '' && $token !== '' ? 'ready' : 'not_configured',
            'mode' => 'gateway',
            'last_activity_at' => null,
            'detail' => $endpoint !== '' && $token !== '' ? 'Gateway dan token tersedia.' : 'Gateway/token belum lengkap; pesan tidak akan dilabeli terkirim.',
        ];
    }

    private function attendance(?string $schoolId): array
    {
        $last = null;
        if (Schema::hasTable('attendance_scan_logs')) {
            $last = DB::table('attendance_scan_logs')
                ->when($schoolId && Schema::hasColumn('attendance_scan_logs', 'school_id'), fn ($q) => $q->where('school_id', $schoolId))
                ->latest('created_at')->value('created_at');
        }

        return [
            'key' => 'attendance_devices',
            'label' => 'Perangkat Absensi',
            'status' => $last ? 'ready' : 'not_configured',
            'mode' => 'scan_logs_and_qr',
            'last_activity_at' => $last ? (string) $last : null,
            'detail' => $last ? 'Log scan terakhir tersedia.' : 'Belum ada log scan perangkat.',
        ];
    }

    private function storage(): array
    {
        $disk = (string) config('filesystems.default', 'local');
        $driver = (string) config("filesystems.disks.{$disk}.driver", 'local');

        return [
            'key' => 'storage',
            'label' => 'Storage Dokumen',
            'status' => in_array($driver, ['s3', 'local'], true) ? 'ready' : 'not_configured',
            'mode' => $driver,
            'last_activity_at' => null,
            'detail' => $driver === 's3' ? 'Object storage aktif.' : 'Storage lokal aktif; siapkan S3/MinIO sebelum produksi multi-server.',
        ];
    }

    private function cbt(): array
    {
        $endpoint = trim((string) env('CBT_LARAVEL_BASE_URL'));
        $token = trim((string) env('CBT_LARAVEL_SERVICE_TOKEN'));
        $receiptTable = Schema::hasTable('cbt_grade_sync_receipts');
        $lockTable = Schema::hasTable('cbt_access_controls');

        return [
            'key' => 'cbt_rust',
            'label' => 'CBT Rust ↔ ERP',
            'status' => $endpoint !== '' && $token !== '' && $receiptTable && $lockTable ? 'ready' : 'incomplete',
            'mode' => 'private_api_and_idempotent_receipts',
            'last_activity_at' => null,
            'detail' => $endpoint !== '' && $token !== '' && $receiptTable && $lockTable ? 'Endpoint, token, receipt, dan access-lock tersedia.' : 'Periksa endpoint/token CBT serta migrasi tabel lock/receipt.',
        ];
    }

    private function queue(): array
    {
        try {
            $failed = Schema::hasTable('failed_jobs') ? (int) DB::table('failed_jobs')->count() : 0;

            return [
                'key' => 'queue',
                'label' => 'Queue & Worker',
                'status' => Schema::hasTable('jobs') ? ($failed > 0 ? 'attention' : 'ready') : 'not_configured',
                'mode' => (string) config('queue.default', 'sync'),
                'last_activity_at' => null,
                'detail' => $failed > 0 ? "{$failed} job gagal perlu ditinjau." : 'Queue tersedia tanpa job gagal terdeteksi.',
            ];
        } catch (QueryException) {
            return [
                'key' => 'queue', 'label' => 'Queue & Worker', 'status' => 'attention',
                'mode' => (string) config('queue.default', 'unknown'), 'last_activity_at' => null,
                'detail' => 'Tabel queue tidak dapat dibaca.',
            ];
        }
    }
}
