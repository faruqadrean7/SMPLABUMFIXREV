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
        'data_verified_at',
        'data_verified_by',
    ];

    protected function casts(): array
    {
        return [
            'confirmed_at' => 'datetime',
            'payment_amount' => 'decimal:2',
            'payment_verified_at' => 'datetime',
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
}
