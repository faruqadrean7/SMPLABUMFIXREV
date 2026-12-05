<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\SoftDeletes;

class HrmAssignment extends Model
{
    use HasUuids, SoftDeletes;

    protected $table = 'hrm_assignments';

    protected $fillable = [
        'school_id', 'employee_profile_id', 'academic_year_label',
        'role_or_subject', 'weekly_hours', 'equivalence_hours', 'status', 'notes', 'created_by',
    ];

    protected function casts(): array
    {
        return ['weekly_hours' => 'integer', 'equivalence_hours' => 'integer'];
    }

    public function employee(): BelongsTo
    {
        return $this->belongsTo(EmployeeProfile::class, 'employee_profile_id');
    }
}
