<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\SoftDeletes;

class AcademicLessonModule extends Model
{
    use HasUuids, SoftDeletes;

    protected $table = 'academic_lesson_modules';

    protected $fillable = ['school_id', 'subject_id', 'teacher_id', 'title', 'grade_level', 'semester_label', 'status', 'notes', 'created_by'];

    public function subject(): BelongsTo
    {
        return $this->belongsTo(Subject::class, 'subject_id');
    }

    public function teacher(): BelongsTo
    {
        return $this->belongsTo(Teacher::class, 'teacher_id');
    }
}
