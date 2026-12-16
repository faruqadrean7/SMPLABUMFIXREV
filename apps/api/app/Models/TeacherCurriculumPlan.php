<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class TeacherCurriculumPlan extends Model
{
    use HasUuids;

    protected $fillable = [
        'school_id',
        'teacher_id',
        'subject_id',
        'cp_summary',
        'tp_items',
        'plan_summary',
    ];

    protected function casts(): array
    {
        return [
            'tp_items' => 'array',
        ];
    }

    public function teacher(): BelongsTo
    {
        return $this->belongsTo(Teacher::class);
    }

    public function subject(): BelongsTo
    {
        return $this->belongsTo(Subject::class);
    }
}
