<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\SoftDeletes;

class EkskulAchievement extends Model
{
    use HasUuids, SoftDeletes;

    protected $table = 'ekskul_achievements';

    protected $fillable = [
        'school_id',
        'extracurricular_id',
        'student_id',
        'title',
        'level',
        'grade',
        'certificate_number',
        'issued_date',
        'notes',
        'created_by',
    ];

    protected $casts = [
        'issued_date' => 'date:Y-m-d',
    ];

    public function extracurricular(): BelongsTo
    {
        return $this->belongsTo(Extracurricular::class, 'extracurricular_id');
    }

    public function student(): BelongsTo
    {
        return $this->belongsTo(Student::class, 'student_id');
    }
}
