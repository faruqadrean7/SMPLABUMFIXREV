<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\SoftDeletes;

class PlanningProgram extends Model
{
    use HasUuids, SoftDeletes;

    protected $table = 'planning_programs';

    protected $fillable = [
        'school_id',
        'plan_type',
        'period_label',
        'strategic_goal',
        'code',
        'name',
        'pic_name',
        'indicator',
        'target_value',
        'achieved_value',
        'status',
        'evaluation_note',
        'revision_no',
        'created_by',
    ];

    protected function casts(): array
    {
        return [
            'target_value' => 'float',
            'achieved_value' => 'float',
            'revision_no' => 'integer',
        ];
    }

    public function school(): BelongsTo
    {
        return $this->belongsTo(School::class, 'school_id');
    }

    public function activities(): HasMany
    {
        return $this->hasMany(PlanningActivity::class, 'program_id')->orderBy('created_at');
    }
}
