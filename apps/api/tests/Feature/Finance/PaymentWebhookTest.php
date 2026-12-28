<?php

namespace Tests\Feature\Finance;

use App\Models\Invoice;
use App\Models\Payment;
use App\Models\PaymentWebhookEvent;
use App\Services\Finance\PaymentWebhookService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Tests\TestCase;

class PaymentWebhookTest extends TestCase
{
    use RefreshDatabase;

    public function test_payment_webhook_is_idempotent_and_marks_invoice_paid(): void
    {
        $studentId = (string) Str::uuid();
        DB::table('students')->insert([
            'id' => $studentId,
            'nis' => 'WEBHOOK-001',
            'nisn' => 'WEBHOOK-NISN-001',
            'nik_enc' => 'encrypted-test-value',
            'full_name' => 'Siswa Uji Webhook',
            'gender' => 'L',
            'birth_place' => 'Malang',
            'birth_date' => '2012-01-01',
            'entry_date' => '2025-07-01',
            'status' => 'aktif',
            'created_at' => now(),
            'updated_at' => now(),
        ]);
        $invoice = Invoice::create([
            'student_id' => $studentId,
            'invoice_number' => 'INV-WEBHOOK-001',
            'total_amount' => 100000,
            'paid_amount' => 0,
            'due_date' => now()->addDays(14)->toDateString(),
            'status' => 'belum_bayar',
        ]);
        $payload = [
            'event_id' => 'evt-payment-001',
            'status' => 'paid',
            'invoice_number' => $invoice->invoice_number,
            'amount' => 100000,
        ];

        $service = app(PaymentWebhookService::class);
        $first = $service->process('test-provider', $payload);
        $second = $service->process('test-provider', $payload);

        $this->assertSame('processed', $first['status']);
        $this->assertSame('duplicate', $second['status']);
        $this->assertSame('lunas', $invoice->fresh()->status);
        $this->assertSame(1, Payment::where('external_reference', 'evt-payment-001')->count());
        $this->assertSame(1, PaymentWebhookEvent::where('event_id', 'evt-payment-001')->count());
    }
}
