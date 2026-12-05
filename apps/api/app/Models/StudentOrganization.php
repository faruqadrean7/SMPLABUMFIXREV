<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\SoftDeletes;

class StudentOrganization extends Model
{
    use HasUuids, SoftDeletes;

    protected $table = 'student_organizations';

    protected $fillable = [
        'school_id', 'student_id', 'organization_name', 'position',
        'period_label', 'status', 'created_by',
    ];

    public function student(): BelongsTo
    {
        return $this->belongsTo(Student::class, 'student_id');
    }
}
