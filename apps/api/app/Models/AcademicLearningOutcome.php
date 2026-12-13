<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\SoftDeletes;

class AcademicLearningOutcome extends Model
{
    use HasUuids, SoftDeletes;

    protected $table = 'academic_learning_outcomes';

    protected $fillable = ['school_id', 'curriculum_id', 'subject_id', 'code', 'phase', 'description', 'status', 'created_by'];

    public function curriculum(): BelongsTo
    {
        return $this->belongsTo(AcademicCurriculum::class, 'curriculum_id');
    }

    public function subject(): BelongsTo
    {
        return $this->belongsTo(Subject::class, 'subject_id');
    }
}
