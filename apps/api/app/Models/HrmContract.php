<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\SoftDeletes;

class HrmContract extends Model
{
    use HasUuids, SoftDeletes;

    protected $table = 'hrm_contracts';

    protected $fillable = [
        'school_id', 'employee_profile_id', 'record_type', 'number',
        'title', 'start_date', 'end_date', 'issuer', 'status', 'notes', 'created_by',
    ];

    protected function casts(): array
    {
        return ['start_date' => 'date:Y-m-d', 'end_date' => 'date:Y-m-d'];
    }

    public function employee(): BelongsTo
    {
        return $this->belongsTo(EmployeeProfile::class, 'employee_profile_id');
    }
}
