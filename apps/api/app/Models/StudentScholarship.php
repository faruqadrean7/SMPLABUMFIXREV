<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\SoftDeletes;

class StudentScholarship extends Model
{
    use HasUuids, SoftDeletes;

    protected $table = 'student_scholarships';

    protected $fillable = [
        'school_id', 'student_id', 'program_name', 'provider',
        'academic_year_label', 'amount', 'status', 'notes', 'created_by',
    ];

    protected function casts(): array
    {
        return ['amount' => 'decimal:2'];
    }

    public function student(): BelongsTo
    {
        return $this->belongsTo(Student::class, 'student_id');
    }
}
