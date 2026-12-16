<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class PPDBReRegistration extends Model
{
    use HasFactory, HasUuids;

    protected $table = 'ppdb_re_registrations';

    protected $fillable = [
        'applicant_id',
        'confirmed_at',
        'status',
        'notes',
        'payment_proof_file_id',
        'payment_amount',
        'payment_status',
        'payment_verified_at',
        'payment_verified_by',
        'payment_reject_reason',
        'dpp_amount',
        'dpp_proof_file_id',
        'dpp_paid_verified',
        'dpp_status',
        'dpp_receipt_no',
        'dpp_verified_at',
        'dpp_verified_by',
        'dpp_reject_reason',
        'uniform_amount',
        'uniform_proof_file_id',
        'uniform_paid_verified',
        'uniform_status',
        'uniform_receipt_no',
        'uniform_verified_at',
        'uniform_verified_by',
        'uniform_reject_reason',
        'data_verified_at',
        'data_verified_by',
    ];

    protected function casts(): array
    {
        return [
            'confirmed_at' => 'datetime',
            'payment_amount' => 'decimal:2',
            'payment_verified_at' => 'datetime',
            'dpp_amount' => 'decimal:2',
            'dpp_paid_verified' => 'boolean',
            'dpp_verified_at' => 'datetime',
            'uniform_amount' => 'decimal:2',
            'uniform_paid_verified' => 'boolean',
            'uniform_verified_at' => 'datetime',
            'data_verified_at' => 'datetime',
        ];
    }

    public function applicant(): BelongsTo
    {
        return $this->belongsTo(Applicant::class);
    }

    public function paymentProofFile(): BelongsTo
    {
        return $this->belongsTo(File::class, 'payment_proof_file_id');
    }

    public function dppProofFile(): BelongsTo
    {
        return $this->belongsTo(File::class, 'dpp_proof_file_id');
    }

    public function uniformProofFile(): BelongsTo
    {
        return $this->belongsTo(File::class, 'uniform_proof_file_id');
    }
}
