<?php

namespace App\Services\Finance;

use App\Models\Invoice;
use App\Models\Payment;
use App\Models\PaymentWebhookEvent;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Symfony\Component\HttpKernel\Exception\HttpException;

class PaymentWebhookService
{
    /**
     * Accepts a provider-normalised payload while retaining the original payload
     * for audit. Provider adapters can map Midtrans/Xendit/etc. into this shape.
     */
    public function process(string $provider, array $payload): array
    {
        $eventId = trim((string) ($payload['event_id'] ?? $payload['id'] ?? ''));
        if ($eventId === '') {
            throw new HttpException(422, 'Event pembayaran tidak memiliki event_id.');
        }

        $event = PaymentWebhookEvent::query()->firstOrCreate(
            ['provider' => $provider, 'event_id' => $eventId],
            [
                'event_type' => $payload['event_type'] ?? $payload['type'] ?? null,
                'status' => 'received',
                'payload' => $payload,
            ]
        );

        if ($event->status === 'processed') {
            return ['status' => 'duplicate', 'event_id' => $eventId];
        }

        return DB::transaction(function () use ($event, $payload, $provider, $eventId) {
            $status = strtolower(trim((string) ($payload['status'] ?? '')));
            $externalReference = trim((string) ($payload['external_reference'] ?? $payload['order_id'] ?? $payload['invoice_number'] ?? ''));
            $amount = (int) round((float) ($payload['amount'] ?? 0));

            if (! in_array($status, ['paid', 'settlement', 'settled', 'success'], true)) {
                $event->update(['status' => 'ignored', 'processed_at' => now()]);

                return ['status' => 'ignored', 'event_id' => $eventId];
            }

            if ($externalReference === '' || $amount <= 0) {
                $event->update(['status' => 'failed', 'error' => 'external_reference dan amount wajib tersedia.']);
                throw new HttpException(422, 'Payload pembayaran tidak lengkap.');
            }

            $invoice = Invoice::query()
                ->where('invoice_number', $externalReference)
                ->orWhere('va_number', $externalReference)
                ->lockForUpdate()
                ->first();

            if (! $invoice) {
                $event->update(['status' => 'failed', 'error' => 'Tagihan tidak ditemukan.']);
                throw new HttpException(404, 'Tagihan pembayaran tidak ditemukan.');
            }

            $payment = Payment::query()->where('external_reference', $eventId)->first();
            if (! $payment) {
                $payment = Payment::create([
                    'id' => (string) Str::uuid(),
                    'school_id' => $invoice->school_id,
                    'invoice_id' => $invoice->id,
                    'amount' => $amount,
                    'channel' => $provider,
                    'external_reference' => $eventId,
                    'payment_date' => $payload['paid_at'] ?? now()->toDateString(),
                    'status' => 'terverifikasi',
                    'verified_at' => now(),
                ]);
            }

            $invoice->recalculatePaidAmountAndStatus();
            $event->update(['status' => 'processed', 'processed_at' => now(), 'error' => null]);

            return [
                'status' => 'processed',
                'event_id' => $eventId,
                'payment_id' => $payment->id,
                'invoice_id' => $invoice->id,
            ];
        });
    }
}
