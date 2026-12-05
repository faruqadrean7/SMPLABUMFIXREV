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
        'request_no',
        'service_type',
        'applicant_name',
        'applicant_role',
        'applicant_identifier',
        'purpose',
        'copies_count',
        'issued_letter_number',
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
            'processed_at' => 'datetime',
        ];
    }

    public function file(): BelongsTo
    {
        return $this->belongsTo(File::class, 'file_id');
    }
}
