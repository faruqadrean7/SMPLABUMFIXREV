<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class QualityFinding extends Model
{
    use HasUuids;

    protected $table = 'quality_findings';

    protected $fillable = [
        'indicator_id',
        'program_id',
        'title',
        'description',
        'severity',
        'status',
        'action_plan',
        'due_date',
        'closed_at',
        'created_by',
    ];

    protected function casts(): array
    {
        return [
            'due_date' => 'date:Y-m-d',
            'closed_at' => 'datetime',
        ];
    }

    public function indicator(): BelongsTo
    {
        return $this->belongsTo(QualityIndicator::class, 'indicator_id');
    }

    public function program(): BelongsTo
    {
        return $this->belongsTo(PlanningProgram::class, 'program_id');
    }
}
