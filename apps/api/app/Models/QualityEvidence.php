<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class QualityEvidence extends Model
{
    use HasUuids;

    protected $table = 'quality_evidences';

    protected $fillable = [
        'indicator_id',
        'title',
        'source_type',
        'source_id',
        'source_revision',
        'expires_at',
        'status',
        'review_note',
        'submitted_by',
        'verified_by',
        'verified_at',
    ];

    protected function casts(): array
    {
        return [
            'expires_at' => 'date:Y-m-d',
            'verified_at' => 'datetime',
        ];
    }

    public function indicator(): BelongsTo
    {
        return $this->belongsTo(QualityIndicator::class, 'indicator_id');
    }
}
