<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\SoftDeletes;

class AcademicAssessment extends Model
{
    use HasUuids, SoftDeletes;

    protected $table = 'academic_assessments';

    protected $fillable = ['school_id', 'subject_id', 'class_id', 'title', 'assessment_type', 'assessment_date', 'weight_percent', 'status', 'created_by'];

    protected function casts(): array
    {
        return ['assessment_date' => 'date:Y-m-d', 'weight_percent' => 'integer'];
    }

    public function subject(): BelongsTo
    {
        return $this->belongsTo(Subject::class, 'subject_id');
    }

    public function schoolClass(): BelongsTo
    {
        return $this->belongsTo(SchoolClass::class, 'class_id');
    }
}
