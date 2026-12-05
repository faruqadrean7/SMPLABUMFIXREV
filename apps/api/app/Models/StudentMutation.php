<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\SoftDeletes;

class StudentMutation extends Model
{
    use HasUuids, SoftDeletes;

    protected $table = 'student_mutations';

    protected $fillable = [
        'school_id', 'student_id', 'mutation_type', 'mutation_date',
        'origin_or_target_school', 'sk_number', 'reason', 'status', 'created_by',
    ];

    protected function casts(): array
    {
        return ['mutation_date' => 'date:Y-m-d'];
    }

    public function student(): BelongsTo
    {
        return $this->belongsTo(Student::class, 'student_id');
    }
}
