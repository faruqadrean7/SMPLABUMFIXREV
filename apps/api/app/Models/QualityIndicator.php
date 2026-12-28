<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\SoftDeletes;

class QualityIndicator extends Model
{
    use HasUuids, SoftDeletes;

    protected $table = 'quality_indicators';

    protected $fillable = [
        'school_id',
        'instrument_version',
        'code',
        'title',
        'standard_group',
        'owner_name',
        'status',
    ];

    public function school(): BelongsTo
    {
        return $this->belongsTo(School::class, 'school_id');
    }

    public function evidences(): HasMany
    {
        return $this->hasMany(QualityEvidence::class, 'indicator_id')->orderByDesc('created_at');
    }

    public function findings(): HasMany
    {
        return $this->hasMany(QualityFinding::class, 'indicator_id')->orderByDesc('created_at');
    }
}
