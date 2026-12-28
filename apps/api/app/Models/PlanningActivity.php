<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\SoftDeletes;

class PlanningActivity extends Model
{
    use HasUuids, SoftDeletes;

    protected $table = 'planning_activities';

    protected $fillable = [
        'program_id',
        'name',
        'pic_name',
        'rkas_code',
        'rkas_amount',
        'realized_amount',
        'status',
        'start_date',
        'end_date',
        'notes',
    ];

    protected function casts(): array
    {
        return [
            'rkas_amount' => 'float',
            'realized_amount' => 'float',
            'start_date' => 'date:Y-m-d',
            'end_date' => 'date:Y-m-d',
        ];
    }

    public function program(): BelongsTo
    {
        return $this->belongsTo(PlanningProgram::class, 'program_id');
    }
}
