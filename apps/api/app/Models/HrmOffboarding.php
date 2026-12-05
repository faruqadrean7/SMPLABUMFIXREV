<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\SoftDeletes;

class HrmOffboarding extends Model
{
    use HasUuids, SoftDeletes;

    protected $table = 'hrm_offboardings';

    protected $fillable = [
        'school_id', 'employee_profile_id', 'offboarding_type',
        'effective_date', 'sk_number', 'reason', 'status', 'created_by',
    ];

    protected function casts(): array
    {
        return ['effective_date' => 'date:Y-m-d'];
    }

    public function employee(): BelongsTo
    {
        return $this->belongsTo(EmployeeProfile::class, 'employee_profile_id');
    }
}
