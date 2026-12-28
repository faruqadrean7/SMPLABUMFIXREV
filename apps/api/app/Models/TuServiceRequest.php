<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\SoftDeletes;

class TuServiceRequest extends Model
{
    use HasUuids, SoftDeletes;

    protected $table = 'tu_service_requests';

    protected $fillable = [
        'school_id',
        'requested_by',
        'request_no',
        'service_type',
        'applicant_name',
        'applicant_role',
        'applicant_identifier',
        'purpose',
        'copies_count',
        'issued_letter_number',
        'verify_token',
        'issued_snapshot',
        'status',
        'notes',
        'file_id',
        'processed_by',
        'processed_at',
    ];

    protected function casts(): array
    {
        return [
            'copies_count' => 'integer',
            'issued_snapshot' => 'array',
            'processed_at' => 'datetime',
        ];
    }

    public function file(): BelongsTo
    {
        return $this->belongsTo(File::class, 'file_id');
    }

    public function requester(): BelongsTo
    {
        return $this->belongsTo(User::class, 'requested_by');
    }

    public function processor(): BelongsTo
    {
        return $this->belongsTo(User::class, 'processed_by');
    }
}
