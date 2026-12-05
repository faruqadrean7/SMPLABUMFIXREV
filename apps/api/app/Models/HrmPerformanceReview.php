<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\SoftDeletes;

class HrmPerformanceReview extends Model
{
    use HasUuids, SoftDeletes;

    protected $table = 'hrm_performance_reviews';

    protected $fillable = [
        'school_id', 'employee_profile_id', 'period_label', 'score',
        'predicate', 'reviewer_name', 'reviewed_at', 'notes', 'created_by',
    ];

    protected function casts(): array
    {
        return ['score' => 'decimal:2', 'reviewed_at' => 'date:Y-m-d'];
    }

    public function employee(): BelongsTo
    {
        return $this->belongsTo(EmployeeProfile::class, 'employee_profile_id');
    }
}
